import { Controller, Delete, Param, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';
import { ErrorResponse } from '../common/dto/error.response.js';
import { FollowStateResponse } from './dto/follow-state.response.js';
import { FollowsService } from './follows.service.js';

@ApiTags('social')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@ApiBadRequestResponse({
  type: ErrorResponse,
  description: '`CANNOT_FOLLOW_SELF`',
})
@ApiNotFoundResponse({ type: ErrorResponse, description: '`USER_NOT_FOUND`' })
@Controller('users/:username/follow')
export class FollowsController {
  constructor(private readonly follows: FollowsService) {}

  @Put()
  @ApiOperation({ summary: 'Seguir a una cuenta (idempotente)' })
  @ApiOkResponse({ type: FollowStateResponse })
  follow(
    @CurrentUser() user: AuthUser,
    @Param('username') username: string,
  ): Promise<FollowStateResponse> {
    return this.follows.follow(user.id, username);
  }

  @Delete()
  @ApiOperation({ summary: 'Dejar de seguir a una cuenta (idempotente)' })
  @ApiOkResponse({ type: FollowStateResponse })
  unfollow(
    @CurrentUser() user: AuthUser,
    @Param('username') username: string,
  ): Promise<FollowStateResponse> {
    return this.follows.unfollow(user.id, username);
  }
}
