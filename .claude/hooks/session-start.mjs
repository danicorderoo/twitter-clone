// SessionStart: lo que se imprime en stdout se agrega al contexto de Claude.
// Muestra el estado de git y la próxima tarea pendiente de las specs de Kiro.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib.mjs';

const lines = ['## Contexto de la sesión'];

const git = (args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' }).stdout?.trim() || '';
const branch = git(['branch', '--show-current']);
if (branch) {
  lines.push(`- Rama: ${branch}`);
  const status = git(['status', '--short']);
  lines.push(
    status
      ? `- Cambios sin commitear:\n${status
          .split('\n')
          .slice(0, 20)
          .map((s) => `  ${s}`)
          .join('\n')}`
      : '- Árbol limpio',
  );
  const last = git(['log', '--oneline', '-3']);
  if (last)
    lines.push(
      `- Últimos commits:\n${last
        .split('\n')
        .map((s) => `  ${s}`)
        .join('\n')}`,
    );
} else {
  lines.push('- Todavía no hay repo git (correr scripts/bootstrap.ps1).');
}

const specsDir = join(ROOT, '.kiro', 'specs');
if (existsSync(specsDir)) {
  for (const feature of readdirSync(specsDir).sort()) {
    const tasks = join(specsDir, feature, 'tasks.md');
    if (!existsSync(tasks)) continue;
    const pending = readFileSync(tasks, 'utf8')
      .split('\n')
      .find((l) => /^\s*- \[ \]/.test(l));
    if (pending) {
      lines.push(`- Próxima tarea (${feature}): ${pending.replace(/^\s*- \[ \]\s*/, '')}`);
      const expected = `spec/${feature}`;
      if (branch && branch !== expected) {
        lines.push(
          `- ⚠ Rama actual: ${branch}. Las tareas de ${feature} van en ${expected} ` +
            `(git switch ${expected}, o git switch -c ${expected} main si no existe).`,
        );
      }
      break;
    }
  }
}

process.stdout.write(lines.join('\n') + '\n');
