import { Controller, Get, Param, Query } from '@nestjs/common';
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
import { PageQueryDto } from '../tweets/dto/page-query.dto.js';
import { UserPageResponse } from './dto/user-summary.response.js';
import { FollowListsService } from './follow-lists.service.js';

@ApiTags('social')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@ApiBadRequestResponse({ type: ErrorResponse, description: '`INVALID_CURSOR`' })
@ApiNotFoundResponse({ type: ErrorResponse, description: '`USER_NOT_FOUND`' })
@Controller('users/:username')
export class FollowListsController {
  constructor(private readonly lists: FollowListsService) {}

  @Get('followers')
  @ApiOperation({
    summary:
      'Seguidores de una cuenta, del más reciente al más antiguo, de a 20',
  })
  @ApiOkResponse({ type: UserPageResponse })
  followers(
    @CurrentUser() user: AuthUser,
    @Param('username') username: string,
    @Query() query: PageQueryDto,
  ): Promise<UserPageResponse> {
    return this.lists.list(user.id, username, 'followers', query.cursor);
  }

  @Get('following')
  @ApiOperation({
    summary:
      'Cuentas que sigue una cuenta, del follow más reciente al más antiguo, de a 20',
  })
  @ApiOkResponse({ type: UserPageResponse })
  following(
    @CurrentUser() user: AuthUser,
    @Param('username') username: string,
    @Query() query: PageQueryDto,
  ): Promise<UserPageResponse> {
    return this.lists.list(user.id, username, 'following', query.cursor);
  }
}
