import { DurableObject } from 'cloudflare:workers';
import { defaultConfig, errorCodeSchema, idSchema, playlistConfigSchema, playlistRequestSchema, playlistSchema, searchRequestSchema, searchResultSchema, suggestionRequestSchema, uuidSchema, videoSchema, z } from '@karaoke/contracts';
import type { SearchRequest, SearchResult, Video } from '@karaoke/contracts';
import { canonicalQuery, karaokeQuery, localVariant } from '@karaoke/core';
import type { Env } from '../env';
import { ApiFault, errorResponse, success } from '../service';
import { digest } from '../security/crypto';
import { charge } from '../security/rate';
import { applyMigrations, migrationsFor } from '../storage/migrations';
import { initializeCatalogIndex } from '../storage/catalog-index';
import { ByteLru } from '../search/lru';
import { CatalogStore } from '../search/catalog';
import { SearchCache, defaultCacheLimits } from '../search/cache';
import type { CacheLimits, SearchRow, PlaylistRow } from '../search/cache';
import { blockQuota, quotaState, reserveAttempt } from '../search/quota';
import { OfficialYouTube, UpstreamFailure } from '../providers/youtube';
import type { YouTubeProvider, VideoPage } from '../providers/types';

const contextSchema=z.object({roomId:idSchema,actorScope:z.string().regex(/^[a-f0-9]{64}$/)});
type Context=z.infer<typeof contextSchema>;
type Receipt={payload_hash:string;cache_key:string;error_code:string|null;error_status:number|null;expires_at:number;state:'pending'|'done'|'failed'};
export class SearchQuotaDO extends DurableObject<Env>{
  protected responseForError(error:unknown):Response{return errorResponse(error instanceof z.ZodError?new ApiFault(422,'INVALID_COMMAND'):error);}
  protected now():number{return Date.now();}
  protected cacheLimits():CacheLimits{return defaultCacheLimits;}
  protected allowSampleCatalog():boolean{return false;}
  protected makeProvider():YouTubeProvider{return new OfficialYouTube(this.env.YOUTUBE_API_KEY,()=>this.now());}
  private memory!:ByteLru<unknown>;
  private cache!:SearchCache;
  private catalog!:CatalogStore;
  private readonly flights=new Map<string,Promise<unknown>>();
  constructor(ctx:DurableObjectState,env:Env){
    super(ctx,env);ctx.blockConcurrencyWhile(async()=>{
      applyMigrations(ctx.storage,migrationsFor('search'),this.now());
      this.memory=new ByteLru(this.cacheLimits().memory);this.cache=new SearchCache(ctx.storage,()=>this.now(),this.memory,this.cacheLimits());
      this.catalog=new CatalogStore(ctx.storage,()=>this.now(),initializeCatalogIndex(ctx.storage),this.memory,this.allowSampleCatalog());
      this.cache.cleanup();await this.schedule();
    });
  }
  protected get sql():SqlStorage{return this.ctx.storage.sql;}
  private tx<T>(callback:()=>T):T{return this.ctx.storage.transactionSync(callback);}
  private metric(name:string,amount=1):void{this.sql.exec('INSERT INTO search_metrics VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=value+excluded.value',name,amount);}
  async fetch(request:Request):Promise<Response>{
    try{
      if(request.method!=='POST')throw new ApiFault(503,'SERVICE_UNAVAILABLE');
      const op=new URL(request.url).pathname.slice(1);const input=await request.json() as Record<string,unknown>;
      this.cache.cleanup();
      if(op==='catalog/begin')return success(await this.catalog.begin(input));
      if(op==='catalog/batch')return success(await this.catalog.batch(input));
      if(op==='catalog/commit')return success(this.catalog.commit(input));
      if(op==='playlist-config')return success(await this.configurePlaylists(input));
      if(op==='status')return success(this.status());
      const context=contextSchema.parse(input);
      if(op==='suggest'){
        const body=suggestionRequestSchema.parse(input['body']);this.suggestionRate(context.actorScope);return success(this.catalog.suggest(body.q,body.limit));
      }
      if(op==='quota')return success(quotaState(this.sql,this.now()));
      if(op==='playlists')return success(this.playlists());
      if(op==='search')return success(await this.search(context,uuidSchema.parse(input['requestId']),searchRequestSchema.parse(input['body'])));
      if(op==='playlist-items')return success(await this.playlist(context,String(input['playlistId']),playlistRequestSchema.parse(input['body'])));
      if(op==='metadata'){
        const ids=z.array(z.string().regex(/^[A-Za-z0-9_-]{11}$/)).max(50).parse(input['ids']);return success(await this.resolveVideos(ids));
      }
      if(op==='verified-video'){
        const id=z.string().regex(/^[A-Za-z0-9_-]{11}$/).parse(input['videoId']);
        if(this.cache.unavailable(id))throw new ApiFault(422,'VIDEO_UNAVAILABLE');
        // Search snippets do not attest embeddability. Demand official status once, even when snippet TTL is fresh.
        const cached=this.cache.video(id);
        if(cached?.embeddable===null){this.sql.exec('DELETE FROM video_metadata WHERE video_id=?',id);this.memory.clear();}
        await this.resolveVideos([id]);
        const video=this.cache.video(id);
        if(this.cache.unavailable(id))throw new ApiFault(422,'VIDEO_UNAVAILABLE');
        if(!video||video.embeddable!==true)throw new ApiFault(503,'YOUTUBE_UNAVAILABLE');
        return success(video);
      }
      if(op==='video-unavailable'){
        const id=z.string().regex(/^[A-Za-z0-9_-]{11}$/).parse(input['videoId']);
        this.tx(()=>this.cache.markUnavailable(id));return success({invalidated:true});
      }
      throw new ApiFault(503,'SERVICE_UNAVAILABLE');
    }catch(error){return this.responseForError(error);}
    finally{await this.schedule();}
  }
  private suggestionRate(scope:string):void{
    this.tx(()=>{
      const now=this.now();const row=this.sql.exec<{tokens:number;updated_at:number}>('SELECT tokens,updated_at FROM suggestion_buckets WHERE scope=?',scope).toArray()[0];
      const tokens=Math.min(8,(row?.tokens??8)+Math.max(0,now-(row?.updated_at??now))*0.004);
      if(tokens<1)throw new ApiFault(429,'RATE_LIMITED',Math.ceil((1-tokens)/0.004));
      this.sql.exec('INSERT INTO suggestion_buckets VALUES(?,?,?,?) ON CONFLICT(scope) DO UPDATE SET tokens=excluded.tokens,updated_at=excluded.updated_at,expires_at=excluded.expires_at',scope,tokens-1,now,now+600000);
    });
  }
  private searchRate(context:Context):void{this.tx(()=>{charge(this.sql,'search_rate_buckets',`actor:${context.actorScope}`,this.now(),60000,6);charge(this.sql,'search_rate_buckets',`room:${context.roomId}`,this.now(),60000,20);});}
  private async single<T>(key:string,kind:'search'|'other',confirmed:boolean,work:(startedAt:number)=>Promise<T>,commit:(value:T,startedAt:number)=>void):Promise<T>{
    const active=this.flights.get(key);if(active){this.metric('single_flight_followers');return active as Promise<T>;}
    this.makeProvider().assertConfigured();
    const attemptId=crypto.randomUUID(),startedAt=this.now();
    this.tx(()=>{
      const lease=this.sql.exec<{expires_at:number}>('SELECT expires_at FROM upstream_leases WHERE cache_key=?',key).toArray()[0];
      if(lease&&lease.expires_at>this.now())throw new ApiFault(503,'SERVICE_UNAVAILABLE',lease.expires_at-this.now());
      this.sql.exec('DELETE FROM upstream_leases WHERE cache_key=?',key);
      reserveAttempt(this.sql,kind,this.now(),confirmed);this.sql.exec('INSERT INTO upstream_leases VALUES(?,?,?)',key,attemptId,this.now()+45000);
    });
    const pending=(async()=>{
      try{
        const value=await work(startedAt);
        this.tx(()=>{
          const lease=this.sql.exec<{attempt_id:string;expires_at:number}>('SELECT attempt_id,expires_at FROM upstream_leases WHERE cache_key=?',key).toArray()[0];
          if(!lease||lease.attempt_id!==attemptId||lease.expires_at<=this.now())throw new ApiFault(503,'SERVICE_UNAVAILABLE');
          commit(value,startedAt);this.cache.enforceCaps();
        });return value;
      }catch(error){
        if(error instanceof UpstreamFailure){this.metric('upstream_failures');if(error.quotaExceeded)this.tx(()=>blockQuota(this.sql,kind,this.now()));throw new ApiFault(error.quotaExceeded?429:503,error.quotaExceeded&&kind==='search'?'SEARCH_QUOTA_EXHAUSTED':'YOUTUBE_UNAVAILABLE',error.quotaExceeded?quotaState(this.sql,this.now()).resetAt-this.now():undefined);}
        throw error;
      }finally{this.tx(()=>this.sql.exec('DELETE FROM upstream_leases WHERE cache_key=? AND attempt_id=?',key,attemptId));this.flights.delete(key);}
    })();
    this.flights.set(key,pending);return pending;
  }
  private scope(body:SearchRequest):string{
    const q=canonicalQuery(body.q);
    if(/https?:\/\/|www\.|youtu\.be\//iu.test(q)||/^[A-Za-z0-9_-]{11}$/.test(q))throw new ApiFault(422,'INVALID_COMMAND');
    if(body.pageToken&&body.mode!=='moreYouTube')throw new ApiFault(422,'INVALID_COMMAND');
    return JSON.stringify({schema:1,q,variant:body.variant??'all',upstreamQ:karaokeQuery(q,body.variant),region:'VN',language:'vi',safeSearch:'moderate',type:'video',embeddable:true,syndicated:true,maxResults:50,metadataScope:'snippet,contentDetails,status'});
  }
  private receipt(context:Context,requestId:string,key:string):Receipt|undefined{
    const row=this.sql.exec<Receipt>('SELECT * FROM search_receipts WHERE scope=? AND request_id=? AND expires_at>?',context.actorScope,requestId,this.now()).toArray()[0];
    if(row&&row.payload_hash!==key)throw new ApiFault(409,'VERSION_CONFLICT');
    if(row?.error_code)throw new ApiFault(row.error_status??503,errorCodeSchema.parse(row.error_code));return row;
  }
  private saveReceipt(context:Context,requestId:string,key:string,error?:ApiFault):void{
    this.tx(()=>{
      const existing=this.sql.exec<{payload_hash:string}>('SELECT payload_hash FROM search_receipts WHERE scope=? AND request_id=?',context.actorScope,requestId).toArray()[0];
      if(existing&&existing.payload_hash!==key)throw new ApiFault(409,'VERSION_CONFLICT');
      this.sql.exec("INSERT INTO search_receipts VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(scope,request_id) DO UPDATE SET error_code=excluded.error_code,error_status=excluded.error_status,state=excluded.state",context.actorScope,requestId,key,key,error?.code??null,error?.status??null,this.now()+86400000,error?'failed':'done');
    });
  }
  private async search(context:Context,requestId:string,body:SearchRequest):Promise<SearchResult>{
    const scope=this.scope(body),key=await digest(`${scope}:${body.pageToken??''}`);const previous=this.receipt(context,requestId,key);
    if(!previous){
      this.searchRate(context);
      this.tx(()=>{
        if(this.sql.exec<{count:number}>('SELECT COUNT(*) AS count FROM search_receipts').one().count>=10000)throw new ApiFault(429,'RATE_LIMITED',60000);
        this.sql.exec('DELETE FROM search_receipts WHERE scope=? AND request_id=? AND expires_at<=?',context.actorScope,requestId,this.now());
        this.sql.exec("INSERT INTO search_receipts VALUES(?,?,?,?,NULL,NULL,?,'pending')",context.actorScope,requestId,key,key,this.now()+86400000);
      });
    }
    const cached=this.cache.search(key);
    if(cached){this.metric('cache_hits');const result=await this.fromRow(cached,'search-cache');this.saveReceipt(context,requestId,key);return result;}
    if(previous?.state==='done')throw new ApiFault(410,'CACHE_EXPIRED');
    if(body.pageToken){const before=this.sql.exec<{request_json:string}>('SELECT request_json FROM search_cache WHERE next_token=? AND expires_at>? LIMIT 2000',body.pageToken,this.now()).toArray();if(!before.some(row=>row.request_json===scope))throw new ApiFault(422,'INVALID_COMMAND');}
    this.metric('cache_misses');
    try{
      const page=await this.single<VideoPage>(`search:${key}`,'search',body.confirmQuota===true,async startedAt=>{
        const result=await this.makeProvider().search({q:karaokeQuery(body.q,body.variant),...(body.pageToken?{pageToken:body.pageToken}:{})});
        return{items:result.items.map(video=>videoSchema.parse({...video,fetchedAt:startedAt})),...(result.nextPageToken?{nextPageToken:result.nextPageToken}:{})};
      },(result,startedAt)=>{for(const video of result.items)if(!this.cache.unavailable(video.videoId))this.cache.saveVideo(video,startedAt);this.cache.putSearch(key,scope,result.items.map(video=>video.videoId),result.nextPageToken,startedAt);});
      if(page.items.some(video=>this.now()>=video.fetchedAt+defaultConfig.persistentCacheTtlMs))throw new ApiFault(410,'CACHE_EXPIRED');
      const items=page.items.filter(video=>!this.cache.unavailable(video.videoId));const omittedCount=page.items.length-items.length;
      this.saveReceipt(context,requestId,key);return searchResultSchema.parse({source:'youtube',items,...(omittedCount?{partial:true,omittedCount}:{}),hasMore:Boolean(page.nextPageToken),...(page.nextPageToken?{nextPageToken:page.nextPageToken}:{}),quota:quotaState(this.sql,this.now())});
    }catch(error){if(error instanceof ApiFault&&error.status===503&&error.code==='YOUTUBE_UNAVAILABLE')this.saveReceipt(context,requestId,key,error);throw error;}
  }
  private async resolveVideos(ids:readonly string[]):Promise<{items:Video[];omittedCount:number;partial:boolean}>{
    const unique=[...new Set(ids)],missing=unique.filter(id=>!this.cache.video(id)&&!this.cache.unavailable(id));
    if(missing.length){const key=await digest([...missing].sort().join(','));
      try{await this.single<readonly Video[]>(`metadata:${key}`,'other',true,async startedAt=>(await this.makeProvider().videos(missing)).map(video=>videoSchema.parse({...video,fetchedAt:startedAt})),(videos,startedAt)=>{
        if(videos.some(video=>!missing.includes(video.videoId)))throw new UpstreamFailure();const byId=new Map(videos.map(video=>[video.videoId,video]));
        for(const id of missing){const video=byId.get(id);if(!video||video.embeddable===false)this.cache.markUnavailable(id);else this.cache.saveVideo(video,startedAt);}
      });}catch(error){if(!(error instanceof ApiFault)||!['YOUTUBE_UNAVAILABLE','SERVICE_UNAVAILABLE'].includes(error.code))throw error;}
    }
    const items=ids.map(id=>this.cache.video(id)).filter((video):video is Video=>Boolean(video));return{items,omittedCount:ids.length-items.length,partial:items.length<ids.length};
  }
  private async fromRow(row:SearchRow|PlaylistRow,source:'search-cache'|'playlist-cache'|'youtube',playlistId?:string):Promise<SearchResult>{
    if(this.now()>=row.expires_at)throw new ApiFault(410,'CACHE_EXPIRED');const ids=z.array(z.string().regex(/^[A-Za-z0-9_-]{11}$/)).max(50).parse(JSON.parse(row.ids_json));const resolved=await this.resolveVideos(ids);if(this.now()>=row.expires_at)throw new ApiFault(410,'CACHE_EXPIRED');
    return searchResultSchema.parse({source,...resolved,hasMore:Boolean(row.next_token),...(row.next_token?{nextPageToken:row.next_token}:{}),...(playlistId?{playlistId}:{}),quota:quotaState(this.sql,this.now())});
  }
  private playlists():unknown[]{return this.sql.exec<{playlist_id:string;label:string;source_url:string}>('SELECT * FROM playlists WHERE enabled=1 ORDER BY label,playlist_id LIMIT 10').toArray().map(row=>playlistSchema.parse({playlistId:row.playlist_id,label:row.label,sourceUrl:row.source_url}));}
  private async configurePlaylists(input:unknown):Promise<unknown>{
    const body=playlistConfigSchema.parse(input),hash=await digest(JSON.stringify(body.playlists));
    return this.tx(()=>{
      const prior=this.sql.exec<{payload_hash:string}>('SELECT payload_hash FROM search_admin_commands WHERE command_id=?',body.commandId).toArray()[0];if(prior){if(prior.payload_hash!==hash)throw new ApiFault(409,'VERSION_CONFLICT');return{configured:body.playlists.length,replayed:true};}
      const removed=this.sql.exec<{playlist_id:string}>('SELECT playlist_id FROM playlists').toArray().filter(row=>!body.playlists.some(item=>item.playlistId===row.playlist_id));
      for(const row of removed)for(const page of this.sql.exec<{page_key:string}>('SELECT page_key FROM playlist_cache WHERE playlist_id=?',row.playlist_id).toArray())this.cache.drop('playlist',`${row.playlist_id}:${page.page_key}`);
      this.sql.exec('DELETE FROM playlists');for(const item of body.playlists)this.sql.exec('INSERT INTO playlists VALUES(?,?,?,1)',item.playlistId,item.label,item.sourceUrl);
      this.sql.exec('INSERT INTO search_admin_commands VALUES(?,?,?)',body.commandId,hash,this.now());return{configured:body.playlists.length,replayed:false};
    });
  }
  private async playlist(context:Context,id:string,body:z.infer<typeof playlistRequestSchema>):Promise<SearchResult>{
    if(!this.sql.exec('SELECT playlist_id FROM playlists WHERE playlist_id=? AND enabled=1',id).toArray().length)throw new ApiFault(404,'INVALID_COMMAND');
    this.tx(()=>charge(this.sql,'search_rate_buckets',`playlist:${context.actorScope}`,this.now(),60000,30));
    const key=body.pageToken?await digest(body.pageToken):'first';let row=this.cache.playlist(id,key);let source:'youtube'|'playlist-cache'='playlist-cache';
    if(!row){let page=1;if(body.pageToken){const previous=this.sql.exec<PlaylistRow>('SELECT * FROM playlist_cache WHERE playlist_id=? AND next_token=? AND expires_at>?',id,body.pageToken,this.now()).toArray()[0];if(!previous)throw new ApiFault(422,'INVALID_COMMAND');page=previous.page_number+1;if(page>defaultConfig.playlistMaxPages)throw new ApiFault(422,'INVALID_COMMAND');}
      await this.single(`playlist:${id}:${key}`,'other',true,()=>this.makeProvider().playlistItems(id,body.pageToken),(result,startedAt)=>{if(!this.sql.exec('SELECT playlist_id FROM playlists WHERE playlist_id=? AND enabled=1',id).toArray().length)throw new ApiFault(404,'INVALID_COMMAND');if(page===1)for(const old of this.sql.exec<PlaylistRow>('SELECT * FROM playlist_cache WHERE playlist_id=?',id).toArray())this.cache.drop('playlist',`${id}:${old.page_key}`);this.cache.putPlaylist(id,key,result.ids,page<defaultConfig.playlistMaxPages?result.nextPageToken:undefined,page,startedAt);});
      row=this.cache.playlist(id,key);source='youtube';if(!row)throw new ApiFault(503,'SERVICE_UNAVAILABLE');
    }else this.metric('playlist_cache_hits');
    const result=await this.fromRow(row,source,id);if(!this.sql.exec('SELECT playlist_id FROM playlists WHERE playlist_id=? AND enabled=1',id).toArray().length)throw new ApiFault(404,'INVALID_COMMAND');return{...result,items:body.q?localVariant(result.items,'all',body.q):result.items};
  }
  private status():unknown{return{catalog:this.catalog.state(),configuredPlaylists:this.playlists().length,cache:this.cache.usage(),memory:{bytes:this.memory.bytes,entries:this.memory.count},metrics:this.sql.exec('SELECT name,value FROM search_metrics ORDER BY name').toArray(),databaseBytes:this.sql.databaseSize,quota:quotaState(this.sql,this.now()),coverage:'OWNER_DATA_REQUIRED_UNTIL_REVIEWED'};}
  private async schedule():Promise<void>{
    const candidates:number[]=[];for(const query of ['SELECT MIN(expires_at) AS next FROM search_cache','SELECT MIN(expires_at) AS next FROM video_metadata','SELECT MIN(expires_at) AS next FROM playlist_cache','SELECT MIN(expires_at) AS next FROM upstream_leases','SELECT MIN(expires_at) AS next FROM search_receipts','SELECT MIN(expires_at) AS next FROM search_rate_buckets','SELECT MIN(expires_at) AS next FROM suggestion_buckets','SELECT MIN(expires_at) AS next FROM unavailable_videos','SELECT MIN(created_at)+1800000 AS next FROM catalog_imports WHERE committed_at IS NULL','SELECT MIN(committed_at)+604800000 AS next FROM catalog_imports WHERE committed_at IS NOT NULL','SELECT MIN(created_at)+86400000 AS next FROM search_admin_commands']){const next=this.sql.exec<{next:number|null}>(query).one().next;if(next!==null)candidates.push(next);}
    if(this.sql.exec('SELECT id FROM catalog_imports i WHERE committed_at IS NOT NULL AND (EXISTS(SELECT 1 FROM catalog_stage s WHERE s.import_id=i.id) OR EXISTS(SELECT 1 FROM catalog_stage_tokens t WHERE t.import_id=i.id) OR EXISTS(SELECT 1 FROM catalog_stage_grams g WHERE g.import_id=i.id) OR EXISTS(SELECT 1 FROM catalog_batches b WHERE b.import_id=i.id)) LIMIT 1').toArray().length)candidates.push(this.now()+1000);
    if(candidates.length){const when=Date.now()+Math.max(1000,Math.min(3600000,Math.min(...candidates)-this.now()));const old=await this.ctx.storage.getAlarm();if(old===null||when<old-50)await this.ctx.storage.setAlarm(when);}
  }
  async alarm():Promise<void>{
    try{const deleted=this.cache.cleanup();if(deleted)this.metric('expired_rows_deleted',deleted);
      this.tx(()=>{
        for(const table of ['upstream_leases','search_receipts','search_rate_buckets','suggestion_buckets','unavailable_videos'])this.sql.exec(`DELETE FROM ${table} WHERE rowid IN (SELECT rowid FROM ${table} WHERE expires_at<=? LIMIT 100)`,this.now());
        const stale=this.sql.exec<{id:string;committed_at:number|null}>('SELECT id,committed_at FROM catalog_imports i WHERE (committed_at IS NULL AND created_at<=?) OR (committed_at IS NOT NULL AND (committed_at<=? OR EXISTS(SELECT 1 FROM catalog_stage s WHERE s.import_id=i.id) OR EXISTS(SELECT 1 FROM catalog_stage_tokens t WHERE t.import_id=i.id) OR EXISTS(SELECT 1 FROM catalog_stage_grams g WHERE g.import_id=i.id) OR EXISTS(SELECT 1 FROM catalog_batches b WHERE b.import_id=i.id))) ORDER BY created_at LIMIT 20',this.now()-1800000,this.now()-604800000).toArray();
        for(const item of stale){
          for(const table of ['catalog_stage','catalog_stage_tokens','catalog_stage_grams','catalog_batches'])this.sql.exec(`DELETE FROM ${table} WHERE rowid IN (SELECT rowid FROM ${table} WHERE import_id=? LIMIT 100)`,item.id);
          const remains=['catalog_stage','catalog_stage_tokens','catalog_stage_grams','catalog_batches'].some(table=>this.sql.exec(`SELECT rowid FROM ${table} WHERE import_id=? LIMIT 1`,item.id).toArray().length);
          if(!remains&&(item.committed_at===null||item.committed_at<=this.now()-604800000))this.sql.exec('DELETE FROM catalog_imports WHERE id=?',item.id);
        }
        this.sql.exec('DELETE FROM search_admin_commands WHERE rowid IN (SELECT rowid FROM search_admin_commands WHERE created_at<=? LIMIT 100)',this.now()-86400000);this.sql.exec('DELETE FROM quota_daily WHERE day_pt<?',new Date(this.now()-8*86400000).toISOString().slice(0,10));
      });this.cache.enforceCaps();
    }catch(error){this.metric('cleanup_failures');throw error;}finally{await this.schedule();}
  }
}
