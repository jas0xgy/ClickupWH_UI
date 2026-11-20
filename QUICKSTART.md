# Quick Start Guide - ClickupWH_UI

## 🚀 Getting Started (5 minutes)

### 1. Installation
```bash
cd C:\Users\g8r34\Desktop\ClickupWH_UI
npm install
```

### 2. Development Mode
Double-click `start-dev.bat` in the project folder, or run:

```bat
start-dev.bat
```

This starts the Vite dev server, compiles Electron, and opens the app in one terminal.
Keep that terminal open while using the app. Closing the app also stops the server
started by the launcher.

By default, the launcher does not kill existing processes. Use these options
from a terminal in the project folder:

```bat
start-dev.bat --help
start-dev.bat --kill
start-dev.bat --restart
```

`--kill` stops this project's launcher, Vite server, Electron app, and their child
processes without starting anything. `--restart` stops them, rebuilds Electron,
and launches the updated app. Unsaved app state is lost when processes are stopped.
The cleanup identifies this project by its full script and Electron executable
paths; it does not kill all Node/Electron processes or whatever owns port 5173.

If port 5173 is occupied by something unrelated, startup reports an error; close
that process separately. Electron allows only one app instance and focuses the
existing window if another instance is launched. The kill/restart options require
Windows PowerShell and the same permissions as the processes being stopped.

Alternatively, open two terminals:

**Terminal 1** - Start Vite dev server:
```bash
npm run dev
```

**Terminal 2** - Start Electron app:
```bash
npm run dev:electron
```

This compiles the Electron main and preload processes and connects the app to the Vite server on port 5173.

You should see the app launch with a file upload screen.

### 3. Test with Sample Log
1. Click "Open Log File" button in the app
2. Navigate to `C:\Users\g8r34\Desktop\sample.log`
3. The app will load and display ~18 log entries
4. Try searching, filtering by level, or adjusting the date range

Logs and events appear newest-first, regardless of their order in the file.
After successfully browsing to a log file, the app remembers its directory for
the next Open Log File dialog, including after a restart. It does not automatically
reopen the previous file. A missing or invalid saved directory falls back to the
system file-picker location and is reported in the Electron terminal.

## 🎯 Features to Try

### Search
- Type "webhook" in the search box → Filters to 3 entries
- Type "ERROR" → Filters to 1 entry
- Type any timestamp → Finds matching entries

### Filter by Log Level
- Uncheck "INFO" → Shows only DEBUG, WARN, ERROR, AUDIT
- Uncheck all except "ERROR" → Shows only 1 entry
- Check all again → Back to full list

### Filter by Date Range
- Click "Start date" field
- Select `2026-11-18 at 21:56:00`
- Click "End date" field  
- Select `2026-11-18 at 21:57:30`
- Shows 4 entries in that range

### View Details
- Click any log entry to expand
- If it has JSON data (📋 icon), you'll see formatted JSON
- Click again to collapse

## 📁 Project Files Overview

### Core Files
- **src/renderer/App.tsx** - Main React app component
- **src/main/main.ts** - Electron main process
- **src/shared/logParser.ts** - Log parsing logic

### UI Components
- **SearchBar.tsx** - Search input
- **FilterPanel.tsx** - Log level and date filters
- **LogViewer.tsx** - Main log display
- **FileUploadArea.tsx** - Initial file upload screen

### Configuration
- **vite.config.ts** - Vite build configuration
- **tsconfig.json** - TypeScript configuration
- **package.json** - Dependencies and scripts

## 🏗️ Building for Production

```bash
npm run build
npm start
```

This creates optimized bundles in the `dist/` folder.

## 🐛 Troubleshooting

### App won't start
- Make sure Node.js v16+ is installed: `node --version`
- Delete `node_modules/` and run `npm install` again
- Clear Electron cache: Delete `%APPDATA%\Electron`

### File dialog not appearing
- Start with `start-dev.bat`, or run both `dev` and `dev:electron` in separate terminals
- Check if Windows Defender is blocking file dialog

### Parsing issues
- Ensure log file follows the format: `[ISO-TIMESTAMP] LEVEL: message`
- Check the browser console (F12) for error messages

## 📚 Next Steps

1. **Build & Test** ✅ Current phase
2. **Export Logs** - Save filtered results to CSV/JSON
3. **Cloud Support** - Load files from Azure/AWS
4. **Advanced Search** - Regex patterns
5. **Performance** - Handle large log files (1GB+)

## 🔗 Links

- **GitHub**: https://github.com/jas0xgy/ClickupWH_UI
- **Main Docs**: [README.md](./README.md)
- **Architecture**: [ARCHITECTURE.md](./ARCHITECTURE.md)
- **Full Setup Info**: [SETUP.md](./SETUP.md)

## 📝 Notes

- Sample log: `C:\Users\g8r34\Desktop\sample.log`
- Log format: Text-based with ISO timestamps and JSON events
- UI is responsive and works at different window sizes
- All TypeScript - full type safety
- Uses Electron IPC for secure file operations

---

**Happy logging!** 🎉

Questions? Check the [Architecture docs](./ARCHITECTURE.md) or [README](./README.md).
