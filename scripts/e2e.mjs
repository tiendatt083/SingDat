// Full client suites replace obsolete scaffold cases; no provider/cloud calls.
await import('./web-e2e.mjs');
await import('./playback-e2e.mjs');
await import('./tv-e2e.mjs');
await import('./desktop-e2e.mjs');
