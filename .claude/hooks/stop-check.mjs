// Stop: valida los componentes y, si hay cambios en TypeScript, corre `pnpm typecheck`.
// Si falla, sale con código 2 para que Claude siga corrigiendo en vez de terminar.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { readInput, ROOT, IS_WIN } from './lib.mjs';

const input = readInput();

// Evita bucles: si ya estamos continuando por este hook, no volver a bloquear.
if (input.stop_hook_active) process.exit(0);

// Atomic Design: catálogo al día y dependencias entre capas (no necesita node_modules).
const ui = spawnSync(process.execPath, [join(ROOT, 'scripts', 'check-ui.mjs')], {
  cwd: ROOT,
  encoding: 'utf8',
});
if (ui.status !== 0) {
  process.stderr.write(`Corregí esto antes de terminar:\n${ui.stderr}`);
  process.exit(2);
}

// Sin dependencias instaladas todavía (antes del bootstrap) no hay nada que chequear.
if (!existsSync(join(ROOT, 'node_modules'))) process.exit(0);

const status = spawnSync('git', ['status', '--porcelain', '-uall'], {
  cwd: ROOT,
  encoding: 'utf8',
});
const changedTs = (status.stdout || '')
  .split('\n')
  .some((l) => /\.(ts|tsx)$/.test(l.trim()) && !l.includes('node_modules'));
if (!changedTs) process.exit(0);

const res = spawnSync('pnpm', ['-r', '--if-present', 'typecheck'], {
  cwd: ROOT,
  shell: IS_WIN,
  encoding: 'utf8',
  timeout: 170_000,
});

if (res.status !== 0) {
  const out = `${res.stdout || ''}\n${res.stderr || ''}`.trim().split('\n').slice(-60).join('\n');
  process.stderr.write(`pnpm typecheck falló. Corregí estos errores antes de terminar:\n${out}\n`);
  process.exit(2);
}
process.exit(0);
