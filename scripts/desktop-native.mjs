import assert from 'node:assert/strict';
import {access,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {_electron as electron} from '@playwright/test';
const root='docs/evidence/M8';await mkdir(root,{recursive:true});let app;
const result={atUTC:new Date().toISOString(),scope:'Actual Electron development runtime only; not clean installation without Node, not native playback',status:'BLOCKED',actualInstaller:false,actualPlayback:false};
try{
 try{await access('node_modules/electron/dist/electron.exe');}catch{result.reason='MISSING_OFFICIAL_ELECTRON_BINARY; no native screenshot or runtime PASS';process.exitCode=2;}
 if(!result.reason){
  // Preserve any existing owner enrollment/config; never overwrite a user's profile to make a test pass.
  const profile=join(process.env.APPDATA??'','KaraokeSystemV22');let configured=false;for(const name of ['host-credential.bin','service.json'])try{await access(join(profile,name));configured=true;}catch{/* absent */}
  if(configured){result.reason='EXISTING_OWNER_PROFILE: native smoke would touch live owner state';process.exitCode=2;}
  else{
   app=await electron.launch({executablePath:resolve('node_modules/electron/dist/electron.exe'),args:[resolve('dist/desktop')],timeout:15000});
   const page=await app.firstWindow();await page.getByRole('heading',{name:'Thiết lập Karaoke Windows'}).waitFor();assert.equal(page.url(),'karaoke://desktop/index.html');
   const isolated=await page.evaluate(()=>({node:typeof window.require,process:typeof window.process,bridge:Object.keys(window.karaokeDesktop)}));assert.equal(isolated.node,'undefined');assert.equal(isolated.process,'undefined');assert.ok(!isolated.bridge.some(value=>/token|decrypt|invoke|read/i.test(value)));
   await mkdir(`${root}/native-screenshots`,{recursive:true});await page.screenshot({path:`${root}/native-screenshots/windows-setup-actual-electron.png`});
   const config=await page.evaluate(()=>window.karaokeDesktop.config());result.status='PASS';result.observed={actualLocalProtocol:true,nodeUnavailableInRenderer:true,narrowPreloadBridge:true,config,screenshot:`${root}/native-screenshots/windows-setup-actual-electron.png`};
  }
 }
}catch(error){result.status='FAIL';result.reason=error.message;process.exitCode=1;}finally{await app?.close();await writeFile(`${root}/desktop-native-results.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));}
