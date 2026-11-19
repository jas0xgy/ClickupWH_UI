import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  openFile: () => ipcRenderer.invoke('open-file'),
  saveFile: (content: string, filters?: Record<string, string[]>) =>
    ipcRenderer.invoke('save-file', content, filters),
  onMenuOpenFile: (callback: () => void) => {
    ipcRenderer.on('menu-open-file', callback)
    return () => ipcRenderer.removeListener('menu-open-file', callback)
  },
})

declare global {
  interface Window {
    electronAPI: {
      openFile: () => Promise<{ path: string; content: string; name: string } | null>
      saveFile: (content: string, filters?: Record<string, string[]>) => Promise<string | null>
      onMenuOpenFile: (callback: () => void) => () => void
    }
  }
}
