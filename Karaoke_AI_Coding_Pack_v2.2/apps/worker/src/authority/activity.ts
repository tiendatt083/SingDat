import { defaultConfig } from '@karaoke/contracts';
import type { PlayerReport } from '@karaoke/contracts';
export interface ProgressBaseline { playbackId: string | null; generation: number; positionMs: number; observedAt: number | null; observed: string; hostLastSeen: number | null }
// The host/report route must authenticate and check expiry first. M4 will wire this to official player observations.
export function provesProgress(report: PlayerReport, previous: ProgressBaseline, now: number): boolean {
  if (!report.visible || report.observed !== 'playing' || report.playbackId !== previous.playbackId || report.generation !== previous.generation || previous.observed !== 'playing') return false;
  if (previous.observedAt === null || previous.hostLastSeen === null || now - previous.hostLastSeen >= defaultConfig.hostOfflineGraceMs) return false;
  const elapsed = now - previous.observedAt;
  const moved = report.positionMs - previous.positionMs;
  return elapsed >= defaultConfig.playbackProgressMs && elapsed <= 90000 && moved >= 1000 && moved <= elapsed * 1.5 + 5000 && (report.durationMs === null || report.positionMs <= report.durationMs + 2000);
}
