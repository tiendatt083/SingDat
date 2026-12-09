import {adminSchema,commandSchema,desktopRequestSchema,desktopServiceOriginSchema,DESKTOP_ORIGIN,enrolledHostSchema,enrollmentSchema,healthResponseSchema,playerReportSchema,playlistRequestSchema,searchRequestSchema,suggestionRequestSchema,uuidSchema,z} from '@karaoke/contracts';
import type {DesktopReply,DesktopRequest} from '@karaoke/contracts';
import type {HostCredentialStore} from '@karaoke/platform';
async function boundedText(response:Response,cap:number){const reader=response.body?.getReader(),decoder=new TextDecoder();let size=0,text='';if(reader){try{while(true){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>cap){await reader.cancel();throw new Error('Phản hồi vượt giới hạn.');}text+=decoder.decode(chunk.value,{stream:true});}text+=decoder.decode();}finally{reader.releaseLock();}}return text;}
export class DesktopBroker {
  private readonly pending=new Map<string,AbortController>();
  constructor(private readonly origin:()=>string|null,private readonly vault:HostCredentialStore,private readonly fetchImpl:typeof fetch=fetch){}
  cancel(id:string){this.pending.get(uuidSchema.parse(id))?.abort();}
  stop(){for(const controller of this.pending.values())controller.abort();this.pending.clear();}
  async enrolled(){return(await this.vault.read())!==null;}
  clear(){return this.vault.clear();}
  private async exchange(path:string,method:'GET'|'POST',body:unknown,controller:AbortController,anonymous=false,key?:string):Promise<DesktopReply>{
    const origin=desktopServiceOriginSchema.parse(this.origin()),headers=new Headers({Accept:'application/json'});
    if(!anonymous){const token=await this.vault.read();if(!token)throw new Error('Chưa thiết lập host.');headers.set('Authorization',`Bearer ${token}`);}
    if(method==='POST'){headers.set('Content-Type','application/json');headers.set('X-Karaoke-Request','1');}
    if(path.endsWith('/ws-ticket'))headers.set('X-Karaoke-Native-Origin',DESKTOP_ORIGIN);
    if(key)headers.set('Idempotency-Key',uuidSchema.parse(key));
    const serialized=method==='POST'?JSON.stringify(body):undefined;if(serialized&&Buffer.byteLength(serialized)>8192)throw new Error('Yêu cầu quá lớn.');
    const timer=setTimeout(()=>controller.abort(),9000),fetcher=this.fetchImpl;
    try{
      const response=await fetcher(origin+path,{method,headers,redirect:'error',credentials:'omit',signal:controller.signal,...(serialized===undefined?{}:{body:serialized})});
      const text=await boundedText(response,1024*1024);
      JSON.parse(text);return{status:response.status,body:text};
    }finally{clearTimeout(timer);}
  }
  async checkService(origin:string){const value=desktopServiceOriginSchema.parse(origin),fetcher=this.fetchImpl;const response=await fetcher(value+'/api/v1/health',{redirect:'error',signal:AbortSignal.timeout(9000),headers:{Accept:'application/json'}});const text=await boundedText(response,4096);const result=healthResponseSchema.parse(JSON.parse(text));if(!response.ok||!result.ok)throw new Error('Dịch vụ chưa sẵn sàng.');}
  async enroll(secret:string){
    if(await this.vault.read())throw new Error('Host đã được thiết lập. Không ghi đè credential đang có.');
    const body=enrollmentSchema.parse({platform:'windows',secret});const reply=await this.exchange('/api/v1/hosts/enroll','POST',body,new AbortController(),true);
    const envelope=z.strictObject({ok:z.literal(true),data:enrolledHostSchema}).safeParse(JSON.parse(reply.body));if(reply.status!==200||!envelope.success)throw new Error('Không thiết lập được host. Mã có thể sai, hết hạn hoặc đã sử dụng.');
    await this.vault.write(envelope.data.data.hostToken); // Never return long-lived host credential through IPC.
  }
  async request(input:DesktopRequest):Promise<DesktopReply>{
    const value=desktopRequestSchema.parse(input);if(this.pending.size>=8||this.pending.has(value.requestId))throw new Error('Đang có quá nhiều yêu cầu.');
    const {path,method,key}=value;let body=value.body,anonymous=false;
    if(path==='/api/v1/health'&&method==='GET')anonymous=true;
    else if(path==='/api/v1/hosts/me/active-room'&&method==='GET'){/* Authenticated read, no body. */}
    else if(path==='/api/v1/rooms'&&method==='POST'){body=z.strictObject({}).parse(body);uuidSchema.parse(key);}
    else{
      const match=path.match(/^\/api\/v1\/rooms\/([A-Za-z0-9_-]{1,128})\/(state|join-info|devices|quota|playlists|admin|commands|player-report|ws-ticket|search|search\/suggest|playlists\/[A-Za-z0-9_-]{10,128}\/items)$/);
      if(!match)throw new Error('API không được phép.');const op=match[2]!;
      if(['state','join-info','devices','quota','playlists'].includes(op)){if(method!=='GET'||body!==undefined||key!==undefined)throw new Error('Yêu cầu không hợp lệ.');}
      else {if(method!=='POST')throw new Error('Phương thức không hợp lệ.');
        if(op==='commands'){const parsed=commandSchema.parse(body);if(parsed.commandId!==key)throw new Error('Khóa lệnh không khớp.');body=parsed;}
        else if(op==='admin')body=adminSchema.parse(body);
        else if(op==='player-report')body=playerReportSchema.parse(body);
        else if(op==='ws-ticket')body=z.strictObject({}).parse(body);
        else if(op==='search'){body=searchRequestSchema.parse(body);uuidSchema.parse(key);}
        else if(op==='search/suggest')body=suggestionRequestSchema.parse(body);
        else body=playlistRequestSchema.parse(body);
      }
    }
    if(method==='GET'&&(body!==undefined||key!==undefined))throw new Error('GET không được mang payload.');
    const controller=new AbortController();this.pending.set(value.requestId,controller);
    try{return await this.exchange(path,method,body,controller,anonymous,key);}finally{this.pending.delete(value.requestId);}
  }
}
