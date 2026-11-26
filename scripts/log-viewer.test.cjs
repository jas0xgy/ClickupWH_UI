const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const { createRequire } = require('node:module')
const os = require('node:os')
const path = require('node:path')
const test = require('node:test')
const { compileFunction } = require('node:vm')
const compiledRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'clickup-tests-'))
test.after(() => fs.rmSync(compiledRoot, { recursive: true }))
execFileSync(process.execPath, [
  path.join(path.dirname(require.resolve('typescript/package.json')), 'bin', 'tsc'),
  path.resolve(__dirname, '..', 'src', 'main', 'main.ts'),
  path.resolve(__dirname, '..', 'src', 'shared', 'logParser.ts'),
  path.resolve(__dirname, '..', 'src', 'shared', 'dateTime.ts'),
  '--rootDir', path.resolve(__dirname, '..', 'src'),
  '--outDir', compiledRoot,
  '--module', 'commonjs', '--target', 'ES2020', '--lib', 'ES2020',
  '--skipLibCheck', '--esModuleInterop', '--ignoreConfig',
])

function loadSource(relativePath, overrides = {}) {
  const filename = path.resolve(__dirname, '..', relativePath)
  const compiledPath = path.join(compiledRoot,
    path.relative(path.resolve(__dirname, '..', 'src'), filename)).replace(/\.ts$/, '.js')
  const module = { exports: {} }
  const requireSource = createRequire(filename)
  compileFunction(fs.readFileSync(compiledPath, 'utf8'), ['require', 'module', 'exports', '__dirname'], { filename })(
    (name) => name in overrides ? overrides[name] : requireSource(name),
    module,
    module.exports,
    path.dirname(filename),
  )
  return module.exports
}

const parser = loadSource('src\\shared\\logParser.ts')
const directory = loadSource('src\\main\\logDirectory.ts')

test('Zulu date filters keep their UTC meaning across local midnight and daylight saving time', () => {
  const dateTimePath = path.join(compiledRoot, 'shared', 'dateTime.js')
  const parserPath = path.join(compiledRoot, 'shared', 'logParser.js')
  const script = `
    const assert = require('node:assert/strict')
    const { parseUtcDateTimeInput } = require(${JSON.stringify(dateTimePath)})
    const { parseLogFile, filterLogs, filterEvents } = require(${JSON.stringify(parserPath)})
    const start = parseUtcDateTimeInput('2026-11-26T00:00')
    const end = parseUtcDateTimeInput('2026-11-26T01:00')
    assert.equal(start.toISOString(), '2026-11-26T00:00:00.000Z')
    assert.equal(start.getDate(), 25)
    assert.equal(parseUtcDateTimeInput('2026-03-08T02:30').toISOString(), '2026-03-08T02:30:00.000Z')
    assert.equal(parseUtcDateTimeInput(''), undefined)
    assert.throws(() => parseUtcDateTimeInput('invalid'), /Invalid Zulu datetime/)
    const parsed = parseLogFile([
      '[2026-11-25T23:59:00.000Z] AUDIT: {"event":"before"}',
      '[2026-11-26T00:30:00.000Z] AUDIT: {"event":"inside"}',
      '[2026-11-26T01:01:00.000Z] AUDIT: {"event":"after"}',
    ].join('\\n'))
    assert.deepEqual(filterLogs(parsed.entries, { startDate: start, endDate: end }).map(e => e.data.event), ['inside'])
    assert.deepEqual(filterEvents(parsed.events, { startDate: start, endDate: end }).map(e => e.event), ['inside'])
  `
  execFileSync(process.execPath, ['-e', script], { env: { ...process.env, TZ: 'America/New_York' } })
})

test('logs and events are newest-first even when file lines are out of order', () => {
  const content = [
    '[2026-11-18T21:55:00.000Z] AUDIT: {"event":"old","user":"sam"}',
    '[2026-11-18T21:59:00.000Z] AUDIT: {"event":"new","user":"sam"}',
    '[2026-11-18T21:57:00.000Z] INFO: middle',
    '[2026-11-18T21:59:00.000Z] AUDIT: {"event":"same-time","user":"sam"}',
  ].join('\n')
  const parsed = parser.parseLogFile(content)
  assert.deepEqual(parsed.entries.map(entry => entry.timestamp.toISOString()), [
    '2026-11-18T21:59:00.000Z',
    '2026-11-18T21:59:00.000Z',
    '2026-11-18T21:57:00.000Z',
    '2026-11-18T21:55:00.000Z',
  ])
  assert.deepEqual(parsed.events.map(event => event.event), ['new', 'same-time', 'old'])
  assert.deepEqual(parser.filterLogs(parsed.entries, { levels: ['AUDIT'] }).map(entry => entry.data.event),
    ['new', 'same-time', 'old'])
  assert.deepEqual(parser.filterEvents(parsed.events, { user: 'sam' }).map(event => event.event),
    ['new', 'same-time', 'old'])
})

