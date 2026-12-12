import { createHash, randomBytes } from 'node:crypto';
import { hash } from '@node-rs/argon2';
import type { Session, User } from '../src/generated/prisma/client.js';
import { testPrisma } from './helpers/db.js';

/** Contraseña de todos los usuarios de test (cumple los límites de `@tc/shared`). */
export const TEST_PASSWORD = 'correct-horse-42';

let sequence = 0;
let passwordHash: string | undefined;

interface UserOverrides {
  email?: string;
  username?: string;
  displayName?: string;
  bio?: string;
}

/** Crea un usuario con datos únicos; email y username en minúsculas, como los guarda la API. */
export async function createUser(overrides: UserOverrides = {}): Promise<User> {
  sequence += 1;
  const username = (overrides.username ?? `user${sequence}`).toLowerCase();
  // El hash es caro: se calcula una vez y se reutiliza (misma contraseña para todos).
  passwordHash ??= await hash(TEST_PASSWORD);
  return testPrisma().user.create({
    data: {
      email: (overrides.email ?? `${username}@pulse.test`).toLowerCase(),
      username,
      displayName: overrides.displayName ?? `User ${sequence}`,
      bio: overrides.bio ?? '',
      passwordHash,
    },
  });
}

/** Crea una sesión para el usuario y devuelve el token en claro (lo que viaja en la cookie `sid`). */
export async function createSession(
  user: User,
  {
    expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  }: { expiresAt?: Date } = {},
): Promise<{ token: string; session: Session }> {
  const token = randomBytes(32).toString('base64url');
  const session = await testPrisma().session.create({
    data: {
      userId: user.id,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt,
    },
  });
  return { token, session };
}
