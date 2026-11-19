const { spawn } = require('node:child_process')
const electronPath = require('electron')

const electron = spawn(electronPath, ['.'], {
  env: {
    ...process.env,
    VITE_DEV_SERVER_URL: process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173',
  },
  stdio: 'inherit',
})

electron.on('error', (error) => {
  console.error('Failed to start Electron:', error)
  process.exitCode = 1
})

electron.on('exit', (code) => {
  process.exitCode = code === null ? 1 : code
})

module.exports = electron
