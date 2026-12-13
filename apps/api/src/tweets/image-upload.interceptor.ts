import {
  BadRequestException,
  type CallHandler,
  type ExecutionContext,
  Injectable,
  PayloadTooLargeException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Observable } from 'rxjs';
import { MAX_IMAGE_BYTES } from '../media/image-type.js';

/** Lo que deja multer del archivo subido (en memoria); solo se usan los bytes. */
export interface UploadedImage {
  buffer: Buffer;
}

export const imageTooLarge = () =>
  new BadRequestException({
    code: 'IMAGE_TOO_LARGE',
    message: 'La imagen supera los 5 MB',
  });

/** Lee el campo `image` de un `multipart/form-data` en memoria (máximo 5 MB, un archivo). */
const MulterImage = FileInterceptor('image', {
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
});

/**
 * Como `FileInterceptor('image')`, pero una imagen de más responde 400 `IMAGE_TOO_LARGE` (el resto
 * de los errores de validación de la API son 400) en vez del 413 que arma Nest. Los pedidos JSON
 * pasan sin tocarse.
 */
@Injectable()
export class ImageUploadInterceptor extends MulterImage {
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
