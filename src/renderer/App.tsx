import { useState, useEffect, useMemo } from 'react'
import { parseLogFile, filterLogs } from '@shared/logParser'
import { LogEntry } from '@shared/types'
import SearchBar from './components/SearchBar'
import FilterPanel from './components/FilterPanel'
import LogViewer from './components/LogViewer'
import EventsViewer from './components/EventsViewer'
import FileUploadArea from './components/FileUploadArea'
import Tabs from './components/Tabs'
import HealthMonitor from './components/HealthMonitor'
import CurrentTime from './components/CurrentTime'
import './App.css'

function App() {
  const [logEntries, setLogEntries] = useState<LogEntry[]>([])
  const [filteredEntries, setFilteredEntries] = useState<LogEntry[]>([])
  const [searchText, setSearchText] = useState('')
  const [selectedLevels, setSelectedLevels] = useState<string[]>(['INFO', 'DEBUG', 'ERROR', 'WARN', 'AUDIT'])
  const [dateRange, setDateRange] = useState<{ start?: Date; end?: Date }>({})
  const [fileName, setFileName] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('logs')

  // Parse log file and extract events
  const { events } = useMemo(() => {
    const parsed = parseLogFile(logEntries.map(e => e.raw).join('\n'))
    return { events: parsed.events }
  }, [logEntries])

  // Listen for menu file open event
  useEffect(() => {
    const unsubscribe = window.electronAPI?.onMenuOpenFile?.(handleOpenFileClick)
    return () => unsubscribe?.()
  }, [])

  const handleFileLoad = (content: string, name: string) => {
    setLoading(true)
    try {
      const parsed = parseLogFile(content)
      setLogEntries(parsed.entries)
      setFileName(name)
      setSearchText('')
      setSelectedLevels(['INFO', 'DEBUG', 'ERROR', 'WARN', 'AUDIT'])
      setDateRange({})
    } finally {
      setLoading(false)
    }
  }

  const handleOpenFileClick = async () => {
    try {
      const file = await window.electronAPI?.openFile?.()
      if (file) {
        handleFileLoad(file.content, file.name)
      }
    } catch (error) {
      console.error('Failed to open file:', error)
    }
  }

  // Update filtered entries when search or filters change
  useEffect(() => {
    const filtered = filterLogs(logEntries, {
      searchText,
      levels: selectedLevels.length > 0 ? selectedLevels : undefined,
      startDate: dateRange.start,
      endDate: dateRange.end,
    })
    setFilteredEntries(filtered)
  }, [logEntries, searchText, selectedLevels, dateRange])

  const availableLevels = useMemo(() => {
    const levels = new Set(logEntries.map(e => e.level))
    return Array.from(levels).sort()
  }, [logEntries])

  const tabs = [
    { id: 'logs', label: 'Logs' },
    { id: 'events', label: `Events (${events.length})` },
  ]

  return (
    <div className="app">
      <header className="app-header">
        <h1>Log Viewer</h1>
        <div className="header-status">
          {fileName && <span className="file-name">{fileName}</span>}
          <CurrentTime />
          <HealthMonitor />
        </div>
      </header>

      {logEntries.length === 0 ? (
        <FileUploadArea onFileLoad={handleFileLoad} onOpenClick={handleOpenFileClick} />
      ) : (
        <div className="app-content">
          <Tabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />

          {activeTab === 'logs' ? (
            <>
              <aside className="sidebar">
                <SearchBar value={searchText} onChange={setSearchText} />
                <FilterPanel
                  levels={availableLevels}
                  selectedLevels={selectedLevels}
                  onLevelsChange={setSelectedLevels}
                  dateRange={dateRange}
                  onDateRangeChange={setDateRange}
                />
              </aside>

              <main className="main-content">
                <div className="results-info">
                  Showing {filteredEntries.length} of {logEntries.length} entries
                </div>
                <LogViewer entries={filteredEntries} loading={loading} />
              </main>
            </>
          ) : (
            <main className="main-content">
              <EventsViewer events={events} loading={loading} />
            </main>
          )}
        </div>
      )}
    </div>
  )
}

export default App
