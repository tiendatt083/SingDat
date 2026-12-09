import {readFile,writeFile,mkdir,cp,lstat,rm,realpath} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {validateTvPackage,renderTvManifest} from './tv-package-config.mjs';
try{
  const option=process.argv.slice(2);if(option.length!==1||!option[0].startsWith('--config='))throw new Error('OWNER_PACKAGE_CONFIG_REQUIRED: npm run prepare:tv -- --config=.state/tv-package.json');
  const config=validateTvPackage(JSON.parse(await readFile(option[0].slice(9),'utf8')));
  const html=await readFile('apps/tv/dist/index.html','utf8');if(!html.includes(config.origin))throw new Error('REBUILD_TV_WITH_KARAOKE_API_ORIGIN_FIRST');
  const output=resolve('dist/tv-package');if(relative(process.cwd(),output).replaceAll('\\','/')!=='dist/tv-package')throw new Error('UNSAFE_PACKAGE_OUTPUT');
  await mkdir('dist',{recursive:true});if((await lstat('dist')).isSymbolicLink()||relative(await realpath('.'),await realpath('dist'))!=='dist')throw new Error('PACKAGE_PARENT_OUTSIDE_WORKSPACE');
  try{if((await lstat(output)).isSymbolicLink())throw new Error('PACKAGE_OUTPUT_MUST_NOT_BE_SYMLINK');}catch(error){if(error.code!=='ENOENT')throw error;}
  await rm(output,{force:true,recursive:true});await mkdir(output,{recursive:true});await cp('apps/tv/dist',output,{recursive:true});
  const manifest=renderTvManifest(await readFile('apps/tv/tizen/config.xml.template','utf8'),config);await writeFile(resolve(output,'config.xml'),manifest);await cp('apps/tv/tizen/icon.png',resolve(output,'icon.png'));
  await writeFile(resolve(output,'package-info.json'),JSON.stringify({version:'2.2.0',surface:config.surface,sdkTarget:'Tizen 5.5 / Chromium 69',identity:{packageId:config.packageId,appId:config.appId},manifestSha256:createHash('sha256').update(manifest).digest('hex'),status:'UNSIGNED CANDIDATE; file/widget origin blocked until M0 identity/CORS validated; NOT a working WGT claim'},null,2));
  console.log('Prepared unsigned local WGT candidate in dist/tv-package. No signing, install or hardware PASS. Local origin currently fails closed; see docs/M5_SETUP.md.');
}catch(error){console.error(`BLOCKED M5: ${error instanceof Error?error.message:'Package inputs unavailable'}`);process.exitCode=2;}
