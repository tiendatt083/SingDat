import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { build } from 'esbuild';
await mkdir('dist', { recursive: true });
await mkdir('generated', { recursive: true });
const sql = await readFile('../../contracts/schema-reference.sql', 'utf8');
const sections = sql.split(/-- (?:DIRECTORY DO|ROOM DO \(one instance per room\)|SEARCH QUOTA DO \(single per Google project\))\r?\n/).slice(1);
if (sections.length !== 3) throw new Error('Reference schema boundaries changed; review required');
// workerd rejects comment-only trailing statements. Preserve source separately,
// remove whole-line SQL comments from the generated executable fixture only.
for (let i = 0; i < sections.length; i++) await writeFile(`generated/${['directory','room','search'][i]}.sql`, sections[i].replace(/^--[^\r\n]*$/gm, '').trim());
for (const name of ['index.html', 'style.css']) await copyFile(`public/${name}`, `dist/${name}`);
let config;
try { config = JSON.parse(await readFile(process.argv.includes('--empty-config') ? 'config.example.json' : 'config.local.json', 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; config = JSON.parse(await readFile('config.example.json', 'utf8')); }
const allowed = ['videoId', 'ownerApproved', 'registeredAppId', 'trustedHostedOrigin', 'note'];
if (Object.keys(config).some(key => !allowed.includes(key))) throw new Error('Unexpected configuration fields; public M0 config must never contain secrets');
if (typeof config.ownerApproved !== 'boolean') throw new Error('ownerApproved must be boolean');
if (config.registeredAppId !== null && (typeof config.registeredAppId !== 'string' || !/^[A-Za-z0-9._-]{1,256}$/.test(config.registeredAppId))) throw new Error('Invalid registered app ID');
if (config.videoId !== null && (!/^[A-Za-z0-9_-]{11}$/.test(config.videoId) || config.ownerApproved !== true)) throw new Error('Video requires valid ID and explicit owner approval');
if (config.trustedHostedOrigin !== null) {
  const url = new URL(config.trustedHostedOrigin);
  if (url.protocol !== 'https:' || url.origin !== config.trustedHostedOrigin || url.username || url.password) throw new Error('Expected exact trusted HTTPS origin');
}
const publicConfig = { videoId: config.videoId, ownerApproved: config.ownerApproved, registeredAppId: config.registeredAppId, trustedHostedOrigin: config.trustedHostedOrigin };
await writeFile('dist/config.js', `window.M0_CONFIG = ${JSON.stringify(publicConfig).replace(/</g, '\\u003c')};\n`);
await build({ entryPoints: ['src/player.ts'], outfile: 'dist/player.js', bundle: true, target: 'chrome69', format: 'iife', sourcemap: false });
await build({ entryPoints: ['src/electron.cts'], outfile: 'dist/electron.cjs', bundle: true, platform: 'node', target: 'node22', format: 'cjs', external: ['electron'] });
console.log('M0 assets built for Chrome69 syntax baseline (Samsung 2020/Tizen 5.5 documentation); actual TV firmware/runtime NOT TESTED. SQL derived from reference, 3 separate DOs.');
