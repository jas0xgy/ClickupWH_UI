import { contextBridge, ipcRenderer } from 'electron'
import type { HealthStatus } from './healthMonitor'

contextBridge.exposeInMainWorld('electronAPI', {
  openFile: () => ipcRenderer.invoke('open-file'),
  saveFile: (content: string, filters?: Record<string, string[]>) =>
    ipcRenderer.invoke('save-file', content, filters),
  onMenuOpenFile: (callback: () => void) => {
    ipcRenderer.on('menu-open-file', callback)
    return () => ipcRenderer.removeListener('menu-open-file', callback)
  },
  getHealthStatus: (): Promise<HealthStatus> => ipcRenderer.invoke('get-health-status'),
  onHealthStatus: (callback: (status: HealthStatus) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, status: HealthStatus) => callback(status)
    ipcRenderer.on('health-status', listener)
    return () => ipcRenderer.removeListener('health-status', listener)
  },
})

declare global {
  interface Window {
    electronAPI: {
      openFile: () => Promise<{ path: string; content: string; name: string } | null>
      saveFile: (content: string, filters?: Record<string, string[]>) => Promise<string | null>
      onMenuOpenFile: (callback: () => void) => () => void
      getHealthStatus: () => Promise<HealthStatus>
      onHealthStatus: (callback: (status: HealthStatus) => void) => () => void
    }
  }
}
