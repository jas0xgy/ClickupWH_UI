import React, { useState, useEffect, useMemo } from 'react'
import { parseLogFile, filterLogs } from '@shared/logParser'
import { LogEntry } from '@shared/types'
import SearchBar from './components/SearchBar'
import FilterPanel from './components/FilterPanel'
import LogViewer from './components/LogViewer'
import FileUploadArea from './components/FileUploadArea'
import './App.css'

function App() {
  const [logEntries, setLogEntries] = useState<LogEntry[]>([])
  const [filteredEntries, setFilteredEntries] = useState<LogEntry[]>([])
  const [searchText, setSearchText] = useState('')
  const [selectedLevels, setSelectedLevels] = useState<string[]>(['INFO', 'DEBUG', 'ERROR', 'WARN', 'AUDIT'])
  const [dateRange, setDateRange] = useState<{ start?: Date; end?: Date }>({})
  const [fileName, setFileName] = useState<string>('')
  const [loading, setLoading] = useState(false)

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

  return (
    <div className="app">
      <header className="app-header">
        <h1>Log Viewer</h1>
        {fileName && <span className="file-name">{fileName}</span>}
      </header>

      {logEntries.length === 0 ? (
        <FileUploadArea onFileLoad={handleFileLoad} onOpenClick={handleOpenFileClick} />
      ) : (
        <div className="app-content">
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
        </div>
      )}
    </div>
  )
}

export default App
