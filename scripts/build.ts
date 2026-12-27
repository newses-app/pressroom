import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// `pnpm build`: writes the package to `dist/`. Sites compile the docs theme's components
// themselves, so those are copied, with declarations beside them.

const ROOT = path.join(import.meta.dirname, '..');
const THEME = 'theme-docs';

function run(command: string, args: string[]): void {
  const bin = path.join(ROOT, 'node_modules/.bin', command);
  const { status, error } = spawnSync(bin, args, { cwd: ROOT, stdio: 'inherit' });
  if (error) throw error;
  if (status !== 0) process.exit(status ?? 1);
}

fs.rmSync(path.join(ROOT, 'dist'), { recursive: true, force: true });
run('tsc', ['-p', 'tsconfig.build.json']);
run('vue-tsc', ['-p', `src/${THEME}/tsconfig.build.json`]);

const from = path.join(ROOT, 'src', THEME);
for (const file of fs.readdirSync(from, { recursive: true, encoding: 'utf8' })) {
  if (!/\.(vue|css)$/.test(file)) continue;
  const to = path.join(ROOT, 'dist', THEME, file);
  // They import the compiled modules, as `tsc` has the others do.
  const source = fs.readFileSync(path.join(from, file), 'utf8');
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, source.replace(/(from '\.[^']*)\.ts';/g, "$1.js';"));
}
