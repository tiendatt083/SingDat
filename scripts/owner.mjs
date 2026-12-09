// Owner tool; secret values come from environment/private files, never command arguments or stdout.
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { resolve, relative, dirname, basename, isAbsolute, sep } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';

const [operation,...rest]=process.argv.slice(2);
const usage='node scripts/owner.mjs issue-enrollment --origin=https://your-worker --platform=tv --out=<private-file-outside-repo>\nnode scripts/owner.mjs enroll-host --input=<enrollment-file> --out=<private-host-file-outside-repo>\nnode scripts/owner.mjs revoke-host --origin=https://your-worker --host-id=<id> --command-id=<uuid>';
if(operation==='--help'||!operation)console.log(usage);
else {
 try {
  const args=Object.fromEntries(rest.map(value=>{const index=value.indexOf('=');if(index<3||!value.startsWith('--'))throw new Error('INVALID_OPTIONS');return[value.slice(2,index),value.slice(index+1)];}));
  const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
  async function outside(path){if(!path)throw new Error('PRIVATE_FILE_REQUIRED');const actual=resolve(await realpath(dirname(resolve(path))),basename(path));const inside=relative(await realpath('.'),actual);if(!isAbsolute(inside)&&inside!=='..'&&!inside.startsWith('..'+sep))throw new Error('PRIVATE_FILE_MUST_BE_OUTSIDE_REPO');return actual;}
  function origin(value){const url=new URL(value);if(url.protocol!=='https:'||url.origin!==value||url.username||url.password)throw new Error('EXACT_HTTPS_ORIGIN_REQUIRED');return url.origin;}
  async function call(server,path,body,bearer){const response=await fetch(server+path,{method:'POST',headers:{'Content-Type':'application/json',...(bearer?{Authorization:`Bearer ${bearer}`}:{})},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error(`HTTP_${response.status}`);const result=await response.json();if(result.ok!==true||!result.data)throw new Error('INVALID_RESPONSE');return result.data;}
  function operator(){const value=process.env.HOST_OPERATOR_SECRET;if(!value||!tokenPattern.test(value))throw new Error('OPERATOR_SECRET_REQUIRED_IN_ENV');return value;}
  if(operation==='issue-enrollment') {
   const server=origin(args.origin);if(!['tv','windows'].includes(args.platform))throw new Error('PLATFORM_REQUIRED');
   const credential={origin:server,enrollmentId:randomUUID(),platform:args.platform,secret:randomBytes(32).toString('base64url')};
   const auth=operator();const out=await outside(args.out);await writeFile(out,JSON.stringify(credential,null,2),{flag:'wx',mode:0o600});
   await call(server,'/api/v1/operator/enrollments',{enrollmentId:credential.enrollmentId,platform:credential.platform,secret:credential.secret},auth);
   console.log('Đã cấp enrollment 10 phút vào file riêng. Không chia sẻ file hoặc ghi secret vào log.');
  } else if(operation==='enroll-host') {
   const input=await outside(args.input);const enrollment=JSON.parse(await readFile(input,'utf8'));const server=origin(enrollment.origin);
   if(!tokenPattern.test(enrollment.secret)||!['tv','windows'].includes(enrollment.platform))throw new Error('INVALID_ENROLLMENT_FILE');
   const out=await outside(args.out);await writeFile(out,'{}',{flag:'wx',mode:0o600});
   const host=await call(server,'/api/v1/hosts/enroll',{platform:enrollment.platform,secret:enrollment.secret});
   if(typeof host.hostId!=='string'||!tokenPattern.test(host.hostToken))throw new Error('INVALID_HOST_RESPONSE');
   await writeFile(out,JSON.stringify({origin:server,...host},null,2),{mode:0o600});console.log('Đã lưu host credential vào file riêng; không in bearer. Native secure storage thuộc M5/M6.');
  } else if(operation==='revoke-host') {
   const server=origin(args.origin);if(!/^[A-Za-z0-9_-]{1,128}$/.test(args['host-id']??'')||!/^[0-9a-f-]{36}$/i.test(args['command-id']??''))throw new Error('HOST_ID_AND_COMMAND_UUID_REQUIRED');
   await call(server,`/api/v1/operator/hosts/${args['host-id']}/revoke`,{commandId:args['command-id']},operator());console.log('Đã thu hồi host credential; phòng cũ đã được yêu cầu đóng.');
  } else throw new Error('UNKNOWN_OPERATION');
 } catch(error) {const safe=/^(?:HTTP_\d+|[A-Z_]+)$/.test(error.message)?error.message:'REQUEST_OR_FILE_FAILED';console.error(`Owner tool thất bại: ${safe}. Không tự retry enrollment một lần; xem runbook M2.`);process.exitCode=2;}
}
