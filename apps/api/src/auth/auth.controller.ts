import { Body, Controller, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ErrorResponse } from '../common/dto/error.response.js';
import type { Env } from '../config/env.js';
import { AuthService } from './auth.service.js';
import {
  CurrentUserResponse,
  toCurrentUserResponse,
} from './dto/current-user.response.js';
import { RegisterDto } from './dto/register.dto.js';
import { setSessionCookie } from './session-cookie.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Post('register')
  @ApiOperation({ summary: 'Crear una cuenta (queda con la sesión iniciada)' })
  @ApiCreatedResponse({
    type: CurrentUserResponse,
    description: 'Emite la cookie `sid`',
  })
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description: 'VALIDATION_ERROR',
  })
  @ApiConflictResponse({
    type: ErrorResponse,
    description: 'EMAIL_TAKEN o USERNAME_TAKEN',
  })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CurrentUserResponse> {
    const { user, token } = await this.auth.register(dto);
    setSessionCookie(res, token, this.cookieSettings());
    return toCurrentUserResponse(user);
  }

  private cookieSettings() {
    return {
      ttlDays: this.config.get('SESSION_TTL_DAYS', { infer: true }),
      secure: this.config.get('COOKIE_SECURE', { infer: true }),
    };
  }
}
