const { spawn } = require('node:child_process')
const path = require('node:path')

const projectRoot = path.resolve(__dirname, '..')
process.chdir(projectRoot)

let server
let electron
let build
let stopping = false

async function stop(code) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  if (electron && electron.exitCode === null) electron.kill()
  if (build && build.exitCode === null) build.kill()
  if (server) await server.close()
}

process.on('SIGINT', () => void stop(0))
process.on('SIGTERM', () => void stop(0))

async function start() {
  const args = process.argv.slice(2)
  const option = args[0]
  if (args.length > 1 || (option && !['--help', '-h', '/?', '--kill', '--restart'].includes(option))) {
    throw new Error('Unknown option. Run start-dev.bat --help for usage.')
  }
  if (['--help', '-h', '/?'].includes(option)) {
    console.log(`Usage: start-dev.bat [option]

  (no option)  Build and start the development server and app.
  --kill       Stop this project's development processes without restarting.
  --restart    Stop this project's processes, rebuild, and start again.
  --help       Show this help (also -h or /?).

Other projects' processes are not stopped. If port 5173 is occupied, an available
port is selected automatically. Close the app to stop its launcher-owned server.`)
    return
  }
  if (option === '--kill' || option === '--restart') {
    await new Promise((resolve, reject) => {
      const cleanup = spawn('powershell.exe', [
        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
        '-File', path.join(__dirname, 'stop-dev.ps1'),
        '-ProjectRoot', projectRoot,
        '-ExcludeProcessId', String(process.pid),
      ], { stdio: 'inherit' })
      cleanup.once('error', reject)
      cleanup.once('exit', (code) => {
        if (code === 0) resolve()
        else reject(new Error(`Unable to stop development processes (exit code ${code}).`))
      })
    })
    if (option === '--kill' || stopping) return
  }

  const { createServer } = await import('vite')
  server = await createServer({
    server: { port: 5173, strictPort: false },
  })
  await server.listen()
  if (stopping) {
    await server.close()
    return
  }
  server.printUrls()
  const serverUrl = server.resolvedUrls?.local[0]
  if (!serverUrl) {
    throw new Error('Vite did not provide a local URL for the app.')
  }

  await new Promise((resolve, reject) => {
    build = spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', 'npm run build:electron'], {
      stdio: 'inherit',
    })
    build.once('error', reject)
    build.once('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`Electron build failed (exit code ${code}).`))
    })
  })
  if (stopping) return

  process.env.VITE_DEV_SERVER_URL = serverUrl
  electron = require('./dev-electron.cjs')
  electron.once('error', () => void stop(1))
  electron.once('exit', (code) => void stop(code === null ? 1 : code))
}

start().catch(async (error) => {
  console.error('Unable to start ClickUp log viewer:', error.message)
  console.error('Run start-dev.bat --help for options, including --kill and --restart.')
  await stop(1)
})
