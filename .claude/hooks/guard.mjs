// PreToolUse: bloquea comandos destructivos, el acceso a archivos .env y commits/push directos a main.
// Salir con código 2 bloquea la herramienta y le muestra el motivo (stderr) a Claude.
import { spawnSync } from 'node:child_process';
import { basename } from 'node:path';
import { readInput, ROOT } from './lib.mjs';

const input = readInput();
const tool = input.tool_name;
const ti = input.tool_input || {};

function block(reason) {
  process.stderr.write(`Bloqueado por hook: ${reason}\n`);
  process.exit(2);
}

const isSecretEnv = (name) =>
  /^\.env(\..+)?$/.test(name) && !/\.(example|sample|template)$/.test(name);

// Bash y PowerShell ejecutan comandos: las mismas reglas valen para los dos.
if (tool === 'Bash' || tool === 'PowerShell') {
  const cmd = String(ti.command || '');
  const rules = [
    [
      /prisma\s+migrate\s+reset/,
      'prisma migrate reset borra la base. Creá una migración nueva en su lugar.',
    ],
    [/prisma\s+db\s+push\b.*--force-reset/, 'db push --force-reset borra la base.'],
    [
      /git\s+push\b.*(--force\b|--force-with-lease\b|\s-f\b|\s\+\S)/,
      'push forzado no permitido. Hacé un commit nuevo.',
    ],
    [/git\s+reset\s+--hard/, 'git reset --hard descarta trabajo. Pedile confirmación al usuario.'],
    [
      /\brm\s+-[a-z]*r[a-z]*f|\brm\s+-[a-z]*f[a-z]*r/i,
      'rm -rf no permitido. Borrá archivos puntuales o pedí confirmación.',
    ],
    [
      /Remove-Item\b(?=.*-Recurse)(?=.*-Force)/i,
      'Remove-Item -Recurse -Force no permitido. Borrá archivos puntuales o pedí confirmación.',
    ],
    [
      /(^|[\s'"/\\])\.env(\.(local|production|development))?(?=$|[\s'"|;&)])/,
      'no se leen archivos .env. Usá .env.example (raíz).',
    ],
  ];
  for (const [re, reason] of rules) if (re.test(cmd)) block(reason);

  // Flujo de ramas: cada spec en spec/<nn-feature>; a main solo se llega por PR (merge, sin squash).
  if (/git\s+(commit|push)\b/.test(cmd)) {
    const branch = spawnSync('git', ['branch', '--show-current'], {
      cwd: ROOT,
      encoding: 'utf8',
    }).stdout?.trim();
    const pushesMain = /git\s+push\b[^;&|\n]*(\s|:)main\b/.test(cmd);
    if (branch === 'main' || pushesMain) {
      block(
        'no se commitea ni se pushea directo a main. Trabajá en la rama de la spec ' +
          '(git switch -c spec/<nn-feature> main) y llevala a main con un PR (merge, sin squash).',
      );
    }
  }
}

// Herramientas que leen o escriben archivos: file_path, o path/glob en las de búsqueda.
if (['Read', 'Edit', 'Write', 'MultiEdit', 'Grep', 'Glob'].includes(tool)) {
  for (const value of [
    ti.file_path,
    ti.path,
    ti.glob,
    ti.pattern && tool === 'Glob' ? ti.pattern : '',
  ]) {
    const name = basename(String(value || ''));
    if (name && isSecretEnv(name)) {
      block(`no se accede a ${name}. Documentá la variable en .env.example (raíz).`);
    }
  }
}

process.exit(0);
