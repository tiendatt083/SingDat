import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const files = [];
async function walk(path) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    if (['node_modules', '.git', '.wrangler', '.state', 'dist', 'evidence'].includes(entry.name) || entry.name === 'config.local.json') continue;
    const next = `${path}/${entry.name}`;
    if (entry.isDirectory()) await walk(next);
    else { const data = await readFile(next); files.push({ path: next.replace('../../', ''), bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') }); }
  }
}
await walk('../..');
let os;
try { os = JSON.parse(execFileSync('powershell', ['-NoProfile', '-Command', 'Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,OSArchitecture | ConvertTo-Json'], { encoding: 'utf8', windowsHide: true })); } catch { os = { platform: process.platform }; }
const metadata = { atUTC: new Date().toISOString(), clientDate: '2026-12-08', clientTimezone: 'Asia/Saigon', node: process.version, nodeLTS: process.release.lts, architecture: process.arch, os, gitSHA: null, gitReason: 'Spec pack has no .git directory; file SHA256 manifest supplied', files };
await writeFile('evidence/inventory.json', JSON.stringify(metadata, null, 2));
console.log(JSON.stringify({ ...metadata, files: `${files.length} files hashed in evidence/inventory.json` }, null, 2));
