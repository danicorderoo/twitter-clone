import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { hashToken, SessionsService } from './sessions.service.js';

const DAY = 24 * 60 * 60 * 1000;

function serviceWith(ttlDays: number) {
  const create = vi.fn((args: { data: object }) => Promise.resolve(args.data));
  const prisma = { session: { create } } as unknown as PrismaService;
  const config = {
    get: vi.fn().mockReturnValue(ttlDays),
  } as unknown as ConfigService<Env, true>;
  return { service: new SessionsService(prisma, config), create };
}

describe('hashToken', () => {
  it('es SHA-256 en hex: determinístico y distinto del token', () => {
    const token = 'abc123';
    expect(hashToken(token)).toBe(
      '6ca13d52ca70c883e0f0bb101e425a89e8624de51db2d2392593af6a84118090',
    );
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken('abc124')).not.toBe(hashToken(token));
  });
});

describe('SessionsService.create', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T12:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('genera un token de 32 bytes en base64url y guarda solo su hash', async () => {
    const { service, create } = serviceWith(7);

    const { token } = await service.create('user-1');

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        tokenHash: hashToken(token),
        expiresAt: expect.any(Date),
      },
    });
    expect(JSON.stringify(create.mock.calls)).not.toContain(token);
  });

  it('vence a los SESSION_TTL_DAYS días', async () => {
    const { service } = serviceWith(30);

    const { expiresAt } = await service.create('user-1');

    expect(expiresAt.getTime()).toBe(
      Date.parse('2026-12-12T12:00:00Z') + 30 * DAY,
    );
  });

  it('cada sesión tiene un token distinto', async () => {
    const { service } = serviceWith(7);
    const tokens = await Promise.all([
      service.create('u'),
      service.create('u'),
      service.create('u'),
    ]);
    expect(new Set(tokens.map((t) => t.token)).size).toBe(3);
  });
});
