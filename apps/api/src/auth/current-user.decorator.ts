import {
  createParamDecorator,
  type ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

/** Quien tiene la sesión, tal como lo adjunta `SessionGuard` a la request. */
export interface AuthUser {
  id: string;
  username: string;
}

export type RequestWithUser = Request & { user?: AuthUser };

export function currentUserFromContext(ctx: ExecutionContext): AuthUser {
  const { user } = ctx.switchToHttp().getRequest<RequestWithUser>();
  // Solo pasa si se usa @CurrentUser() en un endpoint @Public(): error de programación.
  if (!user)
    throw new UnauthorizedException({
      code: 'UNAUTHORIZED',
      message: 'Necesitás iniciar sesión',
    });
  return user;
}

/** Inyecta el `AuthUser` de la sesión actual. Solo en endpoints protegidos. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => currentUserFromContext(ctx),
);
