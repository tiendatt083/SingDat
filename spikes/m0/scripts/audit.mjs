import assert from 'node:assert/strict';
import { readFile, access, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const packageJson = JSON.parse(await readFile('package.json', 'utf8'));
const lock = JSON.parse(await readFile('package-lock.json', 'utf8'));
const dependencies = [];
const results = [];
assert.equal(process.versions.node.split('.')[0], '24', 'M0 is pinned to Node 24 LTS');
assert.ok(process.release.lts, 'LTS toolchain required');
for (const [name, expected] of Object.entries({ ...packageJson.dependencies, ...packageJson.devDependencies })) {
  const installed = JSON.parse(await readFile(`node_modules/${name}/package.json`, 'utf8'));
  const locked = lock.packages[`node_modules/${name}`];
  assert.equal(installed.version, expected, `${name}: installed version differs from pin`);
  assert.equal(locked.version, expected, `${name}: lockfile version differs from pin`);
  assert.equal(lock.packages[''].dependencies?.[name] ?? lock.packages[''].devDependencies?.[name], expected, `${name}: root manifest differs from lockfile`);
  dependencies.push({ name, pinned: expected, installed: installed.version, engines: installed.engines ?? null });
}
for (const name of ['workerd', '@cloudflare/workerd-windows-64', '@typescript/typescript-win32-x64']) {
  const installed = JSON.parse(await readFile(`node_modules/${name}/package.json`, 'utf8'));
  assert.equal(installed.version, lock.packages[`node_modules/${name}`].version, `${name}: native runtime pin mismatch`);
  dependencies.push({ name, installed: installed.version, engines: installed.engines ?? null, role: 'transitive/native package' });
}
await access('node_modules/@cloudflare/workerd-windows-64/bin/workerd.exe');
await access('node_modules/@typescript/typescript-win32-x64/lib/tsc.exe');
results.push({ id: 'M0-TOOLCHAIN-01', status: 'PASS', observed: { node: process.version, lts: process.release.lts, platform: process.platform, architecture: process.arch, dependencies } });

const reference = await readFile('../../contracts/schema-reference.sql', 'utf8');
const sections = reference.split(/-- (?:DIRECTORY DO|ROOM DO \(one instance per room\)|SEARCH QUOTA DO \(single per Google project\))\r?\n/).slice(1);
assert.equal(sections.length, 3);
const schemas = [];
for (const [index, name] of ['directory', 'room', 'search'].entries()) {
  const actual = await readFile(`generated/${name}.sql`, 'utf8');
  assert.equal(actual, sections[index].replace(/^--[^\r\n]*$/gm, '').trim(), `${name} generated SQL drifted from reference`);
  schemas.push({ name, sha256: createHash('sha256').update(actual).digest('hex') });
}
results.push({ id: 'M0-SCHEMA-01', status: 'PASS', observed: { schemas, transformation: 'Split by the three documented DO markers; remove whole-line comments only; canonical source unchanged' } });

let electronBinaryPresent = true;
try { await access('node_modules/electron/dist/electron.exe'); } catch { electronBinaryPresent = false; }
const evidence = { atUTC: new Date().toISOString(), scope: 'Offline installed dependencies and schema provenance only; no cloud or provider requests', results, electronBinaryPresent, nativePlaybackTested: false, cloudAccountTested: false, buildTarget: 'chrome69', targetFirmwareEngineTested: false };
await writeFile('evidence/offline-audit.json', JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence, null, 2));
