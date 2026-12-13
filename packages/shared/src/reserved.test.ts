import { describe, expect, it } from 'vitest';
import { isReservedUsername, RESERVED_USERNAMES, usernameSchema } from './index.js';

describe('usernames reservados', () => {
  it('reconoce cada nombre de la lista, sin distinguir mayúsculas ni espacios alrededor', () => {
    for (const name of RESERVED_USERNAMES) expect(isReservedUsername(name)).toBe(true);
    expect(isReservedUsername('Search')).toBe(true);
    expect(isReservedUsername('  HOME ')).toBe(true);
  });

  it('cubre las rutas de la app y de la API que taparían un perfil', () => {
    expect(RESERVED_USERNAMES).toEqual(
      expect.arrayContaining(['home', 'search', 'login', 'register', 'api', 'me']),
    );
  });

  it('solo coincidencias exactas: un nombre que empieza igual es válido', () => {
    expect(isReservedUsername('homer')).toBe(false);
    expect(isReservedUsername('search_bot')).toBe(false);
    expect(isReservedUsername('ana')).toBe(false);
  });

  it('el esquema de username rechaza un reservado y acepta el resto', () => {
    expect(usernameSchema.safeParse('Search').success).toBe(false);
    expect(usernameSchema.safeParse('settings').success).toBe(false);
    expect(usernameSchema.safeParse('homer').success).toBe(true);
  });
});
