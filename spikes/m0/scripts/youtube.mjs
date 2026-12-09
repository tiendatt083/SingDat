import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { startRuntime, base } from './runtime.mjs';
const runtime = await startRuntime('wrangler-youtube');
let browser;
const evidence = { atUTC: new Date().toISOString(), id: 'M0-PLAYER-WEB-01', status: 'BLOCKED', videoSource: 'Official YouTube IFrame API documentation sample M7lc1UVf-VE; owner allowed M0 playback test', surface: 'local HTTP Chrome; not hosted HTTPS, TV or installed Electron', requests: [], failures: [], actualSoundVerified: false, naturalEndedVerified: false };
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('request', request => {
    const url = new URL(request.url());
    if (!/youtube\.com$|ytimg\.com$|googlevideo\.com$/.test(url.hostname)) return;
    const referer = request.headers().referer;
    let refererOrigin = null;
    try { refererOrigin = new URL(referer).origin; } catch {}
    evidence.requests.push({ host: url.hostname, kind: url.pathname === '/iframe_api' ? 'iframe_api' : url.pathname.startsWith('/embed/') ? 'embed' : 'provider-resource', refererOrigin });
  });
  page.on('requestfailed', request => {
    evidence.failures.push({ host: new URL(request.url()).hostname, error: request.failure()?.errorText });
  });
  await page.goto(base);
  await page.locator('#load:not(:disabled)').waitFor({ timeout: 10000 });
  await page.locator('#load').click();
  try {
    await page.waitForFunction(() => /"ready"|iframe-api-network-error|player-error/.test(document.querySelector('#log').textContent), null, { timeout: 30000 });
  } catch { evidence.timeout = 'No player ready/error within 30 seconds'; }
  const log = await page.locator('#log').textContent();
  if (log.includes('"ready"')) {
    await page.locator('#play').click();
    try { await page.waitForFunction(() => /"name":"playing"|"blocked"|player-error/.test(document.querySelector('#log').textContent), null, { timeout: 20000 }); }
    catch { evidence.timeout = 'No observed playing/blocked/error within 20 seconds after gesture'; }
    evidence.observedPlaying = (await page.locator('#log').textContent()).includes('"name":"playing"');
    if (evidence.observedPlaying) await page.locator('#pause').click();
  }
  evidence.events = (await page.locator('#log').textContent()).split('\n').filter(Boolean).map(line => JSON.parse(line));
  evidence.reason = evidence.failures.length ? 'Real provider network failure; no event simulated' : 'Browser-only observations; sound, natural ended, hosted and native identity still require manual test';
  await page.screenshot({ path: 'evidence/m0-youtube-attempt.png', fullPage: true });
  console.log(JSON.stringify(evidence, null, 2));
  process.exitCode = 2;
} catch (error) { evidence.reason = error.message; console.error(error.message); process.exitCode = 1; }
finally { await browser?.close(); await runtime.stop(); await writeFile('evidence/youtube-results.json', JSON.stringify(evidence, null, 2)); }
