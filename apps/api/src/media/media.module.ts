import { Module } from '@nestjs/common';
import { MediaController } from './media.controller.js';
import { StorageService, UploadsDirStorage } from './storage.service.js';

@Module({
  controllers: [MediaController],
  providers: [{ provide: StorageService, useClass: UploadsDirStorage }],
  exports: [StorageService],
})
export class MediaModule {}
