import { LogEntry, ParsedLog } from './types'

export function parseLogFile(content: string): ParsedLog {
  const lines = content.split('\n').filter(line => line.trim())
  const entries: LogEntry[] = []

  for (const line of lines) {
    const entry = parseLine(line)
    if (entry) {
      entries.push(entry)
    }
  }

  return {
    entries,
    total: entries.length,
  }
}

function parseLine(line: string): LogEntry | null {
  // Match format: [2026-11-18T21:55:16.981Z] LEVEL: message
  const regex = /^\[(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)\]\s+(\w+):\s+(.+)$/
  const match = line.match(regex)

  if (!match) {
    return null
  }

  const [, timestamp, level, messageAndData] = match
  let message = messageAndData
  let data: Record<string, unknown> | undefined

  // Try to extract JSON data if present
  try {
    const jsonMatch = messageAndData.match(/^(.+?)(?:\s*({.+}))?\s*$/)
    if (jsonMatch && jsonMatch[2]) {
      message = jsonMatch[1].trim()
      data = JSON.parse(jsonMatch[2])
    }
  } catch (e) {
    // If JSON parsing fails, treat entire string as message
  }

  return {
    timestamp: new Date(timestamp),
    level: level as LogEntry['level'],
    message,
    data,
    raw: line,
  }
}

export function filterLogs(entries: LogEntry[], criteria: {
  searchText?: string
  levels?: string[]
  startDate?: Date
  endDate?: Date
}): LogEntry[] {
  return entries.filter(entry => {
    if (criteria.searchText) {
      const search = criteria.searchText.toLowerCase()
      const matchesSearch =
        entry.message.toLowerCase().includes(search) ||
        entry.raw.toLowerCase().includes(search) ||
        JSON.stringify(entry.data).toLowerCase().includes(search)
      if (!matchesSearch) return false
    }

    if (criteria.levels && criteria.levels.length > 0) {
      if (!criteria.levels.includes(entry.level)) return false
    }

    if (criteria.startDate && entry.timestamp < criteria.startDate) {
      return false
    }

    if (criteria.endDate && entry.timestamp > criteria.endDate) {
      return false
    }

    return true
  })
}
