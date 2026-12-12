import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from './password.service.js';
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
  providers: [AuthService, PasswordService, SessionsService],
  exports: [PasswordService, SessionsService],
})
export class AuthModule {}
