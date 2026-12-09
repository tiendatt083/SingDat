import {app,BrowserWindow,ipcMain,protocol,safeStorage,session,Menu} from 'electron';
import type {IpcMainInvokeEvent} from 'electron';
import {mkdir,readFile,writeFile,rename,lstat,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {desktopConfigSchema,desktopRequestSchema,desktopServiceOriginSchema,secretTokenSchema,uuidSchema} from '@karaoke/contracts';
import {BUILD_VERSION} from '@karaoke/core';
import {CredentialVault} from './vault';
import {DesktopBroker} from './broker';
import {APP_ID,APP_NAME,localAsset,trustedDesktopFrame} from './local-assets';
app.setName(APP_NAME);app.setAppUserModelId(APP_ID);
const profile=join(app.getPath('appData'),'KaraokeSystemV22');app.setPath('userData',profile);
protocol.registerSchemesAsPrivileged([{scheme:'karaoke',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
let window:BrowserWindow|null=null,origin:string|null=null,configError:string|null=null;
const vault=new CredentialVault(profile,safeStorage,()=>origin),broker=new DesktopBroker(()=>origin,vault);
function senderAllowed(event:IpcMainInvokeEvent){try{return window!==null&&event.sender===window.webContents&&event.senderFrame===window.webContents.mainFrame&&trustedDesktopFrame(event.senderFrame.url);}catch{return false;}}
function handle(channel:string,action:(value:unknown)=>unknown|Promise<unknown>){ipcMain.handle(channel,async(event,value)=>{if(!senderAllowed(event))return{ok:false,message:'Khung gọi không được phép.'};try{return{ok:true,data:(await action(value))??null};}catch{return{ok:false,message:channel==='karaoke:configure'?'Không lưu được dịch vụ. Kiểm tra URL HTTPS, kết nối và host hiện có.':channel==='karaoke:enroll'?'Không thiết lập được host. Kiểm tra mã một lần, thời hạn và bộ nhớ mã hóa Windows.':'Không thực hiện được thao tác. Kiểm tra dịch vụ hoặc thiết lập host với chủ hệ thống.'};}});}
async function loadConfig(){
  try{const info=await lstat(join(profile,'service.json'));if(info.isSymbolicLink()||info.size>4096)throw new Error();const value=JSON.parse(await readFile(join(profile,'service.json'),'utf8')) as unknown;origin=desktopServiceOriginSchema.parse((value as {origin?:unknown}).origin);}
  catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')configError='Cấu hình dịch vụ không hợp lệ. Liên hệ chủ hệ thống để khôi phục URL cũ; không chuyển credential sang dịch vụ khác.';}
}
function createWindow(){
  window=new BrowserWindow({title:APP_NAME,width:1280,height:800,minWidth:1000,minHeight:700,backgroundColor:'#0b1020',icon:join(__dirname,'icon.ico'),autoHideMenuBar:true,webPreferences:{preload:join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,nodeIntegrationInSubFrames:false,webviewTag:false,devTools:false,partition:'persist:karaoke-host'}});
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));window.webContents.on('will-navigate',event=>event.preventDefault());window.webContents.on('will-redirect',event=>event.preventDefault());window.webContents.on('will-attach-webview',event=>event.preventDefault());
  window.webContents.on('before-input-event',(event,input)=>{if(input.type==='keyDown'&&(input.key==='F11'||input.key==='Escape'&&window?.isFullScreen())){event.preventDefault();window?.setFullScreen(!window.isFullScreen());}});
  window.on('closed',()=>{broker.stop();window=null;});void window.loadURL('karaoke://desktop/index.html');
  const screenChanged=()=>window?.webContents.send('karaoke:window',{fullscreen:window.isFullScreen()});window.on('enter-full-screen',screenChanged);window.on('leave-full-screen',screenChanged);
}
if(!app.requestSingleInstanceLock())app.quit();else{
  app.on('second-instance',()=>{if(window){if(window.isMinimized())window.restore();window.show();window.focus();}});
  app.whenReady().then(async()=>{
    await mkdir(profile,{recursive:true});if((await lstat(profile)).isSymbolicLink())throw new Error('Unsafe profile');await loadConfig();
    const isolated=session.fromPartition('persist:karaoke-host');isolated.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));isolated.setPermissionCheckHandler(()=>false);isolated.on('will-download',event=>event.preventDefault());
    isolated.protocol.handle('karaoke',request=>localAsset(request,join(__dirname,'renderer'),origin));Menu.setApplicationMenu(null);
    handle('karaoke:config',()=>desktopConfigSchema.parse({origin,version:BUILD_VERSION,encryptionAvailable:safeStorage.isEncryptionAvailable(),packaged:app.isPackaged,error:configError}));
    handle('karaoke:configure',async value=>{const next=desktopServiceOriginSchema.parse(value);if(await vault.exists())throw new Error('Existing host');await broker.checkService(next);const file=join(profile,'service.json'),temporary=join(profile,`service-${randomUUID()}.tmp`);try{await writeFile(temporary,JSON.stringify({origin:next}),{mode:0o600,flag:'wx'});await rename(temporary,file);}finally{await unlink(temporary).catch(()=>undefined);}origin=next;window?.webContents.reload();});
    handle('karaoke:enrolled',()=>broker.enrolled());handle('karaoke:enroll',value=>{if(!safeStorage.isEncryptionAvailable())throw new Error('Encryption unavailable');return broker.enroll(secretTokenSchema.parse(value));});handle('karaoke:clear',()=>broker.clear());
    handle('karaoke:request',value=>broker.request(desktopRequestSchema.parse(value)));handle('karaoke:cancel',value=>broker.cancel(uuidSchema.parse(value)));
    handle('karaoke:fullscreen',()=>{if(!window)throw new Error();window.setFullScreen(!window.isFullScreen());return window.isFullScreen();});handle('karaoke:exit',()=>{window?.close();});
    createWindow();
  }).catch(()=>{console.error('Không khởi động được Karaoke Windows. Kiểm tra cấu hình/bộ nhớ ứng dụng; không tắt bảo mật Windows.');app.exit(1);});
  app.on('window-all-closed',()=>app.quit());app.on('before-quit',()=>broker.stop());
}
