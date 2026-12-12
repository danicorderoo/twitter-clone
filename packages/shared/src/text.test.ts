import { describe, expect, it } from 'vitest';
import { LIMITS, countChars, tweetContentSchema } from './index.js';

describe('countChars', () => {
  it('cuenta caracteres como los ve el usuario', () => {
    expect(countChars('hola')).toBe(4);
    expect(countChars('')).toBe(0);
  });

  it('un emoji cuenta como uno, aunque ocupe varias unidades UTF-16', () => {
    expect('😀'.length).toBe(2);
    expect(countChars('😀')).toBe(1);
    // Familia (ZWJ), bandera y tono de piel: un grafema cada uno.
    expect(countChars('👨‍👩‍👧')).toBe(1);
    expect(countChars('🇦🇷')).toBe(1);
    expect(countChars('👍🏽')).toBe(1);
    expect(countChars('é')).toBe(1); // e + acento combinable
  });
});

describe('tweetContentSchema', () => {
  it('acepta de 1 a 280 caracteres tras recortar espacios', () => {
    expect(tweetContentSchema.parse('  hola  ')).toBe('hola');
    expect(tweetContentSchema.safeParse('a'.repeat(LIMITS.tweetMaxLength)).success).toBe(true);
  });

  it('rechaza vacío, solo espacios y más de 280', () => {
    expect(tweetContentSchema.safeParse('').success).toBe(false);
    expect(tweetContentSchema.safeParse('   ').success).toBe(false);
    expect(tweetContentSchema.safeParse('a'.repeat(LIMITS.tweetMaxLength + 1)).success).toBe(false);
  });

  it('280 emojis entran aunque midan 560 unidades UTF-16', () => {
    const emojis = '😀'.repeat(LIMITS.tweetMaxLength);
    expect(emojis.length).toBe(560);
    expect(tweetContentSchema.safeParse(emojis).success).toBe(true);
    expect(tweetContentSchema.safeParse(`${emojis}😀`).success).toBe(false);
  });
});
