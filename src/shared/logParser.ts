import { LogEntry, ParsedLog, ParsedEvent } from './types'

export function parseLogFile(content: string): ParsedLog {
  const lines = content.split('\n').filter(line => line.trim())
  const entries: LogEntry[] = []
  const events: ParsedEvent[] = []

  for (const line of lines) {
    const entry = parseLine(line)
    if (entry) {
      entries.push(entry)
      // Extract event if it's an AUDIT entry with event data
      if (entry.level === 'AUDIT' && entry.data) {
        const event = extractEvent(entry)
        if (event) {
          events.push(event)
        }
      }
    }
  }

  return {
    entries: entries.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()),
    events: events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()),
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
    // First check if the entire message is JSON
    if (messageAndData.trim().startsWith('{')) {
      try {
        data = JSON.parse(messageAndData.trim())
        message = ''
      } catch (e) {
        // If parsing as JSON fails, try the regex approach
        const jsonMatch = messageAndData.match(/^(.+?)\s*({.+})$/)
        if (jsonMatch && jsonMatch[2]) {
          message = jsonMatch[1].trim()
          data = JSON.parse(jsonMatch[2])
        }
      }
    } else {
      // Message has text before JSON
      const jsonMatch = messageAndData.match(/^(.+?)\s*({.+})$/)
      if (jsonMatch && jsonMatch[2]) {
        message = jsonMatch[1].trim()
        data = JSON.parse(jsonMatch[2])
      }
    }
  } catch (e) {
    // If JSON parsing fails, treat entire string as message
  }

  return {
    timestamp: new Date(timestamp),
    level: level as LogEntry['level'],
    message: message || messageAndData,
    data,
    raw: line,
  }
}

function extractEvent(entry: LogEntry): ParsedEvent | null {
  if (!entry.data || typeof entry.data !== 'object') {
    return null
  }

  const data = entry.data as Record<string, unknown>
  
  // Check if this looks like an event object
  if (data.event || data.taskId || data.webhookId) {
    return {
      timestamp: entry.timestamp,
      event: (data.event as string) || 'unknown',
      taskId: data.taskId as string | undefined,
      webhookId: data.webhookId as string | undefined,
      user: data.user as string | undefined,
      changes: data.changes as unknown[] | undefined,
      raw: entry,
    }
  }

  return null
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
        (entry.data ? JSON.stringify(entry.data).toLowerCase().includes(search) : false)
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

export function filterEvents(events: ParsedEvent[], criteria: {
  searchText?: string
  user?: string
  taskId?: string
  webhookId?: string
  eventType?: string
  startDate?: Date
  endDate?: Date
}): ParsedEvent[] {
  return events.filter(event => {
    if (criteria.searchText) {
      const search = criteria.searchText.toLowerCase()
      const matchesSearch =
        event.event.toLowerCase().includes(search) ||
        (event.user?.toLowerCase().includes(search) ?? false) ||
        (event.taskId?.toLowerCase().includes(search) ?? false) ||
        (event.webhookId?.toLowerCase().includes(search) ?? false)
      if (!matchesSearch) return false
    }

    if (criteria.user && event.user !== criteria.user) {
      return false
    }

    if (criteria.taskId && event.taskId !== criteria.taskId) {
      return false
    }

    if (criteria.webhookId && event.webhookId !== criteria.webhookId) {
      return false
    }

    if (criteria.eventType && event.event !== criteria.eventType) {
      return false
    }

    if (criteria.startDate && event.timestamp < criteria.startDate) {
      return false
    }

    if (criteria.endDate && event.timestamp > criteria.endDate) {
      return false
    }

    return true
  })
}
