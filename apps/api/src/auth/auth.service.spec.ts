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
