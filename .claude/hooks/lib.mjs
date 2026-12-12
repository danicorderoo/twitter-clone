// Utilidades compartidas por los hooks. Sin dependencias: solo Node.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();
export const IS_WIN = process.platform === 'win32';

/** Lee el JSON que Claude Code manda por stdin. Devuelve {} si no hay nada. */
export function readInput() {
  try {
    const raw = readFileSync(0, 'utf8');
    return raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** Ruta a un binario de node_modules/.bin de la raíz, o null si no está instalado. */
export function localBin(name) {
  const p = join(ROOT, 'node_modules', '.bin', IS_WIN ? `${name}.cmd` : name);
  return existsSync(p) ? p : null;
}
