// Valida el Atomic Design de apps/web: catálogo al día y dependencias solo hacia abajo.
// Uso: node scripts/check-ui.mjs [raíz]   (sin dependencias: solo Node)
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
const SRC = 'apps/web/src';
const COMPONENTS = `${SRC}/components`;
const CATALOG = 'docs/ui/catalogo-componentes.md';
const LEVELS = ['atoms', 'molecules', 'organisms', 'templates'];
const DATA_IMPORTS = [`${SRC}/features`, `${SRC}/lib/api`];

const levelOf = (path) =>
  path.startsWith(`${COMPONENTS}/`)
    ? LEVELS.indexOf(path.slice(COMPONENTS.length + 1).split('/')[0])
    : -1;

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

const errors = [];
const files = walk(join(ROOT, COMPONENTS))
  .map((path) => relative(ROOT, path).replaceAll('\\', '/'))
  .filter((path) => /\.tsx?$/.test(path) && !/\.(test|spec|stories)\.|\.d\.ts$/.test(path));
const components = files.filter((path) => path.endsWith('.tsx'));

const catalogPath = join(ROOT, CATALOG);
const catalog = existsSync(catalogPath) ? readFileSync(catalogPath, 'utf8') : '';
const listed = new Set(
  catalog
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .flatMap((line) => line.match(/apps\/web\/src\/components\/[\w./-]+\.tsx/g) ?? []),
);

const names = new Map();
for (const path of components) {
  if (levelOf(path) === -1) errors.push(`${path}: está fuera de ${LEVELS.join('/, ')}/`);
  if (!listed.has(path)) errors.push(`${path}: falta en ${CATALOG}`);
  const name = basename(path, '.tsx').toLowerCase();
  if (name === 'index') continue;
  if (names.has(name)) errors.push(`${path}: mismo nombre que ${names.get(name)}`);
  else names.set(name, path);
}
for (const path of listed) {
  if (!components.includes(path)) errors.push(`${CATALOG}: ${path} no existe`);
}

for (const path of files) {
  const source = readFileSync(join(ROOT, path), 'utf8');
  const imports = source.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g);
  for (const [, spec] of imports) {
    if (spec.startsWith('@tanstack/react-query')) {
      errors.push(`${path}: un componente de presentación no usa TanStack Query`);
      continue;
    }
    let target = null;
    if (spec.startsWith('@/')) target = `${SRC}/${spec.slice(2)}`;
    else if (spec.startsWith('.')) target = posix.join(posix.dirname(path), spec);
    if (!target) continue;
    if (DATA_IMPORTS.some((dir) => target === dir || target.startsWith(`${dir}/`))) {
      errors.push(`${path}: un componente de presentación no importa "${spec}"`);
    } else if (levelOf(path) !== -1 && levelOf(target) > levelOf(path)) {
      errors.push(`${path}: importa de un nivel superior ("${spec}")`);
    }
  }
}

if (errors.length) {
  console.error(`check:ui encontró ${errors.length} problema(s):\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`check:ui OK (${components.length} componentes)`);
