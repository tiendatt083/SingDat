import {idSchema,qrTokenSchema} from '@karaoke/contracts';
import type {Command,Snapshot} from '@karaoke/contracts';
import {newCommandId} from '@karaoke/api-client';
export type WebEntry={roomId?:string;qrToken?:string;invalid?:boolean};
export function consumeWebEntry(url:URL,replace:(path:string)=>void):WebEntry{
  const match=url.pathname.match(/^\/room\/([^/]+)\/?$/);
  // Remove all query/fragment credentials before any network request; never retain in storage/history.
  if(url.hash||url.search)replace(url.pathname);
  if(match){const room=idSchema.safeParse(match[1]);return room.success?{roomId:room.data}:{invalid:true};}
  if(url.hash){const parts=new URLSearchParams(url.hash.slice(1)),token=qrTokenSchema.safeParse(parts.get('token'));return token.success&&[...parts.keys()].length===1?{qrToken:token.data}:{invalid:true};}
  return{};
}
export function moveWaiting(snapshot:Snapshot,itemId:string,beforeItemId:string|null):Command{
  if(!snapshot.waiting.some(item=>item.itemId===itemId)||beforeItemId!==null&&!snapshot.waiting.some(item=>item.itemId===beforeItemId)||beforeItemId===itemId)throw new Error('Bài chờ đã thay đổi. Hãy đồng bộ lại.');
  return{commandId:newCommandId(),type:'queue.move',expectedVersion:snapshot.version,payload:{itemId,beforeItemId}};
}
