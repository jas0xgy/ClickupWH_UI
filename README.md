# ClickupWH_UI - Log Viewer Application

A modern desktop application for viewing, searching, and filtering JSON log files. Built with React, Electron, and TypeScript.

## Features

- 📂 **File Loading**: Open log files from your desktop or drag-and-drop to load
- 🔍 **Search & Filter**: Real-time search across all log entries
- 🏷️ **Log Level Filtering**: Filter by INFO, DEBUG, ERROR, WARN, AUDIT levels
- 📅 **Date Range Filtering**: Filter logs by specific time periods
- 👁️ **Detailed View**: Expand entries to view associated JSON data
- 🎨 **Color-Coded Levels**: Visual distinction between log levels
- ☁️ **Cloud Support**: Future support for cloud-based log files
- **Server Health**: A top-right circle monitors `http://localhost:3000/health` on startup and every 15 minutes while the desktop app is running, including when minimized. Green means HTTP 2xx; red means another status, a connection error, or a 10-second timeout. During checks it alternates yellow/green every 250 ms for at least 5 seconds, continuing until the request finishes. Hover or focus the circle for status and the last-check time.

## Tech Stack

- **Frontend**: React 19 with TypeScript
- **Desktop**: Electron for cross-platform desktop app
- **Build Tool**: Vite for fast development and production builds
- **Styling**: CSS3 with modern design patterns

## Project Structure

```
src/
├── main/           # Electron main process
│   ├── main.ts     # Main process entry point
│   └── preload.ts  # Context bridge for secure IPC
├── renderer/       # React application
│   ├── App.tsx     # Root component
│   ├── components/ # React components
│   ├── main.tsx    # Renderer entry point
│   └── index.html  # HTML template
└── shared/         # Shared types and utilities
    ├── types.ts    # TypeScript interfaces
    └── logParser.ts # Log parsing logic
```

## Getting Started

### Prerequisites
- Node.js 16+ and npm

### Installation

```bash
npm install
```

### Development

Outside VS Code, double-click `start-dev.bat` in the project folder. It starts its own Vite server, rebuilds Electron, and opens the app. If port 5173 is busy, it automatically selects an available port and connects Electron to that server. Leave the launcher window open; closing the app stops its launcher-owned server.

From a terminal, use `start-dev.bat --restart` to stop this project's existing development processes and launch a fresh instance, or `start-dev.bat --kill` to stop them without restarting. Other projects' servers are left alone.

```bash
# Run the Vite dev server
npm run dev

# In another terminal, start the Electron app
npm run dev:electron
```

When starting the two processes manually, `npm run dev:electron` defaults to `http://localhost:5173`. If Vite selects another port, set `VITE_DEV_SERVER_URL` to the URL printed by Vite before starting Electron. The batch launcher handles this automatically.

### Building

```bash
# Build the production bundle
npm run build

# Start the built app
npm start
```

## Usage

1. **Open Log File**: Click "Open Log File" button or drag-and-drop a log file into the app
2. **Search**: Use the search bar to find specific entries across all fields
3. **Filter by Level**: Check/uncheck log levels in the filter panel
4. **Date Range**: Set start and end dates to narrow down results
5. **Expand Entries**: Click on any log entry to view detailed JSON data

Use **File > Open Log File** (or **Ctrl+O**) to load a different file; its contents replace the currently displayed logs and events. The header shows `Log Viewer: <filename>` on the left. Canceling the picker leaves the current file unchanged.

### Datetime convention

Log/event timestamps and health-check timestamps use ISO 8601 UTC with a `Z` suffix (Zulu). Both log and event date filters interpret entered dates and times as UTC, not local time. The header displays the current **Zulu (UTC)** and **Local** datetime together in the same date/time format, updating every second; both include timezone offsets, and local time is for display only.

This viewer does not generate log filenames or rotate server logs, and it leaves source files unchanged. UTC-based filenames and rotation boundaries must be configured in the server that writes the logs. An existing locally dated log file may therefore still contain entries spanning two UTC calendar dates.

## Log File Format

The app expects log files in the following format:

```
[2026-11-18T21:55:16.981Z] INFO: Your message here
[2026-11-18T21:56:02.165Z] DEBUG: Processing webhook event: {...JSON data...}
[2026-11-18T21:57:08.402Z] ERROR: Error message
```

## Future Enhancements

- Cloud file support (Azure, AWS, GCP)
- Export filtered logs (CSV, JSON)
- Advanced filtering with regex
- Log streaming
- Custom themes
- Keyboard shortcuts
- Bookmarking entries

## License

ISC
