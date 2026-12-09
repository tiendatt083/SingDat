import { expect, it } from 'vitest';
import { provesProgress } from '../../apps/worker/src/authority/activity';
import type { PlayerReport } from '@karaoke/contracts';
const before = { playbackId: 'p', generation: 2, positionMs: 1000, observedAt: 1000, observed: 'playing', hostLastSeen: 30000 };
const report: PlayerReport = { reportId: 'c60dbad7-277d-4492-b734-78dc7be6642a', playbackId: 'p', generation: 2, observed: 'playing', positionMs: 31000, durationMs: 300000, visible: true };
it('M2-U01 progressing host witness is bounded by identity, visibility, freshness and actual movement', () => {
  expect(provesProgress(report, before, 31000)).toBe(true);
  for (const changed of [{ generation: 1 }, { playbackId: 'old' }, { visible: false }, { observed: 'paused' as const }, { positionMs: 1000 }, { positionMs: 999999 }]) expect(provesProgress({ ...report, ...changed }, before, 31000)).toBe(false);
  expect(provesProgress(report, { ...before, observedAt: null }, 31000)).toBe(false);
  expect(provesProgress(report, { ...before, observed: 'paused' }, 31000)).toBe(false);
  expect(provesProgress(report, { ...before, hostLastSeen: null }, 31000)).toBe(false);
  expect(provesProgress(report, before, 21000)).toBe(false);
  expect(provesProgress(report, before, 151000)).toBe(false);
});
