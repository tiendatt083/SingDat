import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { startRuntime } from './runtime.mjs';

test('M0-RUNNER-01: occupied port fails before starting Wrangler or touching existing service', async () => {
  const existingService = createServer(socket => socket.end('existing-service-untouched'));
  existingService.listen(8790, '127.0.0.1');
  try {
    await once(existingService, 'listening');
    await assert.rejects(startRuntime('must-not-spawn'), /port 8790 unavailable \(EADDRINUSE\)/);
    assert.equal(existingService.listening, true);
  } finally { await new Promise(resolve => existingService.close(resolve)); }
});
