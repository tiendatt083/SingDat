import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { startWorker,base } from './local-worker.mjs';
const worker=await startWorker('dev-smoke',true);
try {
  const health=await fetch(base+'/api/v1/health');assert.equal(health.status,200);
  const page=await fetch(base+'/');assert.equal(page.status,200);assert.ok((await page.text()).includes('Karaoke'));
  const result={atUTC:new Date().toISOString(),status:'PASS',command:'node scripts/dev.mjs (same entrypoint as npm run dev)',healthStatus:health.status,assetStatus:page.status};
  await writeFile('docs/evidence/M8/dev-smoke.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
} finally {await worker.stop();}
