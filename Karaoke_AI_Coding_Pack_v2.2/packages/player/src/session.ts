import { ApiClientError, newCommandId } from '@karaoke/api-client';
import type { RoomConnection, RoomRealtimeClient } from '@karaoke/api-client';
import type { Snapshot, PlayerReport } from '@karaoke/contracts';
import type { PlayerAdapter, PlayerObservation } from './index';
export class HostPlaybackSession {
  private snapshot:Snapshot|null=null;
  private connected=false;private visible=true;private identity:string|null=null;private dead=false;
  private revision=0;private reporting=false;private pending:PlayerObservation|undefined;
  private readonly unsubscribers:Array<()=>void>;
  constructor(private readonly connection:RoomRealtimeClient,private readonly adapter:PlayerAdapter,private readonly onError:(error:Error)=>void=()=>{}){
    if(connection.api.role!=='host')throw new ApiClientError('FORBIDDEN','Chỉ host được tạo player session.');
    this.unsubscribers=[connection.subscribe(value=>this.changed(value)),adapter.subscribe(value=>this.observed(value))];
  }
  private changed(value:RoomConnection):void{
    if(this.dead)return;
    const wasConnected=this.connected;this.connected=value.phase==='online';this.snapshot=value.snapshot;
    this.adapter.setConnected(this.connected);
    if(value.phase==='terminal'||value.phase==='stopped'){this.pending=undefined;this.identity=null;this.revision++;this.adapter.stop();return;}
    if(!this.connected)return;
    if(!wasConnected)this.identity=null; // Reconcile authoritative identity after transport recovery; never replay local queue.
    void this.synchronize().catch(error=>this.onError(error instanceof Error?error:new Error('Player chưa sẵn sàng.')));
  }
  private async synchronize():Promise<void>{
    const snapshot=this.snapshot;if(!snapshot||!this.connected||this.dead)return;
    const playback=snapshot.playback;
    if(!snapshot.current||!playback.playbackId||!playback.instructionId){this.identity=null;this.revision++;this.adapter.stop();return;}
    const key=`${playback.generation}:${playback.playbackId}`;
    if(key!==this.identity){
      this.identity=key;const revision=++this.revision;
      await this.adapter.cue(snapshot.current.video,{playbackId:playback.playbackId,generation:playback.generation,instructionId:playback.instructionId},playback.positionMs);
      if(this.dead||revision!==this.revision||!this.connected)return;
    }
    this.adapter.setVisible(this.visible);this.adapter.setDesired(playback.desired,playback.instructionId);
  }
  private observed(observation:PlayerObservation):void{
    if(this.dead||!this.connected||observation.generation!==this.snapshot?.playback.generation||observation.playbackId!==this.snapshot.playback.playbackId)return;
    if(this.reporting){
      if(!this.pending||!['ended','error'].includes(this.pending.observed))this.pending=observation;
      return;
    }
    void this.report(observation);
  }
  private async report(observation:PlayerObservation):Promise<void>{
    this.reporting=true;
    try{
      const report:PlayerReport={reportId:newCommandId(),generation:observation.generation,playbackId:observation.playbackId,instructionId:observation.instructionId,observed:observation.observed,positionMs:observation.positionMs,durationMs:observation.durationMs,visible:observation.visible,
        ...(observation.errorCode?{errorCode:observation.errorCode}:{}),...(observation.iframeErrorCode===undefined?{}:{iframeErrorCode:observation.iframeErrorCode})};
      await this.connection.api.report(report);
      if(this.connected&&!this.dead&&['ended','error','blocked','paused'].includes(observation.observed))await this.connection.resync();
    }catch(error){
      if(!this.dead&&this.connected){
        if(error instanceof ApiClientError&&['STALE_PLAYBACK','VERSION_CONFLICT'].includes(error.code))await this.connection.resync().catch(()=>undefined);
        else this.onError(error instanceof Error?error:new Error('Không gửi được trạng thái player.'));
      }
    }finally{
      this.reporting=false;const pending=this.pending;this.pending=undefined;
      if(pending&&!this.dead&&this.connected)this.observed(pending);
    }
  }
  setVisible(visible:boolean):void{this.visible=visible;this.adapter.setVisible(visible);}
  gesture(event?:Event):void{if(this.connected&&!this.dead)this.adapter.playFromUserGesture(event);}
  async transport(type:'player.pause'|'player.resume'|'player.skip'):Promise<void>{
    const playbackId=this.snapshot?.playback.playbackId;if(!playbackId)throw new ApiClientError('STALE_PLAYBACK','Không có bài đang phát.');
    await this.connection.command({commandId:newCommandId(),type,payload:{expectedPlaybackId:playbackId}});
  }
  async retry():Promise<void>{
    await this.connection.resync();
    await this.transport('player.resume');
    this.identity=null;await this.synchronize(); // Explicit host retry only; blocked playback still requires a real OK gesture.
  }
  destroy():void{if(this.dead)return;this.dead=true;this.revision++;this.pending=undefined;for(const unsubscribe of this.unsubscribers)unsubscribe();this.adapter.destroy();}
}
