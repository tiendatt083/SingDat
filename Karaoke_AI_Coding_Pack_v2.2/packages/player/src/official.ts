import { videoSchema } from '@karaoke/contracts';
import type { Desired, ErrorCode, Observed, Video } from '@karaoke/contracts';
import { PlayerAdapterError } from './index';
import type { PlaybackIdentity, PlayerAdapter, PlayerObservation } from './index';

interface YouTubePlayer {
  cueVideoById(value: { videoId: string; startSeconds: number }): void;
  playVideo(): void; pauseVideo(): void; stopVideo(): void; destroy(): void;
  getPlayerState(): number; getCurrentTime(): number; getDuration(): number;
  getVideoData(): { video_id?: string }; getIframe(): HTMLIFrameElement;
}
interface YouTubeOptions {
  width: string; height: string;
  playerVars: { origin: string; enablejsapi: 1; playsinline: 1; controls: 1; autoplay: 0; fs: 1 };
  events: { onReady(): void; onStateChange(event: { data: number }): void; onError(event: { data: number }): void; onAutoplayBlocked(): void };
}
declare global {
  interface Window {
    YT?: { Player: new (element: HTMLElement, options: YouTubeOptions) => YouTubePlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}
const loaders=new WeakMap<Window,Promise<void>>();
const mounted=new WeakSet<Document>();
function loadApi(win: Window, doc: Document): Promise<void> {
  if(win.YT?.Player)return Promise.resolve();
  const previous=loaders.get(win);if(previous)return previous;
  const promise=new Promise<void>((resolve,reject)=>{
    const original=win.onYouTubeIframeAPIReady;
    const script=doc.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;
    const finish=(error?:Error)=>{
      win.clearTimeout(timeout);script.onerror=null;
      if(win.onYouTubeIframeAPIReady===ready){if(original)win.onYouTubeIframeAPIReady=original;else delete win.onYouTubeIframeAPIReady;}
      if(error){script.remove();loaders.delete(win);reject(error);}else resolve();
    };
    const ready=()=>{try{original?.();}finally{finish(win.YT?.Player?undefined:new PlayerAdapterError('YOUTUBE_UNAVAILABLE','API player chưa sẵn sàng.'));}};
    const timeout=win.setTimeout(()=>finish(new PlayerAdapterError('YOUTUBE_UNAVAILABLE','Hết thời gian tải YouTube player. Hãy thử lại.')),15000);
    win.onYouTubeIframeAPIReady=ready;
    script.onerror=()=>finish(new PlayerAdapterError('YOUTUBE_UNAVAILABLE','Không tải được YouTube player. Hãy kiểm tra mạng.'));
    doc.head.appendChild(script);
  });
  loaders.set(win,promise);return promise;
}
export function iframeFailure(code: number): { errorCode: ErrorCode; iframeErrorCode?: PlayerObservation['iframeErrorCode'] } {
  const known=[2,5,100,101,150,153].includes(code);
  return { errorCode:code===153?'PLAYER_IDENTITY':[100,101,150].includes(code)?'VIDEO_UNAVAILABLE':'YOUTUBE_UNAVAILABLE',
    ...(known?{iframeErrorCode:code as NonNullable<PlayerObservation['iframeErrorCode']>}:{}) };
}
export class OfficialPlayer implements PlayerAdapter {
  private player!:YouTubePlayer;
  private identity:PlaybackIdentity|null=null;
  private videoId:string|null=null;
  private desired:Desired='idle';
  private visible=true;private connected=true;private dead=false;private cued=false;private armedEnd=false;
  private blocked=false;private failed=false;private attempted:string|null=null;private pauseReconciled:string|null=null;
  private pauseInstruction:string|null=null;
  private readonly listeners=new Set<(observation:PlayerObservation)=>void>();
  private timer:number|undefined;
  private constructor(private readonly element:HTMLElement,private readonly win:Window,private readonly doc:Document) {}
  static async create(element:HTMLElement,options:{allowLoopback?:boolean}={}):Promise<OfficialPlayer>{
    const doc=element.ownerDocument,win=doc.defaultView;
    if(!win)throw new PlayerAdapterError('PLAYER_IDENTITY','Thiếu browser context cho player.');
    const url=new URL(win.location.href),loopback=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
    if(url.protocol!=='https:'&&!(options.allowLoopback&&loopback&&url.protocol==='http:'))throw new PlayerAdapterError('PLAYER_IDENTITY','Player cần HTTPS host surface có danh tính/referrer hợp lệ.');
    if(mounted.has(doc))throw new PlayerAdapterError('INVALID_COMMAND','Chỉ được tạo một player trên host.');
    const rect=element.getBoundingClientRect();
    if(rect.width<200||rect.height<200)throw new PlayerAdapterError('INVALID_COMMAND','Vùng player phải lớn ít nhất 200 × 200.');
    mounted.add(doc);
    try{await loadApi(win,doc);const adapter=new OfficialPlayer(element,win,doc);await adapter.initialize(url.origin);return adapter;}
    catch(error){mounted.delete(doc);throw error;}
  }
  private async initialize(origin:string):Promise<void>{
    const placeholder=this.doc.createElement('div');while(this.element.firstChild)this.element.removeChild(this.element.firstChild);this.element.appendChild(placeholder);
    try{
      await new Promise<void>((resolve,reject)=>{
        const timeout=this.win.setTimeout(()=>reject(new PlayerAdapterError('YOUTUBE_UNAVAILABLE','Player chưa phản hồi ready.')),15000);
        this.player=new this.win.YT!.Player(placeholder,{width:'100%',height:'100%',playerVars:{origin,enablejsapi:1,playsinline:1,controls:1,autoplay:0,fs:1},events:{
          onReady:()=>{this.win.clearTimeout(timeout);resolve();},onStateChange:event=>this.state(event.data),
          onError:event=>this.error(event.data),onAutoplayBlocked:()=>{if(this.identity){this.blocked=true;this.emit('blocked',{errorCode:'PLAYER_BLOCKED'});}}
        }});
        const iframe=this.player.getIframe();iframe.referrerPolicy='strict-origin-when-cross-origin';iframe.title='YouTube video player';iframe.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
      });
    }catch(error){this.player?.destroy();throw error;}
    this.doc.addEventListener('visibilitychange',this.visibilityChanged);
    this.win.addEventListener('offline',this.offline);
    this.timer=this.win.setInterval(()=>{
      if(!this.isVisible()){this.pause();return;}
      if(this.identity&&this.connected&&!this.failed&&!this.blocked&&this.cued&&this.player.getPlayerState()===1)this.emit('playing');
    },30000);
  }
  private readonly visibilityChanged=()=>{if(this.doc.visibilityState==='hidden')this.pause();};
  private readonly offline=()=>this.setConnected(false);
  private isVisible():boolean{
    const rect=this.element.getBoundingClientRect();
    const visibleWidth=Math.min(rect.right,this.win.innerWidth)-Math.max(rect.left,0),visibleHeight=Math.min(rect.bottom,this.win.innerHeight)-Math.max(rect.top,0);
    return this.visible&&this.doc.visibilityState!=='hidden'&&visibleWidth>=200&&visibleHeight>=200&&this.element.getClientRects().length>0;
  }
  private emit(observed:Observed,error:Partial<Pick<PlayerObservation,'errorCode'|'iframeErrorCode'>>={}):void{
    if(!this.identity||this.dead)return;
    const seconds=this.player.getCurrentTime(),duration=this.player.getDuration();
    const observation:PlayerObservation={...this.identity,observed,positionMs:Number.isFinite(seconds)&&seconds>=0?Math.floor(seconds*1000):0,durationMs:Number.isFinite(duration)&&duration>0?Math.floor(duration*1000):null,visible:this.isVisible(),...error};
    for(const listener of this.listeners)listener(observation);
  }
  private state(value:number):void{
    if(!this.identity||this.dead||this.player.getVideoData().video_id!==this.videoId||this.player.getPlayerState()!==value)return;
    if(this.failed)return; // Pause acknowledgments after a failure must not erase 153/network/invalid-video diagnostics.
    if(value===5){this.cued=true;this.emit('ready');this.applyDesired();return;}
    if(!this.cued)return; // Late previous-cue events cannot advance a new identity before CUED.
    if(value===1){
      if(!this.isVisible()||!this.connected){this.pause();return;}
      this.blocked=false;this.failed=false;this.armedEnd=true;this.emit('playing');
      if(this.desired==='paused'&&this.pauseReconciled!==this.identity.instructionId){this.pauseReconciled=this.identity.instructionId;this.pause();}
    }else if(value===2)this.emit('paused');
    else if(value===3)this.emit('buffering');
    else if(value===0&&this.armedEnd&&!this.failed&&!this.blocked&&this.connected&&this.isVisible()){this.armedEnd=false;this.emit('ended');}
  }
  private error(code:number):void{
    if(!this.identity||this.dead||this.failed)return;
    this.failed=true;this.armedEnd=false;this.emit('error',iframeFailure(code));
  }
  async cue(video:Video,identity:PlaybackIdentity,positionMs=0):Promise<void>{
    videoSchema.parse(video);
    if(this.dead)throw new PlayerAdapterError('SERVICE_UNAVAILABLE','Player đã đóng.');
    this.identity={...identity};this.videoId=video.videoId;this.cued=false;this.armedEnd=false;this.blocked=false;this.failed=false;this.attempted=null;this.pauseReconciled=null;this.pauseInstruction=null;
    this.player.cueVideoById({videoId:video.videoId,startSeconds:Math.max(0,positionMs)/1000});this.emit('loading');
  }
  setDesired(desired:Desired,instructionId:string):void{
    if(!this.identity||this.dead)return;
    this.identity={...this.identity,instructionId};this.desired=desired;
    if(desired==='idle'){this.stop();return;}this.applyDesired();
  }
  private applyDesired():void{
    if(this.desired==='paused'){if(this.identity&&this.pauseInstruction!==this.identity.instructionId){this.pauseInstruction=this.identity.instructionId;this.pause();}return;}
    if(this.desired!=='playing'||!this.identity||!this.cued||this.blocked||this.failed||!this.connected||!this.isVisible()||this.attempted===this.identity.instructionId)return;
    this.attempted=this.identity.instructionId;this.player.playVideo();
  }
  playFromUserGesture(event?:Event):void{
    const active=(this.win.navigator as Navigator & {userActivation?:{isActive:boolean}}).userActivation?.isActive;
    if(!event?.isTrusted&&!active)throw new PlayerAdapterError('PLAYER_BLOCKED','Cần bấm OK hoặc nút phát trực tiếp trên host.');
    if(!this.identity||!this.cued||this.failed||!this.connected||!this.isVisible())return;
    this.blocked=false;this.attempted=this.identity.instructionId;this.player.playVideo();
  }
  pause():void{if(!this.dead&&this.identity&&this.player.getPlayerState()!==2)this.player.pauseVideo();}
  setVisible(visible:boolean):void{this.visible=visible;if(!visible)this.pause();}
  setConnected(connected:boolean):void{this.connected=connected;if(!connected){this.armedEnd=false;this.pause();}}
  stop():void{if(this.dead)return;this.identity=null;this.videoId=null;this.cued=false;this.armedEnd=false;this.desired='idle';this.player.stopVideo();}
  subscribe(listener:(observation:PlayerObservation)=>void):()=>void{this.listeners.add(listener);return()=>this.listeners.delete(listener);}
  destroy():void{if(this.dead)return;this.stop();this.dead=true;if(this.timer!==undefined)this.win.clearInterval(this.timer);this.doc.removeEventListener('visibilitychange',this.visibilityChanged);this.win.removeEventListener('offline',this.offline);this.player.destroy();this.listeners.clear();mounted.delete(this.doc);}
}
