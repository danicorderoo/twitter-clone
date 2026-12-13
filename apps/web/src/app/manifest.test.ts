import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import manifest from './manifest';

const PUBLIC = join(__dirname, '../../public');

/** Ancho y alto de un PNG, leídos del chunk IHDR (bytes 16–23). */
function pngSize(file: string) {
  const bytes = readFileSync(file);
  expect(bytes.subarray(1, 4).toString('ascii')).toBe('PNG');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('Web App Manifest', () => {
  const data = manifest();

  it('instala Pulse en standalone y abre en el timeline', () => {
    expect(data).toMatchObject({
      name: 'Pulse',
      short_name: 'Pulse',
      start_url: '/home',
      scope: '/',
      display: 'standalone',
    });
    // Fondo de Pulse, igual que el `theme-color` claro del layout (el ultramar va en el ícono).
    expect(data.background_color).toBe('#ffffff');
    expect(data.theme_color).toBe('#ffffff');
  });

  it('declara íconos de 192 y 512 px (uno maskable) que existen con ese tamaño', () => {
    const icons = data.icons ?? [];
    expect(icons.map((icon) => [icon.sizes, icon.purpose ?? 'any'])).toEqual([
      ['192x192', 'any'],
      ['512x512', 'any'],
      ['512x512', 'maskable'],
    ]);
    for (const icon of icons) {
      expect(icon.type).toBe('image/png');
      const file = join(PUBLIC, icon.src);
      expect(existsSync(file), icon.src).toBe(true);
      const [w, h] = (icon.sizes ?? '').split('x').map(Number);
      expect(pngSize(file)).toEqual({ width: w, height: h });
    }
  });
});
