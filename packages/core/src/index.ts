export const BUILD_VERSION = '2.2.0-m8' as const;
export { reduceQueue, advanceQueue, startCurrent, QueueFault } from './queue';
export type { QueueState, IdentityFactory } from './queue';
export { canonicalQuery, accentFold, karaokeQuery, localVariant, localPage } from './search';
export { catalogRowSchema, validateCatalogRows, parseCatalogCsv, catalogTokens, catalogGrams } from './catalog';
export type { CatalogRow, CatalogReport } from './catalog';
export interface Clock { now(): number }
export const systemClock: Clock = Object.freeze({ now: (): number => Date.now() });

export function assertNever(_value: never): never {
  throw new Error('Unexpected discriminant');
}
