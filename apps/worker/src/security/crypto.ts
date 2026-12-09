import { ApiFault } from '../service';

const encoder = new TextEncoder();
export function randomToken(): string {
  return encode(crypto.getRandomValues(new Uint8Array(32)));
}
function encode(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decode(value: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(value)) throw new ApiFault(503, 'SERVICE_UNAVAILABLE');
  const bytes = Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/') + '='), char => char.charCodeAt(0));
  if (bytes.length !== 32 || encode(bytes) !== value) throw new ApiFault(503, 'SERVICE_UNAVAILABLE');
  return bytes;
}
export async function digest(value: string): Promise<string> {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))), byte => byte.toString(16).padStart(2, '0')).join('');
}
export function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}
export function randomRoomCode(): string {
  const sample = new Uint32Array(1);
  do { crypto.getRandomValues(sample); } while (sample[0]! >= Math.floor(0x100000000 / 1000000) * 1000000);
  return String(sample[0]! % 1000000).padStart(6, '0');
}
async function qrKey(secret: string | undefined): Promise<CryptoKey> {
  if (!secret) throw new ApiFault(503, 'SERVICE_UNAVAILABLE');
  return crypto.subtle.importKey('raw', decode(secret), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}
export async function encryptQr(secret: string | undefined, roomId: string, token: string): Promise<string> {
  const key = await qrKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(roomId) }, key, encoder.encode(token)));
  return JSON.stringify({ iv: encode(iv), cipher: encode(cipher) });
}
export async function decryptQr(secret: string | undefined, roomId: string, encrypted: string): Promise<string> {
  const key = await qrKey(secret);
  const value = JSON.parse(encrypted) as { iv: string; cipher: string };
  const bytes = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - text.length % 4) % 4)), char => char.charCodeAt(0));
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(value.iv), additionalData: encoder.encode(roomId) }, key, bytes(value.cipher)));
}
export async function ipScope(secret: string | undefined, ip: string, now = Date.now()): Promise<string> {
  if (!secret) throw new ApiFault(503, 'SERVICE_UNAVAILABLE');
  const key = await crypto.subtle.importKey('raw', decode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return encode(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(`${Math.floor(now / 600000)}:${ip}`))));
}

