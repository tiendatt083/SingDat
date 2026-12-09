import assert from 'node:assert/strict';
import { _electron as electron } from '@playwright/test';
import { writeFile, access } from 'node:fs/promises';
const env = { ...process.env, M0_AUTOMATION: '1' };
delete env.ELECTRON_RUN_AS_NODE;
let application;
const results = [];
try {
  try { await access('node_modules/electron/dist/electron.exe'); }
  catch {
    const error = new Error('MISSING_ELECTRON_BINARY: official GitHub download required; TLS must remain enabled');
    error.code = 'M0_ENVIRONMENT_BLOCKED'; throw error;
  }
  application = await electron.launch({ args: ['dist/electron.cjs'], env, timeout: 30000 });
  const window = await application.firstWindow();
  await window.waitForFunction(() => document.querySelector('#configuration').textContent.includes('BLOCKED'));
  const surface = await window.evaluate(() => ({ protocol: location.protocol, origin: location.origin, nodeAvailable: typeof window.require !== 'undefined', loaded: document.querySelector('#configuration').textContent }));
  assert.equal(surface.protocol, 'file:'); assert.equal(surface.nodeAvailable, false);
  const preferences = await application.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0];
    const preferences = window.webContents.getLastWebPreferences();
    return { nodeIntegration: preferences.nodeIntegration, sandbox: preferences.sandbox, contextIsolation: preferences.contextIsolation, webSecurity: preferences.webSecurity, electron: process.versions.electron, chromium: process.versions.chrome };
  });
  assert.equal(preferences.nodeIntegration, false); assert.equal(preferences.sandbox, true);
  assert.equal(preferences.contextIsolation, true); assert.equal(preferences.webSecurity, true);
  assert.equal(await window.locator('#load').isDisabled(), true);
  assert.equal(await window.locator('#socket').isDisabled(), true);
  await window.screenshot({ path: 'evidence/m0-electron-local.png', fullPage: true });
  results.push({ id: 'M0-ELECTRON-01', status: 'PASS', observed: { surface, preferences, installedAppIdentity: false, actualPlaybackVerified: false } });
  console.log(JSON.stringify(results, null, 2));
} catch (error) {
  const blocked = error.code === 'M0_ENVIRONMENT_BLOCKED';
  results.push({ id: 'M0-ELECTRON-01', status: blocked ? 'BLOCKED' : 'FAIL', error: error.message });
  console.error(error.message); process.exitCode = blocked ? 2 : 1;
}
finally { await application?.close(); await writeFile('evidence/electron-results.json', JSON.stringify({ atUTC: new Date().toISOString(), results }, null, 2)); }
