import type { YouTubeProvider } from '../../apps/worker/src/providers/types';
import { fixtureVideo } from './data';

export class FixtureYouTube implements YouTubeProvider {
  readonly calls = { search: 0, videos: 0 };
  assertConfigured():void {}
  search(_query: unknown) { this.calls.search++; return Promise.resolve({items:[fixtureVideo]}); }
  videos(_ids: readonly string[]) { this.calls.videos++; return Promise.resolve([fixtureVideo]); }
  playlistItems(_playlistId:string) {return Promise.resolve({ids:[fixtureVideo.videoId]});}
}
