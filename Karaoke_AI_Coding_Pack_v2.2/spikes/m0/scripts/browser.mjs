import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { startRuntime, base } from './runtime.mjs';
const runtime = await startRuntime('wrangler-browser');
const results = [];
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage();
  const youtubeRequests = [];
  page.on('request', request => { if (/youtube|ytimg|googlevideo/.test(new URL(request.url()).hostname)) youtubeRequests.push(request.url()); });
  await page.goto(base);
  await page.waitForFunction(() => document.querySelector('#configuration').textContent.includes('BLOCKED'));
  assert.equal(await page.locator('#load').isDisabled(), true);
  assert.equal(await page.locator('#play').isDisabled(), true);
  assert.equal(youtubeRequests.length, 0);
  results.push({ id: 'M0-UI-01', status: 'PASS', observed: 'Missing approved video blocks player. Zero YouTube requests; no fake player.' });
  await page.locator('#socket').click();
  await page.waitForFunction(() => document.querySelector('#log').textContent.includes('socket-closed'));
  assert.ok((await page.locator('#log').textContent()).includes('m0-fixture'));
  results.push({ id: 'M0-UI-02', status: 'PASS', observed: 'Actual browser same-origin local WS message and close; WSS/TLS not tested.' });
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'export');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'socket');
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#export').click();
  const download = await downloadPromise;
  await download.saveAs('evidence/browser-observations.json');
  results.push({ id: 'M0-UI-03', status: 'PASS', observed: 'Keyboard focus and actual evidence download. Physical remote not tested.' });
  for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(size);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(overflow, false);
    await page.screenshot({ path: `evidence/m0-browser-${size.width}.png`, fullPage: true });
  }
  results.push({ id: 'M0-UI-04', status: 'PASS', observed: 'Actual M0 probe screenshots 390/1280/1920, no horizontal overflow; not product UI acceptance.' });
  await page.evaluate(() => { const script = document.createElement('script'); script.textContent = 'window.__m0UnsafeInline = true'; document.head.appendChild(script); });
  assert.equal(await page.evaluate(() => window.__m0UnsafeInline), undefined);
  results.push({ id: 'M0-SEC-02', status: 'PASS', observed: 'Actual Chromium CSP rejects injected inline script.' });
  console.log(JSON.stringify(results, null, 2));
} catch (error) {
  results.push({ status: 'FAIL', error: error.message }); console.error(error); process.exitCode = 1;
} finally {
  await browser?.close(); await runtime.stop();
  await writeFile('evidence/browser-results.json', JSON.stringify({ atUTC: new Date().toISOString(), results }, null, 2));
}
