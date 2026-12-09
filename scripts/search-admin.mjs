// Offline validation by default. Explicit owner approval + operator env secret required for remote mutation.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
const [command,...options]=process.argv.slice(2);
const usage='node scripts/search-admin.mjs validate-catalog --input=seed/catalog.example.csv --report=docs/evidence/M3/catalog-validation.json\nnode scripts/search-admin.mjs import-catalog --input=<approved.csv> --report=<report.json> --origin=https://your-worker --owner-approved=true\nnode scripts/search-admin.mjs configure-playlists --input=<owner-playlists.json> --origin=https://your-worker --owner-approved=true';
if(!command||command==='--help')console.log(usage);
else try{
  const args=Object.fromEntries(options.map(option=>{const at=option.indexOf('=');if(at<3||!option.startsWith('--'))throw new Error('INVALID_OPTIONS');return[option.slice(2,at),option.slice(at+1)];}));
  await mkdir('.test-dist/tools',{recursive:true});await build({entryPoints:['packages/core/src/index.ts'],outfile:'.test-dist/tools/core.mjs',bundle:true,platform:'node',format:'esm',target:'node24',logLevel:'silent'});
  const core=await import(pathToFileURL(resolve('.test-dist/tools/core.mjs')).href);
  const input=await readFile(args.input);if(input.length>10485760)throw new Error('INPUT_EXCEEDS_10MB_LIMIT');
  async function call(operation,body){
    if(args['owner-approved']!=='true')throw new Error('EXPLICIT_OWNER_APPROVAL_REQUIRED');
    const url=new URL(args.origin);if(url.protocol!=='https:'||url.origin!==args.origin||url.username||url.password)throw new Error('EXACT_HTTPS_ORIGIN_REQUIRED');
    const secret=process.env.HOST_OPERATOR_SECRET;if(!secret)throw new Error('OPERATOR_ENV_REQUIRED');
    const response=await fetch(url.origin+'/api/v1/operator/'+operation,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${secret}`},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error(`HTTP_${response.status}`);const data=await response.json();if(data.ok!==true)throw new Error('INVALID_RESPONSE');return data.data;
  }
  if(command==='validate-catalog'||command==='import-catalog'){
    const sourceSha256=createHash('sha256').update(input).digest('hex');let result;
    try{result=core.parseCatalogCsv(new TextDecoder('utf-8',{fatal:true}).decode(input));}catch(error){const report={atUTC:new Date().toISOString(),sourceSha256,valid:false,accepted:0,errors:[{code:/^[A-Z_]+$/.test(error.message)?error.message:'INVALID_UTF8_OR_CSV'}]};if(args.report)await writeFile(args.report,JSON.stringify(report,null,2),{flag:'wx'});console.log(JSON.stringify(report));throw new Error('CATALOG_VALIDATION_FAILED',{cause:error});}
    const importId=command==='import-catalog'?randomUUID():undefined;
    const report={atUTC:new Date().toISOString(),sourceSha256,...result.report,...(importId?{importId}:{}),coverage:result.report.limitedSample?'SAMPLE_ONLY_NOT_PRODUCTION':'OWNER_REVIEW_REQUIRED_NO_COVERAGE_CLAIM',estimatedMinimumSqlRowWrites:result.rows.reduce((count,row)=>count+2*(1+core.catalogTokens(row).length+core.catalogGrams(core.catalogTokens(row)).length),0)};
    if(args.report)await writeFile(args.report,JSON.stringify(report,null,2),{flag:'wx'});
    console.log(JSON.stringify(report));if(!report.valid)throw new Error('CATALOG_VALIDATION_FAILED');
    if(command==='import-catalog'){
      if(report.limitedSample)throw new Error('SAMPLE_CATALOG_CANNOT_BE_PRODUCTION');
      await call('catalog/begin',{importId,sourceSha256,expectedRows:result.rows.length,ownerApproved:true});
      let batch=[];
      async function flush(){if(!batch.length)return;await call('catalog/batch',{importId,batchId:randomUUID(),rows:batch});batch=[];}
      for(const row of result.rows){if(Buffer.byteLength(JSON.stringify({importId,batchId:randomUUID(),rows:[row]}))>7600)throw new Error('CATALOG_ROW_EXCEEDS_SAFE_REQUEST_SIZE');if(batch.length>=20||Buffer.byteLength(JSON.stringify({...row,rows:[...batch,row]}))>7000)await flush();batch.push(row);}
      await flush();const committed=await call('catalog/commit',{importId});console.log(JSON.stringify({importedRows:committed.rows,catalogVersion:committed.version,sourceSha256}));
    }
  }else if(command==='configure-playlists'){
    const playlists=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(input));const result=await call('playlists',{commandId:randomUUID(),ownerApproved:true,playlists});console.log(JSON.stringify({configured:result.configured}));
  }else throw new Error('UNKNOWN_COMMAND');
}catch(error){console.error(/^(?:[A-Z_]+|HTTP_\d+)$/.test(error.message)?error.message:'VALIDATION_OR_REQUEST_FAILED');process.exitCode=2;}
