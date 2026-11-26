const assert = require('node:assert/strict')
const { spawn, spawnSync } = require('node:child_process')
const { once } = require('node:events')
const http = require('node:http')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const { pathToFileURL } = require('node:url')

const launcher = path.join(__dirname, 'start-dev.cjs')

test('help works without starting the app, including from another directory', () => {
  for (const option of ['--help', '-h', '/?']) {
    const result = spawnSync(process.execPath, [launcher, option], {
      cwd: os.tmpdir(),
      encoding: 'utf8',
      timeout: 10000,
    })
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /--kill/)
    assert.match(result.stdout, /--restart/)
  }
})

test('invalid or extra options fail before starting anything', () => {
  for (const args of [['--unknown'], ['--kill', '--restart']]) {
    const result = spawnSync(process.execPath, [launcher, ...args], {
      encoding: 'utf8',
      timeout: 10000,
    })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Unknown option/)
  }
})

test('batch launcher selects a free port and connects Electron to its own server', {
  skip: process.platform !== 'win32',
  timeout: 90000,
}, async (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'clickup port test '))
  const occupied = http.createServer((_req, res) => res.end('unrelated server'))
  let child
  t.after(async () => {
    if (child && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit')
      child.kill()
      await exited
    }
    await new Promise((resolve, reject) => occupied.close(error => error ? reject(error) : resolve()))
    fs.rmSync(fixture, { recursive: true })
  })
  occupied.listen(0, '127.0.0.1')
  await once(occupied, 'listening')
  const occupiedPort = occupied.address().port
  const scripts = path.join(fixture, 'scripts')
  const vite = path.join(fixture, 'node_modules', 'vite')
  fs.mkdirSync(scripts, { recursive: true })
  fs.mkdirSync(vite, { recursive: true })
  fs.copyFileSync(launcher, path.join(scripts, 'start-dev.cjs'))
  fs.copyFileSync(path.join(__dirname, '..', 'start-dev.bat'), path.join(fixture, 'start-dev.bat'))
  fs.writeFileSync(path.join(fixture, 'package.json'), JSON.stringify({
    name: 'launcher-test',
    scripts: { 'build:electron': 'node -e "process.exit(0)"' },
  }))
  fs.writeFileSync(path.join(fixture, 'index.html'), '<h1>Correct ClickUp server</h1>')
  fs.writeFileSync(path.join(vite, 'package.json'), JSON.stringify({
    name: 'vite', type: 'module', exports: './index.js',
  }))
  fs.writeFileSync(path.join(vite, 'index.js'), `
    import assert from 'node:assert/strict'
    import { createServer as createRealServer } from ${JSON.stringify(pathToFileURL(require.resolve('vite')).href)}
    export async function createServer(options) {
      assert.equal(options.server.port, 5173)
      assert.equal(options.server.strictPort, false)
      const server = await createRealServer({
        configFile: false, root: ${JSON.stringify(fixture)}, logLevel: 'silent',
        server: { ...options.server, host: '127.0.0.1', port: ${occupiedPort} },
      })
      const close = server.close.bind(server)
      server.close = async () => { await close(); console.log('Launcher server closed') }
      return server
    }
  `)
  fs.writeFileSync(path.join(scripts, 'dev-electron.cjs'), `
    const assert = require('node:assert/strict')
    const { EventEmitter } = require('node:events')
    const electron = module.exports = new EventEmitter()
    electron.exitCode = null
    setImmediate(async () => {
      try {
        const url = process.env.VITE_DEV_SERVER_URL
        assert.notEqual(new URL(url).port, '${occupiedPort}')
        const response = await fetch(url)
        assert.equal(response.status, 200)
        assert.match(await response.text(), /Correct ClickUp server/)
        console.log('Electron connected to correct server: ' + url)
        electron.exitCode = 0
        electron.emit('exit', 0)
      } catch (error) {
        console.error(error)
        electron.exitCode = 1
        electron.emit('exit', 1)
      }
    })
  `)
  child = spawn(process.env.ComSpec || 'cmd.exe', [
    '/d', '/s', '/c', `call "${path.join(fixture, 'start-dev.bat')}"`,
  ], {
    windowsVerbatimArguments: true,
    cwd: os.tmpdir(),
    env: { ...process.env, VITE_DEV_SERVER_URL: 'http://127.0.0.1:1/stale-server' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  child.stdout.on('data', chunk => { output += chunk })
  child.stderr.on('data', chunk => { output += chunk })
  const [code] = await once(child, 'exit')
  assert.equal(code, 0, output)
  assert.match(output, /Electron connected to correct server/)
  assert.match(output, /Launcher server closed/)
  assert.equal(await (await fetch(`http://127.0.0.1:${occupiedPort}`)).text(), 'unrelated server')
})

test('cleanup stops only project processes and their children', {
  skip: process.platform !== 'win32',
  timeout: 90000,
}, async (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'clickup launcher test '))
  const project = path.join(fixture, 'project')
  const sibling = path.join(fixture, 'project-other')
  const children = []
  let descendantPid
  t.after(async () => {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) {
        const exited = once(child, 'exit')
        child.kill()
        await exited
      }
    }
    if (descendantPid) {
      try {
        process.kill(descendantPid)
      } catch (error) {
        if (error.code !== 'ESRCH') throw error
      }
    }
    fs.rmSync(fixture, { recursive: true })
  })

  const source = `const { spawn } = require('node:child_process')
if (process.argv.includes('--child')) {
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'])
  console.log(child.pid)
} else {
  console.log('ready')
}
setInterval(() => {}, 1000)
`
  async function runScript(root, relative, args = [], invocationPath) {
    const script = path.join(root, relative)
    fs.mkdirSync(path.dirname(script), { recursive: true })
    fs.writeFileSync(script, source)
    const child = spawn(process.execPath, [invocationPath || script, ...args], { stdio: ['ignore', 'pipe', 'pipe'] })
    children.push(child)
    const [output] = await once(child.stdout, 'data')
    return { child, output: output.toString().trim() }
  }

  const managed = await runScript(project, 'scripts\\start-dev.cjs', ['--child'])
  descendantPid = Number(managed.output)
  assert.ok(Number.isInteger(descendantPid) && descendantPid > 0)
  const vite = await runScript(project, 'node_modules\\vite\\bin\\vite.js')
  fs.mkdirSync(path.join(project, 'node_modules', '.bin'))
  const npmVite = await runScript(project, 'node_modules\\vite\\bin\\vite.js', [],
    path.join(project, 'node_modules', '.bin') + '\\\\..\\vite\\bin\\vite.js')
  const unrelated = await runScript(sibling, 'scripts\\start-dev.cjs')
  const otherScript = await runScript(project, 'scripts\\unrelated.cjs')

  function cleanup(exclude = process.pid) {
    return spawnSync('powershell.exe', [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
      '-File', path.join(__dirname, 'stop-dev.ps1'),
      '-ProjectRoot', project, '-ExcludeProcessId', String(exclude),
    ], { encoding: 'utf8', timeout: 30000 })
  }

  const result = cleanup()
  assert.equal(result.status, 0, result.error ? String(result.error) : result.stderr)
  for (const child of [managed.child, vite.child, npmVite.child]) {
    if (child.exitCode === null && child.signalCode === null) await once(child, 'exit')
  }
  assert.throws(() => process.kill(descendantPid, 0), { code: 'ESRCH' })
  descendantPid = undefined
  assert.doesNotThrow(() => process.kill(unrelated.child.pid, 0))
  assert.doesNotThrow(() => process.kill(otherScript.child.pid, 0))

  const empty = cleanup()
  assert.equal(empty.status, 0, empty.stderr)
  assert.match(empty.stdout, /No running development processes/)

  const excluded = await runScript(project, 'scripts\\start-dev.cjs')
  const excludeResult = cleanup(excluded.child.pid)
  assert.equal(excludeResult.status, 0, excludeResult.stderr)
  assert.doesNotThrow(() => process.kill(excluded.child.pid, 0))
})
