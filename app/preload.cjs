const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("webdecompile", {
  inspect: (url) => ipcRenderer.invoke("inspect", url),
  supabaseExport: (projectUrl, exportDir) => ipcRenderer.invoke("supabase-export", projectUrl, exportDir),
  cancel: () => ipcRenderer.invoke("cancel"),
  open: (targetPath) => ipcRenderer.invoke("open", targetPath),
  zip: (targetPath) => ipcRenderer.invoke("zip", targetPath),
  openUpdatePage: () => ipcRenderer.invoke("open-update-page"),\n  quit: () => ipcRenderer.invoke("quit-app"),\n  onUpdateStatus: (callback) => ipcRenderer.on("update-status", (_event, update) => callback(update)),\n  onProgress: (callback) => ipcRenderer.on("progress", (_event, update) => callback(update)),
});
