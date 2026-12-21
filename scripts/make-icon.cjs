const sharp=require("sharp");
const pngToIco=require("png-to-ico");
const fs=require("node:fs/promises");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
(async()=>{
 const png="assets/webdecompile.png";
 await sharp("assets/webdecompile.svg").resize(512,512).png().toFile(png);
 if(process.platform==="win32"){const ico=await pngToIco(png);await fs.writeFile("assets/webdecompile.ico",ico)}
 if(process.platform==="darwin"){
  const iconset="assets/WebDecompile.iconset";await fs.rm(iconset,{recursive:true,force:true});await fs.mkdir(iconset,{recursive:true});
  for(const size of [16,32,64,128,256,512]){const doubled=size*2;await sharp("assets/webdecompile.svg").resize(size,size).png().toFile(path.join(iconset,"icon_"+size+"x"+size+".png"));await sharp("assets/webdecompile.svg").resize(doubled,doubled).png().toFile(path.join(iconset,"icon_"+size+"x"+size+"@2x.png"))}
  execFileSync("iconutil",["-c","icns",iconset,"-o","assets/webdecompile.icns"]);await fs.rm(iconset,{recursive:true,force:true});
 }
})().catch(error=>{console.error(error);process.exit(1)});
