import { z, videoSchema, videoIdSchema } from '@karaoke/contracts';
import type { Video } from '@karaoke/contracts';
import type { IdPage, UpstreamSearch, VideoPage, YouTubeProvider } from './types';
import { ApiFault } from '../service';
export class UpstreamFailure extends Error {constructor(readonly quotaExceeded=false){super('YOUTUBE_UPSTREAM_FAILED');}}
const thumb=z.object({url:z.string()});
const snippet=z.object({title:z.string(),channelTitle:z.string(),thumbnails:z.object({default:thumb.optional(),medium:thumb.optional(),high:thumb.optional()})});
const searchPage=z.object({items:z.array(z.object({id:z.object({videoId:videoIdSchema}),snippet})).max(50),nextPageToken:z.string().min(1).max(512).optional()});
const videosPage=z.object({items:z.array(z.object({id:videoIdSchema,snippet,contentDetails:z.object({duration:z.string()}),status:z.object({embeddable:z.boolean(),privacyStatus:z.string()})})).max(50)});
const playlistPage=z.object({items:z.array(z.object({contentDetails:z.object({videoId:videoIdSchema})})).max(50),nextPageToken:z.string().min(1).max(512).optional()});
export function durationMs(value:string):number|null {const match=/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(value);if(!match)return null;const milliseconds=Math.round((Number(match[1]??0)*86400+Number(match[2]??0)*3600+Number(match[3]??0)*60+Number(match[4]??0))*1000);return Number.isSafeInteger(milliseconds)?milliseconds:null;}
export class OfficialYouTube implements YouTubeProvider {
  constructor(private readonly key:string|undefined,private readonly now:()=>number,private readonly fetcher:typeof fetch=fetch){}
  assertConfigured():void {if(!this.key)throw new ApiFault(503,'SERVICE_UNAVAILABLE');}
  private async get(endpoint:'search'|'videos'|'playlistItems',params:Record<string,string>):Promise<unknown>{
    this.assertConfigured();const url=new URL(`https://youtube.googleapis.com/youtube/v3/${endpoint}`);for(const[name,value]of Object.entries(params))url.searchParams.set(name,value);
    try{
      const fetcher=this.fetcher;
      const response=await fetcher(url,{headers:{'X-Goog-Api-Key':this.key!,Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(8000)});
      if(response.status>=300&&response.status<400){await response.body?.cancel();throw new UpstreamFailure();}
      if(!response.headers.get('Content-Type')?.toLowerCase().includes('application/json'))throw new UpstreamFailure();
      const reader=response.body?.getReader();if(!reader)throw new UpstreamFailure();const chunks:Uint8Array[]=[];let size=0;
      for(;;){const{done,value}=await reader.read();if(done)break;size+=value.length;if(size>2097152){await reader.cancel();throw new UpstreamFailure();}chunks.push(value);}
      const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
      const json:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
      if(!response.ok){const errors=z.object({error:z.object({errors:z.array(z.object({reason:z.string()})).optional()})}).safeParse(json);throw new UpstreamFailure(errors.success&&errors.data.error.errors?.some(error=>['quotaExceeded','dailyLimitExceeded'].includes(error.reason))===true);}
      return json;
    }catch(error){if(error instanceof UpstreamFailure)throw error;throw new UpstreamFailure();} // Never forward raw fetch errors, URLs or upstream key diagnostics.
  }
  private video(id:string,data:z.infer<typeof snippet>,duration:number|null=null,embeddable:boolean|null=null):Video{
    const thumbnail=data.thumbnails.high??data.thumbnails.medium??data.thumbnails.default;if(!thumbnail)throw new UpstreamFailure();
    return videoSchema.parse({videoId:id,title:data.title,channel:data.channelTitle,thumbnailUrl:thumbnail.url,durationMs:duration,embeddable,fetchedAt:this.now()});
  }
  async search(query:UpstreamSearch):Promise<VideoPage>{
    try{const parsed=searchPage.parse(await this.get('search',{part:'snippet',type:'video',maxResults:'50',videoEmbeddable:'true',videoSyndicated:'true',q:query.q,regionCode:'VN',relevanceLanguage:'vi',safeSearch:'moderate',fields:'items(id/videoId,snippet(title,channelTitle,thumbnails)),nextPageToken',...(query.pageToken?{pageToken:query.pageToken}:{})}));return{items:parsed.items.map(row=>this.video(row.id.videoId,row.snippet)),...(parsed.nextPageToken?{nextPageToken:parsed.nextPageToken}:{})};}catch(error){if(error instanceof UpstreamFailure||error instanceof ApiFault)throw error;throw new UpstreamFailure();}
  }
  async videos(ids:readonly string[]):Promise<readonly Video[]>{
    if(!ids.length)return[];if(ids.length>50||!ids.every(id=>videoIdSchema.safeParse(id).success))throw new ApiFault(422,'INVALID_COMMAND');
    try{const parsed=videosPage.parse(await this.get('videos',{part:'snippet,contentDetails,status',id:ids.join(','),fields:'items(id,snippet(title,channelTitle,thumbnails),contentDetails/duration,status(embeddable,privacyStatus))'}));return parsed.items.filter(row=>row.status.privacyStatus==='public').map(row=>this.video(row.id,row.snippet,durationMs(row.contentDetails.duration),row.status.embeddable));}catch(error){if(error instanceof UpstreamFailure||error instanceof ApiFault)throw error;throw new UpstreamFailure();}
  }
  async playlistItems(playlistId:string,pageToken?:string):Promise<IdPage>{
    try{const parsed=playlistPage.parse(await this.get('playlistItems',{part:'contentDetails',playlistId,maxResults:'50',fields:'items/contentDetails/videoId,nextPageToken',...(pageToken?{pageToken}:{})}));return{ids:parsed.items.map(row=>row.contentDetails.videoId),...(parsed.nextPageToken?{nextPageToken:parsed.nextPageToken}:{})};}catch(error){if(error instanceof UpstreamFailure||error instanceof ApiFault)throw error;throw new UpstreamFailure();}
  }
}
