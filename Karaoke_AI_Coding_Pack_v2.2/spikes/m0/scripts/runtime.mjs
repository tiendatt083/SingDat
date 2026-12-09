import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { once } from 'node:events';
import { createServer } from 'node:net';
export const base = 'http://127.0.0.1:8790';
export const headers = { Origin: base, 'X-M0-Probe': '1' };
export async function assertPortAvailable() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', error => reject(new Error(`M0 port 8790 unavailable (${error.code}); do not reuse or stop another service`)));
    server.listen({ port: 8790, host: '127.0.0.1', exclusive: true }, () => server.close(error => error ? reject(error) : resolve()));
  });
}
export async function startRuntime(label = 'runtime') {
  await assertPortAvailable();
  await mkdir('evidence', { recursive: true });
  const log = createWriteStream(`evidence/${label}.log`);
  const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--local', '--ip', '127.0.0.1', '--port', '8790', '--inspector-port', '0', '--persist-to', '.state'], {
    env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', WRANGLER_LOG: 'info' }, stdio: ['ignore','pipe','pipe'], windowsHide: true
  });
  child.stdout.pipe(log); child.stderr.pipe(log);
  let exitCode;
  let launchError;
  child.on('exit', code => { exitCode = code; });
  child.on('error', error => { launchError = error; });
  const stop = async () => {
    if (child.exitCode !== null) return;
    if (process.platform === 'win32') {
      // Only the PID tree spawned here, no broad process-name killing.
      const killer = spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' });
      await once(killer, 'exit');
    } else child.kill('SIGTERM');
    if (child.exitCode === null) await once(child, 'exit');
    log.end();
  };
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (launchError) { log.end(); throw launchError; }
    if (exitCode !== undefined) throw new Error(`Wrangler exited ${exitCode}; see evidence/${label}.log`);
    try {
      const response = await fetch(`${base}/health`, { signal: AbortSignal.timeout(800) });
      if (response.ok) {
        const health = await response.json();
        if (health.scope === 'M0_LOCAL_SPIKE' && health.production === false && child.exitCode === null) return { stop };
      }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  await stop();
  throw new Error('Wrangler readiness timeout');
}
export async function probe(path, method = 'GET') {
  const response = await fetch(base + path, { method, headers, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status} ${await response.text()}`);
  return response.json();
}
