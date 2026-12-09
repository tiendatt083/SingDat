import {describe,it,expect,vi} from 'vitest';
import {HostApiClient} from '@karaoke/api-client';
import {ApiClientError} from '@karaoke/api-client';

const token='A'.repeat(43),room='tv-room-test';
const failure=(code='SERVICE_UNAVAILABLE')=>({ok:false,error:{code,message:'Lỗi kiểm thử',requestId:'00000000-0000-4000-8000-000000000001'}});
describe('M5 host HTTP boundary',()=>{
  it('M5-U01 enrollment is anonymous, bound fetch receiver is not leaked; credentials only on host routes',async()=>{
    const calls:Array<{url:string;options:RequestInit}>=[];
    const fetcher:typeof fetch=async function(this:unknown,input,options){expect(this).toBeUndefined();calls.push({url:String(input),options:options!});return Response.json({ok:true,data:calls.length===1?{hostId:'host-1',hostToken:token}:null});};
    const client=new HostApiClient(async()=>`Bearer ${token}`,'https://karaoke.test',false,fetcher);
    await client.enroll('B'.repeat(43));await client.activeRoom();expect(new Headers(calls[0]!.options.headers).has('Authorization')).toBe(false);expect(new Headers(calls[1]!.options.headers).get('Authorization')).toBe(`Bearer ${token}`);expect(calls[0]!.options.redirect).toBe('error');expect(calls[1]!.options.credentials).toBe('omit');
  });
  it('M5-U02 rejects untrusted origins, malformed host credentials and room/playlist path injection',async()=>{
    for(const origin of ['http://karaoke.test','https://karaoke.test/path','https://name@karaoke.test'])expect(()=>new HostApiClient(async()=>token,origin)).toThrow();
    const fetcher=vi.fn<typeof fetch>();const client=new HostApiClient(async()=>token,'https://karaoke.test',false,fetcher);
    await expect(client.activeRoom()).rejects.toMatchObject({code:'UNAUTHENTICATED'});expect(()=>client.quota('../other')).toThrow();expect(()=>client.playlist(room,'../bad')).toThrow();expect(fetcher).not.toHaveBeenCalled();
  });
  it('M5-U03 preserves typed errors/retry deadlines, rejects false success and invalid DTOs',async()=>{
    const fetcher=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({...failure('RATE_LIMITED'),error:{...failure('RATE_LIMITED').error,retryAfterMs:5000}},{status:429})).mockResolvedValueOnce(Response.json({ok:true,data:{roomId:'r',code:123}})).mockResolvedValueOnce(Response.json({ok:true,data:null},{status:503}));
    const client=new HostApiClient(async()=>`Bearer ${token}`,'https://karaoke.test',false,fetcher);
    await expect(client.activeRoom()).rejects.toMatchObject({code:'RATE_LIMITED',retryAfterMs:5000});await expect(client.activeRoom()).rejects.toMatchObject({code:'SERVICE_UNAVAILABLE'});await expect(client.activeRoom()).rejects.toBeInstanceOf(ApiClientError);
  });
  it('M5-U04 rejects oversized upstream payload and cancels the reader without retry',async()=>{
    const cancel=vi.fn();const stream=new ReadableStream<Uint8Array>({start(controller){controller.enqueue(new Uint8Array(1024*1024+1));},cancel});
    const fetcher=vi.fn<typeof fetch>().mockResolvedValue(new Response(stream));const client=new HostApiClient(async()=>`Bearer ${token}`,'https://karaoke.test',false,fetcher);
    await expect(client.activeRoom()).rejects.toMatchObject({code:'SERVICE_UNAVAILABLE'});expect(cancel).toHaveBeenCalledTimes(1);expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('M5-U05 explicit search gets unique idempotency key, suggestions carry abort signal and never invoke search',async()=>{
    const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({ok:true,data:[]}));const client=new HostApiClient(async()=>`Bearer ${token}`,'https://karaoke.test',false,fetcher),abort=new AbortController();
    await client.suggest(room,'bài hát',abort.signal);expect(String(fetcher.mock.calls[0]![0])).toContain('/search/suggest');expect(JSON.parse(fetcher.mock.calls[0]![1]!.body as string)).toEqual({q:'bài hát',limit:8});
    expect(()=>client.search(room,{q:'a',mode:'smart'})).toThrow();expect(fetcher).toHaveBeenCalledTimes(1);
    await expect(client.search(room,{q:'bài hát',mode:'smart'})).rejects.toBeInstanceOf(ApiClientError);
    await expect(client.search(room,{q:'bài hát khác',mode:'smart'})).rejects.toBeInstanceOf(ApiClientError);
    const keys=fetcher.mock.calls.slice(1).map(call=>new Headers(call[1]!.headers).get('Idempotency-Key'));expect(keys[0]).toMatch(/^[a-f0-9-]{36}$/);expect(new Set(keys).size).toBe(2);
  });
});
