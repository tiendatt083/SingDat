import { writeFile } from 'node:fs/promises';
const targets = [
  ['npm-registry','https://registry.npmjs.org/wrangler'],
  ['electron-official-github','https://github.com/electron/electron/releases/download/v45.6.1/SHASUMS256.txt'],
  ['youtube-iframe-api','https://www.youtube.com/iframe_api'],
  ['tizen-official-installer','https://download.tizen.org/sdk/Installer/tizen-studio_6.1/web-ide_Tizen_Studio_6.1_windows-64.exe']
];
const results = await Promise.all(targets.map(async ([name,url]) => {
  try {
    const response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(15000) });
    return { name, host: new URL(url).hostname, status: response.status, tlsVerification: 'default enabled' };
  } catch (error) { return { name, host: new URL(url).hostname, status: 'BLOCKED', cause: error.cause?.code || error.name, tlsVerification: 'default enabled' }; }
}));
const result = { atUTC: new Date().toISOString(), scope: 'Public endpoints only; HEAD only, no account credentials or API search quota', results };
await writeFile('evidence/network.json', JSON.stringify(result,null,2));
console.log(JSON.stringify(result,null,2));
if (results.some(row => row.status === 'BLOCKED' || row.status >= 400)) process.exitCode = 2;
