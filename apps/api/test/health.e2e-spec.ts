import { PrismaPg } from '@prisma/adapter-pg';
import request from 'supertest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, type TestApp } from './helpers/app.js';

describe('GET /api/health', () => {
  describe('con la base disponible', () => {
    let app: TestApp;

    beforeAll(async () => {
      app = await createTestApp();
    });

    afterAll(async () => {
      await app.close();
    });

    it('responde 200 con la base ok, sin autenticación', async () => {
      await request(app.getHttpServer())
        .get('/api/health')
        .expect(200, { status: 'ok', db: 'ok' });
    });
  });

  describe('con la base caída', () => {
    let app: TestApp;
    // Cliente real apuntando a un puerto sin servidor: la conexión se rechaza de verdad.
    const unreachable = new PrismaClient({
      adapter: new PrismaPg({
        connectionString:
          'postgresql://twitter:twitter@127.0.0.1:1/twitter_test',
      }),
    });

    beforeAll(async () => {
      app = await createTestApp((builder) =>
        builder.overrideProvider(PrismaService).useValue(unreachable),
      );
    });

    afterAll(async () => {
      await app.close();
      await unreachable.$disconnect();
    });

    it('responde 503 con la base caída', async () => {
      await request(app.getHttpServer())
        .get('/api/health')
        .expect(503, { status: 'error', db: 'down' });
    });
  });
});
