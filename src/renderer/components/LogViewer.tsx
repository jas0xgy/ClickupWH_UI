import React from 'react'
import { LogEntry } from '@shared/types'
import './LogViewer.css'

interface LogViewerProps {
  entries: LogEntry[]
  loading: boolean
}

function LogViewer({ entries, loading }: LogViewerProps) {
  if (loading) {
    return <div className="log-viewer loading">Loading...</div>
  }

  if (entries.length === 0) {
    return <div className="log-viewer empty">No log entries match the current filters</div>
  }

  return (
    <div className="log-viewer">
      <div className="log-entries">
        {entries.map((entry, index) => (
          <LogEntryRow key={index} entry={entry} />
        ))}
      </div>
    </div>
  )
}

function LogEntryRow({ entry }: { entry: LogEntry }) {
  const [expanded, setExpanded] = React.useState(false)

  const getLevelColor = (level: string): string => {
    switch (level) {
      case 'ERROR':
        return 'error'
      case 'WARN':
        return 'warn'
      case 'DEBUG':
        return 'debug'
      case 'AUDIT':
        return 'audit'
      default:
        return 'info'
    }
  }

  return (
    <div className={`log-entry ${getLevelColor(entry.level)} ${expanded ? 'expanded' : ''}`}>
      <div className="log-entry-header" onClick={() => setExpanded(!expanded)}>
        <span className="log-timestamp">{entry.timestamp.toISOString()}</span>
        <span className={`log-level level-${getLevelColor(entry.level)}`}>{entry.level}</span>
        <span className="log-message">{entry.message}</span>
        {entry.data && <span className="has-data">📋</span>}
      </div>

      {expanded && entry.data && (
        <div className="log-entry-details">
          <pre className="log-data">{JSON.stringify(entry.data, null, 2)}</pre>
        </div>
      )}
    </div>
  )
}

export default LogViewer
