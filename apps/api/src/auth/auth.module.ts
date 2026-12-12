import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from './password.service.js';
import { SessionGuard } from './session.guard.js';
import { SessionsService } from './sessions.service.js';

/** Límite de intentos de login: se aplica solo donde está `ThrottlerGuard` (POST /auth/login). */
const LOGIN_ATTEMPTS = { ttl: 60_000, limit: 5 };

@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [LOGIN_ATTEMPTS],
      errorMessage: 'Demasiados intentos: esperá un minuto',
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    SessionsService,
    // Todo endpoint exige sesión salvo los marcados con @Public().
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [PasswordService, SessionsService],
})
export class AuthModule {}
