import { defaultConfig, videoSchema } from '@karaoke/contracts';
import type { Video } from '@karaoke/contracts';
import type { Storage } from '../storage/migrations';
import type { ByteLru } from './lru';
export interface CacheLimits {bytes:number;videos:number;queries:number;memory:number}
export const defaultCacheLimits:CacheLimits={bytes:defaultConfig.cacheMaxBytes,videos:defaultConfig.cacheMaxVideos,queries:defaultConfig.cacheMaxQueries,memory:defaultConfig.memoryMaxBytes};
export type SearchRow = {cache_key:string;request_json:string;ids_json:string;next_token:string|null;fetched_at:number;expires_at:number;last_used_at:number};
export type PlaylistRow = {playlist_id:string;page_key:string;ids_json:string;next_token:string|null;fetched_at:number;expires_at:number;page_number:number};
type Metadata = {video_id:string;title:string;channel:string;thumbnail_url:string;duration_ms:number|null;embeddable:number|null;fetched_at:number;expires_at:number};
export class SearchCache {
  constructor(private readonly storage:Storage,private readonly now:()=>number,private readonly memory:ByteLru<unknown>,private readonly limits:CacheLimits){}
  private get sql(){return this.storage.sql;}
  usage():{bytes:number;videos:number;queries:number}{return this.sql.exec<{bytes:number;videos:number;queries:number}>('SELECT bytes,videos,queries FROM cache_usage WHERE singleton=1').one();}
  search(key:string):SearchRow|undefined {
    const remembered=this.memory.get(`search:${key}`,this.now()) as SearchRow|undefined;
    const row=remembered??this.sql.exec<SearchRow>('SELECT * FROM search_cache WHERE cache_key=? AND expires_at>?',key,this.now()).toArray()[0];
    if(!row||row.expires_at<=this.now())return;
    if(!remembered)this.memory.set(`search:${key}`,row,Math.min(row.expires_at,this.now()+defaultConfig.memoryTtlMs));
    if(this.now()-row.last_used_at>=60000){this.sql.exec('UPDATE search_cache SET last_used_at=? WHERE cache_key=?',this.now(),key);row.last_used_at=this.now();}
    return row;
  }
  playlist(id:string,key:string):PlaylistRow|undefined {return this.sql.exec<PlaylistRow>('SELECT * FROM playlist_cache WHERE playlist_id=? AND page_key=? AND expires_at>?',id,key,this.now()).toArray()[0];}
  video(id:string):Video|undefined {
    const cached=this.memory.get(`video:${id}`,this.now());if(cached)return cached as Video;
    const row=this.sql.exec<Metadata>('SELECT * FROM video_metadata WHERE video_id=? AND expires_at>?',id,this.now()).toArray()[0];
    if(!row||row.embeddable===0)return;
    const video=videoSchema.parse({videoId:row.video_id,title:row.title,channel:row.channel,thumbnailUrl:row.thumbnail_url,durationMs:row.duration_ms,embeddable:row.embeddable===null?null:Boolean(row.embeddable),fetchedAt:row.fetched_at});
    this.memory.set(`video:${id}`,video,Math.min(row.expires_at,row.fetched_at+defaultConfig.persistentCacheTtlMs,this.now()+defaultConfig.memoryTtlMs));return video;
  }
  unavailable(id:string):boolean{return this.sql.exec('SELECT video_id FROM unavailable_videos WHERE video_id=? AND expires_at>?',id,this.now()).toArray().length>0||this.sql.exec('SELECT video_id FROM video_metadata WHERE video_id=? AND embeddable=0 AND expires_at>?',id,this.now()).toArray().length>0;}
  saveVideo(video:Video,fetchedAt:number):void {
    this.sql.exec('INSERT INTO video_metadata(video_id,title,channel,thumbnail_url,duration_ms,embeddable,fetched_at,expires_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(video_id) DO UPDATE SET title=excluded.title,channel=excluded.channel,thumbnail_url=excluded.thumbnail_url,duration_ms=excluded.duration_ms,embeddable=excluded.embeddable,fetched_at=excluded.fetched_at,expires_at=excluded.expires_at',video.videoId,video.title,video.channel,video.thumbnailUrl,video.durationMs,video.embeddable===null?null:video.embeddable?1:0,fetchedAt,fetchedAt+defaultConfig.persistentCacheTtlMs);
    this.sql.exec('DELETE FROM unavailable_videos WHERE video_id=?',video.videoId);this.memory.clear();
  }
  markUnavailable(id:string):void {
    this.sql.exec('DELETE FROM video_metadata WHERE video_id=?',id);
    this.sql.exec('INSERT INTO unavailable_videos VALUES(?,?) ON CONFLICT(video_id) DO UPDATE SET expires_at=excluded.expires_at',id,this.now()+defaultConfig.negativeTtlMs);
    const refs=this.sql.exec<{kind:'search'|'playlist';cache_key:string}>('SELECT kind,cache_key FROM cache_refs WHERE video_id=? LIMIT 100',id).toArray();
    for(const ref of refs)this.drop(ref.kind,ref.cache_key);
    this.memory.clear();
  }
  putSearch(key:string,request:string,ids:readonly string[],next:string|undefined,fetchedAt:number):void {
    this.drop('search',key);
    this.sql.exec('INSERT INTO search_cache(cache_key,request_json,ids_json,fetched_at,expires_at,last_used_at,next_token) VALUES(?,?,?,?,?,?,?)',key,request,JSON.stringify(ids),fetchedAt,fetchedAt+(ids.length?defaultConfig.persistentCacheTtlMs:defaultConfig.negativeTtlMs),this.now(),next??null);
    this.refs('search',key,ids);
  }
  putPlaylist(id:string,key:string,ids:readonly string[],next:string|undefined,page:number,fetchedAt:number):void {
    this.drop('playlist',`${id}:${key}`);
    this.sql.exec('INSERT INTO playlist_cache(playlist_id,page_key,ids_json,next_token,fetched_at,expires_at,page_number) VALUES(?,?,?,?,?,?,?)',id,key,JSON.stringify(ids),next??null,fetchedAt,fetchedAt+defaultConfig.persistentCacheTtlMs,page);
    this.refs('playlist',`${id}:${key}`,ids);
  }
  private refs(kind:string,key:string,ids:readonly string[]):void {for(const id of new Set(ids))this.sql.exec('INSERT OR IGNORE INTO cache_refs VALUES(?,?,?)',kind,key,id);}
  drop(kind:'search'|'playlist',key:string):void {
    this.sql.exec('DELETE FROM cache_refs WHERE kind=? AND cache_key=?',kind,key);
    if(kind==='search')this.sql.exec('DELETE FROM search_cache WHERE cache_key=?',key);
    else{const split=key.indexOf(':');this.sql.exec('DELETE FROM playlist_cache WHERE playlist_id=? AND page_key=?',key.slice(0,split),key.slice(split+1));}
    this.memory.clear();
  }
  cleanup():number {
    let removed=0;
    this.storage.transactionSync(()=>{
      for(const row of this.sql.exec<{cache_key:string}>('SELECT cache_key FROM search_cache WHERE expires_at<=? LIMIT 100',this.now()).toArray()){this.drop('search',row.cache_key);removed++;}
      for(const row of this.sql.exec<{playlist_id:string;page_key:string}>('SELECT playlist_id,page_key FROM playlist_cache WHERE expires_at<=? LIMIT 100',this.now()).toArray()){this.drop('playlist',`${row.playlist_id}:${row.page_key}`);removed++;}
      const stale=this.sql.exec<{video_id:string}>('SELECT video_id FROM video_metadata WHERE expires_at<=? LIMIT 100',this.now()).toArray();
      for(const row of stale){this.sql.exec('DELETE FROM video_metadata WHERE video_id=?',row.video_id);this.sql.exec('DELETE FROM cache_refs WHERE rowid IN (SELECT rowid FROM cache_refs WHERE video_id=? LIMIT 100)',row.video_id);removed++;}
      if(removed)this.memory.clear();
      this.sql.exec('DELETE FROM unavailable_videos WHERE rowid IN (SELECT rowid FROM unavailable_videos WHERE expires_at<=? LIMIT 100)',this.now());
    });return removed;
  }
  enforceCaps():void {
    this.storage.transactionSync(()=>{
      for(let iteration=0;iteration<300;iteration++){
        const used=this.usage();if(used.bytes<=this.limits.bytes&&used.videos<=this.limits.videos&&used.queries<=this.limits.queries)return;
        if(used.videos>this.limits.videos){const oldest=this.sql.exec<{video_id:string}>('SELECT video_id FROM video_metadata ORDER BY fetched_at,video_id LIMIT 1').toArray()[0];if(oldest){this.sql.exec('DELETE FROM video_metadata WHERE video_id=?',oldest.video_id);this.sql.exec('DELETE FROM cache_refs WHERE rowid IN (SELECT rowid FROM cache_refs WHERE video_id=? LIMIT 100)',oldest.video_id);this.memory.clear();continue;}}
        const query=this.sql.exec<{cache_key:string}>('SELECT cache_key FROM search_cache ORDER BY last_used_at,fetched_at,cache_key LIMIT 1').toArray()[0];
        if(query){this.drop('search',query.cache_key);continue;}
        const page=this.sql.exec<{playlist_id:string;page_key:string}>('SELECT playlist_id,page_key FROM playlist_cache ORDER BY fetched_at,playlist_id,page_key LIMIT 1').toArray()[0];
        if(page){this.drop('playlist',`${page.playlist_id}:${page.page_key}`);continue;}
        const video=this.sql.exec<{video_id:string}>('SELECT video_id FROM video_metadata ORDER BY fetched_at,video_id LIMIT 1').toArray()[0];
        if(video){this.sql.exec('DELETE FROM video_metadata WHERE video_id=?',video.video_id);this.sql.exec('DELETE FROM cache_refs WHERE video_id=?',video.video_id);this.memory.clear();continue;}
        return;
      }
      throw new Error('CACHE_CAP_NOT_ENFORCEABLE_IN_BUDGET'); // Transaction rolls back instead of committing storage above the cap.
    });
  }
}
