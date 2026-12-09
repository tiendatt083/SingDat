// Run schema/provenance regressions before M2 authority scenarios, no external APIs.
await import('./scaffold-integration.mjs');
await import('./room-integration.mjs');
await import('./search-integration.mjs');
await import('./playback-integration.mjs');

await import('./desktop-integration.mjs');

await import('./web-integration.mjs');
