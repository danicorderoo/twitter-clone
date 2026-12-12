import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import type { Env } from '../config/env.js';
import type { RequestWithUser } from './current-user.decorator.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';
import { clearSessionCookie, SESSION_COOKIE } from './session-cookie.js';
import { SessionsService } from './sessions.service.js';

/**
 * Guard global: todo endpoint exige sesión salvo los marcados con `@Public()`.
 * Valida la cookie `sid` contra la base y adjunta `req.user`.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC_KEY,
      [ctx.getHandler(), ctx.getClass()],
    );
    if (isPublic) return true;

    const http = ctx.switchToHttp();
    const req = http.getRequest<RequestWithUser>();
    const token = (req.cookies as Record<string, string | undefined>)[
      SESSION_COOKIE
    ];
    const session = token ? await this.sessions.findValid(token) : null;

    if (!session) {
      // Una cookie que ya no sirve se borra: así la web no la toma por una sesión abierta.
      if (token) {
        clearSessionCookie(http.getResponse<Response>(), {
          secure: this.config.get('COOKIE_SECURE', { infer: true }),
        });
      }
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Necesitás iniciar sesión',
      });
    }

    req.user = { id: session.user.id, username: session.user.username };
    return true;
  }
}
