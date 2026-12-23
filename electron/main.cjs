// KioskHost · proceso principal de Electron (capítulo 14).
// Sirve el paquete por un protocolo local, aplica permisos mínimos,
// deniega navegación externa y gestiona el modo operador y la recuperación.
const { app, BrowserWindow, protocol, net, ipcMain, dialog, globalShortcut, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const DEV = process.argv.includes('--dev');
const ROOT = path.resolve(__dirname, '..', 'dist');
const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'installation-settings.json');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

let win = null;

function readSettings() {
  try { return JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8')); } catch { return null; }
}

function createWindow() {
  win = new BrowserWindow({
    width: 540, height: 960,
    backgroundColor: '#0D1028',
    kiosk: !DEV,
    fullscreen: !DEV,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: DEV,
      spellcheck: false,
    },
  });

  // Ninguna navegación externa ni ventana emergente.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://evad/')) e.preventDefault(); });

  // Cuelgue del renderer: se recrea sin restaurar datos.
  win.webContents.on('render-process-gone', () => { win.loadURL('app://evad/index.html'); });

  win.loadURL('app://evad/index.html');
}

app.whenReady().then(() => {
  // Protocolo local que rechaza rutas fuera de la raíz del paquete.
  protocol.handle('app', (request) => {
    const url = new URL(request.url);
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const target = path.resolve(ROOT, rel);
    if (url.host !== 'evad' || !target.startsWith(ROOT + path.sep)) {
      return new Response('Not found', { status: 404 });
    }
    return net.fetch(pathToFileURL(target).toString());
  });

  // Content Security Policy limitada al paquete y sin red.
  session.defaultSession.webRequest.onHeadersReceived((details, cb) => {
    cb({ responseHeaders: { ...details.responseHeaders,
      'Content-Security-Policy': ["default-src 'self' app:; script-src 'self' 'unsafe-inline' app:; style-src 'self' 'unsafe-inline' app:; img-src 'self' data: blob: app:; media-src 'self' data: blob: app:; connect-src 'none'"] } });
  });
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));

  ipcMain.handle('host:getBuildInfo', () => ({ app: app.getVersion(), electron: process.versions.electron, host: 'electron' }));
  ipcMain.handle('host:getSettings', () => readSettings());
  ipcMain.handle('host:saveSettings', (_e, settings) => {
    if (typeof settings !== 'object' || settings === null) return false;
    fs.mkdirSync(path.dirname(SETTINGS_FILE()), { recursive: true });
    fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(settings, null, 2));
    return true;
  });
  ipcMain.handle('host:exportSummary', async (_e, text) => {
    if (typeof text !== 'string') return false;
    const res = await dialog.showSaveDialog(win, { defaultPath: 'evad-resumen-local.json' });
    if (res.canceled || !res.filePath) return false;
    fs.writeFileSync(res.filePath, text);
    return true;
  });

  createWindow();

  // Modo operador: atajo gestionado por el host, nunca un gesto en pantalla.
  globalShortcut.register('CommandOrControl+Shift+O', () => win && win.webContents.send('host:operator'));
  globalShortcut.register('CommandOrControl+Shift+Q', () => app.quit());
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
