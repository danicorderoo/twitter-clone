import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** En la base solo se guarda el hash del token: una fuga de la tabla no permite usar sesiones. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Sesiones opacas en Postgres: el token viaja en la cookie `sid`. */
@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Crea una sesión y devuelve el token en claro (no se puede recuperar después). */
  async create(userId: string): Promise<{ token: string; expiresAt: Date }> {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(
      Date.now() +
        this.config.get('SESSION_TTL_DAYS', { infer: true }) * DAY_MS,
    );
    await this.prisma.session.create({
      data: { userId, tokenHash: hashToken(token), expiresAt },
    });
    return { token, expiresAt };
  }

  /** Sesión vigente con su usuario, o `null`. Las vencidas se borran al encontrarlas. */
  async findValid(token: string) {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (!session) return null;
    if (session.expiresAt <= new Date()) {
      await this.prisma.session.deleteMany({ where: { id: session.id } });
      return null;
    }
    return session;
  }

  /** Cierra la sesión. Idempotente: revocar un token desconocido no falla. */
  async revoke(token: string): Promise<void> {
    await this.prisma.session.deleteMany({
      where: { tokenHash: hashToken(token) },
    });
  }
}
