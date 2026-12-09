import {access,mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {build,Platform,Arch} from 'electron-builder';
const evidence='docs/evidence/M8';await mkdir(evidence,{recursive:true});
try{
  if(process.platform!=='win32'||process.arch!=='x64')throw new Error('Windows x64 build runner required');
  try{await access('node_modules/electron/dist/electron.exe');}catch{throw new Error('MISSING_OFFICIAL_ELECTRON_BINARY: official install.js fetch failed; no installer can be built. TLS and security remain enabled.');}
  await access('dist/desktop/main.cjs');await access('dist/desktop/preload.cjs');await access('dist/desktop/icon.ico');
  const config=JSON.parse(await readFile('electron-builder.json','utf8'));process.env.CSC_IDENTITY_AUTO_DISCOVERY='false';
  await build({config,targets:Platform.WINDOWS.createTarget('nsis',Arch.x64),publish:'never'});
  const path='dist/installers/Karaoke-Setup.exe',bytes=await readFile(path),sha256=createHash('sha256').update(bytes).digest('hex');
  await writeFile(`${evidence}/installer.json`,JSON.stringify({atUTC:new Date().toISOString(),status:'BUILT',path,bytes:bytes.length,sha256,arch:'x64',signing:'UNSIGNED; signature/clean-install tests separate',cleanInstall:'NOT TESTED',actualPlayback:'NOT TESTED'},null,2));console.log(`Installer built: ${path}; SHA256 ${sha256}. Not clean-install/playback PASS.`);
}catch(error){const reason=error instanceof Error?error.message:'Packaging unavailable';await writeFile(`${evidence}/installer.json`,JSON.stringify({atUTC:new Date().toISOString(),status:'BLOCKED',reason,artifact:null,sha256:null,cleanInstall:'NOT RUN',actualPlayback:'NOT RUN'},null,2));console.error(`BLOCKED M6: ${reason}`);process.exitCode=2;}
