# ClickupWH_UI Architecture

## High-Level Flow

```
┌─────────────────────────────────────────────────────────┐
│                   Electron Main Process                 │
│  - File Dialog (open, save)                             │
│  - IPC Event Handlers                                   │
│  - Menu Creation                                        │
└─────────────────────────────────────────────────────────┘
                            ↕ (IPC Bridge)
┌─────────────────────────────────────────────────────────┐
│              Preload Script (Context Bridge)            │
│  - Exposes: openFile(), saveFile()                      │
│  - Bridges main ↔ renderer securely                     │
└─────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────┐
│                  React Application                      │
│                                                         │
│  ┌────────────────────────────────────────────────────┐ │
│  │         App.tsx (State Management)                 │ │
│  │  - logEntries[], filteredEntries[]                 │ │
│  │  - searchText, selectedLevels, dateRange           │ │
│  └────────────────────────────────────────────────────┘ │
│       ↓              ↓                    ↓              │
│  ┌─────────────┐ ┌──────────────┐ ┌──────────────┐    │
│  │  SearchBar  │ │FilterPanel   │ │ FileUploadArea    │
│  │  (input)    │ │ (checkboxes) │ │ (drag/drop)       │
│  └─────────────┘ └──────────────┘ └──────────────┘    │
│       ↓                ↓
│  ┌─────────────────────────┐
│  │   LogViewer Component    │
│  │  - Displays entries      │
│  │  - Expandable details    │
│  │  - Color-coded levels    │
│  └─────────────────────────┘
└─────────────────────────────────────────────────────────┘
            ↓ (uses shared utilities)
┌─────────────────────────────────────────────────────────┐
│            Shared Utilities (src/shared/)               │
│  - logParser.ts: parseLogFile(), filterLogs()          │
│  - types.ts: LogEntry, ParsedLog, FilterCriteria       │
└─────────────────────────────────────────────────────────┘
            ↓ (accesses)
┌─────────────────────────────────────────────────────────┐
│              File System (via Electron)                 │
│  - User's log files (.log, .txt, .json)                │
└─────────────────────────────────────────────────────────┘
```

## Component Hierarchy

```
App
├── FileUploadArea (initial state)
│   └── Drag & Drop / Button for file open
│
└── [After file loaded]
    ├── Header
    │   ├── Title
    │   └── Current Filename
    │
    ├── Sidebar
    │   ├── SearchBar
    │   │   └── input[type="text"]
    │   │
    │   └── FilterPanel
    │       ├── Log Level Filters
    │       │   └── checkboxes (INFO, DEBUG, WARN, ERROR, AUDIT)
    │       │
    │       └── Date Range Filters
    │           ├── input[type="datetime-local"] (start)
    │           └── input[type="datetime-local"] (end)
    │
    └── Main Content
        ├── Results Info
        │   └── "Showing X of Y entries"
        │
        └── LogViewer
            └── LogEntryRow[] (repeating)
                ├── Entry Header (clickable)
                │   ├── Timestamp
                │   ├── Log Level Badge
                │   ├── Message
                │   └── Data Indicator (📋)
                │
                └── Entry Details (expanded)
                    └── JSON Data (pre-formatted)
```

## Data Flow

1. **File Loading**
   ```
   User Action (button click / drag) 
   → FileUploadArea.onOpenClick() 
   → App.handleOpenFileClick() 
   → window.electronAPI.openFile() 
   → Main Process (ipcMain.handle) 
   → Dialog.showOpenDialog() 
   → fs.readFileSync() 
   → Return {path, content, name} 
   → App.handleFileLoad()
   ```

2. **Log Parsing**
   ```
   File Content (string) 
   → parseLogFile() 
   → Split by newlines 
   → parseLine() for each line 
   → Extract: [timestamp] LEVEL: message {JSON?} 
   → Return: LogEntry[] 
   → State Update: setLogEntries()
   ```

3. **Filtering**
   ```
   User Changes Search/Filter 
   → State Update (searchText, selectedLevels, dateRange) 
   → useEffect triggered 
   → filterLogs(entries, criteria) 
   → Return filtered subset 
   → Update UI: setFilteredEntries()
   ```

4. **Display**
   ```
   filteredEntries State 
   → LogViewer Component 
   → Map through entries 
   → LogEntryRow for each 
   → Render with colors/styling 
   → User can expand for details
   ```

## Security Considerations

- **Context Isolation**: Enabled in BrowserWindow.webPreferences
- **Node Integration**: Disabled
- **Preload Script**: Acts as secure bridge between main and renderer
- **IPC**: Only safe methods exposed (file dialog, save dialog)
- **No Eval**: No dynamic code execution

## Performance Optimizations

- Log parsing done synchronously (fine for typical log sizes)
- Filtering uses Array.filter() (efficient for real-time search)
- Expandable entries prevent massive DOM (lazy load details)
- Vite handles code splitting and bundling
- CSS is scoped to components (via import)

---

**Last Updated**: 2026-11-19
**Version**: 1.0.0
