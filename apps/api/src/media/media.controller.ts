import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../auth/public.decorator.js';
import { ErrorResponse } from '../common/dto/error.response.js';
import { IMAGE_TYPES, mediaFileExt } from './image-type.js';
import { StorageService } from './storage.service.js';

const mediaNotFound = () =>
  new NotFoundException({
    code: 'MEDIA_NOT_FOUND',
    message: 'La imagen no existe',
  });

@ApiTags('media')
@Controller('media')
export class MediaController {
  constructor(private readonly storage: StorageService) {}

  /**
   * Pública: la imagen de un post se ve igual que el post. Los nombres son UUID que nunca cambian
   * de contenido, así que se cachean un año.
   */
  @Public()
  @Get(':file')
  @ApiOperation({ summary: 'Imagen adjunta a un post' })
  @ApiOkResponse({
    description: 'La imagen (JPEG, PNG, GIF o WebP)',
    content: Object.fromEntries(
      Object.values(IMAGE_TYPES).map((mime) => [
        mime,
        { schema: { type: 'string', format: 'binary' } },
      ]),
    ),
  })
  @ApiNotFoundResponse({
    type: ErrorResponse,
    description: '`MEDIA_NOT_FOUND`',
  })
  async get(
    @Param('file') file: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const ext = mediaFileExt(file);
    const stream = ext ? await this.storage.open(file) : null;
    if (!ext || !stream) throw mediaNotFound();
    res.set({
      'Content-Type': IMAGE_TYPES[ext],
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(stream);
  }
}
