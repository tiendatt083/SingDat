// TEST ONLY. Browser suite uses real wall time so refresh/multi-tab rate windows can advance.
// Explicit SQL clock remains available solely to test exact idle boundaries.
import {TestDirectoryDO,TestRoomDO} from './m2-worker';
import {TestSearchQuotaDO} from './m3-worker';
export {DirectoryDO,RoomDO,SearchQuotaDO} from '../../apps/worker/src/durable-objects';
export {default} from '../../apps/worker/src/index';
function now(sql:SqlStorage){sql.exec('CREATE TABLE IF NOT EXISTS _test_clock(singleton INTEGER PRIMARY KEY,value INTEGER NOT NULL)');return sql.exec<{value:number}>('SELECT value FROM _test_clock WHERE singleton=1').toArray()[0]?.value??Date.now();}
export class M7DirectoryDO extends TestDirectoryDO {protected override now(){return now(this.ctx.storage.sql);}}
export class M7RoomDO extends TestRoomDO {protected override now(){return now(this.ctx.storage.sql);}}
export class M7SearchQuotaDO extends TestSearchQuotaDO {protected override now(){return now(this.ctx.storage.sql);}}
