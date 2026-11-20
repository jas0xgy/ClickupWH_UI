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

test('file picker restores its directory and saves it only after a successful read', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'clickup-open-'))
  t.after(() => fs.rmSync(root, { recursive: true }))
  const handles = new Map()
  const settingsPath = path.join(root, 'log-directory.json')
  const chosenPath = path.join(root, 'test.log')
  const saved = []
  let result = { canceled: false, filePaths: [chosenPath] }
  let options
  loadSource('src\\main\\main.ts', {
    electron: {
      app: {
        getPath: () => root,
        requestSingleInstanceLock: () => true,
        on: (event, callback) => { if (event === 'ready') callback() },
      },
      BrowserWindow: class {
        loadURL() {}
        loadFile() {}
        webContents = { openDevTools() {} }
      },
      Menu: { buildFromTemplate() {}, setApplicationMenu() {} },
      ipcMain: { handle: (name, callback) => handles.set(name, callback) },
      dialog: { showOpenDialog: async (_window, value) => { options = value; return result } },
    },
    './logDirectory': {
      readLastLogDirectory: (file) => { assert.equal(file, settingsPath); return root },
      saveLastLogDirectory: (...args) => saved.push(args),
    },
  })
  fs.writeFileSync(chosenPath, 'sample log')
  assert.deepEqual(await handles.get('open-file')(), {
    path: chosenPath, content: 'sample log', name: 'test.log',
  })
  assert.equal(options.defaultPath, root)
  assert.deepEqual(saved, [[settingsPath, chosenPath]])
  result = { canceled: true, filePaths: [] }
  assert.equal(await handles.get('open-file')(), null)
  assert.equal(saved.length, 1)
  result = { canceled: false, filePaths: [path.join(root, 'missing.log')] }
  await assert.rejects(handles.get('open-file')(), /Failed to read file/)
  assert.equal(saved.length, 1)
})
