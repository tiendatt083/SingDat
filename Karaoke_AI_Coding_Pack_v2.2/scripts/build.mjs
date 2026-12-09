import { build as viteBuild } from 'vite';
import { build as esbuild } from 'esbuild';
import { mkdir, rm, cp, writeFile, lstat } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { verifyMigrations } from './migrations.mjs';

await verifyMigrations();
const tvOnly = process.argv.includes('--tv-only');
if (!tvOnly) {
  const output = resolve('dist');
  if (relative(process.cwd(), output) !== 'dist') throw new Error('Refusing to clean output outside project dist');
  try { if ((await lstat(output)).isSymbolicLink()) throw new Error('Refusing symlink output directory'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  console.log(`Generated output directory: ${output}`);
  await rm(output, { recursive: true, force: true });
}
for (const kind of tvOnly ? ['tv'] : ['web', 'tv', 'desktop']) {
  await viteBuild({ configFile: resolve(`apps/${kind}/vite.config.ts`) });
}
if (!tvOnly) {
  await mkdir('dist/assets', { recursive: true });
  await cp('apps/web/dist', 'dist/assets', { recursive: true });
  await cp('apps/tv/dist', 'dist/assets/tv', { recursive: true });
  await cp('apps/desktop/dist', 'dist/assets/desktop', { recursive: true });
  await cp('apps/desktop/dist', 'dist/desktop/renderer', { recursive: true });
  await cp('apps/desktop/resources/icon.ico','dist/desktop/icon.ico');
  await writeFile('dist/desktop/package.json',JSON.stringify({name:'karaoke-system-v22-desktop',version:'2.2.0',private:true,main:'main.cjs',description:'Independent Windows Karaoke host',author:'Karaoke System contributors'}));
  for (const [entry, file] of [['electron-main', 'main'], ['preload', 'preload']]) await esbuild({ entryPoints: [`apps/desktop/src/${entry}.ts`], outfile: `dist/desktop/${file}.cjs`, bundle: true, platform: 'node', target: 'node22', format: 'cjs', external: ['electron'] });
  const worker = await esbuild({ entryPoints: ['apps/worker/src/index.ts'], outfile: 'dist/worker/index.mjs', bundle: true, format: 'esm', platform: 'browser', target: 'es2022', external: ['cloudflare:workers'], loader: { '.sql': 'text' }, metafile: true });
  await writeFile('dist/worker/build-inputs.json', JSON.stringify(Object.keys(worker.metafile.inputs), null, 2));
  if (Object.keys(worker.metafile.inputs).some(path => path.startsWith('tests/') || path.startsWith('spikes/'))) throw new Error('Test code leaked into Worker build');
}
console.log(tvOnly ? 'TV host assets built (chrome69). Signed WGT/install/player identity remain BLOCKED; see M5_SETUP.' : 'Client/Worker bundles built; TV host UI implemented, Desktop host bundled locally; Web Controller implemented. Native/cloud/media acceptance NOT TESTED.');
