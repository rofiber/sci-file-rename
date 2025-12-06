# Sci File Rename

A cross-platform batch file renaming tool built with Python and Electron, supporting Windows, macOS, and Ubuntu/Linux.

## Features

- Select a folder containing files to rename
- Filter files by extension type
- Sort files by modification time (chronological order)
- Import new file names from CSV file
- Validate file count matches CSV entry count
- Detect and warn about duplicate names in CSV
- Preview rename operations before execution
- Batch rename files with new extension support

## Project Structure

```
sci-file-rename/
├── electron_app/          # Electron frontend
│   ├── main.js           # Main Electron process
│   ├── preload.js        # Preload script for IPC
│   ├── index.html        # UI layout
│   ├── renderer.js       # UI logic
│   └── package.json      # Node.js dependencies
└── python_backend/        # Python backend
    └── file_renamer.py   # File operations logic
```

## Prerequisites

- Node.js (v16 or higher)
- Python 3.6 or higher
- npm or yarn

## Installation

1. Clone the repository:
```bash
git clone https://github.com/rofiber/sci-file-rename.git
cd sci-file-rename
```

2. Install Electron dependencies:
```bash
cd electron_app
npm install
```

## Usage

1. Start the application:
```bash
cd electron_app
npm start
```

2. Follow the steps in the application:
   - **Step 1**: Click "Select Folder" to choose the folder containing files to rename
   - **Step 2**: Select the file type (extension) from the dropdown
   - **Step 3**: Click "Select CSV File" to choose a CSV file with new names (one name per line, without extension)
   - **Step 4**: Enter the new file extension and click "Validate" to check the operation
   - **Step 5**: Click "Start Renaming" to execute the rename operation

## CSV File Format

The CSV file should contain one file name per line (without extension):

```csv
new_name_1
new_name_2
new_name_3
```

The names will be applied to files in chronological order (by modification time).

## Building for Distribution

Build for all platforms:
```bash
npm run build
```

Build for specific platform:
```bash
npm run build:win    # Windows
npm run build:mac    # macOS
npm run build:linux  # Linux
```

## License

MIT
