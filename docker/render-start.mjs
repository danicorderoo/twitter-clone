// Arranque del contenedor único de Render (API + web). Node puro, sin dependencias.
//
// 1. Pasos previos, en orden: migraciones y seed inicial (solo si la base está vacía).
// 2. Servicios en paralelo: la API en 127.0.0.1:3001 y la web en 0.0.0.0:$PORT.
// 3. Si un servicio termina, detiene el otro y sale con error: Render reinicia el contenedor en
//    lugar de dejar una mitad caída. SIGTERM/SIGINT (deploy, apagado) se reenvían a los dos.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * @typedef {{ name: string, command: string, args: string[], cwd?: string, env?: NodeJS.ProcessEnv }} Step
 * @param {{
 *   setup: Step[],
 *   services: Step[],
 *   onSignal?: (handler: (signal: NodeJS.Signals) => void) => void,
 *   graceMs?: number,
 *   log?: (line: string) => void,
 * }} options
 * @returns {Promise<number>} código de salida del contenedor
 */
export async function start({
  setup,
  services,
  onSignal = (handler) => {
    process.on('SIGTERM', handler);
    process.on('SIGINT', handler);
  },
  graceMs = 10_000,
  log = console.log,
}) {
  const launch = (step) =>
    spawn(step.command, step.args, {
      cwd: step.cwd,
      env: { ...process.env, ...step.env },
      stdio: 'inherit',
    });
  const exited = (child) =>
    new Promise((done) => {
      if (child.exitCode !== null || child.signalCode !== null) done();
      else child.once('exit', () => done());
    });

  for (const step of setup) {
    const code = await new Promise((done) => {
      launch(step)
        .once('error', () => done(1))
        .once('exit', (exitCode) => done(exitCode ?? 1));
    });
    if (code !== 0) {
      log(`${step.name} falló (código ${code})`);
      return code;
    }
    log(`${step.name} listo`);
  }

  const children = services.map((service) => ({
    name: service.name,
    child: launch(service),
  }));
  for (const { name } of children) log(`${name} en marcha`);

  let stopping = false;
  const stopAll = async () => {
    stopping = true;
    const alive = children.filter(
      ({ child }) => child.exitCode === null && child.signalCode === null,
    );
    for (const { child } of alive) child.kill('SIGTERM');
    const timer = setTimeout(() => {
      for (const { child } of alive) child.kill('SIGKILL');
    }, graceMs);
    await Promise.all(alive.map(({ child }) => exited(child)));
    clearTimeout(timer);
  };

  return new Promise((done) => {
    onSignal((signal) => {
      if (stopping) return;
      log(`${signal}: deteniendo ${children.map(({ name }) => name).join(' y ')}`);
      void stopAll().then(() => done(0));
    });
    for (const { name, child } of children) {
      const fail = (code) => {
        if (stopping) return;
        log(`${name} terminó (código ${code}): deteniendo el resto`);
        void stopAll().then(() => done(code === 0 ? 1 : code));
      };
      child.once('error', () => fail(1));
      child.once('exit', (code) => fail(code ?? 1));
    }
  });
}

/** Configuración del contenedor (ver docker/render.Dockerfile). */
function renderConfig() {
  const app = resolve(fileURLToPath(import.meta.url), '..');
  const api = resolve(app, 'api');
  const web = resolve(app, 'web');
  const node = process.execPath;
  return {
    setup: [
      {
        name: 'migraciones',
        command: node,
        args: ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
        cwd: api,
      },
      {
        name: 'seed inicial',
        command: node,
        args: ['dist/scripts/seed-if-empty.js'],
        cwd: api,
      },
    ],
    services: [
      {
        name: 'api',
        command: node,
        args: ['dist/main.js'],
        cwd: api,
        env: { API_HOST: '127.0.0.1', API_PORT: '3001' },
      },
      {
        name: 'web',
        command: node,
        args: [
          'node_modules/next/dist/bin/next',
          'start',
          '-H',
          '0.0.0.0',
          '-p',
          process.env.PORT ?? '10000',
        ],
        cwd: web,
      },
    ],
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await start(renderConfig());
}
