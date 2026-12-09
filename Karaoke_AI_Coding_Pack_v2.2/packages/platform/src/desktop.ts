import type {DesktopBridge} from '@karaoke/contracts';
import {desktopReplySchema} from '@karaoke/contracts';
import type {HostPlatform} from './index';
declare global {interface Window {karaokeDesktop?:DesktopBridge}}
function requestId(){const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]!&15)|64;bytes[8]=(bytes[8]!&63)|128;const h=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');return`${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;}
export function desktopTransport(bridge:DesktopBridge,origin:string):typeof fetch {
  return async(input,init)=>{
    const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
    if(url.origin!==origin||url.search||url.hash)throw new Error('Dịch vụ không được phép.');
    const id=requestId(),headers=new Headers(init?.headers),abort=()=>{void bridge.cancel(id).catch(()=>undefined);};
    if(init?.signal?.aborted)throw new DOMException('Aborted','AbortError');
    const replyPromise=bridge.request({requestId:id,path:url.pathname,method:init?.method==='POST'?'POST':'GET',...(init?.body?{body:JSON.parse(String(init.body)) as unknown}:{}),...(headers.get('Idempotency-Key')?{key:headers.get('Idempotency-Key')!}:{})});
    init?.signal?.addEventListener('abort',abort,{once:true});
    try{const reply=desktopReplySchema.parse(await replyPromise);if(init?.signal?.aborted)throw new DOMException('Aborted','AbortError');return new Response(reply.body,{status:reply.status,headers:{'Content-Type':'application/json'}});}
    finally{init?.signal?.removeEventListener('abort',abort);}
  };
}
export function createDesktopPlatform(bridge:DesktopBridge,origin:string):HostPlatform {
  return{kind:'windows',nativeHost:{enrolled:()=>bridge.enrolled(),enroll:secret=>bridge.enroll(secret),clear:()=>bridge.clear(),fetch:desktopTransport(bridge,origin)},fullscreen:()=>bridge.fullscreen(),exit:()=>bridge.exit(),lifecycle:{subscribeVisibility(listener){const update=()=>listener(document.visibilityState==='visible');document.addEventListener('visibilitychange',update);update();return()=>document.removeEventListener('visibilitychange',update);}}};
}
