import { validateEnv } from './env.js';

const minimal = { DATABASE_URL: 'postgresql://u:p@localhost:5432/twitter' };

describe('validateEnv', () => {
  it('aplica los valores por defecto con solo DATABASE_URL', () => {
    expect(validateEnv(minimal)).toEqual({
      DATABASE_URL: minimal.DATABASE_URL,
      API_PORT: 3001,
      SESSION_TTL_DAYS: 7,
      COOKIE_SECURE: false,
      UPLOADS_DIR: './uploads',
      TRUST_PROXY: 'loopback',
      STORAGE_DRIVER: 'disk',
    });
  });

  it('convierte los valores de texto del .env a sus tipos', () => {
    const env = validateEnv({
      ...minimal,
      DATABASE_URL_TEST: 'postgres://u:p@localhost:5432/twitter_test',
      API_PORT: '4000',
      SESSION_TTL_DAYS: '30',
      COOKIE_SECURE: 'true',
      UPLOADS_DIR: '/data/uploads',
      API_HOST: '127.0.0.1',
      STORAGE_DRIVER: 'db',
    });
    expect(env).toMatchObject({
      DATABASE_URL_TEST: 'postgres://u:p@localhost:5432/twitter_test',
      API_PORT: 4000,
      SESSION_TTL_DAYS: 30,
      COOKIE_SECURE: true,
      UPLOADS_DIR: '/data/uploads',
      API_HOST: '127.0.0.1',
      STORAGE_DRIVER: 'db',
    });
  });

  it('sin API_HOST no fija interfaz (escucha en todas, como siempre)', () => {
    expect(validateEnv(minimal)).not.toHaveProperty('API_HOST');
  });

  it('falla nombrando la variable requerida que falta', () => {
    expect(() => validateEnv({})).toThrow('DATABASE_URL: falta (es requerida)');
  });

  it('falla nombrando cada variable con valor inválido', () => {
    expect(() =>
      validateEnv({
        ...minimal,
        API_PORT: 'abc',
        COOKIE_SECURE: 'si',
        DATABASE_URL_TEST: 'mysql://x',
      }),
    ).toThrow(/API_PORT.*COOKIE_SECURE|COOKIE_SECURE.*API_PORT/);
    expect(() => validateEnv({ ...minimal, API_HOST: '' })).toThrow(/API_HOST/);
    expect(() => validateEnv({ ...minimal, STORAGE_DRIVER: 's3' })).toThrow(
      'STORAGE_DRIVER: debe ser disk o db',
    );
    expect(() => validateEnv({ DATABASE_URL: 'http://localhost' })).toThrow(
      /DATABASE_URL/,
    );
  });
});