test('last log directory persists in a fresh settings reader and updates for another file', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'clickup-directory-'))
  t.after(() => fs.rmSync(root, { recursive: true }))
  const settings = path.join(root, 'user-data', 'log-directory.json')
  const firstDirectory = path.join(root, 'first logs')
  fs.mkdirSync(firstDirectory)
  assert.equal(directory.readLastLogDirectory(settings), undefined)
  directory.saveLastLogDirectory(settings, path.join(firstDirectory, 'first.log'))
  const freshReader = loadSource('src\\main\\logDirectory.ts')
  assert.equal(freshReader.readLastLogDirectory(settings), firstDirectory)
  directory.saveLastLogDirectory(settings, path.join(root, 'next.log'))
  assert.equal(freshReader.readLastLogDirectory(settings), root)
})

test('invalid or deleted saved directories fall back with an explicit error', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'clickup-directory-'))
  t.after(() => fs.rmSync(root, { recursive: true }))
  const settings = path.join(root, 'log-directory.json')
  const errors = t.mock.method(console, 'error', () => {})
  for (const content of [
    '{invalid json',
    '{"lastLogDirectory":42}',
    '{"lastLogDirectory":"relative"}',
    JSON.stringify({ lastLogDirectory: path.join(root, 'deleted') }),
    JSON.stringify({ lastLogDirectory: settings }),
  ]) {
    fs.writeFileSync(settings, content)
    assert.equal(directory.readLastLogDirectory(settings), undefined)
  }
  assert.equal(errors.mock.callCount(), 5)
  directory.saveLastLogDirectory(path.join(settings, 'invalid-child.json'), path.join(root, 'test.log'))
  assert.equal(errors.mock.callCount(), 6)
})

test('file picker replaces the current file on repeated opens and saves only successful reads', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'clickup-open-'))
  t.after(() => fs.rmSync(root, { recursive: true }))
  const handles = new Map()
  const settingsPath = path.join(root, 'log-directory.json')
  const chosenPath = path.join(root, 'test.log')
  const saved = []
  let result = { canceled: false, filePaths: [chosenPath] }
  let options
  let publishHealth
  let healthStarted = false
  let healthStopped = false
  const appEvents = new Map()
  const sent = []
  const healthStatus = { healthy: true, checking: false, checkedAt: '2026-11-26T14:00:00.000Z', error: null }
  loadSource('src\\main\\main.ts', {
    electron: {
      app: {
        getPath: () => root,
        requestSingleInstanceLock: () => true,
        on: (event, callback) => {
          appEvents.set(event, callback)
          if (event === 'ready') callback()
        },
      },
      BrowserWindow: class {
        loadURL() {}
        loadFile() {}
        isDestroyed() { return false }
        webContents = { openDevTools() {}, send: (...args) => sent.push(args) }
      },
      Menu: { buildFromTemplate() {}, setApplicationMenu() {} },
      ipcMain: {
        handle: (name, callback) => {
          assert.equal(handles.has(name), false, `Duplicate IPC handler: ${name}`)
          handles.set(name, callback)
        },
      },
      dialog: { showOpenDialog: async (_window, value) => { options = value; return result } },
    },
    './logDirectory': {
      readLastLogDirectory: (file) => { assert.equal(file, settingsPath); return root },
      saveLastLogDirectory: (...args) => saved.push(args),
    },
    './healthMonitor': {
      createHealthMonitor: (callback) => {
        publishHealth = callback
        return {
          start() { healthStarted = true },
          stop() { healthStopped = true },
          getStatus: () => healthStatus,
        }
      },
    },
  })
  assert.deepEqual(handles.get('get-health-status')(), healthStatus)
  fs.writeFileSync(chosenPath, 'sample log')
  assert.deepEqual(await handles.get('open-file')(), {
    path: chosenPath, content: 'sample log', name: 'test.log',
  })
  assert.equal(options.defaultPath, root)
  assert.deepEqual(saved, [[settingsPath, chosenPath]])
  const olderPath = path.join(root, 'older.log')
  fs.writeFileSync(olderPath, '[2026-11-18T21:55:00.000Z] INFO: older data')
  result = { canceled: false, filePaths: [olderPath] }
  assert.deepEqual(await handles.get('open-file')(), {
    path: olderPath,
    content: '[2026-11-18T21:55:00.000Z] INFO: older data',
    name: 'older.log',
  })
  assert.deepEqual(saved, [[settingsPath, chosenPath], [settingsPath, olderPath]])
  result = { canceled: true, filePaths: [] }
  assert.equal(await handles.get('open-file')(), null)
  assert.equal(saved.length, 2)
  result = { canceled: false, filePaths: [path.join(root, 'missing.log')] }
  await assert.rejects(handles.get('open-file')(), /Failed to read file/)
  assert.equal(saved.length, 2)
  assert.equal(healthStarted, true)
  assert.deepEqual(handles.get('get-health-status')(), healthStatus)
  publishHealth(healthStatus)
  assert.deepEqual(sent, [['health-status', healthStatus]])
  appEvents.get('before-quit')()
  assert.equal(healthStopped, true)
})

