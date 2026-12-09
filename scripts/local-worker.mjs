import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { once } from 'node:events';
export const base = 'http://127.0.0.1:8877';
export async function startWorker(label='e2e',devScript=false) {
  const guard=createServer();
  await new Promise((resolve,reject)=>{
    guard.once('error',error=>reject(new Error(`Local port 8877 unavailable (${error.code}); existing service preserved`)));
    guard.listen({port:8877,host:'127.0.0.1',exclusive:true},()=>guard.close(resolve));
  });
  await mkdir('docs/evidence/M8',{recursive:true});
  const log=createWriteStream(`docs/evidence/M8/${label}-worker.log`);
  const args=devScript ? ['scripts/dev.mjs'] : ['node_modules/wrangler/bin/wrangler.js','dev','--local','--ip','127.0.0.1','--port','8877','--inspector-port','0','--persist-to','.state/m3-e2e'];
  const child=spawn(process.execPath,args,{windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,CI:'1',WRANGLER_SEND_METRICS:'false'}});
  child.stdout.pipe(log);child.stderr.pipe(log);
  let spawnError;child.on('error',error=>{spawnError=error;});
  async function stop() {
    if(child.exitCode!==null)return;
    if(process.platform==='win32') {const killer=spawn('taskkill',['/pid',String(child.pid),'/t','/f'],{windowsHide:true,stdio:'ignore'});await once(killer,'exit');}
    else child.kill('SIGTERM');
    if(child.exitCode===null)await once(child,'exit');
    log.end();
  }
  const deadline=Date.now()+45000;
  while(Date.now()<deadline) {
    if(spawnError)throw spawnError;
    if(child.exitCode!==null)throw new Error('Worker exited before readiness; see local log');
    try {
      const response=await fetch(base+'/api/v1/health',{signal:AbortSignal.timeout(800)});
      const body=await response.json();
      if(response.ok&&body.ok===true&&body.data?.version==='2.2.0-m8')return {stop};
    } catch { /* Readiness polling only; no provider or cloud calls. */ }
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  await stop();throw new Error('Local Worker readiness timeout');
}
