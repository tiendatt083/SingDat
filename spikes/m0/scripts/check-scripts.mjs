import { readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const files = (await readdir('scripts')).filter(name => name.endsWith('.mjs'));
for (const file of files) execFileSync(process.execPath, ['--check', `scripts/${file}`], { stdio: 'inherit' });
console.log(`Syntax checked ${files.length} Node scripts. TypeScript checked separately; no production lint/CI gate claimed.`);
