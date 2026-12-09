import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export function clientConfig(root: string, base = './') {
  const origin = process.env['KARAOKE_API_ORIGIN'] ?? '';
  if (origin) {
    const url = new URL(origin);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.origin !== origin || url.username || url.password || (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))) throw new Error('KARAOKE_API_ORIGIN must be an exact HTTPS origin (loopback HTTP allowed for local development)');
  }
  const hostSurface=/[/\\](?:tv|desktop)[/\\]?$/.test(root);
  const csp = `default-src 'self'; script-src 'self'${hostSurface?' https://www.youtube.com https://s.ytimg.com':''}; style-src 'self'; connect-src 'self'${origin ? ` ${origin} ${origin.replace(/^http/,'ws')}` : ''}; img-src 'self'${hostSurface?' data:':''} https://i.ytimg.com https://img.youtube.com https://*.ytimg.com; ${hostSurface?'frame-src https://www.youtube.com;':"frame-src 'none'; media-src 'none';"} object-src 'none'; base-uri 'none'`;
  return defineConfig({
    root, base,
    plugins: [react(), { name: 'karaoke-csp', transformIndexHtml: (html: string) => html.replace('%KARAOKE_CSP%', csp) }],
    define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(origin) },
    build: { target: 'chrome69', cssTarget: 'chrome69', outDir: 'dist', emptyOutDir: true, sourcemap: false }
  });
}
