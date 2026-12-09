// TEST ONLY: inspect native socket lifecycle without exposing actor IDs or credentials.
import {TestRoomDO as RoomFixture} from './m2-worker';
import {TestSearchQuotaDO as SearchFixture} from './m3-worker';
export {TestDirectoryDO} from './m3-worker';
export {default} from '../../apps/worker/src/index';
export class TestRoomDO extends RoomFixture {
  override async fetch(request:Request):Promise<Response>{
    if(new URL(request.url).pathname==='/__test/sockets')return Response.json({generation:this.sql.exec<{host_generation:number}>('SELECT host_generation FROM room').toArray()[0]?.host_generation??null,sockets:this.ctx.getWebSockets().map(socket=>({readyState:socket.readyState,role:(socket.deserializeAttachment() as {role:string}).role,generation:(socket.deserializeAttachment() as {generation:number}).generation}))});
    return super.fetch(request);
  }
}
export class TestSearchQuotaDO extends SearchFixture {
  override async fetch(request:Request):Promise<Response>{
    if(new URL(request.url).pathname==='/video-unavailable'){
      this.sql.exec('CREATE TABLE IF NOT EXISTS _test_fault(value TEXT PRIMARY KEY)');
      if(this.sql.exec("SELECT value FROM _test_fault WHERE value='invalidate'").toArray().length)return Response.json({ok:false,error:{code:'SERVICE_UNAVAILABLE',message:'TEST ONLY shared invalidation fault',requestId:crypto.randomUUID()}},{status:503});
    }
    return super.fetch(request);
  }
}
