const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { registerAuthHandlers } = require('./routes/auth');
const { registerEmployeeHandlers } = require('./routes/employee');
const { registerDataHandlers } = require('./routes/data');

function loadWithRetry(win, url, retries = 5, delay = 2000) {
  console.log(`Attempting to load URL: ${url} (Retries left: ${retries})`);
  win.loadURL(url).catch(err => {
    console.error(`Failed to load URL: ${err}`);
    if (retries > 0) {
      console.log(`Retrying in ${delay}ms...`);
      setTimeout(() => loadWithRetry(win, url, retries - 1, delay * 2), delay);
    } else {
      console.error('All retries failed, loading fallback file...');
      win.loadFile(path.join(__dirname, '../frontend/public/index.html')).catch(fileErr => {
        console.error('Failed to load fallback file:', fileErr);
      });
    }
  });
}

function createWindow() {
  console.log('Creating Electron window...');
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      enableRemoteModule: false,
      nodeIntegration: false
    }
  });

  win.setMenu(null);

  const url = 'http://127.0.0.1:3000';
  loadWithRetry(win, url);

  win.on('ready-to-show', () => {
    console.log('Window is ready to show');
    win.show();
  });

  win.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.error(`Failed to load ${validatedURL}: ${errorCode} - ${errorDescription}`);
  });
}

app.whenReady().then(() => {
  console.log('App is ready, creating window...');
  registerAuthHandlers();
  registerEmployeeHandlers();
  registerDataHandlers();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      console.log('No windows exist, creating new one...');
      createWindow();
    }
  });
}).catch(err => {
  console.error('App failed to start:', err);
});

app.on('window-all-closed', () => {
  console.log('All windows closed, quitting app...');
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('ping', async () => {
  return { id: uuidv4(), message: 'Pong from main process!' };
});