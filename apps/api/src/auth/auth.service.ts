import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { User } from '../generated/prisma/client.js';
import { uniqueViolationOn } from '../prisma/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './password.service.js';
import { SessionsService } from './sessions.service.js';

export interface AuthResult {
  user: User;
  token: string;
  expiresAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionsService,
  ) {}

  /**
   * Crea la cuenta y abre una sesión. La unicidad la garantiza la base: si dos registros
   * compiten por el mismo email o username, el segundo recibe 409 por el índice único.
   */
  async register(dto: RegisterDto): Promise<AuthResult> {
    const passwordHash = await this.passwords.hash(dto.password);
    let user: User;
    try {
      user = await this.prisma.user.create({
        data: {
          email: dto.email.toLowerCase(),
          username: dto.username.toLowerCase(),
          displayName: dto.displayName,
          passwordHash,
        },
      });
    } catch (error) {
      if (uniqueViolationOn(error, 'email')) {
        throw new ConflictException({
          code: 'EMAIL_TAKEN',
          message: 'Ese email ya está registrado',
        });
      }
      if (uniqueViolationOn(error, 'username')) {
        throw new ConflictException({
          code: 'USERNAME_TAKEN',
          message: 'Ese nombre de usuario ya está en uso',
        });
      }
      throw error;
    }
    return { user, ...(await this.sessions.create(user.id)) };
  }

  /**
   * Abre una sesión nueva. Email inexistente y contraseña incorrecta dan el mismo error, y en
   * ambos casos se corre argon2 (contra un hash ficticio si no hay usuario) para igualar tiempos.
   */
  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    const valid = await this.passwords.verify(
      user?.passwordHash ?? null,
      dto.password,
    );
    if (!user || !valid) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Email o contraseña incorrectos',
      });
    }
    return { user, ...(await this.sessions.create(user.id)) };
  }

  /** Datos completos de quien tiene la sesión. */
  me(userId: string): Promise<User> {
    return this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
  }

  logout(token: string): Promise<void> {
    return this.sessions.revoke(token);
  }
}
