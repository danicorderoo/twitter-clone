import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Post,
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
import { TweetResponse } from './dto/tweet.response.js';
import { tweetIdPipe } from './tweet-id.js';
import { TweetsService } from './tweets.service.js';

@ApiTags('tweets')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@Controller('tweets')
export class TweetsController {
  constructor(private readonly tweets: TweetsService) {}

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
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description:
      '`VALIDATION_ERROR` (sin texto ni imagen, o más de 280 caracteres), `INVALID_IMAGE` (no es JPEG, PNG, GIF ni WebP) o `IMAGE_TOO_LARGE` (más de 5 MB)',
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
    return this.tweets.create(user.id, content, image?.buffer);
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
