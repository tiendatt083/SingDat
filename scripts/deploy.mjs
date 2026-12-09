import { spawn } from 'node:child_process';
if (process.env.KARAOKE_DEPLOY_APPROVED !== 'staging' || !process.argv.includes('--execute')) {
  console.error('BLOCKED: deploy staging cần owner phê duyệt bản build cụ thể; chỉ sau phê duyệt mới dùng KARAOKE_DEPLOY_APPROVED=staging và --execute. Không có deployment nào được thực hiện.');
  process.exitCode = 2;
} else {
  const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'deploy', '--env', 'staging'], { stdio: 'inherit', windowsHide: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
  child.on('exit', code => { process.exitCode = code ?? 1; });
}
