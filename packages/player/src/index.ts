import type { Desired, ErrorCode, Observed, PlayerReport, Video } from '@karaoke/contracts';

export interface PlaybackIdentity { playbackId: string; generation: number; instructionId: string }
export interface PlayerObservation extends PlaybackIdentity {
  observed: Observed;
  positionMs: number;
  visible: boolean;
  durationMs: number | null;
  errorCode?: ErrorCode;
  iframeErrorCode?: PlayerReport['iframeErrorCode'];
}
export interface PlayerAdapter {
  cue(video: Video, identity: PlaybackIdentity, positionMs?: number): Promise<void>;
  setDesired(desired: Desired, instructionId: string): void;
  playFromUserGesture(event?: Event): void;
  pause(): void;
  setVisible(visible: boolean): void;
  setConnected(connected: boolean): void;
  stop(): void;
  subscribe(listener: (observation: PlayerObservation) => void): () => void;
  destroy(): void;
}
export class PlayerAdapterError extends Error {
  constructor(readonly code: ErrorCode, message: string) { super(message); }
}
export { OfficialPlayer, iframeFailure } from './official';
export { HostPlaybackSession } from './session';
