import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';
import { ErrorResponse } from '../common/dto/error.response.js';
import { UserProfileResponse } from './dto/user-profile.response.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get(':username')
  @ApiOperation({ summary: 'Ver el perfil público de un usuario' })
  @ApiOkResponse({ type: UserProfileResponse })
  @ApiNotFoundResponse({
    type: ErrorResponse,
    description: 'USER_NOT_FOUND: el usuario no existe',
  })
  getProfile(
    @Param('username') username: string,
    @CurrentUser() viewer: AuthUser,
  ): Promise<UserProfileResponse> {
    return this.users.getProfile(username, viewer.id);
  }
}
