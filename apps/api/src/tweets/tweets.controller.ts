import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';
import { ErrorResponse } from '../common/dto/error.response.js';
import { CreateTweetDto } from './dto/create-tweet.dto.js';
import { TweetResponse } from './dto/tweet.response.js';
import { TweetsService, tweetNotFound } from './tweets.service.js';

/** Un id que no es uuid no puede existir: se responde 404 igual que uno inexistente. */
const tweetIdPipe = new ParseUUIDPipe({ exceptionFactory: tweetNotFound });

@ApiTags('tweets')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@Controller('tweets')
export class TweetsController {
  constructor(private readonly tweets: TweetsService) {}

  @Post()
  @ApiOperation({ summary: 'Publicar un tweet' })
  @ApiCreatedResponse({ type: TweetResponse })
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description: 'Contenido vacío o de más de 280 caracteres',
  })
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateTweetDto,
  ): Promise<TweetResponse> {
    return this.tweets.create(user.id, dto.content);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Borrar un tweet propio' })
  @ApiNoContentResponse({ description: 'Borrado' })
  @ApiForbiddenResponse({
    type: ErrorResponse,
    description: '`NOT_TWEET_OWNER`: es de otro usuario',
  })
  @ApiNotFoundResponse({
    type: ErrorResponse,
    description: '`TWEET_NOT_FOUND`',
  })
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', tweetIdPipe) id: string,
  ): Promise<void> {
    return this.tweets.remove(user.id, id);
  }
}
