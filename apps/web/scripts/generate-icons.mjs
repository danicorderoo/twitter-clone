// Genera los íconos de Pulse desde la "p" del logotipo: celdas blancas sobre el plano ultramar.
// - PWA (public/icons/) y apple-touch-icon (src/app/apple-icon.png): con la grilla de construcción.
// - Favicon (src/app/icon.png, icon.svg y favicon.ico): sin grilla, que a 16–32 px sería ruido.
// Se corre a mano cuando cambia la marca (`pnpm --filter web icons`) y los archivos se versionan.
// `sharp` viene con Next: se carga desde su resolución para no sumar una dependencia.
import { mkdirSync, writeFileSync } from 'node:fs';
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
 * Celdas de la "p" centradas en un cuadrado de `size` px, en px enteros: con fracciones, las celdas
 * vecinas dejan costuras al suavizar. `cell` es el lado de la celda como fracción del ícono.
 */
function layout(size, cell) {
  const c = Math.round(size * cell);
  const x0 = Math.round((size - P[0].length * c) / 2);
  const y0 = Math.round((size - P.length * c) / 2);
  const cells = P.flatMap((row, r) =>
    [...row].flatMap((mark, col) =>
      mark === '#'
        ? [`<rect x="${x0 + col * c}" y="${y0 + r * c}" width="${c}" height="${c}"/>`]
        : [],
    ),
  );
  return { c, x0, y0, cells };
}

/** Ícono con la grilla a la vista, alineada con las celdas del glifo (PWA y apple-touch-icon). */
function appIcon(size, cell) {
  const { c, x0, y0, cells } = layout(size, cell);
  const lines = [];
  for (let x = x0 % c; x < size; x += c)
    lines.push(`<rect x="${x}" y="0" width="1" height="${size}"/>`);
  for (let y = y0 % c; y < size; y += c)
    lines.push(`<rect x="0" y="${y}" width="${size}" height="1"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<rect width="${size}" height="${size}" fill="${ACCENT}"/>
<g fill="${GRID}">${lines.join('')}</g>
<g fill="#ffffff">${cells.join('')}</g>
</svg>`;
}

/** Favicon de 32 px: la "p" con celdas de 4 px sobre el ultramar, quieta (sin animación). */
function favicon() {
  const size = 32;
  const { cells } = layout(size, 1 / 8);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
<rect width="${size}" height="${size}" fill="${ACCENT}"/>
<g fill="#ffffff">${cells.join('')}</g>
</svg>
`;
}

/** Contenedor ICO con PNGs adentro (lo aceptan todos los navegadores actuales). */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // tipo: ícono
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt16LE(1, entry + 4); // planos
    header.writeUInt16LE(32, entry + 6); // bits por pixel
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

const png = (svg, size) =>
  sharp(Buffer.from(svg))
    .resize(size, size, { kernel: 'nearest' })
    .png({ compressionLevel: 9 })
    .toBuffer();

const out = (file, data) => {
  writeFileSync(join(WEB, file), data);
  console.log(file);
};

mkdirSync(join(WEB, 'public/icons'), { recursive: true });

out('public/icons/icon-192.png', await png(appIcon(192, 0.1), 192));
out('public/icons/icon-512.png', await png(appIcon(512, 0.1), 512));
// Media diagonal de la "p": 0.08 × √(2² + 3.5²) ≈ 0.32 < 0.40 (zona segura del maskable).
out('public/icons/icon-maskable-512.png', await png(appIcon(512, 0.08), 512));
// apple-touch-icon (convención de archivo de Next): iOS redondea las esquinas, sin recortar.
out('src/app/apple-icon.png', await png(appIcon(180, 0.1), 180));

// Favicon: SVG, PNG para Safari e ICO para quien pide /favicon.ico por su cuenta.
out('src/app/icon.svg', favicon());
out('src/app/icon.png', await png(favicon(), 32));
out(
  'src/app/favicon.ico',
  ico([
    { size: 16, png: await png(favicon(), 16) },
    { size: 32, png: await png(favicon(), 32) },
  ]),
);
