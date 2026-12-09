import {spawnSync} from 'node:child_process';
import {writeFile,mkdir} from 'node:fs/promises';
await mkdir('docs/evidence/M8',{recursive:true});
const reports=[];
for(const productionOnly of [false,true]){
 const command=productionOnly?'npm audit --omit=dev --json':'npm audit --json';
 const run=process.platform==='win32'?spawnSync(process.env.ComSpec??'cmd.exe',['/d','/s','/c',command],{encoding:'utf8',windowsHide:true}):spawnSync('npm',productionOnly?['audit','--omit=dev','--json']:['audit','--json'],{encoding:'utf8'});
 let audit;try{audit=JSON.parse(run.stdout);}catch{audit={error:'AUDIT_UNAVAILABLE',exitCode:run.status};}
 const path=`docs/evidence/M8/audit-${productionOnly?'runtime':'all'}.json`;await writeFile(path,JSON.stringify({atUTC:new Date().toISOString(),command,exitCode:run.status,audit},null,2));reports.push({path,exitCode:run.status,counts:audit.metadata?.vulnerabilities??null});
}
const all=reports[0].counts,runtime=reports[1].counts;
const result={atUTC:new Date().toISOString(),status:!all||!runtime?'BLOCKED':all.high||all.critical||runtime.total?'FAIL':all.total?'PARTIAL':'PASS',reports,limitation:'Dependency audit is separate from source/secret scan. Remaining build-tool advisories require review; not a release-safe claim.'};
await writeFile('docs/evidence/M8/dependency-audit-summary.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));if(result.status==='FAIL'||result.status==='BLOCKED')process.exitCode=1;
