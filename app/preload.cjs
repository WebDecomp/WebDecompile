const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("webdecompile", {
 inspect:url=>ipcRenderer.invoke("inspect",url),
 importAccountProjects:key=>ipcRenderer.invoke("account-import-projects",key),
 supabaseExport:(projectUrl,exportDir)=>ipcRenderer.invoke("supabase-export",projectUrl,exportDir),
 cancel:()=>ipcRenderer.invoke("cancel"),
 open:targetPath=>ipcRenderer.invoke("open",targetPath),
 zip:targetPath=>ipcRenderer.invoke("zip",targetPath),
 chooseExportFolder:()=>ipcRenderer.invoke("choose-export-folder"),
 getSettings:()=>ipcRenderer.invoke("get-settings"),
 listProjectFiles:folder=>ipcRenderer.invoke("list-project-files",folder),\n captureScreenshot:folder=>ipcRenderer.invoke("capture-screenshot",folder),\n retryFailed:folder=>ipcRenderer.invoke("retry-failed",folder),
 readProjectFile:(folder,file)=>ipcRenderer.invoke("read-project-file",folder,file),
 openUpdatePage:()=>ipcRenderer.invoke("open-update-page"),
 quit:()=>ipcRenderer.invoke("quit-app"),
 onUpdateStatus:callback=>ipcRenderer.on("update-status",(_event,update)=>callback(update)),
 onProgress:callback=>ipcRenderer.on("progress",(_event,update)=>callback(update))
});
