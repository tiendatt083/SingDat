import { z } from 'zod';
import reference from '../../../contracts/config.example.json';

// M1 locks the supplied defaults. Any tuning requires a separately reviewed config change.
export const configSchema = z.strictObject({
  roomIdleMs: z.literal(reference.roomIdleMs), maxWebSessions: z.literal(reference.maxWebSessions),
  hostOfflineGraceMs: z.literal(reference.hostOfflineGraceMs), playbackProgressMs: z.literal(reference.playbackProgressMs),
  joinCodeDigits: z.literal(reference.joinCodeDigits), joinCredentialLifetime: z.literal(reference.joinCredentialLifetime),
  revokeLocksJoin: z.literal(reference.revokeLocksJoin), queueMaxWaiting: z.literal(reference.queueMaxWaiting),
  searchDailyLimit: z.literal(reference.searchDailyLimit), otherDailyUnits: z.literal(reference.otherDailyUnits),
  searchMaxResults: z.literal(reference.searchMaxResults), uiPageSize: z.literal(reference.uiPageSize),
  autocompleteMinChars: z.literal(reference.autocompleteMinChars), autocompleteLimit: z.literal(reference.autocompleteLimit),
  autocompleteDebounceMs: z.literal(reference.autocompleteDebounceMs), memoryTtlMs: z.literal(reference.memoryTtlMs),
  persistentCacheTtlMs: z.literal(reference.persistentCacheTtlMs), suggestionTtlMs: z.literal(reference.suggestionTtlMs),
  negativeTtlMs: z.literal(reference.negativeTtlMs), memoryMaxBytes: z.literal(reference.memoryMaxBytes),
  cacheMaxBytes: z.literal(reference.cacheMaxBytes), cacheMaxVideos: z.literal(reference.cacheMaxVideos),
  cacheMaxQueries: z.literal(reference.cacheMaxQueries), playlistMaxConfigured: z.literal(reference.playlistMaxConfigured),
  playlistMaxPages: z.literal(reference.playlistMaxPages), quotaTimezone: z.literal(reference.quotaTimezone),
  wsTicketTtlMs: z.literal(reference.wsTicketTtlMs), closedTombstoneMs: z.literal(reference.closedTombstoneMs)
});
export type RuntimeConfig = z.infer<typeof configSchema>;
export const defaultConfig: Readonly<RuntimeConfig> = Object.freeze(configSchema.parse(reference));
