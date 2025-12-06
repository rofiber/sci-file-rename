const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const { PythonShell } = require('python-shell');

let mainWindow;
let pythonProcess = null;

function getPythonPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'python_backend', 'file_renamer.py');
  }
  return path.join(__dirname, '..', 'python_backend', 'file_renamer.py');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile('index.html');

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

async function callPython(command, params) {
  return new Promise((resolve, reject) => {
    const options = {
      mode: 'json',
      pythonPath: 'python3',
      scriptPath: path.dirname(getPythonPath()),
      args: []
    };

    const pyshell = new PythonShell(path.basename(getPythonPath()), options);
    
    pyshell.send({ command, params });
    
    pyshell.on('message', (message) => {
      resolve(message);
      pyshell.end();
    });

    pyshell.on('error', (err) => {
      reject(err);
    });

    pyshell.on('pythonError', (err) => {
      reject(err);
    });
  });
}

ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  
  if (result.canceled) {
    return { success: false, canceled: true };
  }
  
  return { success: true, path: result.filePaths[0] };
});

ipcMain.handle('select-csv', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'CSV Files', extensions: ['csv'] }
    ]
  });
  
  if (result.canceled) {
    return { success: false, canceled: true };
  }
  
  return { success: true, path: result.filePaths[0] };
});

ipcMain.handle('get-extensions', async (event, folderPath) => {
  try {
    const result = await callPython('get_extensions', { folder_path: folderPath });
    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-files', async (event, folderPath, extension) => {
  try {
    const result = await callPython('get_files', { folder_path: folderPath, extension });
    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('parse-csv', async (event, csvPath) => {
  try {
    const result = await callPython('parse_csv', { csv_path: csvPath });
    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('validate', async (event, folderPath, extension, csvPath) => {
  try {
    const result = await callPython('validate', {
      folder_path: folderPath,
      extension,
      csv_path: csvPath
    });
    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('rename-files', async (event, folderPath, extension, csvPath, newExtension) => {
  try {
    const result = await callPython('rename', {
      folder_path: folderPath,
      extension,
      csv_path: csvPath,
      new_extension: newExtension
    });
    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});
