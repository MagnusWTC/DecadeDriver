import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const env = { ...process.env, VITE_BILIBILI_TOY: 'true' };

function run(cmd, args) {
  const res = spawnSync(cmd, args, { cwd: root, env, stdio: 'inherit' });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

run(process.execPath, [path.join(root, 'node_modules/typescript/bin/tsc')]);
run(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), 'build']);
run('python', [path.join(root, 'scripts/pack_bilibili_toy.py')]);
