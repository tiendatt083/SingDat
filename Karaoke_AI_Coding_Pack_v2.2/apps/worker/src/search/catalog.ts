import Fuse from 'fuse.js';
import { defaultConfig, suggestionSchema, uuidSchema, z } from '@karaoke/contracts';
import { accentFold, canonicalQuery, catalogRowSchema, validateCatalogRows, catalogTokens, catalogGrams } from '@karaoke/core';
import type { CatalogRow } from '@karaoke/core';
import type { Storage } from '../storage/migrations';
import type { CatalogIndexMode } from '../storage/catalog-index';
import { prefixUpperBound } from '../storage/catalog-index';
import { ApiFault } from '../service';
import { digest } from '../security/crypto';
import type { ByteLru } from './lru';
type State={version:number;owner_approved:number;row_count:number;source_sha256:string|null;imported_at:number|null};
type Import={id:string;expected_rows:number;source_sha256:string;created_at:number;committed_at:number|null;committed_version:number|null};
type Candidate=CatalogRow&{normalized_title:string;normalized_artist:string};
const beginSchema=z.strictObject({importId:uuidSchema,sourceSha256:z.string().regex(/^[a-f0-9]{64}$/),expectedRows:z.number().int().min(0).max(100000),ownerApproved:z.literal(true)});
const batchSchema=z.strictObject({importId:uuidSchema,batchId:uuidSchema,rows:z.array(catalogRowSchema).min(1).max(20)});
export class CatalogStore {
  constructor(private readonly storage:Storage,private readonly now:()=>number,private readonly mode:CatalogIndexMode,private readonly memory:ByteLru<unknown>,private readonly allowSample:boolean=false){}
  private get sql(){return this.storage.sql;}
  state():State{return this.sql.exec<State>('SELECT * FROM catalog_state WHERE singleton=1').one();}
  async begin(input:unknown):Promise<unknown>{
    const body=beginSchema.parse(input);
    return this.storage.transactionSync(()=>{
      const existing=this.sql.exec<Import>('SELECT * FROM catalog_imports WHERE id=?',body.importId).toArray()[0];
      if(existing){if(existing.source_sha256!==body.sourceSha256||existing.expected_rows!==body.expectedRows)throw new ApiFault(409,'VERSION_CONFLICT');return{importId:body.importId,committed:existing.committed_at!==null};}
      if(this.sql.exec('SELECT id FROM catalog_imports WHERE committed_at IS NULL AND created_at>? LIMIT 1',this.now()-1800000).toArray().length)throw new ApiFault(409,'VERSION_CONFLICT');
      this.sql.exec('INSERT INTO catalog_imports(id,source_sha256,expected_rows,created_at) VALUES(?,?,?,?)',body.importId,body.sourceSha256,body.expectedRows,this.now());
      return{importId:body.importId,committed:false};
    });
  }
  private pending(id:string):Import {const value=this.sql.exec<Import>('SELECT * FROM catalog_imports WHERE id=?',id).toArray()[0];if(!value||value.created_at+1800000<=this.now())throw new ApiFault(410,'CACHE_EXPIRED');if(value.committed_at!==null)throw new ApiFault(409,'VERSION_CONFLICT');return value;}
  async batch(input:unknown):Promise<unknown>{
    const body=batchSchema.parse(input);const report=validateCatalogRows(body.rows).report;
    if(!report.valid||report.limitedSample&&!this.allowSample)throw new ApiFault(422,'INVALID_COMMAND',undefined,'Catalog mẫu hoặc thiếu nguồn không được nhập làm dữ liệu đã duyệt.');
    const hash=await digest(JSON.stringify(body.rows));
    return this.storage.transactionSync(()=>{
      const importing=this.pending(body.importId);const previous=this.sql.exec<{payload_hash:string}>('SELECT payload_hash FROM catalog_batches WHERE import_id=? AND batch_id=?',body.importId,body.batchId).toArray()[0];
      if(previous){if(previous.payload_hash!==hash)throw new ApiFault(409,'VERSION_CONFLICT');return{accepted:body.rows.length,replayed:true};}
      const total=this.sql.exec<{count:number}>('SELECT COUNT(*) AS count FROM catalog_stage WHERE import_id=?',body.importId).one().count;
      if(total+body.rows.length>importing.expected_rows)throw new ApiFault(422,'INVALID_COMMAND');
      for(const row of body.rows){
        const identity=`${canonicalQuery(row.title)}\u0000${canonicalQuery(row.artist)}`;
        if(this.sql.exec('SELECT id FROM catalog_stage WHERE import_id=? AND (id=? OR identity_key=?) LIMIT 1',body.importId,row.id,identity).toArray().length)throw new ApiFault(409,'VERSION_CONFLICT');
        this.sql.exec('INSERT INTO catalog_stage VALUES(?,?,?,?,?,?,?,?)',body.importId,row.id,row.title,row.artist,row.provenance,accentFold(row.title),accentFold(row.artist),identity);
        const tokens=catalogTokens(row);for(const token of tokens)this.sql.exec('INSERT INTO catalog_stage_tokens VALUES(?,?,?)',body.importId,token,row.id);
        for(const gram of catalogGrams(tokens))this.sql.exec('INSERT INTO catalog_stage_grams VALUES(?,?,?)',body.importId,gram,row.id);
      }
      this.sql.exec('INSERT INTO catalog_batches VALUES(?,?,?)',body.importId,body.batchId,hash);
      return{accepted:body.rows.length,replayed:false};
    });
  }
  commit(input:unknown):unknown{
    const body=z.strictObject({importId:uuidSchema}).parse(input);
    const result=this.storage.transactionSync(()=>{
      const previous=this.sql.exec<Import>('SELECT * FROM catalog_imports WHERE id=?',body.importId).toArray()[0];
      if(previous?.committed_at!==null&&previous?.committed_at!==undefined)return{version:previous.committed_version,rows:previous.expected_rows,replayed:true};
      const importing=this.pending(body.importId);const count=this.sql.exec<{count:number}>('SELECT COUNT(*) AS count FROM catalog_stage WHERE import_id=?',body.importId).one().count;
      if(count!==importing.expected_rows)throw new ApiFault(409,'VERSION_CONFLICT');
      const version=this.state().version+1;
      for(const table of ['catalog_tokens','catalog_grams','catalog_songs'])this.sql.exec(`DELETE FROM ${table}`);
      if(this.mode==='fts5')this.sql.exec('DELETE FROM catalog_fts');
      this.sql.exec('INSERT INTO catalog_songs SELECT id,title,artist,normalized_title,normalized_artist,provenance FROM catalog_stage WHERE import_id=?',body.importId);
      this.sql.exec('INSERT INTO catalog_tokens SELECT token,song_id FROM catalog_stage_tokens WHERE import_id=?',body.importId);
      this.sql.exec('INSERT INTO catalog_grams SELECT gram,song_id FROM catalog_stage_grams WHERE import_id=?',body.importId);
      if(this.mode==='fts5')this.sql.exec('INSERT INTO catalog_fts SELECT id,normalized_title,normalized_artist FROM catalog_songs');
      this.sql.exec('UPDATE catalog_state SET version=?,owner_approved=1,source_sha256=?,row_count=?,imported_at=? WHERE singleton=1',version,importing.source_sha256,count,this.now());
      this.sql.exec('UPDATE catalog_imports SET committed_at=?,committed_version=? WHERE id=?',this.now(),version,body.importId);
      // Staged copies are retired by bounded alarm batches after the atomic version swap.
      return{version,rows:count,replayed:false};
    });
    this.memory.clear();return result;
  }
  candidates(query:string):Candidate[]{
    const prefix=accentFold(query);const ids=new Set<string>();const add=(rows:{id:string}[])=>{for(const row of rows)if(ids.size<100)ids.add(row.id);};
    const upper=prefixUpperBound(prefix);
    add(this.sql.exec<{id:string}>('SELECT id FROM catalog_songs WHERE normalized_title>=? AND normalized_title<? ORDER BY normalized_title,id LIMIT 40',prefix,upper??'\u{10ffff}').toArray());
    add(this.sql.exec<{id:string}>('SELECT id FROM catalog_songs WHERE normalized_artist>=? AND normalized_artist<? ORDER BY normalized_artist,id LIMIT 30',prefix,upper??'\u{10ffff}').toArray());
    const tokens=prefix.split(' ').filter(Boolean).slice(0,10);
    if(this.mode==='fts5'&&tokens.length){const match=tokens.map(token=>`"${token.replace(/"/g,'""')}"*`).join(' AND ');add(this.sql.exec<{id:string}>('SELECT song_id AS id FROM catalog_fts WHERE catalog_fts MATCH ? LIMIT 70',match).toArray());}
    else if(tokens.length){const first=tokens[0]!;add(this.sql.exec<{id:string}>('SELECT song_id AS id FROM catalog_tokens WHERE token>=? AND token<? ORDER BY token,song_id LIMIT 60',first,prefixUpperBound(first)??'\u{10ffff}').toArray());}
    const grams=catalogGrams(tokens).slice(0,20);
    if(grams.length&&ids.size<100){
      const counts=new Map<string,number>();
      for(const gram of grams){const rows=this.sql.exec<{id:string}>('SELECT song_id AS id FROM catalog_grams WHERE gram=? ORDER BY song_id LIMIT 100',gram).toArray();for(const row of rows)counts.set(row.id,(counts.get(row.id)??0)+1/rows.length);}
      add([...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,100).map(([id])=>({id})));
    }
    if(!ids.size)return[];
    // Keep below the DO 100-bind limit and never materialize the full catalog in JS.
    const selected=[...ids];const result:Candidate[]=[];
    for(let index=0;index<selected.length;index+=90){const slice=selected.slice(index,index+90);result.push(...this.sql.exec<Candidate>(`SELECT * FROM catalog_songs WHERE id IN (${slice.map(()=>'?').join(',')})`,...slice).toArray());}
    return result;
  }
  suggest(query:string,limit:number):unknown[]{
    const state=this.state();if(!state.owner_approved)return[];
    const normalized=accentFold(query),key=`suggest:${state.version}:${normalized}:${limit}`;
    const cached=this.memory.get(key,this.now());if(cached)return cached as unknown[];
    const candidates=this.candidates(query);
    const fuse=new Fuse(candidates,{keys:['normalized_title','normalized_artist'],threshold:0.3,ignoreLocation:true,includeScore:true,minMatchCharLength:2});
    const score=new Map(fuse.search(normalized).map(value=>[value.item.id,value.score??1]));
    const rank=(row:Candidate):number=>row.normalized_title===normalized?0:row.normalized_title.startsWith(normalized)?1:row.normalized_artist.startsWith(normalized)?2:3;
    const result=candidates.filter(row=>rank(row)<3||score.has(row.id)).sort((a,b)=>rank(a)-rank(b)||(score.get(a.id)??0)-(score.get(b.id)??0)||a.normalized_title.localeCompare(b.normalized_title,'vi')||a.id.localeCompare(b.id)).slice(0,Math.min(limit,8)).map(row=>suggestionSchema.parse({id:row.id,title:row.title,artist:row.artist,source:'catalog'}));
    this.memory.set(key,result,this.now()+defaultConfig.suggestionTtlMs);return result;
  }
}
