import { describe, expect, it } from 'vitest';
import { avatarHue, initials, relativeTime, likeLabel } from './format';

const now = new Date('2026-12-12T15:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;

describe('relativeTime', () => {
  it.each([
    [ago(10_000), 'now'],
    [ago(3 * MIN), '3m'],
    [ago(59 * MIN), '59m'],
    [ago(2 * HOUR), '2h'],
    [ago(23 * HOUR), '23h'],
    ['2026-12-01T10:00:00Z', 'Dec 1'],
    ['2025-03-04T10:00:00Z', 'Mar 4, 2025'],
  ])('%s → %s', (iso, expected) => {
    expect(relativeTime(iso, now)).toBe(expected);
  });

  it('una fecha futura (reloj desfasado) se muestra como "now"', () => {
    expect(relativeTime(ago(-5 * MIN), now)).toBe('now');
  });
});

describe('initials', () => {
  it.each([
    ['Ana Bello', 'AB'],
    ['ana', 'A'],
    ['  María  José   Pérez ', 'MJ'],
    ['😀 Smile', '😀S'],
    ['', '?'],
  ])('%j → %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});

describe('avatarHue', () => {
  it('es determinístico y está entre 0 y 359', () => {
    const id = '6f1c0e4a-1111-4222-8333-944445555666';
    expect(avatarHue(id)).toBe(avatarHue(id));
    expect(avatarHue(id)).toBeGreaterThanOrEqual(0);
    expect(avatarHue(id)).toBeLessThan(360);
  });

  it('distintos ids dan colores distintos', () => {
    const hues = new Set(Array.from({ length: 20 }, (_, i) => avatarHue(`user-${i}`)));
    expect(hues.size).toBeGreaterThan(10);
  });
});

describe('likeLabel', () => {
  it('nombra la acción disponible y el contador', () => {
    expect(likeLabel(false, 2)).toBe('Like post, 2 likes');
    expect(likeLabel(true, 3)).toBe('Unlike post, 3 likes');
  });

  it('usa singular con un like y plural con cero', () => {
    expect(likeLabel(true, 1)).toBe('Unlike post, 1 like');
    expect(likeLabel(false, 0)).toBe('Like post, 0 likes');
  });
});