const { createHealthMonitor } = loadSource('src\\main\\healthMonitor.ts')
const flushPromises = async () => {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

test('health checks start immediately, flash at least 5 seconds, and repeat every 15 minutes', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 0 })
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'http://localhost:3000/health')
    assert.equal(options.redirect, 'manual')
    assert.equal(options.cache, 'no-store')
    return { status: 204, body: null }
  })
  const changes = []
  const monitor = createHealthMonitor(status => changes.push(status))
  t.after(() => monitor.stop())
  monitor.start()
  monitor.start()
  assert.equal(fetchMock.mock.callCount(), 1)
  assert.equal(monitor.getStatus().checking, true)
  await flushPromises()
  t.mock.timers.tick(4999)
  assert.equal(monitor.getStatus().checking, true)
  t.mock.timers.tick(1)
  assert.deepEqual(monitor.getStatus(), {
    healthy: true, checking: false, checkedAt: '1970-01-01T00:00:00.000Z', error: null,
  })
  t.mock.timers.tick(895_000)
  assert.equal(fetchMock.mock.callCount(), 2)
  assert.equal(monitor.getStatus().healthy, true)
  assert.equal(monitor.getStatus().checking, true)
  await flushPromises()
  t.mock.timers.tick(5000)
  assert.equal(monitor.getStatus().checking, false)
  assert.equal(changes.length, 4)
  monitor.stop()
  t.mock.timers.tick(900_000)
  assert.equal(fetchMock.mock.callCount(), 2)
})

test('slow health checks keep flashing until the response arrives without an extra 5-second delay', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 0 })
  let respond
  t.mock.method(globalThis, 'fetch', () => new Promise(resolve => { respond = resolve }))
  const monitor = createHealthMonitor(() => {})
  t.after(() => monitor.stop())
  monitor.start()
  t.mock.timers.tick(7000)
  assert.equal(monitor.getStatus().checking, true)
  respond({ status: 200, body: null })
  await flushPromises()
  assert.equal(monitor.getStatus().checking, false)
  assert.equal(monitor.getStatus().healthy, true)
})

test('HTTP failures and connection errors turn red after the minimum flashing duration', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 0 })
  const errors = t.mock.method(console, 'error', () => {})
  for (const response of [301, 503, new Error('connection refused')]) {
    t.mock.method(globalThis, 'fetch', async () => {
      if (response instanceof Error) throw response
      return { status: response, body: null }
    })
    const monitor = createHealthMonitor(() => {})
    monitor.start()
    await flushPromises()
    assert.equal(monitor.getStatus().checking, true)
    t.mock.timers.tick(5000)
    assert.equal(monitor.getStatus().checking, false)
    assert.equal(monitor.getStatus().healthy, false)
    assert.match(monitor.getStatus().error, /HTTP 301|HTTP 503|connection refused/)
    monitor.stop()
  }
  assert.equal(errors.mock.callCount(), 3)
})

test('a hung health request is aborted at 10 seconds and becomes unhealthy', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 0 })
  t.mock.method(console, 'error', () => {})
  let signal
  t.mock.method(globalThis, 'fetch', (_url, options) => {
    signal = options.signal
    return new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
    })
  })
  const monitor = createHealthMonitor(() => {})
  t.after(() => monitor.stop())
  monitor.start()
  t.mock.timers.tick(9999)
  assert.equal(signal.aborted, false)
  assert.equal(monitor.getStatus().checking, true)
  t.mock.timers.tick(1)
  await flushPromises()
  assert.equal(signal.aborted, true)
  assert.equal(monitor.getStatus().healthy, false)
  assert.equal(monitor.getStatus().checking, false)
  assert.equal(monitor.getStatus().error, 'Health check timed out after 10 seconds')
})

test('stopping the monitor cancels requests and prevents late status updates', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 0 })
  let signal
  t.mock.method(globalThis, 'fetch', (_url, options) => {
    signal = options.signal
    return new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
    })
  })
  const changes = []
  const monitor = createHealthMonitor(status => changes.push(status))
  monitor.start()
  monitor.stop()
  await flushPromises()
  t.mock.timers.tick(900_000)
  assert.equal(signal.aborted, true)
  assert.equal(changes.length, 1)
})
