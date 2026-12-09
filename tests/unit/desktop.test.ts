import {it,expect,vi} from 'vitest';
import {mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {resolve,join,relative} from 'node:path';
import {randomUUID} from 'node:crypto';
import {CredentialVault} from '../../apps/desktop/src/vault';
import {DesktopBroker} from '../../apps/desktop/src/broker';
import {localAsset,trustedDesktopFrame,desktopCsp} from '../../apps/desktop/src/local-assets';
import {DESKTOP_ORIGIN} from '@karaoke/contracts';
import {HostApiClient} from '@karaoke/api-client';
import {OfficialPlayer} from '@karaoke/player';
const origin='https://karaoke.test',token='A'.repeat(43);
const memory=()=>{let value:string|null=token;return {read:async()=>value,write:async(input:string)=>{value=input;},clear:async()=>{value=null;}};};
it('M6-U01 native broker authenticates in main, never receives renderer auth/cookie or arbitrary URL',async()=>{
 const store=memory(),calls:RequestInit[]=[];const fetcher:typeof fetch=async(_url,init)=>{calls.push(init!);return Response.json({ok:true,data:null});};const broker=new DesktopBroker(()=>origin,store,fetcher);
 await broker.request({requestId:randomUUID(),path:'/api/v1/hosts/me/active-room',method:'GET'});const headers=new Headers(calls[0]!.headers);expect(headers.get('Authorization')).toBe(`Bearer ${token}`);expect(headers.has('Origin')).toBe(false);expect(headers.has('Cookie')).toBe(false);expect(calls[0]!.redirect).toBe('error');
 for(const path of ['/api/v1/operator/enrollments','/api/v1/hosts/enroll','/api/v1/rooms/x/state?token=bad','/api/v1/rooms/../state','https://attacker.test'])await expect(broker.request({requestId:randomUUID(),path,method:'GET'})).rejects.toThrow();expect(calls).toHaveLength(1);
});
it('M6-U02 enrollment is Windows-only and credential never returned to renderer',async()=>{
 const store=memory();await store.clear();const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({ok:true,data:{hostId:'host-test',hostToken:token}}));const broker=new DesktopBroker(()=>origin,store,fetcher);
 expect(await broker.enroll('B'.repeat(43))).toBeUndefined();expect(await store.read()).toBe(token);expect(JSON.parse(fetcher.mock.calls[0]![1]!.body as string).platform).toBe('windows');expect(new Headers(fetcher.mock.calls[0]![1]!.headers).has('Authorization')).toBe(false);
});
it('M6-U03 native tickets bind actual custom origin and commands validate idempotency before network',async()=>{
 const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({ok:true,data:{}})),broker=new DesktopBroker(()=>origin,memory(),fetcher);await broker.request({requestId:randomUUID(),path:'/api/v1/rooms/r/ws-ticket',method:'POST',body:{}});expect(new Headers(fetcher.mock.calls[0]![1]!.headers).get('X-Karaoke-Native-Origin')).toBe(DESKTOP_ORIGIN);
 await expect(broker.request({requestId:randomUUID(),path:'/api/v1/rooms/r/commands',method:'POST',body:{commandId:randomUUID(),type:'queue.add',payload:{videoId:'V0000000000'}},key:randomUUID()})).rejects.toThrow();expect(fetcher).toHaveBeenCalledTimes(1);
});
it('M6-U04 oversized response and pending cancellation fail without retry',async()=>{
 const cancel=vi.fn(),fetcher=vi.fn<typeof fetch>().mockResolvedValue(new Response(new ReadableStream<Uint8Array>({start(c){c.enqueue(new Uint8Array(1024*1024+1));},cancel})));const broker=new DesktopBroker(()=>origin,memory(),fetcher);await expect(broker.request({requestId:randomUUID(),path:'/api/v1/rooms/r/state',method:'GET'})).rejects.toThrow();expect(cancel).toHaveBeenCalledTimes(1);
 const id=randomUUID(),fetchAbort:typeof fetch=async(_url,init)=>new Promise((_res,reject)=>init!.signal!.addEventListener('abort',()=>reject(new Error('TEST ONLY aborted'))));const other=new DesktopBroker(()=>origin,memory(),fetchAbort),pending=other.request({requestId:id,path:'/api/v1/rooms/r/state',method:'GET'});await new Promise(resolve=>setTimeout(resolve,0));other.cancel(id);await expect(pending).rejects.toThrow('aborted');
});
it('M6-U05 credential file is encrypted with injected OS crypto, origin-bound and restored; no plaintext fallback',async()=>{
 const directory=resolve('.test-dist','vault-'+randomUUID());await mkdir(directory,{recursive:true});let service=origin;
 const cryptoFixture={isEncryptionAvailable:()=>true,encryptString:(v:string)=>Buffer.from(v).map((x:number)=>x^0x91),decryptString:(v:Buffer)=>Buffer.from(v).map((x:number)=>x^0x91).toString()};
 try{const vault=new CredentialVault(directory,cryptoFixture,()=>service);await vault.write(token);expect((await readFile(join(directory,'host-credential.bin'))).includes(Buffer.from(token))).toBe(false);expect(await new CredentialVault(directory,cryptoFixture,()=>service).read()).toBe(token);service='https://other.test';await expect(vault.read()).rejects.toThrow();service=origin;const unavailable=new CredentialVault(directory,{...cryptoFixture,isEncryptionAvailable:()=>false},()=>service);await expect(unavailable.write(token)).rejects.toThrow();await vault.clear();expect(await vault.read()).toBeNull();}
 finally{expect(relative(resolve('.test-dist'),directory).startsWith('vault-')).toBe(true);await rm(directory,{recursive:true,force:true});}
});
it('M6-U06 packaged asset protocol denies traversal and enforces CSP/sender URL without HTTPS impersonation',async()=>{
 const directory=resolve('.test-dist','asset-'+randomUUID());await mkdir(join(directory,'assets'),{recursive:true});await writeFile(join(directory,'index.html'),'<meta http-equiv="Content-Security-Policy" content="old"><p>Local app</p>');await writeFile(join(directory,'assets','app.js'),'document.title="local"');
 try{const response=await localAsset(new Request('karaoke://desktop/index.html'),directory,origin);expect(response.status).toBe(200);expect(desktopCsp(origin)).toContain("script-src 'self' https://www.youtube.com https://s.ytimg.com");expect(desktopCsp(origin)).not.toMatch(/unsafe-inline|unsafe-eval/);expect(response.headers.get('Content-Security-Policy')).toBe(desktopCsp(origin));expect(await response.text()).not.toContain('content="old"');for(const url of ['karaoke://desktop/../secret','karaoke://desktop/assets/../../service.json','karaoke://evil/index.html','file:///etc/passwd'])expect((await localAsset(new Request(url),directory,origin)).status).toBeGreaterThanOrEqual(400);expect(trustedDesktopFrame('karaoke://desktop/index.html')).toBe(true);expect(trustedDesktopFrame('https://karaoke.test/index.html')).toBe(false);expect(trustedDesktopFrame('karaoke://desktop/index.html#other')).toBe(false);}
 finally{expect(relative(resolve('.test-dist'),directory).startsWith('asset-')).toBe(true);await rm(directory,{recursive:true,force:true});}
});
it('M6-U07 native client must have an explicit transport, response never needs a renderer bearer',async()=>{
 expect(()=>new HostApiClient(null,origin)).toThrow('explicit IPC');const fetcher=vi.fn<typeof fetch>().mockResolvedValue(Response.json({ok:true,data:null}));expect(await new HostApiClient(null,origin,false,fetcher).activeRoom()).toBeNull();expect(new Headers(fetcher.mock.calls[0]![1]!.headers).has('Authorization')).toBe(false);
});
it('M6-U08 local packaged player fails identity before contacting YouTube; no invented referrer or153 event',async()=>{
 const createElement=vi.fn();for(const href of ['karaoke://desktop/index.html','file:///app/index.html']){
  const element={ownerDocument:{defaultView:{location:{href}},createElement}} as unknown as HTMLElement;
  await expect(OfficialPlayer.create(element)).rejects.toMatchObject({code:'PLAYER_IDENTITY'});
 }expect(createElement).not.toHaveBeenCalled();
});
