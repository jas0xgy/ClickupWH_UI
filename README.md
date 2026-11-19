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

```bash
# Run the Vite dev server
npm run dev

# In another terminal, start the Electron app
npm run dev:electron
```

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
