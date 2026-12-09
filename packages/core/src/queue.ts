import { defaultConfig } from '@karaoke/contracts';
import type { Command, ErrorCode, QueueItem, Snapshot, Video } from '@karaoke/contracts';

export class QueueFault extends Error {
  constructor(readonly code: ErrorCode, readonly status = 409) { super(code); }
}
export interface QueueState {
  current: QueueItem | null;
  waiting: QueueItem[];
  playback: Snapshot['playback'];
  autoSkipStreak: number;
}
export type IdentityFactory = () => string;
export function startCurrent(state: QueueState, current: QueueItem | null, id: IdentityFactory): void {
  state.current = current;
  state.playback = { playbackId: current ? id() : null, instructionId: current ? id() : null,
    generation: state.playback.generation, desired: current ? 'playing' : 'idle',
    observed: current ? 'loading' : 'idle', positionMs: 0, observedAt: null, errorCode: null };
}
export function advanceQueue(state: QueueState, id: IdentityFactory): void {
  startCurrent(state, state.waiting.shift() ?? null, id);
  state.waiting = state.waiting.map((item, position) => ({ ...item, position }));
}
export function reduceQueue(previous: QueueState, command: Command, options: { id: IdentityFactory; video?: Video; actorLabel: string }): QueueState {
  const state: QueueState = { ...previous, waiting: [...previous.waiting], playback: { ...previous.playback } };
  const waitingIndex = (itemId: string): number => {
    const index = state.waiting.findIndex(item => item.itemId === itemId);
    if (index < 0) throw new QueueFault('INVALID_COMMAND', 422);
    return index;
  };
  switch (command.type) {
    case 'queue.add': {
      if (!options.video || options.video.videoId !== command.payload.videoId || options.video.embeddable !== true) throw new QueueFault('VIDEO_UNAVAILABLE',422);
      if (state.waiting.length >= defaultConfig.queueMaxWaiting) throw new QueueFault('QUEUE_FULL');
      const item: QueueItem = { itemId: options.id(), video: options.video, addedByLabel: options.actorLabel, position: state.waiting.length };
      if (!state.current) { state.autoSkipStreak = 0; startCurrent(state, item, options.id); }
      else state.waiting.push(item);
      break;
    }
    case 'queue.remove': state.waiting.splice(waitingIndex(command.payload.itemId),1); break;
    case 'queue.move': {
      const index = waitingIndex(command.payload.itemId);
      if (command.payload.beforeItemId !== null) waitingIndex(command.payload.beforeItemId);
      const item = state.waiting.splice(index,1)[0]!;
      state.waiting.splice(command.payload.beforeItemId === null ? state.waiting.length : waitingIndex(command.payload.beforeItemId),0,item);
      break;
    }
    case 'queue.priority': { const item = state.waiting.splice(waitingIndex(command.payload.itemId),1)[0]!; state.waiting.unshift(item); break; }
    case 'player.playNow': {
      if (command.payload.expectedPlaybackId !== state.playback.playbackId) throw new QueueFault('STALE_PLAYBACK');
      if (state.current && !command.payload.confirmInterrupt) throw new QueueFault('INVALID_COMMAND',422);
      const item = state.waiting.splice(waitingIndex(command.payload.itemId),1)[0]!;
      state.autoSkipStreak = 0; startCurrent(state,item,options.id); break;
    }
    case 'player.skip': case 'player.pause': case 'player.resume': {
      if (!state.current || command.payload.expectedPlaybackId !== state.playback.playbackId) throw new QueueFault('STALE_PLAYBACK');
      if (command.type === 'player.skip') { state.autoSkipStreak = 0; advanceQueue(state,options.id); }
      else { state.playback.desired = command.type === 'player.pause' ? 'paused' : 'playing'; state.playback.instructionId = options.id(); }
      break;
    }
  }
  state.waiting = state.waiting.map((item,position) => ({ ...item,position }));
  return state;
}
