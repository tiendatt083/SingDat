import { app, BrowserWindow, session } from 'electron';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const profileDirectory = join(__dirname, '..', '.state', 'electron-profile');
mkdirSync(profileDirectory, { recursive: true });
app.setPath('userData', profileDirectory);
const configText = readFileSync(join(__dirname, 'config.js'), 'utf8');
const config = JSON.parse(configText.slice(configText.indexOf('=') + 1).trim().replace(/;$/, '')) as { trustedHostedOrigin: string | null };
const hosted = process.argv.includes('--hosted');
if (hosted && (!config.trustedHostedOrigin || !/^https:\/\//.test(config.trustedHostedOrigin))) throw new Error('Trusted hosted HTTPS origin must be configured first');
app.whenReady().then(async () => {
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  const window = new BrowserWindow({
    width: 1280, height: 900, show: process.env.M0_AUTOMATION !== '1',
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true, allowRunningInsecureContent: false }
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.webContents.on('will-attach-webview', event => event.preventDefault());
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', event => event.preventDefault());
  });
  // No preload or IPC bridge, no header spoofing, no TLS exception handlers.
  if (hosted) await window.loadURL(config.trustedHostedOrigin! + '/');
  else await window.loadFile(join(__dirname, 'index.html'));
}).catch(() => { console.error('M0 Electron surface failed to load'); app.exit(1); });
app.on('window-all-closed', () => app.quit());
