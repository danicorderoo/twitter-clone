import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { buildOpenApiDocument } from '../src/swagger.js';
import { createTestApp, type TestApp } from './helpers/app.js';
import { API_ROOT } from './helpers/env.js';

describe('Documentación OpenAPI', () => {
  let app: TestApp;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('sirve Swagger UI en /api/docs', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs').expect(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain('swagger-ui');
  });

  it('publica el documento con las rutas bajo /api, la cookie de sesión y el formato de error', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);
    expect(res.body.openapi).toMatch(/^3\./);
    expect(res.body.paths).toHaveProperty('/api/health');
    expect(res.body.components.securitySchemes.sid).toMatchObject({
      type: 'apiKey',
      in: 'cookie',
      name: 'sid',
    });
    expect(res.body.components.schemas.ErrorResponse.required).toEqual(
      expect.arrayContaining(['statusCode', 'code', 'message']),
    );
  });

  it('docs/openapi.json está al día con el código (si falla: pnpm --filter api openapi:export)', () => {
    const committed: unknown = JSON.parse(
      readFileSync(resolve(API_ROOT, '../../docs/openapi.json'), 'utf8'),
    );
    expect(committed).toEqual(
      JSON.parse(JSON.stringify(buildOpenApiDocument(app))),
    );
  });
});
