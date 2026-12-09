import assert from 'node:assert/strict';
import { readdir, readFile, writeFile } from 'node:fs/promises';
const files = [];
async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (['node_modules', '.state', '.wrangler', '.git'].includes(entry.name) || entry.name === 'config.local.json') continue;
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) await walk(path);
    else if (/\.(?:[cm]?[jt]s|cts|jsonc?|jsonl|md|ps1|html|css|sql|csv|log)$/.test(entry.name)) files.push(path);
  }
}
await walk('../..');
const findings = [];
for (const path of files) {
  const data = await readFile(path);
  const text = data[0] === 0xff && data[1] === 0xfe ? data.toString('utf16le') : data.toString('utf8');
  const patterns = [/AIza[0-9A-Za-z_-]{35}/, /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, /(?:ghp|github_pat)_[0-9A-Za-z_]{30,}/];
  if (patterns.some(pattern => pattern.test(text))) findings.push({ path, reason: 'credential-shaped content (value redacted)' });
}
const source = await readFile('src/electron.cts', 'utf8');
assert.ok(source.includes('nodeIntegration: false') && source.includes('sandbox: true') && source.includes('webSecurity: true'));
const wrangler = await readFile('wrangler.jsonc', 'utf8');
assert.equal(JSON.parse(wrangler).workers_dev, false);
const packageJson = JSON.parse(await readFile('package.json', 'utf8'));
assert.ok(!Object.keys(packageJson.scripts).some(key => /deploy|publish/.test(key)));
const result = { atUTC: new Date().toISOString(), scope: 'Repository text, generated bundles and evidence; binary assets, dependencies, local secret/config and runtime storage excluded; heuristic scan only', scannedFiles: files.length, findings, status: findings.length ? 'FAIL' : 'PASS', productionSecurityAcceptance: 'NOT TESTED' };
await writeFile('evidence/security-results.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
assert.equal(findings.length, 0);
