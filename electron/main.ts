import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#0b0c10',
    title: 'Poker Analyzer',
    icon: path.join(__dirname, '../electron/icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.handle('dialog:openFiles', async () => {
  if (!mainWindow) return [];
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Import Hand History (.txt / .zip)',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Hand History Files (.txt, .zip)', extensions: ['txt', 'zip'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (result.canceled) return [];
  return result.filePaths.map((fp) => {
    const isZip = fp.toLowerCase().endsWith('.zip');
    return {
      name: path.basename(fp),
      path: fp,
      isZip,
      content: isZip ? '' : fs.readFileSync(fp, 'utf-8'),
      base64: isZip ? fs.readFileSync(fp).toString('base64') : undefined,
    };
  });
});

interface LoadedFileItem {
  name: string;
  isZip: boolean;
  content: string;
  base64?: string;
}

function collectFilesRecursively(targetPath: string, out: LoadedFileItem[]) {
  if (!fs.existsSync(targetPath)) return;
  const stat = fs.statSync(targetPath);
  if (stat.isDirectory()) {
    for (const entry of fs.readdirSync(targetPath)) {
      collectFilesRecursively(path.join(targetPath, entry), out);
    }
  } else if (stat.isFile()) {
    const lower = targetPath.toLowerCase();
    if (lower.endsWith('.txt')) {
      out.push({
        name: path.basename(targetPath),
        isZip: false,
        content: fs.readFileSync(targetPath, 'utf-8'),
      });
    } else if (lower.endsWith('.zip')) {
      out.push({
        name: path.basename(targetPath),
        isZip: true,
        content: '',
        base64: fs.readFileSync(targetPath).toString('base64'),
      });
    }
  }
}

ipcMain.handle('fs:readDroppedPaths', async (_event, paths: string[]) => {
  const out: LoadedFileItem[] = [];
  for (const p of paths) {
    if (p) collectFilesRecursively(p, out);
  }
  return out;
});

ipcMain.handle('dialog:openFolder', async () => {
  if (!mainWindow) return [];
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Hand History Folder',
    properties: ['openDirectory'],
  });
  if (result.canceled || result.filePaths.length === 0) return [];
  const out: LoadedFileItem[] = [];
  for (const p of result.filePaths) {
    collectFilesRecursively(p, out);
  }
  return out;
});

const getStoragePath = () => path.join(app.getPath('userData'), 'hands.json');

ipcMain.handle('storage:loadHands', async () => {
  try {
    const sp = getStoragePath();
    if (!fs.existsSync(sp)) return [];
    const raw = fs.readFileSync(sp, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
});

ipcMain.handle('storage:saveHands', async (_event, hands: unknown[]) => {
  try {
    const sp = getStoragePath();
    fs.mkdirSync(path.dirname(sp), { recursive: true });
    fs.writeFileSync(sp, JSON.stringify(hands), 'utf-8');
    return true;
  } catch {
    return false;
  }
});
