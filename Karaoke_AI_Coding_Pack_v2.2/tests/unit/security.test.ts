import { expect, it } from 'vitest';
import { decryptQr, digest, encryptQr, ipScope, randomRoomCode, randomToken, sameHash } from '../../apps/worker/src/security/crypto';
import { csrf, jsonBody, sessionCookie, cookie } from '../../apps/worker/src/security/request';

it('M2-U02 AES-GCM authenticates ciphertext, room AAD and key, never saves QR plaintext', async () => {
  const key = randomToken(), token = randomToken();
  const encrypted = await encryptQr(key, 'room-a', token);
  expect(encrypted.includes(token)).toBe(false);
  expect(await decryptQr(key, 'room-a', encrypted)).toBe(token);
  await expect(decryptQr(key, 'room-b', encrypted)).rejects.toThrow();
  await expect(decryptQr(randomToken(), 'room-a', encrypted)).rejects.toThrow();
  const modified = JSON.parse(encrypted) as { iv: string; cipher: string };
  modified.cipher = (modified.cipher[0] === 'A' ? 'B' : 'A') + modified.cipher.slice(1);
  await expect(decryptQr(key, 'room-a', JSON.stringify(modified))).rejects.toThrow();
  await expect(encryptQr(undefined, 'room-a', token)).rejects.toHaveProperty('code', 'SERVICE_UNAVAILABLE');
});
it('M2-U03 random credentials/code format and IP pseudonyms rotate without storing IP', async () => {
  expect(randomToken()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  for (let index = 0; index < 20; index++) expect(randomRoomCode()).toMatch(/^\d{6}$/);
  const key = randomToken();
  const first = await ipScope(key, '192.0.2.4', 600001);
  expect(first).toBe(await ipScope(key, '192.0.2.4', 600001));
  expect(first).not.toBe(await ipScope(key, '192.0.2.5', 600001));
  expect(first).not.toBe(await ipScope(key, '192.0.2.4', 1200001));
  expect(sameHash(await digest('a'), await digest('a'))).toBe(true);
  expect(sameHash(await digest('a'), await digest('b'))).toBe(false);
  expect(sameHash('a', 'aa')).toBe(false);
});
it('M2-U04 cookie parser rejects ambiguous or malformed sessions and CSRF fails closed', () => {
  const value = `room.${randomToken()}`;
  expect(sessionCookie(new Request('https://karaoke.test', { headers: { Cookie: cookie(value).split(';')[0]! } }))?.roomId).toBe('room');
  for (const value of ['__Host-karaoke=broken', '__Host-karaoke=a.b; __Host-karaoke=c.d']) expect(() => sessionCookie(new Request('https://karaoke.test', { headers: { Cookie: value } }))).toThrow();
  expect(() => csrf(new Request('https://karaoke.test', { method: 'POST', headers: { Origin: 'https://evil.invalid', 'Content-Type': 'application/json', 'X-Karaoke-Request': '1' } }))).toThrow();
});
it('M2-U05 body cap counts streamed UTF-8 bytes rather than trusting Content-Length', async () => {
  const body = new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode('{"value":"')); controller.enqueue(new Uint8Array(9000).fill(97)); controller.close(); } });
  await expect(jsonBody(new Request('https://karaoke.test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, duplex: 'half' } as RequestInit))).rejects.toHaveProperty('code', 'INVALID_COMMAND');
  await expect(jsonBody(new Request('https://karaoke.test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{broken' }))).rejects.toHaveProperty('code', 'INVALID_COMMAND');
});
