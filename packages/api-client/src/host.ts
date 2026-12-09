import { activeRoomSchema, adminSchema, commandAckSchema, createRoomSchema, deviceSchema, enrolledHostSchema, enrollmentSchema, failureSchema, idSchema, joinInfoSchema, playlistRequestSchema, playlistSchema, quotaSchema, searchRequestSchema, searchResultSchema, suggestionRequestSchema, suggestionSchema, z } from '@karaoke/contracts';
import type { SearchRequest } from '@karaoke/contracts';
import { ApiClientError, newCommandId } from './index';
import { RoomApiClient } from './room';

/** Host-only HTTP facade. No operator credential, fixture data or automatic retries. */
export class HostApiClient {
  readonly origin:string;
  constructor(private readonly authorization:(()=>Promise<string>)|null,baseUrl?:string,private readonly allowLoopback=false,private readonly fetchImpl:typeof fetch=fetch){
    this.origin=new RoomApiClient({roomId:'origin-check',role:'host',...(baseUrl?{baseUrl}:{}),allowLoopback}).origin;
    if(authorization===null&&fetchImpl===fetch)throw new Error('Native host requires an explicit IPC transport');
    if(authorization!==null&&typeof location!=='undefined'&&this.origin!==location.origin)throw new ApiClientError('FORBIDDEN','Ứng dụng TV cần chạy trên origin HTTPS của dịch vụ. Trang WGT local cần kiểm chứng danh tính trước khi sử dụng.');
  }
  room(roomId:string){return new RoomApiClient({roomId,role:'host',baseUrl:this.origin,...(this.authorization?{hostAuthorization:this.authorization}:{nativeHostTransport:this.fetchImpl}),allowLoopback:this.allowLoopback,fetchImpl:this.fetchImpl});}
  private async request<T extends z.ZodType>(path:string,schema:T,body?:unknown,options:{anonymous?:boolean;key?:string;signal?:AbortSignal}={}):Promise<z.infer<T>>{
    const controller=new AbortController(),abort=()=>controller.abort();options.signal?.addEventListener('abort',abort,{once:true});if(options.signal?.aborted)abort();
    const timer=setTimeout(abort,10000);
    try{
      const headers=new Headers({Accept:'application/json'});
      if(!options.anonymous&&this.authorization){const auth=await this.authorization();if(!/^Bearer [A-Za-z0-9_-]{43}$/.test(auth))throw new ApiClientError('UNAUTHENTICATED','Hãy thiết lập host trước.');headers.set('Authorization',auth);}
      if(body!==undefined){headers.set('Content-Type','application/json');headers.set('X-Karaoke-Request','1');}
      if(options.key)headers.set('Idempotency-Key',options.key);
      const fetcher=this.fetchImpl;const response=await fetcher(`${this.origin}/api/v1/${path}`,{method:body===undefined?'GET':'POST',headers,credentials:'omit',redirect:'error',signal:controller.signal,...(body===undefined?{}:{body:JSON.stringify(body)})});
      const reader=response.body?.getReader();let text='',bytes=0;const decoder=new TextDecoder();
      if(reader){try{while(true){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>1024*1024){await reader.cancel();throw new ApiClientError('SERVICE_UNAVAILABLE','Phản hồi vượt giới hạn.');}text+=decoder.decode(chunk.value,{stream:true});}text+=decoder.decode();}finally{reader.releaseLock();}}
      const value:unknown=JSON.parse(text),failure=failureSchema.safeParse(value);
      if(failure.success)throw new ApiClientError(failure.data.error.code,failure.data.error.message,failure.data.error.snapshot,failure.data.error.retryAfterMs);
      const envelope=z.strictObject({ok:z.literal(true),data:z.unknown()}).safeParse(value);
      const parsed=schema.safeParse(envelope.success?envelope.data.data:undefined);
      if(!response.ok||!parsed.success)throw new ApiClientError('SERVICE_UNAVAILABLE','Phản hồi dịch vụ không đúng hợp đồng.');
      return parsed.data;
    }catch(error){if(error instanceof ApiClientError)throw error;throw new ApiClientError('SERVICE_UNAVAILABLE',controller.signal.aborted?'Yêu cầu đã hủy hoặc hết thời gian.':'Không kết nối được dịch vụ. Hãy kiểm tra mạng và thử lại.');}
    finally{clearTimeout(timer);options.signal?.removeEventListener('abort',abort);}
  }
  enroll(secret:string,platform:'tv'|'windows'='tv'){return this.request('hosts/enroll',enrolledHostSchema,enrollmentSchema.parse({platform,secret}),{anonymous:true});}
  activeRoom(){return this.request('hosts/me/active-room',activeRoomSchema);}
  create(key:string){return this.request('rooms',createRoomSchema,{}, {key});}
  private path(roomId:string,operation:string){return `rooms/${idSchema.parse(roomId)}/${operation}`;}
  joinInfo(roomId:string){return this.request(this.path(roomId,'join-info'),joinInfoSchema);}
  devices(roomId:string){return this.request(this.path(roomId,'devices'),z.array(deviceSchema).max(5));}
  admin(roomId:string,body:z.infer<typeof adminSchema>){return this.request(this.path(roomId,'admin'),commandAckSchema,adminSchema.parse(body),{key:body.commandId});}
  suggest(roomId:string,q:string,signal:AbortSignal){return this.request(this.path(roomId,'search/suggest'),z.array(suggestionSchema).max(8),suggestionRequestSchema.parse({q,limit:8}),{signal});}
  search(roomId:string,body:SearchRequest,signal?:AbortSignal){return this.request(this.path(roomId,'search'),searchResultSchema,searchRequestSchema.parse(body),{key:newCommandId(),...(signal?{signal}:{})});}
  playlists(roomId:string){return this.request(this.path(roomId,'playlists'),z.array(playlistSchema).max(10));}
  playlist(roomId:string,playlistId:string,pageToken?:string){return this.request(this.path(roomId,`playlists/${playlistSchema.shape.playlistId.parse(playlistId)}/items`),searchResultSchema,playlistRequestSchema.parse(pageToken?{pageToken}:{}),{key:newCommandId()});}
  quota(roomId:string){return this.request(this.path(roomId,'quota'),quotaSchema);}
}
