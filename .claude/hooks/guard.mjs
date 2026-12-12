// PreToolUse: bloquea comandos destructivos y el acceso a archivos .env.
// Salir con código 2 bloquea la herramienta y le muestra el motivo (stderr) a Claude.
import { basename } from 'node:path';
import { readInput } from './lib.mjs';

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
      'no se leen archivos .env. Usá env/<app>.env.example.',
    ],
  ];
  for (const [re, reason] of rules) if (re.test(cmd)) block(reason);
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
      block(`no se accede a ${name}. Documentá la variable en env/<app>.env.example.`);
    }
  }
}

process.exit(0);
