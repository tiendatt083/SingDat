import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const source=[];const artifacts=[];
async function walk(directory,output) {
  for(const entry of await readdir(directory,{withFileTypes:true})) {
    if(['node_modules','.git','.state','.wrangler','.test-dist','spikes','evidence'].includes(entry.name)||entry.name==='dist'&&output===source||entry.name.startsWith('.dev.vars')&&entry.name!=='.dev.vars.example'||entry.name.startsWith('.env')&&entry.name!=='.env.example')continue;
    const path=`${directory}/${entry.name}`;
    if(entry.isDirectory())await walk(path,output);
    else {const bytes=await readFile(path);output.push({path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}
  }
}
await walk('.',source);await walk('dist',artifacts);
let gitSHA=null;try {gitSHA=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();} catch { /* Unversioned source pack. */ }
const names=['typescript','eslint','typescript-eslint','vite','vitest','zod','react','react-dom','hono','wrangler','miniflare','workerd','electron','electron-builder','tar','ws','qrcode','jsqr','fuse.js'];
const versions={};for(const name of names)versions[name]=JSON.parse(await readFile(`node_modules/${name}/package.json`,'utf8')).version;
const result={atUTC:new Date().toISOString(),clientTimezone:'Asia/Saigon',node:process.version,lts:process.release.lts,platform:process.platform,arch:process.arch,gitSHA,gitReason:gitSHA?null:'Source pack has no Git commit; SHA256 manifest supplied',versions,source,artifacts};
await mkdir('docs/evidence/M8',{recursive:true});await writeFile('docs/evidence/M8/inventory.json',JSON.stringify(result,null,2));
console.log(JSON.stringify({...result,source:`${source.length} source files`,artifacts:`${artifacts.length} build artifacts`},null,2));
