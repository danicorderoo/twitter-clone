import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';

export function userNotFound(): NotFoundException {
  return new NotFoundException({
    code: 'USER_NOT_FOUND',
    message: 'El usuario no existe',
  });
}

/** Id del usuario `username` (sin distinguir mayúsculas: se guardan en minúsculas) o 404 `USER_NOT_FOUND`. */
export async function userIdByUsername(
  prisma: PrismaService,
  username: string,
): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { username: username.toLowerCase() },
    select: { id: true },
  });
  if (!user) throw userNotFound();
  return user.id;
}
