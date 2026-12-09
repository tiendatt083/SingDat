// TEST ONLY. Actual production broker/Worker plus private provider/clock fixtures. Never imported by product.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {randomBytes,randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
export const origin='https://karaoke.test',nativeOrigin='karaoke://desktop';
export async function createM6Runtime(){
 await mkdir('.test-dist',{recursive:true});
 await build({entryPoints:['tests/integration/m3-worker.ts'],outfile:'.test-dist/m6-worker.mjs',bundle:true,platform:'browser',format:'esm',target:'es2022',external:['cloudflare:workers'],loader:{'.sql':'text'}});
 await build({entryPoints:['apps/desktop/src/broker.ts'],outfile:'.test-dist/m6-broker.mjs',bundle:true,platform:'node',format:'esm',target:'node24'});
 const {DesktopBroker}=await import(pathToFileURL(resolve('.test-dist/m6-broker.mjs')).href);
 const keys={HOST_OPERATOR_SECRET:randomBytes(32).toString('base64url'),QR_ENCRYPTION_KEY:randomBytes(32).toString('base64url'),RATE_KEY_SECRET:randomBytes(32).toString('base64url'),YOUTUBE_API_KEY:'TEST_ONLY_NOT_A_REAL_KEY'};
 const counts={search:0,videos:0,playlistItems:0,unexpected:0},videoId=index=>'W'+String(index).padStart(10,'0'),snippet=index=>({title:`TEST ONLY · Windows fixture ${index} ${index%2?'tone nữ':'tone nam'}`,channelTitle:'TEST ONLY · Kênh fixture',thumbnails:{default:{url:`https://i.ytimg.com/vi/${videoId(index)}/default.jpg`}}});
 const provider=request=>{const url=new URL(request.url),op=url.pathname.split('/').at(-1);if(url.origin!=='https://youtube.googleapis.com'||!['search','videos','playlistItems'].includes(op)){counts.unexpected++;return new Response('External denied',{status:503});}counts[op]++;if(op==='search')return Response.json({items:Array.from({length:50},(_,index)=>({id:{videoId:videoId(index)},snippet:snippet(index)}))});if(op==='videos')return Response.json({items:url.searchParams.get('id').split(',').map(id=>({id,snippet:snippet(Number(id.slice(1))),contentDetails:{duration:'PT3M12S'},status:{embeddable:true,privacyStatus:'public'}}))});return Response.json({items:[]});};
 const name='m6-'+randomUUID(),mf=new Miniflare(convertV4MiniflareOptions({name,modules:true,scriptPath:'.test-dist/m6-worker.mjs',compatibilityDate:'2026-12-03',resourcePersistencePath:'.state/'+name,durableObjects:{DIRECTORY:{className:'TestDirectoryDO',useSQLite:true},ROOM:{className:'TestRoomDO',useSQLite:true},SEARCH_QUOTA:{className:'TestSearchQuotaDO',useSQLite:true}},bindings:{ENVIRONMENT:'production',...keys},serviceBindings:{TEST_UPSTREAM:provider,ASSETS:()=>new Response('M6 test asset placeholder',{status:404})},outboundService:()=>{throw new Error('M6_EXTERNAL_NETWORK_FORBIDDEN');}}));
 let ip=0;const fetcher=async(input,options)=>{const request=new Request(input,options),headers=new Headers(request.headers);headers.set('CF-Connecting-IP',`192.0.2.${++ip%250+1}`);return mf.dispatchFetch(request.url,{method:request.method,headers,...(request.method==='POST'?{body:await request.text()}:{})});};
 async function api(path,{host,body,headers={},expected=200}={}){const response=await fetcher(origin+'/api/v1/'+path,{method:body===undefined?'GET':'POST',headers:{...(host?{Authorization:`Bearer ${host}`} :{}),...(body===undefined?{}:{Origin:origin,'Content-Type':'application/json','X-Karaoke-Request':'1'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});const result=await response.json();assert.equal(response.status,expected,`API ${path.split('/').at(-1)}: ${result.error?.code??'ok'}`);return{...result,response};}
 async function issue(platform='windows'){const secret=randomBytes(32).toString('base64url');await api('operator/enrollments',{host:keys.HOST_OPERATOR_SECRET,body:{enrollmentId:randomUUID(),platform,secret}});return secret;}
 function makeBroker(){let credential=null;const calls=[];const store={read:async()=>credential,write:async value=>{credential=value;},clear:async()=>{credential=null;}};const broker=new DesktopBroker(()=>origin,store,async(input,options)=>{calls.push({path:new URL(input).pathname,method:options.method});return fetcher(input,options);});return{broker,calls};}
 return{mf,api,issue,makeBroker,counts,videoId,dispose:()=>mf.dispose()};
}
