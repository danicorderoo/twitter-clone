import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { validateEnv } from '../src/config/env.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { resetDb } from './helpers/db.js';

/**
 * TRUST_PROXY decide de quién se acepta `X-Forwarded-For`. Si el request no llega desde el proxy
 * de confianza, cambiar ese header no sirve para esquivar el límite de intentos de login.
 */
describe('TRUST_PROXY', () => {
  let app: TestApp;

  beforeAll(async () => {
    // Supertest llega desde 127.0.0.1: con solo la red interna de Docker como proxy de confianza,
    // su X-Forwarded-For se ignora.
    const config = new ConfigService({
      ...validateEnv(process.env),
      TRUST_PROXY: '172.16.0.0/12',
    });
    app = await createTestApp((builder) =>
      builder.overrideProvider(ConfigService).useValue(config),
    );
  });
  beforeEach(resetDb);
  afterAll(async () => {
    await app.close();
  });

  it('ignora X-Forwarded-For de un origen que no es el proxy: el límite cuenta por la IP real', async () => {
    const attempt = (n: number) =>
      request(app.getHttpServer())
        .post('/api/auth/login')
        .set('X-Forwarded-For', `198.51.100.${n}`)
        .send({ email: 'nadie@pulse.test', password: 'wrong-password' });

    for (let n = 1; n <= 5; n++) await attempt(n).expect(401);
    const blocked = await attempt(6).expect(429);

    expect(blocked.body).toMatchObject({ code: 'TOO_MANY_REQUESTS' });
  });
});
