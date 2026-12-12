import { Controller, Delete, Param, Put } from '@nestjs/common';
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
import { tweetIdPipe } from '../tweets/tweet-id.js';
import { LikeStateResponse } from './dto/like-state.response.js';
import { LikesService } from './likes.service.js';

@ApiTags('social')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@ApiNotFoundResponse({ type: ErrorResponse, description: '`TWEET_NOT_FOUND`' })
@Controller('tweets/:id/like')
export class LikesController {
  constructor(private readonly likes: LikesService) {}

  @Put()
  @ApiOperation({ summary: 'Dar like a un tweet (idempotente)' })
  @ApiOkResponse({ type: LikeStateResponse })
  like(
    @CurrentUser() user: AuthUser,
    @Param('id', tweetIdPipe) id: string,
  ): Promise<LikeStateResponse> {
    return this.likes.like(user.id, id);
  }

  @Delete()
  @ApiOperation({ summary: 'Quitar el like de un tweet (idempotente)' })
  @ApiOkResponse({ type: LikeStateResponse })
  unlike(
    @CurrentUser() user: AuthUser,
    @Param('id', tweetIdPipe) id: string,
  ): Promise<LikeStateResponse> {
    return this.likes.unlike(user.id, id);
  }
}
