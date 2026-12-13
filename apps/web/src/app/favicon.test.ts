import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const file = (name: string) => readFileSync(join(__dirname, name));

describe('favicon', () => {
  it('icon.svg es la «p» blanca sobre ultramar, quieta', () => {
    const svg = file('icon.svg').toString();

    expect(svg).toContain('fill="#0047ff"');
    expect(svg.match(/<rect x=/g)).toHaveLength(16); // celdas llenas de la «p»
    expect(svg).not.toMatch(/animation|@keyframes|<animate/);
  });

  it('icon.png mide 32 × 32', () => {
    const png = file('icon.png');
    expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([32, 32]);
  });

  it('favicon.ico trae la «p» en 16 y 32 px', () => {
    const ico = file('favicon.ico');
    expect(ico.readUInt16LE(2)).toBe(1); // tipo ícono
    expect(ico.readUInt16LE(4)).toBe(2);
    expect([ico.readUInt8(6), ico.readUInt8(6 + 16)]).toEqual([16, 32]);
    // Cada entrada apunta a un PNG.
    for (const entry of [6, 22]) {
      const offset = ico.readUInt32LE(entry + 12);
      expect(ico.subarray(offset + 1, offset + 4).toString('ascii')).toBe('PNG');
    }
  });
});
