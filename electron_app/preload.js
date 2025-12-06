const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  selectCSV: () => ipcRenderer.invoke('select-csv'),
  getExtensions: (folderPath) => ipcRenderer.invoke('get-extensions', folderPath),
  getFiles: (folderPath, extension) => ipcRenderer.invoke('get-files', folderPath, extension),
  parseCSV: (csvPath) => ipcRenderer.invoke('parse-csv', csvPath),
  validate: (folderPath, extension, csvPath) => ipcRenderer.invoke('validate', folderPath, extension, csvPath),
  renameFiles: (folderPath, extension, csvPath, newExtension) => 
    ipcRenderer.invoke('rename-files', folderPath, extension, csvPath, newExtension)
});
