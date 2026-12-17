import { contextBridge, ipcRenderer, webUtils } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  openHandFiles: () => ipcRenderer.invoke('dialog:openFiles'),
  openHandFolder: () => ipcRenderer.invoke('dialog:openFolder'),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  readDroppedPaths: (paths: string[]) => ipcRenderer.invoke('fs:readDroppedPaths', paths),
  loadHands: () => ipcRenderer.invoke('storage:loadHands'),
  saveHands: (hands: unknown[]) => ipcRenderer.invoke('storage:saveHands', hands),
});
