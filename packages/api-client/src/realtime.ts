import { serverEventSchema, snapshotSchema } from '@karaoke/contracts';
import type { Command, Snapshot } from '@karaoke/contracts';
import { ApiClientError, socketProtocols } from './index';
import type { RoomApiClient } from './room';
export type RealtimeState='stopped'|'connecting'|'online'|'offline'|'terminal';
export interface RoomConnection {phase:RealtimeState;snapshot:Snapshot|null;error:ApiClientError|null}
export type SocketFactory=(url:string,protocols:string[])=>WebSocket;
export function reconnectDelay(attempt:number,random=Math.random()):number{return Math.min(30000,Math.round(Math.min(30000,1000*2**Math.min(5,Math.max(0,attempt)))*(1+Math.max(0,Math.min(1,random))*0.2)));}
export function mergeSnapshot(previous:Snapshot|null,incoming:Snapshot):Snapshot|null{
  if(!previous)return incoming;
  if(previous.roomId!==incoming.roomId)return previous;
  if(incoming.version<previous.version)return previous;
  if(incoming.version>previous.version)return incoming;
  if(incoming.playback.playbackId!==previous.playback.playbackId||incoming.playback.generation!==previous.playback.generation)return previous;
  return incoming.serverNow>=previous.serverNow&&(incoming.playback.observedAt??0)>=(previous.playback.observedAt??0)?incoming:previous;
}
const terminalCodes=new Set(['ROOM_CLOSED','SESSION_REVOKED','UNAUTHENTICATED','FORBIDDEN']);
export class RoomRealtimeClient {
  private value:RoomConnection={phase:'stopped',snapshot:null,error:null};
  private readonly listeners=new Set<(value:RoomConnection)=>void>();
  private socket:WebSocket|undefined;
  private retry:ReturnType<typeof setTimeout>|undefined;private heartbeat:ReturnType<typeof setInterval>|undefined;
  private heartbeatDeadline:ReturnType<typeof setTimeout>|undefined;
  private handshake:ReturnType<typeof setTimeout>|undefined;
  private attempt=0;private epoch=0;private controller:AbortController|undefined;
  private syncing:Promise<void>|undefined;private resumed=false;
  private hostGeneration:number|undefined;
  constructor(readonly api:RoomApiClient,private readonly options:{socketFactory?:SocketFactory;random?:()=>number;onTerminal?:(error:ApiClientError)=>void}={}){}
  get state():RoomConnection{return this.value;}
  subscribe(listener:(value:RoomConnection)=>void):()=>void{this.listeners.add(listener);listener(this.value);return()=>this.listeners.delete(listener);}
  private update(patch:Partial<RoomConnection>):void{this.value={...this.value,...patch};for(const listener of this.listeners)listener(this.value);}
  start():void{if(!['stopped','terminal'].includes(this.value.phase))return;this.attempt=0;this.epoch++;this.update({phase:'connecting',snapshot:null,error:null});void this.connect(this.epoch);}
  private clearTransport():void{
    if(this.retry!==undefined)clearTimeout(this.retry);if(this.heartbeat!==undefined)clearInterval(this.heartbeat);if(this.heartbeatDeadline!==undefined)clearTimeout(this.heartbeatDeadline);
    this.retry=undefined;this.heartbeat=undefined;this.heartbeatDeadline=undefined;
    if(this.handshake!==undefined)clearTimeout(this.handshake);this.handshake=undefined;
    const socket=this.socket;this.socket=undefined;if(socket){socket.onopen=null;socket.onmessage=null;socket.onerror=null;socket.onclose=null;try{socket.close(1000,'client_resync');}catch{/* Transport already closed. */}}
    this.controller?.abort();this.controller=undefined;this.syncing=undefined;this.resumed=false;this.hostGeneration=undefined;
  }
  stop():void{this.epoch++;this.clearTransport();this.update({phase:'stopped',snapshot:null,error:null});}
  private terminal(error:ApiClientError):void{
    this.epoch++;this.clearTransport();this.update({phase:'terminal',snapshot:null,error});this.options.onTerminal?.(error);
    // Only the server can expire an HttpOnly cookie. This read receives its terminal Set-Cookie, never joins again.
    if(this.api.role==='web'&&['ROOM_CLOSED','SESSION_REVOKED','UNAUTHENTICATED'].includes(error.code))void this.api.snapshot().catch(()=>undefined);
  }
  private failed(error:unknown,epoch:number):void{
    if(epoch!==this.epoch||this.value.phase==='terminal'||this.value.phase==='stopped')return;
    const fault=error instanceof ApiClientError?error:new ApiClientError('SERVICE_UNAVAILABLE','Mất kết nối phòng. Đang thử đồng bộ lại.');
    if(terminalCodes.has(fault.code)){this.terminal(fault);return;}
    this.clearTransport();this.update({phase:'offline',error:fault});
    const delay=Math.max(reconnectDelay(this.attempt++,this.options.random?.()??Math.random()),Math.min(30000,fault.retryAfterMs??0));
    this.retry=setTimeout(()=>{if(epoch===this.epoch){this.update({phase:'connecting'});void this.connect(epoch);}},delay);
  }
  private accept(snapshot:Snapshot,fromSocket=false):void{
    const parsed=snapshotSchema.parse(snapshot);if(parsed.roomId!==this.api.roomId)throw new ApiClientError('FORBIDDEN','Sự kiện không đúng phòng.');
    if(parsed.status==='closed'){this.terminal(new ApiClientError('ROOM_CLOSED','Phòng đã kết thúc.'));return;}
    if(this.api.role==='host'){
      const retained=this.value.snapshot;
      if(fromSocket&&this.hostGeneration===undefined){
        this.hostGeneration=parsed.playback.generation;
        if(retained&&retained.version>=parsed.version&&retained.playback.generation!==this.hostGeneration){this.terminal(new ApiClientError('STALE_PLAYBACK','Host đã được tiếp quản bởi kết nối mới.'));return;}
      }
      if(this.hostGeneration!==undefined&&parsed.playback.generation!==this.hostGeneration){
        if(retained&&parsed.version<retained.version)return;
        this.terminal(new ApiClientError('STALE_PLAYBACK','Host đã được tiếp quản bởi kết nối mới.'));return;
      }
    }
    this.update({snapshot:mergeSnapshot(this.value.snapshot,parsed)});
  }
  private async connect(epoch:number):Promise<void>{
    this.controller=new AbortController();const controller=this.controller;
    try{
      const ticket=await this.api.ticket(controller.signal);if(epoch!==this.epoch||controller.signal.aborted)return;
      const url=new URL(`/ws/rooms/${this.api.roomId}`,this.api.origin);url.protocol=url.protocol==='https:'?'wss:':'ws:';
      const socket=(this.options.socketFactory??((address,protocols)=>new WebSocket(address,protocols)))(url.href,socketProtocols(ticket));this.socket=socket;
      let initialSnapshotSeen=false,httpSynced=false;
      const ready=()=>{
        if(!initialSnapshotSeen||!httpSynced||epoch!==this.epoch||this.socket!==socket||this.resumed||this.value.phase==='terminal')return;
        if(this.handshake!==undefined)clearTimeout(this.handshake);this.handshake=undefined;
        this.attempt=0;this.resumed=true;this.update({phase:'online',error:null});
        this.heartbeat=setInterval(()=>{
          if(this.socket!==socket||socket.readyState!==1)return;
          if(this.heartbeatDeadline!==undefined)return;
          socket.send(JSON.stringify({type:'ping'}));
          this.heartbeatDeadline=setTimeout(()=>this.failed(new ApiClientError('SERVICE_UNAVAILABLE','Không nhận được xác nhận kết nối.'),epoch),15000);
        },30000);
      };
      this.handshake=setTimeout(()=>this.failed(new ApiClientError('SERVICE_UNAVAILABLE','Hết thời gian mở kết nối realtime.'),epoch),10000);
      socket.onopen=()=>{
        if(epoch!==this.epoch||this.socket!==socket)return;
        socket.send(JSON.stringify({type:'ping'})); // Confirm the live, generation-scoped channel; this is presence only.
        void this.resync().then(()=>{
          httpSynced=true;ready();
        }).catch(error=>this.failed(error,epoch));
      };
      socket.onmessage=event=>{
        if(epoch!==this.epoch||this.socket!==socket)return;
        try{
          if(typeof event.data!=='string'||new TextEncoder().encode(event.data).length>1024*1024)throw new Error('Invalid event size');
          const message=serverEventSchema.parse(JSON.parse(event.data));
          if(this.heartbeatDeadline!==undefined){clearTimeout(this.heartbeatDeadline);this.heartbeatDeadline=undefined;}
          if(message.type==='room.closed'||message.type==='session.revoked'){
            if(message.data.roomId!==this.api.roomId)throw new ApiClientError('FORBIDDEN','Sự kiện không đúng phòng.');
            this.terminal(new ApiClientError(message.type==='room.closed'?'ROOM_CLOSED':'SESSION_REVOKED',message.type==='room.closed'?'Phòng đã kết thúc.':'Phiên đã bị thu hồi.'));return;
          }
          if(message.type==='error'){const error=new ApiClientError(message.data.code,message.data.message);if(terminalCodes.has(error.code)||this.api.role==='host'&&error.code==='STALE_PLAYBACK'){this.terminal(error);return;}throw error;}
          const gap=this.value.snapshot!==null&&message.version>this.value.snapshot.version+1;
          if(message.type==='room.snapshot'){
            if(message.version!==message.data.version)throw new Error('Invalid version envelope');
            if(gap&&this.resumed){this.accept(message.data,true);if(this.socket===socket)void this.resync().catch(error=>this.failed(error,epoch));return;}
            this.accept(message.data,true);initialSnapshotSeen=true;ready();
          }else if(message.type==='host.offline'){
            if(message.data.roomId!==this.api.roomId)throw new ApiClientError('FORBIDDEN','Sự kiện không đúng phòng.');
            if(this.value.snapshot&&message.version>=this.value.snapshot.version)this.update({snapshot:{...this.value.snapshot,version:message.version,serverNow:message.serverNow,hostOnline:false}});
            void this.resync().catch(error=>this.failed(error,epoch));
          }
        }catch(error){this.failed(error,epoch);}
      };
      socket.onerror=()=>this.failed(new ApiClientError('SERVICE_UNAVAILABLE','Kết nối realtime bị gián đoạn.'),epoch);
      socket.onclose=event=>{if(this.socket!==socket||epoch!==this.epoch)return;if(event.code===4001){this.terminal(new ApiClientError('STALE_PLAYBACK','Host đã được tiếp quản bởi kết nối mới.'));return;}this.failed(new ApiClientError('SERVICE_UNAVAILABLE','Mất kết nối phòng.'),epoch);};
    }catch(error){this.failed(error,epoch);}
  }
  resync():Promise<void>{
    if(this.syncing)return this.syncing;
    const epoch=this.epoch,controller=this.controller;
    const work=this.api.snapshot(controller?.signal).then(snapshot=>{if(epoch===this.epoch&&!controller?.signal.aborted)this.accept(snapshot);}).catch(error=>{
      if(epoch===this.epoch&&!controller?.signal.aborted&&error instanceof ApiClientError&&terminalCodes.has(error.code))this.terminal(error);
      throw error;
    }).finally(()=>{if(this.syncing===work)this.syncing=undefined;});
    this.syncing=work;return work;
  }
  async command(command:Command):Promise<void>{
    if(this.value.phase!=='online'||!this.value.snapshot)throw new ApiClientError('SERVICE_UNAVAILABLE','Hãy đợi đồng bộ phòng rồi thao tác lại.');
    if(this.api.role==='web'&&!this.value.snapshot.hostOnline)throw new ApiClientError('HOST_OFFLINE','Thiết bị chủ phòng đang mất kết nối.');
    const epoch=this.epoch;
    try{await this.api.command(command,this.controller?.signal);if(epoch===this.epoch)await this.resync();}
    catch(error){
      if(epoch!==this.epoch)throw error;
      if(error instanceof ApiClientError){if(terminalCodes.has(error.code))this.terminal(error);else if(error.snapshot)this.accept(error.snapshot);else if(['VERSION_CONFLICT','STALE_PLAYBACK'].includes(error.code))await this.resync();}
      throw error; // No stale command queue or automatic mutation replay.
    }
  }
}
