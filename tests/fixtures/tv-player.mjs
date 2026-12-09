// TEST ONLY. Official adapter consumes this intercepted API; there is no real media or sound.
export const tvPlayerFixture=`
window.__TV_PLAYER_FIXTURE__={created:0,plays:0,pauses:0,blocked:0,gesture:false,player:null};
window.YT={Player:class{
 constructor(element,options){this.options=options;this.state=-1;this.position=0;this.videoId='';this.iframe=document.createElement('iframe');this.iframe.src='https://www.youtube.com/embed/TEST_FIXTURE_ONLY';element.replaceWith(this.iframe);window.__TV_PLAYER_FIXTURE__.created++;window.__TV_PLAYER_FIXTURE__.player=this;queueMicrotask(()=>options.events.onReady());}
 cueVideoById(value){this.videoId=value.videoId;this.position=value.startSeconds;this.state=5;queueMicrotask(()=>this.options.events.onStateChange({data:5}));}
 playVideo(){window.__TV_PLAYER_FIXTURE__.plays++;if(!window.__TV_PLAYER_FIXTURE__.gesture){window.__TV_PLAYER_FIXTURE__.blocked++;queueMicrotask(()=>this.options.events.onAutoplayBlocked());return;}this.state=1;queueMicrotask(()=>this.options.events.onStateChange({data:1}));}
 pauseVideo(){window.__TV_PLAYER_FIXTURE__.pauses++;if(this.state===2)return;this.state=2;queueMicrotask(()=>this.options.events.onStateChange({data:2}));}
 stopVideo(){this.state=-1;}getPlayerState(){return this.state;}getCurrentTime(){return this.position;}getDuration(){return 192;}getVideoData(){return{video_id:this.videoId};}getIframe(){return this.iframe;}destroy(){this.iframe.remove();}
 fail(code){this.options.events.onError({data:code});}ended(){this.state=0;this.options.events.onStateChange({data:0});}
}};window.onYouTubeIframeAPIReady();`;
