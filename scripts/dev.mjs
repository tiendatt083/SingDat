import { spawn } from 'node:child_process';
import './build.mjs';
const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--local', '--ip', '127.0.0.1', '--port', '8877', '--inspector-port', '0', '--persist-to', '.state/development'], { stdio: 'inherit', windowsHide: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
child.on('exit', code => { process.exitCode = code ?? 1; });
