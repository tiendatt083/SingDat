import {expect,it,vi} from 'vitest';
import {WebApiClient} from '@karaoke/api-client';
import {consumeWebEntry,moveWaiting} from '../../apps/web/src/session';
import {fixtureItem,fixtureSnapshot,requestId} from '../fixtures/data';
import {snapshotSchema} from '@karaoke/contracts';
const origin='https://karaoke.test';
it('M7-U01 consumes valid QR in memory and strips fragment/query before network; malformed QR never joins',()=>{
 const replace=vi.fn(),token=`room.${'A'.repeat(43)}`;
 expect(consumeWebEntry(new URL(origin+'/join#token='+token),replace)).toEqual({qrToken:token});expect(replace).toHaveBeenCalledWith('/join');
 expect(consumeWebEntry(new URL(origin+'/join?token=bad'),replace)).toEqual({});
 expect(consumeWebEntry(new URL(origin+'/join#token=bad'),replace)).toEqual({invalid:true});
 expect(consumeWebEntry(new URL(origin+'/join#token='+token+'&extra=1'),replace)).toEqual({invalid:true});
 expect(consumeWebEntry(new URL(origin+'/room/valid-room'),replace)).toEqual({roomId:'valid-room'});
 expect(consumeWebEntry(new URL(origin+'/room/bad%2Fid'),replace)).toEqual({invalid:true});
});
it('M7-U02 cookie client rejects unsafe origins/path injection and has no host/admin/player reporting facade',()=>{
 for(const base of ['http://karaoke.test','https://user@karaoke.test','https://karaoke.test/path','https://karaoke.test?token=x'])expect(()=>new WebApiClient(base)).toThrow();
 const fetcher=vi.fn<typeof fetch>(),client=new WebApiClient(origin,false,fetcher);expect(()=>client.quota('../other')).toThrow();expect(()=>client.playlist('r','../bad')).toThrow();expect(fetcher).not.toHaveBeenCalled();for(const method of ['admin','enroll','report','create','devices','joinInfo'])expect(method in client).toBe(false);
});
it('M7-U03 sends same-origin cookies/CSRF header, never bearer; preserves typed errors and cancels oversized response',async()=>{
 const failure={ok:false,error:{code:'ROOM_FULL',message:'Phòng đã đủ 5 phiên.',requestId,retryAfterMs:5000}},fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json(failure,{status:409}));
 const client=new WebApiClient(origin,false,fetcher);await expect(client.join({code:'000123',requestId})).rejects.toMatchObject({code:'ROOM_FULL',retryAfterMs:5000});const init=fetcher.mock.calls[0]![1]!;expect(init.credentials).toBe('same-origin');expect(init.redirect).toBe('error');expect(new Headers(init.headers).get('X-Karaoke-Request')).toBe('1');expect(new Headers(init.headers).has('Authorization')).toBe(false);expect(JSON.parse(String(init.body)).code).toBe('000123');
 const cancel=vi.fn();fetcher.mockResolvedValueOnce(new Response(new ReadableStream<Uint8Array>({start(c){c.enqueue(new Uint8Array(1024*1024+1));},cancel})));await expect(client.quota('r')).rejects.toMatchObject({code:'SERVICE_UNAVAILABLE'});expect(cancel).toHaveBeenCalledTimes(1);expect(fetcher).toHaveBeenCalledTimes(2);
});
it('M7-U04 rejects false HTTP success, malformed/mismatched join snapshot and numeric code before fetch',async()=>{
 const fetcher=vi.fn<typeof fetch>(),client=new WebApiClient(origin,false,fetcher);await expect(client.join({code:123 as unknown as string,requestId})).rejects.toThrow();expect(fetcher).not.toHaveBeenCalled();
 fetcher.mockResolvedValueOnce(Response.json({ok:true,data:{roomId:'other',snapshot:fixtureSnapshot}}));await expect(client.join({code:'000123',requestId})).rejects.toMatchObject({code:'FORBIDDEN'});
 fetcher.mockResolvedValueOnce(Response.json({ok:true,data:[]},{status:503}));await expect(client.playlists('r')).rejects.toMatchObject({code:'SERVICE_UNAVAILABLE'});
});
it('M7-U05 suggestions are bounded/cancelable; explicit search uses a new nonce without automatic retry',async()=>{
 const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({ok:true,data:[]})),client=new WebApiClient(origin,false,fetcher),abort=new AbortController();await client.suggest('r','ca',abort.signal);expect(String(fetcher.mock.calls[0]![0])).toContain('/suggest');expect(fetcher.mock.calls[0]![1]!.signal).toBeInstanceOf(AbortSignal);
 for(let i=0;i<2;i++)await expect(client.search('r',{q:'bài hát',mode:'smart'})).rejects.toMatchObject({code:'SERVICE_UNAVAILABLE'});const keys=fetcher.mock.calls.slice(1).map(call=>new Headers(call[1]!.headers).get('Idempotency-Key'));expect(new Set(keys).size).toBe(2);expect(fetcher).toHaveBeenCalledTimes(3);
});
it('M7-U06 move binds captured version/item IDs without mutating snapshot; rejects removed/current/self targets',()=>{
 const state=snapshotSchema.parse({...fixtureSnapshot,version:7,waiting:[{...fixtureItem,itemId:'a',position:0},{...fixtureItem,itemId:'b',position:1}]});const value=moveWaiting(state,'b','a');expect(value).toMatchObject({type:'queue.move',expectedVersion:7,payload:{itemId:'b',beforeItemId:'a'}});expect(state.waiting.map(x=>x.itemId)).toEqual(['a','b']);for(const [id,before] of [['b','b'],['gone','a'],['a','gone']])expect(()=>moveWaiting(state,id!,before!)).toThrow();
});
