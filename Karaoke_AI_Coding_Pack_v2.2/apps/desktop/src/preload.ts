import {contextBridge,ipcRenderer} from 'electron';
import {desktopConfigSchema,desktopReplySchema,desktopRequestSchema,desktopServiceOriginSchema,secretTokenSchema,uuidSchema,z} from '@karaoke/contracts';
import type {DesktopBridge} from '@karaoke/contracts';
const envelope=z.discriminatedUnion('ok',[z.strictObject({ok:z.literal(true),data:z.unknown()}),z.strictObject({ok:z.literal(false),message:z.string().min(1).max(300)})]);
async function call<T extends z.ZodType>(channel:string,schema:T,body?:unknown):Promise<z.infer<T>>{const result=envelope.parse(await ipcRenderer.invoke(channel,body));if(!result.ok)throw new Error(result.message);return schema.parse(result.data);}
if(process.isMainFrame){
  ipcRenderer.on('karaoke:window',(_event,value:unknown)=>{const result=z.strictObject({fullscreen:z.boolean()}).safeParse(value);if(result.success&&document.documentElement)document.documentElement.dataset['nativeFullscreen']=String(result.data.fullscreen);});
  const bridge:DesktopBridge=Object.freeze({
    config:()=>call('karaoke:config',desktopConfigSchema),configure:(origin:string)=>call('karaoke:configure',z.null(),desktopServiceOriginSchema.parse(origin)).then(()=>undefined),
    enrolled:()=>call('karaoke:enrolled',z.boolean()),enroll:(secret:string)=>call('karaoke:enroll',z.null(),secretTokenSchema.parse(secret)).then(()=>undefined),clear:()=>call('karaoke:clear',z.null()).then(()=>undefined),
    request:(input:unknown)=>call('karaoke:request',desktopReplySchema,desktopRequestSchema.parse(input)),cancel:(id:string)=>call('karaoke:cancel',z.null(),uuidSchema.parse(id)).then(()=>undefined),
    fullscreen:()=>call('karaoke:fullscreen',z.boolean()),exit:()=>call('karaoke:exit',z.null()).then(()=>undefined)
  });contextBridge.exposeInMainWorld('karaokeDesktop',bridge);
}
