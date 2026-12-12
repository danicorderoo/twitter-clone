import type { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import type { PasswordService } from './password.service.js';
import type { SessionsService } from './sessions.service.js';

describe('AuthService.register', () => {
  const dto = {
    email: 'Ana@Pulse.Test',
    username: 'Ana_B',
    displayName: 'Ana',
    password: 'correct-horse-42',
  };

  function serviceWhereCreate(create: () => Promise<unknown>) {
    const prisma = {
      user: { create: vi.fn(create) },
    } as unknown as PrismaService;
    const passwords = {
      hash: vi.fn().mockResolvedValue('$argon2id$hash'),
    } as unknown as PasswordService;
    const createSession = vi.fn();
    const sessions = { create: createSession } as unknown as SessionsService;
    return {
      service: new AuthService(prisma, passwords, sessions),
      createSession,
    };
  }

  it('propaga los errores de la base que no son de unicidad y no abre sesión', async () => {
    const failure = new Error('connection lost');
    const { service, createSession } = serviceWhereCreate(() =>
      Promise.reject(failure),
    );

    await expect(service.register(dto)).rejects.toBe(failure);
    expect(createSession).not.toHaveBeenCalled();
  });
});

describe('AuthService.login', () => {
  it('con un email inexistente verifica igual (hash ficticio) y no abre sesión', async () => {
    const prisma = {
      user: { findUnique: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const verify = vi.fn().mockResolvedValue(false);
    const passwords = { verify } as unknown as PasswordService;
    const createSession = vi.fn();
    const sessions = { create: createSession } as unknown as SessionsService;
    const service = new AuthService(prisma, passwords, sessions);

    await expect(
      service.login({ email: 'Nadie@Pulse.Test', password: 'x' }),
    ).rejects.toMatchObject({ response: { code: 'INVALID_CREDENTIALS' } });
    expect(verify).toHaveBeenCalledWith(null, 'x');
    expect(createSession).not.toHaveBeenCalled();
  });
});
