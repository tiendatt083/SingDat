import {commandAckSchema,failureSchema,idSchema,joinResultSchema,joinSchema,leaveSchema,playlistRequestSchema,playlistSchema,quotaSchema,searchRequestSchema,searchResultSchema,suggestionRequestSchema,suggestionSchema,z} from '@karaoke/contracts';
import type {SearchRequest} from '@karaoke/contracts';
import {ApiClientError,newCommandId} from './index';
import {RoomApiClient} from './room';

/** Cookie-only same-origin controller. No host/admin/enrollment/player-report methods. */
export class WebApiClient {
  readonly origin:string;
  constructor(baseUrl?:string,private readonly allowLoopback=false,private readonly fetchImpl:typeof fetch=fetch){this.origin=new RoomApiClient({roomId:'origin-check',role:'web',...(baseUrl?{baseUrl}:{}),allowLoopback}).origin;}
  room(roomId:string){return new RoomApiClient({roomId,role:'web',baseUrl:this.origin,allowLoopback:this.allowLoopback,fetchImpl:this.fetchImpl});}
  private path(roomId:string,operation:string){return `rooms/${idSchema.parse(roomId)}/${operation}`;}
  private async request<T extends z.ZodType>(path:string,schema:T,body?:unknown,options:{signal?:AbortSignal;key?:string}={}):Promise<z.infer<T>>{
    const controller=new AbortController(),abort=()=>controller.abort();options.signal?.addEventListener('abort',abort,{once:true});if(options.signal?.aborted)abort();const timer=setTimeout(abort,10000);
    try{
      const headers=new Headers({Accept:'application/json'});if(body!==undefined){headers.set('Content-Type','application/json');headers.set('X-Karaoke-Request','1');}if(options.key)headers.set('Idempotency-Key',options.key);
      const fetcher=this.fetchImpl,response=await fetcher(`${this.origin}/api/v1/${path}`,{method:body===undefined?'GET':'POST',headers,credentials:'same-origin',redirect:'error',signal:controller.signal,...(body===undefined?{}:{body:JSON.stringify(body)})});
      const reader=response.body?.getReader(),decoder=new TextDecoder();let text='',bytes=0;
      if(reader){try{while(true){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>1024*1024){await reader.cancel();throw new ApiClientError('SERVICE_UNAVAILABLE','Phản hồi vượt giới hạn.');}text+=decoder.decode(chunk.value,{stream:true});}text+=decoder.decode();}finally{reader.releaseLock();}}
      const value:unknown=JSON.parse(text),failed=failureSchema.safeParse(value);if(failed.success)throw new ApiClientError(failed.data.error.code,failed.data.error.message,failed.data.error.snapshot,failed.data.error.retryAfterMs);
      const envelope=z.strictObject({ok:z.literal(true),data:z.unknown()}).safeParse(value),parsed=schema.safeParse(envelope.success?envelope.data.data:undefined);
      if(!response.ok||!parsed.success)throw new ApiClientError('SERVICE_UNAVAILABLE','Phản hồi dịch vụ không đúng hợp đồng.');return parsed.data;
    }catch(error){if(error instanceof ApiClientError)throw error;throw new ApiClientError('SERVICE_UNAVAILABLE','Không kết nối được dịch vụ hoặc yêu cầu đã hủy. Hãy thử lại khi có mạng.');}
    finally{clearTimeout(timer);options.signal?.removeEventListener('abort',abort);}
  }
  async join(body:z.infer<typeof joinSchema>){const value=await this.request('join',joinResultSchema,joinSchema.parse(body));if(value.roomId!==value.snapshot.roomId)throw new ApiClientError('FORBIDDEN','Phản hồi không đúng phòng.');return value;}
  leave(roomId:string,commandId=newCommandId()){return this.request(this.path(roomId,'leave'),commandAckSchema,leaveSchema.parse({commandId}));}
  suggest(roomId:string,q:string,signal:AbortSignal){return this.request(this.path(roomId,'search/suggest'),z.array(suggestionSchema).max(8),suggestionRequestSchema.parse({q,limit:8}),{signal});}
  search(roomId:string,body:SearchRequest,signal?:AbortSignal){return this.request(this.path(roomId,'search'),searchResultSchema,searchRequestSchema.parse(body),{key:newCommandId(),...(signal?{signal}:{})});}
  playlists(roomId:string){return this.request(this.path(roomId,'playlists'),z.array(playlistSchema).max(10));}
  playlist(roomId:string,playlistId:string,pageToken?:string){return this.request(this.path(roomId,`playlists/${playlistSchema.shape.playlistId.parse(playlistId)}/items`),searchResultSchema,playlistRequestSchema.parse(pageToken?{pageToken}:{}));}
  quota(roomId:string){return this.request(this.path(roomId,'quota'),quotaSchema);}
}
