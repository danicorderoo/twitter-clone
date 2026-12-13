import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';
import { ErrorResponse } from '../common/dto/error.response.js';
import { PageQueryDto } from '../tweets/dto/page-query.dto.js';
import { TweetPageResponse } from '../tweets/dto/tweet-page.response.js';
import { FeedService } from './feed.service.js';

@ApiTags('feed')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@Controller('feed')
export class FeedController {
  constructor(private readonly feed: FeedService) {}

  @Get('for-you')
  @ApiOperation({
    summary:
      '"For you": posts de los últimos 7 días de cualquier cuenta, por interés, de a 20',
    description:
      'Puntaje (likes + 1) / (horas + 2)^1.5, descendente, y luego id. El cursor fija el instante de la primera página: el orden no cambia entre páginas y lo publicado después no entra en esa recorrida.',
  })
  @ApiOkResponse({ type: TweetPageResponse })
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description: '`INVALID_CURSOR`',
  })
  forYou(
    @CurrentUser() user: AuthUser,
    @Query() query: PageQueryDto,
  ): Promise<TweetPageResponse> {
    return this.feed.forYou(user.id, query.cursor);
  }
}
