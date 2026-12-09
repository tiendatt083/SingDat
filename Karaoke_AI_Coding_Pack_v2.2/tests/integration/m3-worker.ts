// TEST ONLY. No clock/limit/sample switches exist in production env or routes.
import { SearchQuotaDO } from '../../apps/worker/src/authority/search';
import { defaultCacheLimits } from '../../apps/worker/src/search/cache';
import type { CacheLimits } from '../../apps/worker/src/search/cache';
import { ApiFault } from '../../apps/worker/src/service';
import { OfficialYouTube } from '../../apps/worker/src/providers/youtube';
import type { Env } from '../../apps/worker/src/env';
export { TestDirectoryDO, TestRoomDO } from './m2-worker';
export { DirectoryDO, RoomDO, SearchQuotaDO } from '../../apps/worker/src/durable-objects';
export { default } from '../../apps/worker/src/index';
export class TestSearchQuotaDO extends SearchQuotaDO {
  protected override makeProvider():OfficialYouTube {
    const fixture=(this.env as Env&{TEST_UPSTREAM:Fetcher}).TEST_UPSTREAM;
    if(!fixture)throw new Error('TEST_ONLY_UPSTREAM_BINDING_REQUIRED');
    return new OfficialYouTube(this.env.YOUTUBE_API_KEY,()=>this.now(),(input,init)=>fixture.fetch(new Request(input,init)));
  }
  protected override responseForError(error:unknown):Response {if(error instanceof Error&&!(error instanceof ApiFault)&&error.name!=='ZodError')console.error('TEST ONLY Search error:',error.message.replace(/[A-Za-z0-9_-]{43,}/g,'[redacted]'));return super.responseForError(error);}
  protected override now():number{this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS _test_clock(singleton INTEGER PRIMARY KEY,value INTEGER NOT NULL)');return this.ctx.storage.sql.exec<{value:number}>('SELECT value FROM _test_clock WHERE singleton=1').toArray()[0]?.value??1900000000000;}
  protected override allowSampleCatalog():boolean{return true;}
  protected override cacheLimits():CacheLimits {this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS _test_limits(singleton INTEGER PRIMARY KEY,value TEXT NOT NULL)');const value=this.ctx.storage.sql.exec<{value:string}>('SELECT value FROM _test_limits WHERE singleton=1').toArray()[0]?.value;return value?JSON.parse(value) as CacheLimits:defaultCacheLimits;}
  override async fetch(request:Request):Promise<Response>{if(new URL(request.url).pathname==='/__test/alarm'){await this.ctx.storage.deleteAlarm();await this.alarm();return Response.json({ok:true});}return super.fetch(request);}
}
