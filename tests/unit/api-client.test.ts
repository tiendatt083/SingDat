import { expect, it } from 'vitest';
import { fetchHealth, socketProtocols } from '@karaoke/api-client';
import { requestId } from '../fixtures/data';

it('M1-U03 parses health and fails closed on HTTP/JSON/schema/network errors', async () => {
  const success = () => Promise.resolve(Response.json({ ok: true, data: { status: 'ok', version: 'test' } }));
  expect(await fetchHealth({ baseUrl: 'https://karaoke.test', fetchImpl: success })).toEqual({ status: 'ok', version: 'test' });
  const cases = [
    () => Promise.resolve(new Response('<html>wrong</html>')),
    () => Promise.resolve(Response.json({ ok: true, data: {} })),
    () => Promise.resolve(Response.json({ ok: true, data: { status: 'ok', version: 'test' } }, { status: 500 })),
    () => Promise.reject(new Error('test-only network failure')),
    () => Promise.resolve(Response.json({ ok: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Chưa sẵn sàng', requestId } }, { status: 503 }))
  ];
  for (const fetchImpl of cases) await expect(fetchHealth({ baseUrl: 'https://karaoke.test', fetchImpl })).rejects.toHaveProperty('code', 'SERVICE_UNAVAILABLE');
});
it('M1-U04 rejects missing native origin, arbitrary HTTP, credentials and origin path/query', async () => {
  for (const baseUrl of ['http://remote.test', 'https://user:pass@karaoke.test', 'https://karaoke.test/path', 'https://karaoke.test?token=test', 'not-url']) {
    await expect(fetchHealth({ baseUrl })).rejects.toHaveProperty('code', 'SERVICE_UNAVAILABLE');
  }
  await expect(fetchHealth()).rejects.toHaveProperty('code', 'SERVICE_UNAVAILABLE');
});
it('M1-U05 uses ticket subprotocol without long-lived credential in URL', () => {
  const ticket = 'a'.repeat(43);
  expect(socketProtocols({ ticket, expiresAt: 30000 })).toEqual(['karaoke.v1', `ticket.${ticket}`]);
  expect(() => socketProtocols({ ticket: 'not-a-ticket', expiresAt: 30000 })).toThrow();
});
