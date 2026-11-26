import { app, BrowserWindow, Menu, ipcMain, dialog } from 'electron'
import path from 'path'
import fs from 'fs'
import { readLastLogDirectory, saveLastLogDirectory } from './logDirectory'
import { createHealthMonitor } from './healthMonitor'

let mainWindow: BrowserWindow | null

const healthMonitor = createHealthMonitor((status) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('health-status', status)
  }
})

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  })

  const isDev = process.env.VITE_DEV_SERVER_URL
  if (isDev) {
    mainWindow.loadURL(isDev)
  } else {
    mainWindow.loadFile(path.join(__dirname, 'renderer/index.html'))
  }

  if (process.env.DEBUG) {
    mainWindow.webContents.openDevTools()
  }
}

ipcMain.handle('get-health-status', () => healthMonitor.getStatus())

ipcMain.handle('open-file', async () => {
  if (!mainWindow) return null

  const settingsPath = path.join(app.getPath('userData'), 'log-directory.json')
  const result = await dialog.showOpenDialog(mainWindow, {
    defaultPath: readLastLogDirectory(settingsPath),
    properties: ['openFile'],
    filters: [
      { name: 'Log Files', extensions: ['log', 'txt', 'json'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  })

  if (result.canceled || result.filePaths.length === 0) {
    return null
  }

  try {
    const filePath = result.filePaths[0]
    const content = fs.readFileSync(filePath, 'utf-8')
    saveLastLogDirectory(settingsPath, filePath)
    return {
      path: filePath,
      content,
      name: path.basename(filePath),
    }
  } catch (error) {
    throw new Error(`Failed to read file: ${error}`)
  }
})

ipcMain.handle('save-file', async (_event, content: string, filters?: Record<string, string[]>) => {
  if (!mainWindow) return null

  const result = await dialog.showSaveDialog(mainWindow, {
    filters: filters ? [{ name: 'Files', extensions: Object.values(filters).flat() }] : undefined,
  })

  if (result.canceled) {
    return null
  }

  try {
    fs.writeFileSync(result.filePath, content, 'utf-8')
    return result.filePath
  } catch (error) {
    throw new Error(`Failed to save file: ${error}`)
  }
})

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })
  app.on('ready', createWindow)
  app.on('ready', () => healthMonitor.start())
}

app.on('before-quit', () => healthMonitor.stop())

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow()
  }
})

const createMenu = () => {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Open Log File',
          accelerator: 'CmdOrCtrl+O',
          click: () => {
            mainWindow?.webContents.send('menu-open-file')
          },
        },
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.quit()
          },
        },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Reload',
          accelerator: 'CmdOrCtrl+R',
          click: () => {
            mainWindow?.webContents.reload()
          },
        },
        {
          label: 'Toggle Developer Tools',
          accelerator: 'CmdOrCtrl+Shift+I',
          click: () => {
            mainWindow?.webContents.toggleDevTools()
          },
        },
      ],
    },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

app.on('ready', createMenu)
