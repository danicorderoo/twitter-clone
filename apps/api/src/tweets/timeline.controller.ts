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
import { PageQueryDto } from './dto/page-query.dto.js';
import { TweetPageResponse } from './dto/tweet-page.response.js';
import { TimelineService } from './timeline.service.js';

@ApiTags('tweets')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@ApiBadRequestResponse({ type: ErrorResponse, description: '`INVALID_CURSOR`' })
@Controller()
export class TimelineController {
  constructor(private readonly timeline: TimelineService) {}

  @Get('timeline')
  @ApiOperation({
    summary: 'Mi timeline: mis tweets y los de quienes sigo, de a 20',
  })
  @ApiOkResponse({ type: TweetPageResponse })
  home(
    @CurrentUser() user: AuthUser,
    @Query() query: PageQueryDto,
  ): Promise<TweetPageResponse> {
    return this.timeline.timeline(user.id, query.cursor);
  }

  @Get('users/:username/tweets')
  @ApiOperation({
    summary: 'Tweets de un usuario, del más nuevo al más viejo, de a 20',
  })
  @ApiOkResponse({ type: TweetPageResponse })
  @ApiNotFoundResponse({ type: ErrorResponse, description: '`USER_NOT_FOUND`' })
  byUser(
    @CurrentUser() user: AuthUser,
    @Param('username') username: string,
    @Query() query: PageQueryDto,
  ): Promise<TweetPageResponse> {
    return this.timeline.byUsername(user.id, username, query.cursor);
  }
}
