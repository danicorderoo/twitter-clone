// El Blueprint de Render (render.yaml) contra el repo: `pnpm test:docker`.
// Un error acá se vería recién al aplicar el Blueprint en Render (o, peor, en producción).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const blueprint = parse(readFileSync(resolve(root, 'render.yaml'), 'utf8'));
const [db] = blueprint.databases;
const [web] = blueprint.services;
const env = Object.fromEntries(web.envVars.map((v) => [v.key, v]));
/** Variables documentadas en .env.example (toda variable nueva va ahí). */
const documented = new Set(
  readFileSync(resolve(root, '.env.example'), 'utf8')
    .split('\n')
    .map((line) => /^#?\s*([A-Z][A-Z0-9_]*)=/.exec(line)?.[1])
    .filter(Boolean),
);

describe('render.yaml', () => {
  it('una base Postgres 17 y un solo web service Docker, gratuitos y en la misma región', () => {
    assert.equal(blueprint.databases.length, 1);
    assert.equal(blueprint.services.length, 1);
    assert.equal(db.postgresMajorVersion, '17');
    assert.equal(web.type, 'web');
    assert.equal(web.runtime, 'docker');
    assert.equal(db.plan, 'free');
    assert.equal(web.plan, 'free');
    // La red privada (DATABASE_URL interna) solo funciona dentro de la misma región.
    assert.equal(web.region, db.region);
  });

  it('construye con el Dockerfile de Render desde la raíz del repo', () => {
    assert.equal(web.dockerContext, '.');
    assert.ok(existsSync(resolve(root, web.dockerfilePath)), web.dockerfilePath);
    assert.match(web.dockerfilePath, /render\.Dockerfile$/);
  });

  it('el health check pasa por la web hasta la API, y solo redeploya con la CI en verde', () => {
    assert.equal(web.healthCheckPath, '/api/health');
    assert.equal(web.autoDeployTrigger, 'checksPass');
  });

  it('DATABASE_URL sale de la base del Blueprint', () => {
    assert.deepEqual(env.DATABASE_URL.fromDatabase, {
      name: db.name,
      property: 'connectionString',
    });
  });

  it('cookie segura (HTTPS), imágenes en la base e IP real detrás del balanceador', () => {
    assert.equal(env.COOKIE_SECURE.value, 'true');
    assert.equal(env.STORAGE_DRIVER.value, 'db');
    assert.equal(env.TRUST_PROXY.value, 'loopback,uniquelocal');
  });

  it('toda variable está documentada en .env.example y ninguna lleva un secreto escrito', () => {
    for (const variable of web.envVars) {
      assert.ok(documented.has(variable.key), `${variable.key} falta en .env.example`);
      assert.doesNotMatch(String(variable.value ?? ''), /postgres(ql)?:\/\//);
    }
  });
});
