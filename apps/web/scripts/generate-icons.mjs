// Genera los íconos PNG de la PWA (public/icons/) y el apple-touch-icon (src/app/apple-icon.png) desde la "p" del logotipo de Pulse:
// celdas blancas sobre el plano ultramar, con la grilla de construcción a la vista.
// Se corre a mano cuando cambia la marca (`pnpm --filter web icons`) y los PNG se versionan.
// `sharp` viene con Next: se carga desde su resolución para no sumar una dependencia.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve('next/package.json'))('sharp');

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');

// Mismo glifo que `GLYPHS.p` en src/components/atoms/Logo.tsx (4 × 7 celdas).
const P = ['####', '#..#', '#..#', '#..#', '####', '#...', '#...'];
const ACCENT = '#0047ff';
const GRID = 'rgb(255 255 255 / 16%)';

/**
 * SVG cuadrado de `size` px. `cell` es el lado de la celda como fracción del ícono: el maskable
 * usa celdas más chicas para que la "p" quede dentro del círculo seguro (radio del 40 %).
 */
function svg(size, cell) {
  // Celda y origen en px enteros: con fracciones, las celdas vecinas dejan costuras al suavizar.
  const c = Math.round(size * cell);
  const cols = P[0].length;
  const rows = P.length;
  // Centrada; la grilla se alinea con las celdas del glifo y llena todo el plano.
  const x0 = Math.round((size - cols * c) / 2);
  const y0 = Math.round((size - rows * c) / 2);
  const lines = [];
  for (let x = x0 % c; x < size; x += c)
    lines.push(`<rect x="${x}" y="0" width="1" height="${size}"/>`);
  for (let y = y0 % c; y < size; y += c)
    lines.push(`<rect x="0" y="${y}" width="${size}" height="1"/>`);
  const cells = P.flatMap((row, r) =>
    [...row].flatMap((mark, col) =>
      mark === '#'
        ? [`<rect x="${x0 + col * c}" y="${y0 + r * c}" width="${c}" height="${c}"/>`]
        : [],
    ),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<rect width="${size}" height="${size}" fill="${ACCENT}"/>
<g fill="${GRID}">${lines.join('')}</g>
<g fill="#ffffff">${cells.join('')}</g>
</svg>`;
}

const ICONS = [
  { file: 'public/icons/icon-192.png', size: 192, cell: 0.1 },
  { file: 'public/icons/icon-512.png', size: 512, cell: 0.1 },
  // Media diagonal de la "p": 0.08 × √(2² + 3.5²) ≈ 0.32 < 0.40 (zona segura del maskable).
  { file: 'public/icons/icon-maskable-512.png', size: 512, cell: 0.08 },
  // apple-touch-icon (convención de archivo de Next): iOS redondea las esquinas, sin recortar.
  { file: 'src/app/apple-icon.png', size: 180, cell: 0.1 },
];

mkdirSync(join(WEB, 'public/icons'), { recursive: true });
for (const { file, size, cell } of ICONS) {
  await sharp(Buffer.from(svg(size, cell)))
    .png({ compressionLevel: 9 })
    .toFile(join(WEB, file));
  console.log(file);
}
