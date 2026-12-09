import { expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { accentFold, canonicalQuery, karaokeQuery, localPage, localVariant, parseCatalogCsv } from '@karaoke/core';
import { ByteLru } from '../../apps/worker/src/search/lru';
import { pacificWindow } from '../../apps/worker/src/search/quota';
import { durationMs, OfficialYouTube, UpstreamFailure } from '../../apps/worker/src/providers/youtube';
import { fixtureVideo } from '../fixtures/data';

it('M3-U01 normalization folds Vietnamese for suggestions while preserving accent-specific query identities',()=>{
  expect(accentFold('  CẮT   ĐÔI ')).toBe('cat doi');expect(canonicalQuery(' CÁT BỤI ')).toBe('cát bụi');expect(canonicalQuery('cat bui')).not.toBe(canonicalQuery('cát bụi'));
  expect(karaokeQuery('  Bài hát   karaoke ')).toBe('bài hát karaoke');expect(karaokeQuery('Bài hát','female')).toBe('bài hát karaoke tone nữ');
});
it('M3-U02 local variant/query filter and pagination preserve original order/title without provider calls',()=>{
  const items=Array.from({length:50},(_,index)=>({...fixtureVideo,videoId:String(index).padStart(11,'0'),title:`Bài ${index} ${index%2?'Tone Nữ':'Tone Nam'}`}));
  expect(localPage(items)).toHaveLength(10);expect(localPage(items,4)).toHaveLength(10);expect(localPage(items,5)).toHaveLength(0);
  expect(localVariant(items,'female').map(item=>item.videoId)).toEqual(items.filter((_,index)=>index%2===1).map(item=>item.videoId));expect(items[0]?.title).toBe('Bài 0 Tone Nam');
});
it('M3-U03 LRU expiry is non-sliding, bounded by bytes and exact at deadline',()=>{
  const cache=new ByteLru<string>(300);cache.set('a','first',100);expect(cache.get('a',99)).toBe('first');expect(cache.get('a',100)).toBeUndefined();cache.set('a','x'.repeat(100),200);cache.set('b','y'.repeat(100),200);expect(cache.bytes).toBeLessThanOrEqual(300);expect(cache.get('a',101)).toBeUndefined();cache.set('large','x'.repeat(1000),300);expect(cache.bytes).toBeLessThanOrEqual(300);
});
it('M3-U04 PT midnight resets correctly through 23h/25h DST days',()=>{
  for(const [start,expected,hours]of[['2026-03-08T08:00:00Z','2026-03-09T07:00:00Z',23],['2026-11-01T07:00:00Z','2026-11-02T08:00:00Z',25]]as const){const now=Date.parse(start),window=pacificWindow(now);expect(window.resetAt).toBe(Date.parse(expected));expect((window.resetAt-now)/3600000).toBe(hours);expect(pacificWindow(window.resetAt-1).day).toBe(window.day);expect(pacificWindow(window.resetAt).day).not.toBe(window.day);}
});
it('M3-U05 CSV reports missing provenance/duplicates, handles quotes/BOM/CRLF and keeps sample limited',async()=>{
  const sample=parseCatalogCsv(await readFile('seed/catalog.example.csv','utf8'));expect(sample.report.accepted).toBe(6);expect(sample.report.limitedSample).toBe(true);
  const csv='\uFEFFid,title,artist,provenance\r\na,"Tên, có dấu","Ca sĩ ""A""",owner permission recorded\r\nb,Cát bụi,Artist,owner permission recorded\r\nc,Cat bui,Artist,owner permission recorded\r\n';const parsed=parseCatalogCsv(csv);expect(parsed.report.valid).toBe(true);expect(parsed.rows[0]?.artist).toBe('Ca sĩ "A"');expect(parsed.report.accepted).toBe(3);
  const bad=parseCatalogCsv('id,title,artist,provenance\na,Bài hát,Ca sĩ,\na,Bài hát,Ca sĩ,owner permission recorded\nb,Bài hát,Ca sĩ,owner permission recorded');expect(bad.report.valid).toBe(false);expect(bad.report.missingProvenance).toBe(1);expect(bad.report.duplicates).toBe(1);expect(()=>parseCatalogCsv('id,title,artist,provenance\na,"broken,b,c')).toThrow();
});
it('M3-U06 official provider uses fixed HTTPS/header key/bounded fields and preserves upstream text',async()=>{
  const requests:URL[]=[];const fake:typeof fetch=async(input,init)=>{const url=new URL(String(input));requests.push(url);expect(url.origin).toBe('https://youtube.googleapis.com');expect(url.searchParams.has('key')).toBe(false);expect(init?.redirect).toBe('manual');expect(new Headers(init?.headers).get('X-Goog-Api-Key')).toBe('TEST_ONLY_KEY');return Response.json({items:[{id:{videoId:fixtureVideo.videoId},snippet:{title:'Original &amp; title',channelTitle:'Original Channel',thumbnails:{high:{url:fixtureVideo.thumbnailUrl}}}}]});};
  const provider=new OfficialYouTube('TEST_ONLY_KEY',()=>1000,fake);const page=await provider.search({q:'explicit karaoke'});expect(page.items[0]?.title).toBe('Original &amp; title');expect(requests[0]?.searchParams.get('maxResults')).toBe('50');expect(requests[0]?.searchParams.get('videoEmbeddable')).toBe('true');expect(durationMs('PT3M12S')).toBe(192000);expect(durationMs('P1DT1H')).toBe(90000000);
});
it('M3-U07 upstream malformed/network/HTTP/quota failures are sanitized, missing key makes zero calls',async()=>{
  let calls=0;const noKey=new OfficialYouTube(undefined,()=>0,async()=>{calls++;throw new Error('must not call');});expect(()=>noKey.assertConfigured()).toThrow();expect(calls).toBe(0);
  for(const response of [new Response('<html>bad</html>'),Response.json({items:'invalid'}),Response.json({error:{errors:[{reason:'keyInvalid'}]}},{status:403})]){const provider=new OfficialYouTube('TEST_ONLY',()=>0,async()=>response);await expect(provider.search({q:'test'})).rejects.toBeInstanceOf(UpstreamFailure);}
  const quota=new OfficialYouTube('TEST_ONLY',()=>0,async()=>Response.json({error:{errors:[{reason:'quotaExceeded'}]}},{status:403}));await expect(quota.search({q:'test'})).rejects.toHaveProperty('quotaExceeded',true);
  const network=new OfficialYouTube('TEST_ONLY',()=>0,async()=>{throw new Error('raw secret/url must not escape');});await expect(network.search({q:'test'})).rejects.toHaveProperty('message','YOUTUBE_UPSTREAM_FAILED');
  const redirect=new OfficialYouTube('TEST_ONLY',()=>0,async()=>new Response(null,{status:302,headers:{Location:'https://untrusted.invalid'}}));await expect(redirect.search({q:'test'})).rejects.toBeInstanceOf(UpstreamFailure);
});
it('M8-U01 native fetch is called without binding the provider instance as receiver',async()=>{
  let calls=0;const nativeLike:typeof fetch=async function(this:unknown){calls++;if(this!==undefined)throw new TypeError('Illegal invocation: TEST ONLY fetch receiver');return Response.json({items:[{id:fixtureVideo.videoId,snippet:{title:'TEST ONLY native receiver',channelTitle:'TEST ONLY channel',thumbnails:{default:{url:fixtureVideo.thumbnailUrl}}},contentDetails:{duration:'PT3M'},status:{embeddable:true,privacyStatus:'public'}}]});};
  const provider=new OfficialYouTube('TEST_ONLY_KEY',()=>1000,nativeLike);await expect(provider.videos([fixtureVideo.videoId])).resolves.toMatchObject([{videoId:fixtureVideo.videoId}]);expect(calls).toBe(1);
});
