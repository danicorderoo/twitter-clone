import {
  BadRequestException,
  type CallHandler,
  type ExecutionContext,
  mixin,
  type NestInterceptor,
  PayloadTooLargeException,
  type Type,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Observable } from 'rxjs';
import { MAX_IMAGE_BYTES } from './image-type.js';

/** Lo que deja multer del archivo subido (en memoria); solo se usan los bytes. */
export interface UploadedImage {
  buffer: Buffer;
}

export const imageTooLarge = () =>
  new BadRequestException({
    code: 'IMAGE_TOO_LARGE',
    message: 'La imagen supera los 5 MB',
  });

export const invalidImage = () =>
  new BadRequestException({
    code: 'INVALID_IMAGE',
    message: 'La imagen tiene que ser JPEG, PNG, GIF o WebP',
  });

/**
 * Como `FileInterceptor(field)`, pero con el límite de imágenes de Pulse (5 MB, un archivo, en
 * memoria) y con una imagen de más respondiendo 400 `IMAGE_TOO_LARGE` (el resto de los errores de
 * validación de la API son 400) en vez del 413 que arma Nest. Los pedidos JSON pasan sin tocarse.
 * La usan los posts (`image`) y el avatar (`avatar`): el límite vive en un solo lugar.
 */
export function createImageUploadInterceptor(
  field: string,
): Type<NestInterceptor> {
  const MulterImage = FileInterceptor(field, {
    limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  });

  class ImageUploadInterceptor extends MulterImage {
    override async intercept(
      context: ExecutionContext,
      next: CallHandler,
    ): Promise<Observable<unknown>> {
      try {
        return await super.intercept(context, next);
      } catch (error) {
        if (error instanceof PayloadTooLargeException) throw imageTooLarge();
        throw error;
      }
    }
  }

  return mixin(ImageUploadInterceptor);
}

/** Interceptor del campo `image` de los posts. */
export const ImageUploadInterceptor = createImageUploadInterceptor('image');
