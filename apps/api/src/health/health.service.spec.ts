import type { PrismaService } from '../prisma/prisma.service.js';
import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';

function prismaThat(impl: () => Promise<unknown>) {
  const queryRaw = vi.fn(impl);
  return {
    prisma: { $queryRaw: queryRaw } as unknown as PrismaService,
    queryRaw,
  };
}

describe('HealthService', () => {
  it('informa ok cuando la base responde a SELECT 1', async () => {
    const { prisma, queryRaw } = prismaThat(() =>
      Promise.resolve([{ '?column?': 1 }]),
    );
    await expect(new HealthService(prisma).check()).resolves.toEqual({
      status: 'ok',
      db: 'ok',
    });
    expect(queryRaw).toHaveBeenCalledOnce();
  });

  it('informa la base caída cuando la consulta falla', async () => {
    const { prisma } = prismaThat(() =>
      Promise.reject(new Error('ECONNREFUSED')),
    );
    await expect(new HealthService(prisma).check()).resolves.toEqual({
      status: 'error',
      db: 'down',
    });
  });

  it('informa la base caída aunque el driver rechace con algo que no es un Error', async () => {
    const { prisma } = prismaThat(() => Promise.reject('timeout'));
    const service = new HealthService(prisma);
    const warn = vi
      .spyOn(service['logger'], 'warn')
      .mockImplementation(() => undefined);

    await expect(service.check()).resolves.toEqual({
      status: 'error',
      db: 'down',
    });
    expect(warn).toHaveBeenCalledWith('La base no responde: timeout');
  });
});

describe('HealthController', () => {
  function responseStub() {
    return { status: vi.fn() };
  }

  it('devuelve 200 (no cambia el estado) cuando todo está ok', async () => {
    const service = {
      check: vi.fn().mockResolvedValue({ status: 'ok', db: 'ok' }),
    };
    const res = responseStub();
    const body = await new HealthController(
      service as unknown as HealthService,
    ).check(res as never);
    expect(body).toEqual({ status: 'ok', db: 'ok' });
    expect(res.status).not.toHaveBeenCalled();
  });

  it('devuelve 503 cuando la base está caída', async () => {
    const service = {
      check: vi.fn().mockResolvedValue({ status: 'error', db: 'down' }),
    };
    const res = responseStub();
    const body = await new HealthController(
      service as unknown as HealthService,
    ).check(res as never);
    expect(body).toEqual({ status: 'error', db: 'down' });
    expect(res.status).toHaveBeenCalledWith(503);
  });
});
