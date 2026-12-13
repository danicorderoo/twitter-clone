// Tests del arranque del contenedor de Render: `node --test docker/` (sin dependencias).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { start } from './render-start.mjs';

/** Proceso de Node que corre `code` (los tests no dependen de sh ni de binarios del sistema). */
const node = (code) => ({ command: process.execPath, args: ['-e', code] });
/** Proceso que queda vivo hasta que lo maten. */
const forever = (name) => ({ name, ...node('setInterval(() => {}, 1000)') });

function quiet() {
  const lines = [];
  return { lines, log: (line) => lines.push(line) };
}

describe('start', () => {
  it('corre los pasos previos en orden y después los servicios', async () => {
    const { lines, log } = quiet();
    let stop;
    const running = start({
      setup: [
        { name: 'migrate', ...node('process.exit(0)') },
        { name: 'seed', ...node('process.exit(0)') },
      ],
      services: [forever('api'), forever('web')],
      onSignal: (handler) => (stop = handler),
      log,
    });
    while (!lines.some((line) => line.includes('web en marcha'))) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    stop('SIGTERM');

    assert.equal(await running, 0);
    const order = lines.filter((line) => /^(migrate|seed|api|web) /.test(line));
    assert.deepEqual(order.slice(0, 4), [
      'migrate listo',
      'seed listo',
      'api en marcha',
      'web en marcha',
    ]);
  });

  it('si un paso previo falla, sale con su código y no arranca los servicios', async () => {
    const { lines, log } = quiet();

    const code = await start({
      setup: [
        { name: 'migrate', ...node('process.exit(3)') },
        { name: 'seed', ...node('process.exit(0)') },
      ],
      services: [forever('api')],
      onSignal: () => {},
      log,
    });

    assert.equal(code, 3);
    assert.ok(!lines.some((line) => line.startsWith('seed')));
    assert.ok(!lines.some((line) => line.startsWith('api')));
  });

  it('si un servicio termina, detiene el otro y sale con error', async () => {
    const { lines, log } = quiet();

    const code = await start({
      setup: [],
      services: [
        { name: 'api', ...node('setTimeout(() => process.exit(7), 200)') },
        forever('web'),
      ],
      onSignal: () => {},
      log,
    });

    assert.equal(code, 7);
    assert.ok(lines.includes('api terminó (código 7): deteniendo el resto'));
  });

  it('un servicio que termina con 0 igual cuenta como caída', async () => {
    const code = await start({
      setup: [],
      services: [
        { name: 'api', ...node('setTimeout(() => process.exit(0), 200)') },
        forever('web'),
      ],
      onSignal: () => {},
      log: () => {},
    });

    assert.equal(code, 1);
  });

  it('con SIGTERM detiene los dos servicios y sale con 0', async () => {
    const { lines, log } = quiet();
    let stop;
    const running = start({
      setup: [],
      services: [forever('api'), forever('web')],
      onSignal: (handler) => (stop = handler),
      log,
    });
    while (!lines.includes('web en marcha')) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }

    stop('SIGTERM');

    assert.equal(await running, 0);
    assert.ok(lines.includes('SIGTERM: deteniendo api y web'));
  });

  it('si un servicio no se detiene a tiempo, lo mata', async () => {
    let stop;
    const { lines, log } = quiet();
    const running = start({
      setup: [],
      services: [
        {
          name: 'api',
          // Ignora SIGTERM (en Windows kill() ya es forzado; el test vale igual).
          ...node("process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)"),
        },
      ],
      onSignal: (handler) => (stop = handler),
      graceMs: 300,
      log,
    });
    while (!lines.includes('api en marcha')) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }

    stop('SIGTERM');

    assert.equal(await running, 0);
  });
});
