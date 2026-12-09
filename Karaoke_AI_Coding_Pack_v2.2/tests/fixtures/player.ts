// TEST ONLY. Deliberately emitted observations are synthetic, never actual YouTube playback evidence.
import type { Desired, Video } from '@karaoke/contracts';
import type { PlaybackIdentity, PlayerAdapter, PlayerObservation } from '@karaoke/player';
export class FakePlayerAdapter implements PlayerAdapter {
  identity:PlaybackIdentity|null=null;desired:Desired='idle';connected=true;visible=true;
  cues:Array<{video:Video;identity:PlaybackIdentity;positionMs:number}>=[];
  destroyed=false;gestures=0;pauses=0;
  private readonly listeners=new Set<(value:PlayerObservation)=>void>();
  async cue(video:Video,identity:PlaybackIdentity,positionMs=0){this.identity={...identity};this.cues.push({video,identity,positionMs});}
  setDesired(desired:Desired,instructionId:string){this.desired=desired;if(this.identity)this.identity={...this.identity,instructionId};}
  playFromUserGesture(){this.gestures++;}
  pause(){this.pauses++;}
  setVisible(value:boolean){this.visible=value;}
  setConnected(value:boolean){this.connected=value;}
  stop(){this.identity=null;}
  subscribe(listener:(value:PlayerObservation)=>void){this.listeners.add(listener);return()=>this.listeners.delete(listener);}
  emit(value:PlayerObservation){for(const listener of this.listeners)listener(value);}
  destroy(){this.destroyed=true;this.listeners.clear();}
}
