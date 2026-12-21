const {app,BrowserWindow,ipcMain,dialog,shell,session}=require("electron");
const {autoUpdater}=require("electron-updater");
const path=require("node:path"),fs=require("node:fs/promises"),dns=require("node:dns/promises"),net=require("node:net"),ipaddr=require("ipaddr.js"),cheerio=require("cheerio"),archiver=require("archiver");
let busy=false,cancel=false;const MAX_FILES=100,MAX_FILE=4*1024*1024,MAX_TOTAL=30*1024*1024;
function blocked(ip){try{return ipaddr.parse(ip).range()!=="unicast"}catch{return true}}
async function validate(raw){const u=new URL(raw);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)throw Error("Only credential-free HTTP and HTTPS URLs are allowed.");const h=u.hostname.replace(/^\[|\]$/g,"");if(h==="localhost"||h.endsWith(".localhost")||h.endsWith(".local"))throw Error("Local network hosts are blocked.");if(net.isIP(h)){if(blocked(h))throw Error("Private or reserved IP addresses are blocked.");}else{const a=await dns.lookup(h,{all:true});if(!a.length||a.some(x=>blocked(x.address)))throw Error("The host resolves to a private or reserved address.");}return u}
async function get(raw,signal){let target=raw;for(let i=0;i<5;i++){const u=await validate(target);const r=await fetch(u,{redirect:"manual",signal,headers:{"User-Agent":"WebDecompile/0.1","Accept":"*/*"}});if([301,302,303,307,308].includes(r.status)){const loc=r.headers.get("location");if(!loc)throw Error("Invalid redirect.");target=new URL(loc,u).href;continue;}if(!r.ok)throw Error("HTTP "+r.status);if(Number(r.headers.get("content-length")||0)>MAX_FILE)throw Error("File exceeds size limit.");const b=Buffer.from(await r.arrayBuffer());if(b.length>MAX_FILE)throw Error("File exceeds size limit.");return {url:u.href,type:r.headers.get("content-type")||"",data:b};}throw Error("Redirect limit reached.");}
function clean(s){return s.replace(/(?:([A-Za-z0-9_-]*(?:secret|password|access[_-]?token|api[_-]?key|private[_-]?key|service[_-]?role)[A-Za-z0-9_-]*)(["'\s:=]+))[A-Za-z0-9_./+=-]{8,}/gi,"$1[REDACTED]").replace(/\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,"[REDACTED_TOKEN]").replace(/\b(sb_secret_[A-Za-z0-9_-]+|sbp_[A-Za-z0-9_-]{20,})\b/g,"[REDACTED_KEY]").replace(/\b(?:sk_(?:live|test)_[A-Za-z0-9]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{20,}|AKIA[0-9A-Z]{16})\b/g,"[REDACTED_CREDENTIAL]").replace(/\b(Bearer\s+)[A-Za-z0-9._~+/-]{20,}/gi,"$1[REDACTED]").replace(/:\/\/([^:/\s]+):([^@/\s]+)@/g,"://$1:[REDACTED]@")}
function kind(type,url){let pathname=String(url||"");try{pathname=new URL(pathname).pathname}catch{}const e=path.extname(pathname).toLowerCase();if(type.includes("html")||[".html",".htm"].includes(e))return"html";if(type.includes("javascript")||[".js",".mjs"].includes(e))return"js";if(type.includes("css")||e===".css")return"css";if(type.startsWith("image/")||[".png",".jpg",".jpeg",".svg",".webp",".gif",".ico"].includes(e))return"images";if(type.startsWith("font/")||[".woff",".woff2",".ttf",".otf"].includes(e))return"fonts";return"assets"}
function rel(url,k){const p=new URL(url).pathname.split("/").filter(Boolean).map(x=>decodeURIComponent(x)).filter(x=>x!=="."&&x!=="..").map(x=>x.replace(/[^\w.-]/g,"_"));return (k==="html"?"":k+"/")+(p.join("/")||"index.html")}
async function findGithubPagesRepo(raw,signal){
 const u=new URL(raw);if(!u.hostname.toLowerCase().endsWith(".github.io"))return null;
 const owner=u.hostname.slice(0,-".github.io".length);
 if(!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(owner))return {matched:false,reason:"Could not determine the GitHub account from this Pages address."};
 const first=u.pathname.split("/").filter(Boolean)[0];
 const candidates=first?[first,owner+".github.io"]:[owner+".github.io"];
 for(const name of [...new Set(candidates)]){
  if(!/^[a-z0-9_.-]{1,100}$/i.test(name))continue;
  const endpoint="https://api.github.com/repos/"+encodeURIComponent(owner)+"/"+encodeURIComponent(name);
  const response=await fetch(endpoint,{signal,headers:{"Accept":"application/vnd.github+json","User-Agent":"WebDecompile"}});
  if(response.status===404)continue;
  if(!response.ok)throw Error("GitHub repository lookup returned HTTP "+response.status+".");
  const data=await response.json();
  return {matched:true,owner:data.owner?.login||owner,name:data.name,fullName:data.full_name,url:data.html_url,defaultBranch:data.default_branch,description:data.description||"",visibility:data.visibility||"public"};
 }
 return {matched:false,owner,possibleRepositories:candidates,reason:"No matching public GitHub repository was found. The Pages site may use a different repository name or a private source repository."};
}
async function fetchGithubRepositoryFiles(info,signal,progress){
 const api="https://api.github.com/repos/"+encodeURIComponent(info.owner)+"/"+encodeURIComponent(info.name)+"/git/trees/"+encodeURIComponent(info.defaultBranch)+"?recursive=1";
 const treeResponse=await fetch(api,{signal,headers:{"Accept":"application/vnd.github+json","User-Agent":"WebDecompile"}});
 if(!treeResponse.ok)throw Error("GitHub repository tree request returned HTTP "+treeResponse.status+".");
 const tree=await treeResponse.json();
 if(tree.truncated)throw Error("GitHub repository tree is too large to inspect completely.");
 const entries=(tree.tree||[]).filter(x=>x.type==="blob"&&x.path&&!x.path.includes("\\")&&!x.path.startsWith("/")&&!x.path.split("/").some(p=>p===".."||p==="."||p.includes(":")||["node_modules",".git","dist","build"].includes(p))).slice(0,MAX_FILES);
 const files=[],failed=[];let total=0;
 for(const entry of entries){
  if(signal.aborted)throw Error("Inspection cancelled.");
  if(entry.size>MAX_FILE){failed.push({path:entry.path,error:"File exceeds size limit."});continue;}
  try{
   const rawUrl="https://raw.githubusercontent.com/"+encodeURIComponent(info.owner)+"/"+encodeURIComponent(info.name)+"/"+encodeURIComponent(info.defaultBranch)+"/"+entry.path.split("/").map(encodeURIComponent).join("/");
   const response=await fetch(rawUrl,{signal,headers:{"User-Agent":"WebDecompile/0.1"}});
   if(!response.ok)throw Error("HTTP "+response.status);
   const buffer=Buffer.from(await response.arrayBuffer());
   if(buffer.length>MAX_FILE)throw Error("File exceeds size limit.");
   total+=buffer.length;if(total>MAX_TOTAL)throw Error("Repository export size limit reached.");
   const ext=path.extname(entry.path).toLowerCase();
   const textFile=/\.(html?|css|m?js|jsx|tsx?|json|xml|svg|md|txt|ya?ml|toml|sql|sh|py|java|cs|php|vue|svelte)$/i.test(ext);
   let data=buffer;
   if(textFile)data=Buffer.from(clean(buffer.toString("utf8")));
   const type=textFile?(ext===".html"||ext===".htm"?"text/html":ext===".css"?"text/css":/\.m?js$/i.test(ext)?"application/javascript":"text/plain"):"";
   const kindName=kind(type,entry.path);
   files.push({path:entry.path,url:rawUrl,kind:kindName,data});
   progress({stage:"Retrieving GitHub repository files",done:files.length});
  }catch(e){failed.push({path:entry.path,error:e.message});}
 }
 return {files,failed,truncated:entries.length>=MAX_FILES};
}
function supa(s){return{projectUrls:[...new Set(s.match(/https:\/\/[a-z0-9-]+\.supabase\.co/gi)||[])],clientInitializationFound:/createClient\s*\(/i.test(s)&&/supabase/i.test(s),publicKeyReferenceFound:/(anon|publishable)[_-]?(key)?/i.test(s)&&/supabase/i.test(s),authReferenceFound:/supabase.*auth|auth.*supabase/i.test(s),storageReferenceFound:/supabase.*storage|storage.*supabase/i.test(s),realtimeReferenceFound:/supabase.*realtime|realtime.*supabase/i.test(s)}}
async function inspect(raw,progress){if(busy)throw Error("An inspection is already running.");busy=true;cancel=false;const ctrl=new AbortController(),queue=[raw],seen=new Set(),files=[],failed=[];let bytes=0,title=new URL(raw).hostname,supaInfo=null,githubInfo=null;try{if(new URL(raw).hostname.toLowerCase().endsWith(".github.io")){progress({stage:"Searching GitHub Pages repository",done:0});try{githubInfo=await findGithubPagesRepo(raw,ctrl.signal)}catch(e){githubInfo={matched:false,reason:e.message}}}if(githubInfo?.matched){progress({stage:"Retrieving GitHub repository folder",done:0});const repoSnapshot=await fetchGithubRepositoryFiles(githubInfo,ctrl.signal,p=>progress(p));files.push(...repoSnapshot.files);failed.push(...repoSnapshot.failed);if(repoSnapshot.truncated)failed.push({url:githubInfo.url,error:"Repository file count limit reached; export may be incomplete."});}else while(queue.length&&files.length<MAX_FILES){if(cancel)ctrl.abort();if(ctrl.signal.aborted)throw Error("Inspection cancelled.");const url=queue.shift();if(seen.has(url))continue;seen.add(url);try{progress({stage:"Retrieving public resources",done:files.length});const r=await get(url,ctrl.signal);bytes+=r.data.length;if(bytes>MAX_TOTAL)throw Error("Total size limit reached.");const k=kind(r.type,r.url);let data=r.data;if(["html","css","js"].includes(k)){let s=clean(data.toString("utf8"));if(k==="html"){const $=cheerio.load(s);if($("title").text().trim())title=$("title").text().trim();$("link[href],script[src],img[src],source[src],video[poster]").each((_,el)=>{const $e=$(el),v=$e.attr($e.is("link")?"href":$e.is("video")?"poster":"src");if(v){try{const next=new URL(v,r.url).href;if(!seen.has(next)&&queue.length+files.length<MAX_FILES)queue.push(next)}catch{}}});}else if(k==="css"){for(const m of s.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)){try{const next=new URL(m[1],r.url).href;if(!next.startsWith("data:")&&!seen.has(next)&&queue.length+files.length<MAX_FILES)queue.push(next)}catch{}}}const detected=supa(s);if(detected.projectUrls.length){supaInfo??={projectUrls:[],clientInitializationFound:false,publicKeyReferenceFound:false,authReferenceFound:false,storageReferenceFound:false,realtimeReferenceFound:false};supaInfo.projectUrls=[...new Set([...supaInfo.projectUrls,...detected.projectUrls])];for(const key of ["clientInitializationFound","publicKeyReferenceFound","authReferenceFound","storageReferenceFound","realtimeReferenceFound"])supaInfo[key]=supaInfo[key]||detected[key]}data=Buffer.from(s)}files.push({path:rel(r.url,k),url:r.url,kind:k,data});}catch(e){failed.push({url,error:e.message})}}progress({stage:"Writing export",done:files.length});const now=new Date().toISOString(),counts={};files.forEach(f=>counts[f.kind]=(counts[f.kind]||0)+1);const report={product:"WebDecompile",version:app.getVersion(),website:raw,title,inspectedAt:now,status:failed.length?"completed-with-unavailable-resources":"completed",counts,retrievedFiles:files.map(f=>({path:f.path,url:f.url,kind:f.kind,size:f.data.length})),unavailableResources:failed,supabase:supaInfo,githubPages:githubInfo};const settings=await readSettings();const root=path.resolve(settings.exportDirectory||path.join(app.getPath("userData"),"ExtractedWebsites"));await fs.mkdir(root,{recursive:true});const dir=path.join(root,new URL(raw).hostname.replace(/[^a-z0-9.-]/gi,"_")+"-"+Date.now());await fs.mkdir(dir,{recursive:true});for(const f of files){const dest=path.join(dir,f.path);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,f.data)}await fs.mkdir(path.join(dir,"reports"),{recursive:true});await fs.writeFile(path.join(dir,"reports/inspection-report.json"),JSON.stringify(report,null,2));await fs.writeFile(path.join(dir,"reports/inspection-report.html"),"<!doctype html><meta charset=utf-8><title>Inspection report</title><h1>WebDecompile report</h1><pre>"+JSON.stringify(report,null,2).replace(/</g,"&lt;")+"</pre>");await fs.writeFile(path.join(dir,"README.md"),"# WebDecompile export\n\nWebsite: "+raw+"\nInspected: "+now+"\nFiles retrieved: "+files.length+"\nUnavailable: "+failed.length+"\n"+(githubInfo?.matched?"\nGitHub repository: "+githubInfo.url+"\n":"")+(githubInfo&&!githubInfo.matched?"\nGitHub lookup: "+githubInfo.reason+"\n":"")+"\nThis is a public frontend snapshot, not the original source repository. Server-side code and inaccessible resources cannot be reconstructed. Use and redistribute only materials you own or are authorized to use.\n");return{report,dir}}finally{busy=false}}
ipcMain.handle("supabase-export",async(_e,projectUrl,exportDir)=>{
 const parsed=new URL(projectUrl);
 const match=parsed.hostname.match(/^([a-z0-9]{20})\.supabase\.co$/i);
 if(!match)throw Error("Could not identify a standard Supabase project URL.");
 const exportRoot=path.resolve(app.getPath("userData"),"ExtractedWebsites");
 const dir=path.resolve(String(exportDir||""));
 if(!dir.startsWith(exportRoot+path.sep))throw Error("Invalid export folder.");
 const endpoint="https://hcgsfzlqvuvqqohjnquy.supabase.co/functions/v1/webdecompile-inspect";
 const publicKey="sb_publishable_fkIPv7bhbFHvdYUpYXXEhQ_eh-epS4x";
 const response=await fetch(endpoint,{method:"POST",headers:{"apikey":publicKey,"Content-Type":"application/json"},body:JSON.stringify({projectUrl:parsed.origin})});
 const raw=await response.text();let result={};try{result=JSON.parse(raw)}catch{result={error:raw}}
 if(response.status===426||result.code==="APP-426"||result.error==="UPDATE_REQUIRED")throw Error("UPDATE_REQUIRED|APP-426|"+(result.message||"Your app version is no longer supported. Please update to continue."));if(!response.ok)throw Error(result.error||("Supabase backend returned HTTP "+response.status));
 const safe=JSON.parse(clean(JSON.stringify(result)));
 const target=path.join(dir,"supabase",match[1]);
 await fs.mkdir(target,{recursive:true});
 await fs.writeFile(path.join(target,"schema.sql"),safe.schemaSql||"-- No schema SQL returned.\\n");
 await fs.writeFile(path.join(target,"backend-report.json"),JSON.stringify({project:safe.project,inspectedAt:safe.inspectedAt,database:safe.database,edgeFunctions:(safe.edgeFunctions||[]).map(f=>({slug:f.slug,metadata:f.metadata})),unavailableFunctions:safe.unavailableFunctions,note:safe.note},null,2));
 for(const fn of safe.edgeFunctions||[]){
  const slug=String(fn.slug||"function").replace(/[^a-z0-9_-]/gi,"_");
  for(const file of fn.files||[]){
   const parts=String(file.name||"index.ts").split(/[\\\\/]/).filter(x=>x&&x!=="."&&x!=="..").map(x=>x.replace(/[^a-z0-9_.-]/gi,"_"));
   const rel=parts.length?parts.join(path.sep):"index.ts";
   const dest=path.join(target,"edge-functions",slug,rel);
   await fs.mkdir(path.dirname(dest),{recursive:true});
   await fs.writeFile(dest,String(file.content||""),"utf8");
  }
 }
 return {project:match[1],tables:(safe.database?.tables||[]).length,databaseFunctions:(safe.database?.functions||[]).length,edgeFunctions:(safe.edgeFunctions||[]).length,unavailable:(safe.unavailableFunctions||[]).length};
});
ipcMain.handle("account-import-projects",async(_e,key)=>{if(typeof key!=="string"||!/^wd_live_[a-f0-9]{64}$/.test(key))throw Error("Invalid API key format.");const endpoint="https://hcgsfzlqvuvqqohjnquy.supabase.co/functions/v1/webdecompile-account";const response=await fetch(endpoint,{method:"POST",headers:{"apikey":"sb_publishable_fkIPv7bhbFHvdYUpYXXEhQ_eh-epS4x","Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({action:"projects"})});const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error||"Account connection failed (HTTP "+response.status+").");return {projects:Array.isArray(data.projects)?data.projects:[]}});ipcMain.handle("inspect", (e,u)=>inspect(u,p=>e.sender.send("progress",p)));ipcMain.handle("cancel",()=>{cancel=true});ipcMain.handle("open",(_e,p)=>shell.openPath(p));ipcMain.handle("open-update-page",()=>shell.openExternal("https://github.com/WebDecomp/WebDecompile/releases/latest"));ipcMain.handle("quit-app",()=>app.quit());ipcMain.handle("zip",async(_e,dir)=>{const d=await dialog.showSaveDialog({defaultPath:"WebDecompile-Export.zip",filters:[{name:"ZIP",extensions:["zip"]}]});if(d.canceled)return null;await new Promise((ok,no)=>{const out=require("node:fs").createWriteStream(d.filePath),a=archiver("zip",{zlib:{level:9}});out.on("close",ok);a.on("error",no);a.pipe(out);a.directory(dir,false);a.finalize()});return d.filePath});

const settingsFile=()=>path.join(app.getPath("userData"),"settings.json");
async function readSettings(){try{return JSON.parse(await fs.readFile(settingsFile(),"utf8"))}catch{return {}}}
async function writeSettings(value){await fs.mkdir(app.getPath("userData"),{recursive:true});await fs.writeFile(settingsFile(),JSON.stringify(value,null,2));}
async function safeExportPath(value){const settings=await readSettings();const roots=[path.resolve(app.getPath("userData"),"ExtractedWebsites"),path.resolve(settings.exportDirectory||path.join(app.getPath("userData"),"ExtractedWebsites"))];const dir=path.resolve(String(value||""));if(!roots.some(root=>dir.startsWith(root+path.sep)))throw Error("The selected folder is outside WebDecompile exports.");return {root:roots.find(root=>dir.startsWith(root+path.sep)),dir};}
ipcMain.handle("choose-export-folder",async()=>{const result=await dialog.showOpenDialog({properties:["openDirectory","createDirectory"]});if(result.canceled||!result.filePaths[0])return null;const chosen=path.resolve(result.filePaths[0]);const settings=await readSettings();settings.exportDirectory=chosen;await writeSettings(settings);return chosen;});
ipcMain.handle("get-settings",async()=>{const settings=await readSettings();return {exportDirectory:settings.exportDirectory||path.join(app.getPath("userData"),"ExtractedWebsites")};});
ipcMain.handle("list-project-files",async(_e,folder)=>{const {dir}=await safeExportPath(folder);const root=await fs.realpath(dir);async function walk(current,relative=""){const entries=await fs.readdir(current,{withFileTypes:true});const out=[];for(const entry of entries){if(entry.isSymbolicLink())continue;const relPath=relative?relative+"/"+entry.name:entry.name;const full=path.join(current,entry.name);if(entry.isDirectory()){out.push({path:relPath,type:"directory"});if(relPath.split("/").length<5)out.push(...await walk(full,relPath));}else{const st=await fs.stat(full);out.push({path:relPath,type:"file",size:st.size});}}return out;}return walk(root);});
ipcMain.handle("read-project-file",async(_e,folder,relative)=>{const {dir}=await safeExportPath(folder);const root=await fs.realpath(dir);const relPath=String(relative||"");if(!relPath||path.isAbsolute(relPath)||relPath.split(/[\\\\/]/).some(x=>!x||x===".."||x==="."))throw Error("Invalid file path.");const target=path.resolve(root,relPath);if(!target.startsWith(root+path.sep))throw Error("Invalid file path.");const st=await fs.lstat(target);if(!st.isFile()||st.isSymbolicLink()||st.size>1024*1024)throw Error("Only text files up to 1 MB can be previewed.");const ext=path.extname(target).toLowerCase();if(!/\\.(html?|css|m?js|json|svg|txt|md|xml|ya?ml|toml|sql)$/i.test(ext))throw Error("Preview is limited to text-based files.");return await fs.readFile(target,"utf8");});
ipcMain.handle("capture-screenshot",async(_e,folder)=>{
 const {dir}=await safeExportPath(folder);
 const report=JSON.parse(await fs.readFile(path.join(dir,"reports","inspection-report.json"),"utf8"));
 const target=await validate(report.website);
 const partition="webdecompile-screenshot-"+Date.now();
 const shotSession=session.fromPartition(partition);
 shotSession.webRequest.onBeforeRequest({urls:["<all_urls>"]},(details,callback)=>{
  const protocol=(()=>{try{return new URL(details.url).protocol}catch{return ""}})();
  if(["data:","blob:","about:"].includes(protocol)){callback({cancel:false});return}
  validate(details.url).then(()=>callback({cancel:false}),()=>callback({cancel:true}));
 });
 const shot=new BrowserWindow({show:false,width:1440,height:1000,webPreferences:{session:shotSession,contextIsolation:true,nodeIntegration:false,sandbox:true}});
 shot.webContents.setWindowOpenHandler(()=>({action:"deny"}));
 try{
  await Promise.race([shot.loadURL(target.href),new Promise((_,reject)=>setTimeout(()=>reject(Error("Screenshot page load timed out.")),30000))]);
  await new Promise(resolve=>setTimeout(resolve,1200));
  const image=await shot.webContents.capturePage();
  if(image.isEmpty())throw Error("The website did not produce a screenshot.");
  const output=path.join(dir,"screenshots","website-screenshot.png");
  await fs.mkdir(path.dirname(output),{recursive:true});
  await fs.writeFile(output,image.toPNG());
  return {path:output};
 }finally{
  if(!shot.isDestroyed())shot.destroy();
  await shotSession.clearStorageData().catch(()=>{});
 }
});
ipcMain.handle("retry-failed",async(_e,folder)=>{const {dir}=await safeExportPath(folder);const reportPath=path.join(dir,"reports","inspection-report.json");const report=JSON.parse(await fs.readFile(reportPath,"utf8"));const pending=Array.isArray(report.unavailableResources)?report.unavailableResources:[];const recovered=[],stillUnavailable=[];for(const item of pending){const raw=item.url;if(!raw){stillUnavailable.push(item);continue}try{const result=await get(raw,new AbortController().signal);const k=kind(result.type,result.url);const dest=path.resolve(dir,rel(result.url,k));if(!dest.startsWith(dir+path.sep))throw Error("Unsafe export path.");await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,["html","css","js"].includes(k)?clean(result.data.toString("utf8")):result.data);recovered.push({url:raw,path:path.relative(dir,dest)});}catch(e){stillUnavailable.push({url:raw,error:e.message})}}report.unavailableResources=stillUnavailable;report.retriedAt=new Date().toISOString();report.status=stillUnavailable.length?"completed-with-unavailable-resources":"completed";await fs.writeFile(reportPath,JSON.stringify(report,null,2));return {recovered:recovered.length,unavailable:stillUnavailable.length};});
function window(){const w=new BrowserWindow({width:1180,height:800,minWidth:850,minHeight:600,backgroundColor:"#090d16",webPreferences:{preload:path.join(__dirname,"preload.cjs"),contextIsolation:true,nodeIntegration:false,sandbox:true}});w.loadFile(path.join(__dirname,"index.html"));const captureArg=process.argv.find(arg=>arg.startsWith("--capture-app-screenshot="));if(captureArg){const output=path.resolve(captureArg.slice("--capture-app-screenshot=".length));w.webContents.once("did-finish-load",async()=>{try{await new Promise(resolve=>setTimeout(resolve,2500));const image=await w.webContents.capturePage();if(image.isEmpty())throw Error("App window screenshot is empty.");await fs.mkdir(path.dirname(output),{recursive:true});await fs.writeFile(output,image.toPNG());}catch(error){console.error("App screenshot failed:",error);process.exitCode=1;}finally{app.quit();}})}}
function configureAutoUpdates(){
 if(!app.isPackaged)return;
 autoUpdater.autoDownload=true;
 autoUpdater.autoInstallOnAppQuit=true;
 autoUpdater.on("error",error=>{for(const w of BrowserWindow.getAllWindows())w.webContents.send("update-status",{state:"error",message:error.message})});
 autoUpdater.on("checking-for-update",()=>{for(const w of BrowserWindow.getAllWindows())w.webContents.send("update-status",{state:"checking"})});
 autoUpdater.on("update-available",info=>{for(const w of BrowserWindow.getAllWindows())w.webContents.send("update-status",{state:"available",version:info.version})});
 autoUpdater.on("update-not-available",()=>{for(const w of BrowserWindow.getAllWindows())w.webContents.send("update-status",{state:"current"})});
 autoUpdater.on("download-progress",p=>{for(const w of BrowserWindow.getAllWindows())w.webContents.send("update-status",{state:"downloading",percent:Math.round(p.percent)})});
 autoUpdater.on("update-downloaded",async info=>{const result=await dialog.showMessageBox({type:"info",buttons:["Restart and install","Later"],defaultId:0,cancelId:1,title:"WebDecompile update ready",message:"WebDecompile "+info.version+" has been downloaded.",detail:"Restart the app to install the update."});if(result.response===0)autoUpdater.quitAndInstall()});
 setTimeout(()=>autoUpdater.checkForUpdates().catch(()=>{}),3500);
}
app.whenReady().then(()=>{window();configureAutoUpdates();app.on("activate",()=>{if(!BrowserWindow.getAllWindows().length)window()})});app.on("window-all-closed",()=>{if(process.platform!=="darwin")app.quit()});