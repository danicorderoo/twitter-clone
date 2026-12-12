// PostToolUse: formatea con Prettier el archivo recién editado. Nunca bloquea.
import { spawnSync } from 'node:child_process';
import { extname } from 'node:path';
import { readInput, localBin, ROOT, IS_WIN } from './lib.mjs';

const input = readInput();
const file = input.tool_input?.file_path;
const EXTS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.json',
  '.md',
  '.css',
  '.yml',
  '.yaml',
]);

if (file && EXTS.has(extname(file))) {
  const prettier = localBin('prettier');
  if (prettier) {
    spawnSync(prettier, ['--write', '--log-level', 'silent', file], {
      cwd: ROOT,
      shell: IS_WIN,
      stdio: 'ignore',
      timeout: 25_000,
    });
  }
}
process.exit(0);
