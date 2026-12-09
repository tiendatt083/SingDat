import { commandAckSchema, commandSchema, failureSchema, playerReportSchema, snapshotSchema, wsTicketSchema, z } from '@karaoke/contracts';
import type { Command, PlayerReport, Snapshot } from '@karaoke/contracts';
import { ApiClientError } from './index';
export interface RoomApiOptions {
  roomId:string; baseUrl?:string; role:'host'|'web';
  hostAuthorization?:()=>Promise<string>;
  nativeHostTransport?:typeof fetch;
  fetchImpl?:typeof fetch; allowLoopback?:boolean;
}
export class RoomApiClient {
  readonly roomId:string;
  readonly role:'host'|'web';
  readonly origin:string;
  constructor(private readonly options:RoomApiOptions){
    this.roomId=z.string().regex(/^[A-Za-z0-9_-]{1,128}$/).parse(options.roomId);this.role=options.role;
    let url:URL;try{url=new URL(options.baseUrl??(typeof location==='undefined'?'':location.origin));}catch{throw new ApiClientError('SERVICE_UNAVAILABLE','Thiếu origin HTTPS của dịch vụ.');}
    const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
    if(url.protocol!=='https:'&&!(options.allowLoopback&&local&&url.protocol==='http:')||url.pathname!=='/'||url.search||url.hash||url.username||url.password)throw new ApiClientError('FORBIDDEN','Origin dịch vụ không hợp lệ.');
    if(options.role==='web'&&typeof location!=='undefined'&&url.origin!==location.origin)throw new ApiClientError('FORBIDDEN','Web Controller cần dịch vụ cùng origin.');
    this.origin=url.origin;
  }
  private async request<T extends z.ZodType>(operation:string,schema:T,body?:unknown,signal?:AbortSignal):Promise<z.infer<T>>{
    const controller=new AbortController(),abort=()=>controller.abort();
    signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)controller.abort();
    const timer=setTimeout(abort,10000);
    try{
      const headers=new Headers({Accept:'application/json'});
      if(this.role==='host'&&!this.options.nativeHostTransport){
        if(!this.options.hostAuthorization)throw new ApiClientError('UNAUTHENTICATED','Chưa có thông tin host.');
        const authorization=await this.options.hostAuthorization();
        if(!/^Bearer [A-Za-z0-9_-]{43}$/.test(authorization))throw new ApiClientError('UNAUTHENTICATED','Thông tin host không hợp lệ.');
        headers.set('Authorization',authorization);
      }
      if(body!==undefined){headers.set('Content-Type','application/json');headers.set('X-Karaoke-Request','1');}
      if(operation==='commands')headers.set('Idempotency-Key',commandSchema.parse(body).commandId);
      const response=await(this.options.nativeHostTransport??this.options.fetchImpl??fetch)(`${this.origin}/api/v1/rooms/${this.roomId}/${operation}`,{method:body===undefined?'GET':'POST',headers,credentials:this.role==='web'?'same-origin':'omit',redirect:'error',signal:controller.signal,...(body===undefined?{}:{body:JSON.stringify(body)})});
      const reader=response.body?.getReader();const decoder=new TextDecoder();let bytes=0,text='';
      if(reader){try{while(true){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>1024*1024){await reader.cancel();throw new ApiClientError('SERVICE_UNAVAILABLE','Phản hồi dịch vụ quá lớn.');}text+=decoder.decode(chunk.value,{stream:true});}text+=decoder.decode();}finally{reader.releaseLock();}}
      let value:unknown;try{value=JSON.parse(text);}catch{throw new ApiClientError('SERVICE_UNAVAILABLE','Phản hồi dịch vụ không hợp lệ.');}
      const failed=failureSchema.safeParse(value);
      if(failed.success)throw new ApiClientError(failed.data.error.code,failed.data.error.message,failed.data.error.snapshot,failed.data.error.retryAfterMs);
      const envelope=z.strictObject({ok:z.literal(true),data:z.unknown()}).safeParse(value);
      const parsed=schema.safeParse(envelope.success?envelope.data.data:undefined);
      if(!envelope.success||!parsed.success)throw new ApiClientError('SERVICE_UNAVAILABLE','Phản hồi dịch vụ không đúng hợp đồng.');
      if(!response.ok)throw new ApiClientError('SERVICE_UNAVAILABLE','Dịch vụ chưa sẵn sàng.');
      return parsed.data;
    }catch(error){if(error instanceof ApiClientError)throw error;throw new ApiClientError('SERVICE_UNAVAILABLE','Mất kết nối dịch vụ. Hãy đồng bộ lại rồi thử thao tác mới.');}
    finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
  }
  async snapshot(signal?:AbortSignal):Promise<Snapshot>{const value=await this.request('state',snapshotSchema,undefined,signal);if(value.roomId!==this.roomId)throw new ApiClientError('FORBIDDEN','Phản hồi không đúng phòng.');return value;}
  ticket(signal?:AbortSignal){return this.request('ws-ticket',wsTicketSchema,{},signal);}
  command(command:Command,signal?:AbortSignal){return this.request('commands',commandAckSchema,commandSchema.parse(command),signal);}
  report(report:PlayerReport,signal?:AbortSignal){if(this.role!=='host')throw new ApiClientError('FORBIDDEN','Web không được báo trạng thái player.');return this.request('player-report',commandAckSchema,playerReportSchema.parse(report),signal);}
}
