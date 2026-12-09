import type { Video } from '@karaoke/contracts';
export interface UpstreamSearch { q:string;pageToken?:string }
export interface VideoPage { items:readonly Video[];nextPageToken?:string }
export interface IdPage { ids:readonly string[];nextPageToken?:string }
export interface YouTubeProvider {
  assertConfigured():void;
  search(query: UpstreamSearch): Promise<VideoPage>;
  videos(ids: readonly string[]): Promise<readonly Video[]>;
  playlistItems(playlistId:string,pageToken?:string):Promise<IdPage>;
}
