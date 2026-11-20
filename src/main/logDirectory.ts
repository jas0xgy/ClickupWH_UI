import fs from 'fs'
import path from 'path'

export function readLastLogDirectory(settingsPath: string): string | undefined {
  try {
    const settings: unknown = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'))
    if (
      typeof settings !== 'object' || settings === null ||
      !('lastLogDirectory' in settings) ||
      typeof settings.lastLogDirectory !== 'string' ||
      !path.isAbsolute(settings.lastLogDirectory)
    ) {
      throw new Error('Invalid saved log directory')
    }

    if (!fs.statSync(settings.lastLogDirectory).isDirectory()) {
      throw new Error('Saved log directory is not a directory')
    }
    return settings.lastLogDirectory
  } catch (error) {
    if (
      error instanceof Error && 'code' in error && error.code === 'ENOENT' &&
      !fs.existsSync(settingsPath)
    ) {
      return undefined
    }
    console.error('Unable to restore the last log directory:', error)
    return undefined
  }
}

export function saveLastLogDirectory(settingsPath: string, filePath: string): void {
  try {
    fs.mkdirSync(path.dirname(settingsPath), { recursive: true })
    fs.writeFileSync(settingsPath, JSON.stringify({
      lastLogDirectory: path.dirname(filePath),
    }), 'utf-8')
  } catch (error) {
    console.error('Unable to save the last log directory:', error)
  }
}
