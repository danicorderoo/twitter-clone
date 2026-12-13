import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';
import { ErrorResponse } from '../common/dto/error.response.js';
import { CreateTweetDto, CreateTweetForm } from './dto/create-tweet.dto.js';
import {
  ImageUploadInterceptor,
  type UploadedImage,
} from '../media/image-upload.interceptor.js';
import { PageQueryDto } from './dto/page-query.dto.js';
import { TrendingQuery } from './dto/trending.query.js';
import { TrendingResponse } from './dto/trending.response.js';
import { TweetPageResponse } from './dto/tweet-page.response.js';
import { TweetThreadResponse } from './dto/tweet-thread.response.js';
import { TweetResponse } from './dto/tweet.response.js';
import { MAX_ANCESTORS, ThreadService } from './thread.service.js';
import { tweetIdPipe } from './tweet-id.js';
import { TrendingService } from './trending.service.js';
import { TweetsService } from './tweets.service.js';

@ApiTags('tweets')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@Controller('tweets')
export class TweetsController {
  constructor(
    private readonly tweets: TweetsService,
    private readonly trendingPosts: TrendingService,
    private readonly threads: ThreadService,
  ) {}

  @Get('trending')
  @ApiOperation({
    summary:
      'Posts virales: los que más likes recibieron en las últimas 24 horas',
    description:
      'Por likes de las últimas 24 horas, luego por likes totales y luego por el más nuevo. Solo posts con al menos un like en esa ventana; sin cursor.',
  })
  @ApiOkResponse({ type: TrendingResponse })
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description: 'VALIDATION_ERROR: limit no es un entero entre 1 y 10',
  })
  trending(
    @Query() query: TrendingQuery,
    @CurrentUser() user: AuthUser,
  ): Promise<TrendingResponse> {
    return this.trendingPosts.trending(user.id, query.limit);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Un post con su conversación hacia arriba',
    description: `El post y los posts a los que responde, del más lejano al más cercano (hasta los ${MAX_ANCESTORS} más cercanos).`,
  })
  @ApiOkResponse({ type: TweetThreadResponse })
  @ApiNotFoundResponse({
    type: ErrorResponse,
    description: '`TWEET_NOT_FOUND`',
  })
  thread(
    @CurrentUser() user: AuthUser,
    @Param('id', tweetIdPipe) id: string,
  ): Promise<TweetThreadResponse> {
    return this.threads.thread(user.id, id);
  }

  @Get(':id/replies')
  @ApiOperation({
    summary: 'Respuestas directas de un post',
    description:
      'De la más vieja a la más nueva, paginadas por cursor `(createdAt, id)`.',
  })
  @ApiOkResponse({ type: TweetPageResponse })
  @ApiNotFoundResponse({
    type: ErrorResponse,
    description: '`TWEET_NOT_FOUND`',
  })
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description: '`INVALID_CURSOR`: el cursor no es válido',
  })
  replies(
    @CurrentUser() user: AuthUser,
    @Param('id', tweetIdPipe) id: string,
    @Query() query: PageQueryDto,
  ): Promise<TweetPageResponse> {
    return this.threads.replies(user.id, id, query.cursor);
  }

  @Post()
  @UseInterceptors(ImageUploadInterceptor)
  @ApiOperation({
    summary: 'Publicar un tweet',
    description:
      'JSON con `content`, o `multipart/form-data` con `content` y/o `image`. El texto es obligatorio salvo que haya imagen.',
  })
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiBody({ type: CreateTweetForm })
  @ApiCreatedResponse({ type: TweetResponse })
  @ApiNotFoundResponse({
    type: ErrorResponse,
    description: '`TWEET_NOT_FOUND`: el post de `replyToId` no existe',
  })
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description:
      '`VALIDATION_ERROR` (sin texto ni imagen, más de 280 caracteres o `replyToId` que no es un uuid), `INVALID_IMAGE` (no es JPEG, PNG, GIF ni WebP) o `IMAGE_TOO_LARGE` (más de 5 MB)',
  })
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateTweetDto,
    @UploadedFile() image?: UploadedImage,
  ): Promise<TweetResponse> {
    const content = dto.content ?? '';
    if (!content && !image) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Datos inválidos: content',
        fields: { content: ['content should not be empty'] },
      });
    }
    return this.tweets.create(user.id, content, image?.buffer, dto.replyToId);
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
