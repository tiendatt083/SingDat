import {afterEach,expect,it,vi} from 'vitest';
import {commandSchema,playerReportSchema,snapshotSchema} from '@karaoke/contracts';
import type {Snapshot} from '@karaoke/contracts';
import {advanceQueue,QueueFault,reduceQueue} from '@karaoke/core';
import type {QueueState} from '@karaoke/core';
import {ApiClientError,mergeSnapshot,newCommandId,reconnectDelay,RoomApiClient,RoomRealtimeClient} from '@karaoke/api-client';
import {HostPlaybackSession,iframeFailure} from '@karaoke/player';
import {fixtureItem,fixtureSnapshot,fixtureVideo,requestId} from '../fixtures/data';
import {FakePlayerAdapter} from '../fixtures/player';
afterEach(()=>vi.useRealTimers());
const item=(id:string)=>({...fixtureItem,itemId:id,video:{...fixtureVideo,embeddable:true}});
const empty=():QueueState=>({current:null,waiting:[],playback:snapshotSchema.parse(fixtureSnapshot).playback,autoSkipStreak:0});
function options(){let sequence=0;return{id:()=>`fixture-identity-${++sequence}`,actorLabel:'Test',video:{...fixtureVideo,embeddable:true}};}
it('M4-U01 first add starts loading, repeated video uses separate item IDs and caps waiting at100',()=>{
 const opts=options(),add=()=>commandSchema.parse({commandId:requestId,type:'queue.add',payload:{videoId:fixtureVideo.videoId}});
 const first=reduceQueue(empty(),add(),opts);expect(first.current).not.toBeNull();expect(first.playback.observed).toBe('loading');expect(first.playback.desired).toBe('playing');
 const second=reduceQueue(first,add(),opts);expect(second.current?.itemId).not.toBe(second.waiting[0]?.itemId);expect(first.waiting).toHaveLength(0);
 const full={...second,waiting:Array.from({length:100},(_,i)=>({...item(`item-${i}`),position:i}))};expect(()=>reduceQueue(full,add(),opts)).toThrow(QueueFault);
});
it('M4-U02 move/priority/remove only waiting and stable reindex; invalid move leaves original untouched',()=>{
 const state={...empty(),current:item('current'),waiting:[item('a'),item('b'),item('c')]};const opts=options();
 const move=commandSchema.parse({commandId:requestId,expectedVersion:1,type:'queue.move',payload:{itemId:'c',beforeItemId:'a'}});
 const moved=reduceQueue(state,move,opts);expect(moved.waiting.map(value=>value.itemId)).toEqual(['c','a','b']);expect(moved.waiting.map(value=>value.position)).toEqual([0,1,2]);
 expect(()=>reduceQueue(state,commandSchema.parse({...move,payload:{itemId:'current',beforeItemId:null}}),opts)).toThrow(QueueFault);expect(state.waiting.map(value=>value.itemId)).toEqual(['a','b','c']);
 const priority=reduceQueue(moved,commandSchema.parse({commandId:requestId,type:'queue.priority',payload:{itemId:'b'}}),opts);expect(priority.waiting[0]?.itemId).toBe('b');
 const removed=reduceQueue(priority,commandSchema.parse({commandId:requestId,expectedVersion:1,type:'queue.remove',payload:{itemId:'a'}}),opts);expect(removed.waiting.map(value=>value.itemId)).toEqual(['b','c']);
});
it('M4-U03 skip uses playback compare; desired pause/resume retain actual observed state',()=>{
 const opts=options(),state=reduceQueue(empty(),commandSchema.parse({commandId:requestId,type:'queue.add',payload:{videoId:fixtureVideo.videoId}}),opts);state.playback.observed='playing';state.waiting=[item('next')];
 const paused=reduceQueue(state,commandSchema.parse({commandId:requestId,type:'player.pause',payload:{expectedPlaybackId:state.playback.playbackId}}),opts);expect(paused.playback.desired).toBe('paused');expect(paused.playback.observed).toBe('playing');
 const skipped=reduceQueue(state,commandSchema.parse({commandId:requestId,type:'player.skip',payload:{expectedPlaybackId:state.playback.playbackId}}),opts);expect(skipped.current?.itemId).toBe('next');expect(skipped.waiting).toHaveLength(0);
 expect(()=>reduceQueue(skipped,commandSchema.parse({commandId:requestId,type:'player.skip',payload:{expectedPlaybackId:state.playback.playbackId}}),opts)).toThrow(QueueFault);advanceQueue(skipped,opts.id);expect(skipped.current).toBeNull();expect(skipped.playback.desired).toBe('idle');
});
it('M4-U04 playNow confirmation and stale playback fail before replacing current',()=>{
 const state={...empty(),current:item('old'),waiting:[item('new')],playback:{...empty().playback,playbackId:'old-playback',instructionId:'instruction'}};
 expect(()=>commandSchema.parse({commandId:requestId,type:'player.playNow',payload:{itemId:'new',expectedPlaybackId:'old-playback',confirmInterrupt:false}})).toThrow();
 const next=reduceQueue(state,commandSchema.parse({commandId:requestId,type:'player.playNow',payload:{itemId:'new',expectedPlaybackId:'old-playback',confirmInterrupt:true}}),options());expect(next.current?.itemId).toBe('new');expect(next.waiting).toHaveLength(0);expect(next.playback.playbackId).not.toBe('old-playback');
});
it('M4-U05 documented IFrame errors classify definite unavailability separately from identity/transient',()=>{
 for(const code of [100,101,150])expect(iframeFailure(code)).toEqual({errorCode:'VIDEO_UNAVAILABLE',iframeErrorCode:code});expect(iframeFailure(153).errorCode).toBe('PLAYER_IDENTITY');for(const code of [2,5,999])expect(iframeFailure(code).errorCode).toBe('YOUTUBE_UNAVAILABLE');
});
it('M4-U06 snapshot merge ignores lower version, cross room and older same-version observation',()=>{
 const before=snapshotSchema.parse({...fixtureSnapshot,version:5,serverNow:5000,playback:{...fixtureSnapshot.playback,playbackId:'playback',observedAt:4000}});
 expect(mergeSnapshot(before,{...before,version:4})).toBe(before);expect(mergeSnapshot(before,{...before,roomId:'wrong'})).toBe(before);expect(mergeSnapshot(before,{...before,serverNow:6000,playback:{...before.playback,observedAt:3000}})).toBe(before);
 const newer={...before,serverNow:6000,playback:{...before.playback,observedAt:5000,positionMs:1000}};expect(mergeSnapshot(before,newer)).toBe(newer);expect(mergeSnapshot(before,{...before,version:6})).not.toBe(before);
});
it('M4-U07 reconnect jitter is bounded1–30s and UUID uses browser CSPRNG-compatible shape',()=>{
 expect(reconnectDelay(0,0)).toBe(1000);expect(reconnectDelay(0,1)).toBe(1200);expect(reconnectDelay(999,1)).toBe(30000);expect(new Set(Array.from({length:100},()=>newCommandId())).size).toBe(100);expect(newCommandId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
it('M4-U08 Room API binds UUID/header, strictly parses responses and does not retry mutation',async()=>{
 const fetchImpl=vi.fn<typeof fetch>().mockResolvedValue(Response.json({ok:true,data:{commandId:requestId,accepted:true,version:3}}));const api=new RoomApiClient({roomId:'room-test',role:'web',baseUrl:'https://karaoke.test',fetchImpl});
 await api.command({commandId:requestId,type:'player.skip',payload:{expectedPlaybackId:'current'}});const call=fetchImpl.mock.calls[0]!;expect(new Headers(call[1]?.headers).get('Idempotency-Key')).toBe(requestId);expect(call[1]?.credentials).toBe('same-origin');
 fetchImpl.mockRejectedValue(new Error('network with private diagnostics'));await expect(api.command({commandId:requestId,type:'player.skip',payload:{expectedPlaybackId:'current'}})).rejects.toThrow('Mất kết nối dịch vụ');expect(fetchImpl).toHaveBeenCalledTimes(2);
 const denied=new RoomApiClient({roomId:'room-test',role:'web',baseUrl:'https://karaoke.test',fetchImpl});expect(()=>denied.report({reportId:requestId,generation:1,playbackId:'p',observed:'playing',positionMs:1,durationMs:null,visible:true})).toThrow(ApiClientError);
});
class TestSocket {
 readyState=0;onopen:((event:Event)=>void)|null=null;onmessage:((event:MessageEvent)=>void)|null=null;onclose:((event:CloseEvent)=>void)|null=null;onerror:((event:Event)=>void)|null=null;
 sent:string[]=[];open(){this.readyState=1;this.onopen?.(new Event('open'));}send(value:string){this.sent.push(value);}close(code=1000){this.readyState=3;this.onclose?.({code} as CloseEvent);}message(value:unknown){this.onmessage?.({data:JSON.stringify(value)} as MessageEvent);}
}
async function clientFixture(initial:Snapshot=snapshotSchema.parse(fixtureSnapshot),role:'host'|'web'='host'){
 vi.useFakeTimers();let snapshot=initial;const sockets:TestSocket[]=[],addresses:Array<{url:string;protocols:string[]}>=[],calls:Array<{path:string;body:unknown}>=[];
 const fetchImpl=vi.fn<typeof fetch>(async(input,init)=>{
  const path=new URL(String(input)).pathname;const body=init?.body?JSON.parse(String(init.body)):undefined;calls.push({path,body});
  if(path.endsWith('/state'))return Response.json({ok:true,data:snapshot});if(path.endsWith('/ws-ticket'))return Response.json({ok:true,data:{ticket:'A'.repeat(43),expiresAt:1900000030000}});
  return Response.json({ok:true,data:{commandId:body?.commandId??body?.reportId,version:snapshot.version,accepted:true}});
 });
 const api=new RoomApiClient({roomId:'room-test',role,baseUrl:'https://karaoke.test',hostAuthorization:async()=>`Bearer ${'H'.repeat(43)}`,fetchImpl});
 const client=new RoomRealtimeClient(api,{random:()=>0,socketFactory:(url,protocols)=>{addresses.push({url,protocols});const socket=new TestSocket();sockets.push(socket);return socket as unknown as WebSocket;}});
 client.start();await vi.advanceTimersByTimeAsync(1);sockets[0]!.open();sockets[0]!.message({type:'room.snapshot',version:initial.version,serverNow:initial.serverNow,data:initial});await vi.advanceTimersByTimeAsync(1);expect(client.state.phase).toBe('online');
 return{client,sockets,addresses,calls,setSnapshot:(value:Snapshot)=>{snapshot=value;}};
}
it('M4-U09 realtime reconnect gets a fresh ticket/snapshot, rejects offline commands and never replays them',async()=>{
 const fixture=await clientFixture();const {client,sockets,addresses,calls}=fixture;expect(addresses[0]?.url).toBe('wss://karaoke.test/ws/rooms/room-test');expect(addresses[0]?.protocols[1]).toMatch(/^ticket\./);sockets[0]!.close(1006);expect(client.state.phase).toBe('offline');
 await expect(client.command({commandId:requestId,type:'player.skip',payload:{expectedPlaybackId:'p'}})).rejects.toThrow('Hãy đợi đồng bộ');const next=snapshotSchema.parse({...fixtureSnapshot,version:7});fixture.setSnapshot(next);await vi.advanceTimersByTimeAsync(1001);expect(sockets).toHaveLength(2);sockets[1]!.open();sockets[1]!.message({type:'room.snapshot',version:next.version,serverNow:next.serverNow,data:next});await vi.advanceTimersByTimeAsync(1);expect(client.state.snapshot?.version).toBe(7);expect(calls.filter(call=>call.path.endsWith('/commands'))).toHaveLength(0);client.stop();
});
it('M4-U10 event version gap resyncs GET and old/same-version stale events do not regress snapshot',async()=>{
 const {client,sockets,setSnapshot,calls}=await clientFixture();const next=snapshotSchema.parse({...fixtureSnapshot,version:5,serverNow:2000});setSnapshot(next);sockets[0]!.message({type:'room.snapshot',version:5,serverNow:2000,data:next});await vi.advanceTimersByTimeAsync(1);expect(client.state.snapshot?.version).toBe(5);expect(calls.filter(call=>call.path.endsWith('/state'))).toHaveLength(2);
 sockets[0]!.message({type:'room.snapshot',version:1,serverNow:1000,data:{...fixtureSnapshot,version:1}});expect(client.state.snapshot?.version).toBe(5);client.stop();
});
it('M4-U11 close/revoke is terminal, clears snapshot and schedules no reconnect',async()=>{
 const {client,sockets,calls}=await clientFixture();sockets[0]!.message({type:'session.revoked',version:1,serverNow:1001,data:{roomId:'room-test',reason:'host_revoked'}});expect(client.state.phase).toBe('terminal');expect(client.state.snapshot).toBeNull();const count=calls.length;await vi.advanceTimersByTimeAsync(60000);expect(calls).toHaveLength(count);client.stop();
});
it('M4-U12 silent socket handshake/heartbeat triggers bounded recovery with no player mutations',async()=>{
 const {client,sockets,calls}=await clientFixture();await vi.advanceTimersByTimeAsync(30000);expect(sockets[0]?.sent).toContain('{"type":"ping"}');await vi.advanceTimersByTimeAsync(15000);expect(client.state.phase).toBe('offline');await vi.advanceTimersByTimeAsync(1001);expect(sockets).toHaveLength(2);await vi.advanceTimersByTimeAsync(10000);expect(client.state.phase).toBe('offline');expect(calls.filter(call=>call.path.endsWith('/commands'))).toHaveLength(0);client.stop();
});
it('M4-U13 host session sends only matching actual adapter observations; offline ENDED is discarded',async()=>{
 const initial=snapshotSchema.parse({...fixtureSnapshot,current:item('current'),waiting:[{...item('next'),position:0}],playback:{...fixtureSnapshot.playback,playbackId:'p',instructionId:'i',generation:1,desired:'playing',observed:'loading'}});
 const {client,sockets,calls}=await clientFixture(initial),adapter=new FakePlayerAdapter(),errors:Error[]=[];const session=new HostPlaybackSession(client,adapter,error=>errors.push(error));await vi.advanceTimersByTimeAsync(1);expect(adapter.cues).toHaveLength(1);
 adapter.emit({playbackId:'old',instructionId:'old',generation:0,observed:'ended',positionMs:1000,durationMs:1000,visible:true});await vi.advanceTimersByTimeAsync(1);expect(calls.filter(call=>call.path.endsWith('/player-report'))).toHaveLength(0);
 adapter.emit({playbackId:'p',instructionId:'i',generation:1,observed:'playing',positionMs:1000,durationMs:null,visible:true});await vi.advanceTimersByTimeAsync(1);expect(calls.filter(call=>call.path.endsWith('/player-report'))).toHaveLength(1);
 sockets[0]!.close(1006);adapter.emit({playbackId:'p',instructionId:'i',generation:1,observed:'ended',positionMs:1000,durationMs:1000,visible:true});await vi.advanceTimersByTimeAsync(1);expect(calls.filter(call=>call.path.endsWith('/player-report'))).toHaveLength(1);expect(adapter.connected).toBe(false);expect(errors).toHaveLength(0);session.destroy();expect(adapter.destroyed).toBe(true);client.stop();
});
it('M4-U14 coalescing a blocked report never drops a later actual playing observation',async()=>{
 const initial=snapshotSchema.parse({...fixtureSnapshot,current:item('current'),playback:{...fixtureSnapshot.playback,playbackId:'p',instructionId:'i',generation:1,desired:'playing',observed:'loading'}});
 const{client}=await clientFixture(initial),adapter=new FakePlayerAdapter();const ack={commandId:requestId,version:1,accepted:true as const};let release!:(value:typeof ack)=>void;
 const held=new Promise<typeof ack>(resolve=>{release=resolve;});const reports=vi.fn<typeof client.api.report>().mockReturnValueOnce(held).mockResolvedValue(ack);client.api.report=reports;
 const session=new HostPlaybackSession(client,adapter);await vi.advanceTimersByTimeAsync(1);const identity={playbackId:'p',instructionId:'i',generation:1,positionMs:0,durationMs:null,visible:true};
 adapter.emit({...identity,observed:'ready'});adapter.emit({...identity,observed:'blocked',errorCode:'PLAYER_BLOCKED'});adapter.emit({...identity,observed:'playing'});expect(reports).toHaveBeenCalledTimes(1);release(ack);await vi.advanceTimersByTimeAsync(1);expect(reports).toHaveBeenCalledTimes(2);expect(reports.mock.calls[1]?.[0].observed).toBe('playing');session.destroy();client.stop();
});
it('M4-U15 Web terminal event makes a cleanup read for HttpOnly cookie, never joins again',async()=>{
 const{client,sockets,calls}=await clientFixture(snapshotSchema.parse(fixtureSnapshot),'web');const reads=calls.filter(call=>call.path.endsWith('/state')).length;
 sockets[0]!.message({type:'room.closed',version:1,serverNow:1001,data:{roomId:'room-test',reason:'host_closed'}});await vi.advanceTimersByTimeAsync(1);expect(client.state.phase).toBe('terminal');expect(client.state.snapshot).toBeNull();expect(calls.filter(call=>call.path.endsWith('/state')).length).toBe(reads+1);expect(calls.some(call=>call.path.endsWith('/join'))).toBe(false);client.stop();
});
it('M4-U16 reports cannot pair playing with an error code or disguise153 as a skippable failure',()=>{
 const report={reportId:requestId,generation:1,playbackId:'p',observed:'playing',positionMs:1,durationMs:null,visible:true};
 expect(playerReportSchema.safeParse({...report,errorCode:'VIDEO_UNAVAILABLE'}).success).toBe(false);expect(playerReportSchema.safeParse({...report,observed:'error',errorCode:'VIDEO_UNAVAILABLE',iframeErrorCode:153}).success).toBe(false);expect(playerReportSchema.safeParse({...report,observed:'blocked'}).success).toBe(false);expect(playerReportSchema.safeParse({...report,observed:'error',errorCode:'PLAYER_IDENTITY',iframeErrorCode:153}).success).toBe(true);
});
it('M4-U17 stale-generation WS error is terminal and cannot cause two hosts to reconnect-takeover in a loop',async()=>{
 const{client,sockets,calls}=await clientFixture();sockets[0]!.message({type:'error',version:1,serverNow:1001,data:{code:'STALE_PLAYBACK',message:'Host taken over',requestId}});expect(client.state.phase).toBe('terminal');expect(client.state.snapshot).toBeNull();const count=calls.length;await vi.advanceTimersByTimeAsync(60000);expect(calls).toHaveLength(count);client.stop();
});
it('M4-U18 HTTP resync cannot adopt another host generation while its own WS channel is still old',async()=>{
 const initial=snapshotSchema.parse({...fixtureSnapshot,playback:{...fixtureSnapshot.playback,generation:1}});const{client,setSnapshot}=await clientFixture(initial);
 setSnapshot({...initial,version:initial.version+1,playback:{...initial.playback,generation:2}});await client.resync();expect(client.state.phase).toBe('terminal');expect(client.state.snapshot).toBeNull();expect(client.state.error?.code).toBe('STALE_PLAYBACK');client.stop();
});
