import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MediaController } from './media.controller.js';
import {
  PrismaDbStorage,
  StorageService,
  UploadsDirStorage,
} from './storage.service.js';

/** Elige dónde se guardan las imágenes según `STORAGE_DRIVER` (por defecto, disco). */
export function storageFactory(
  config: ConfigService<Env, true>,
  prisma: PrismaService,
): StorageService {
  return config.get('STORAGE_DRIVER', { infer: true }) === 'db'
    ? new PrismaDbStorage(prisma)
    : new UploadsDirStorage(config);
}

@Module({
  controllers: [MediaController],
  providers: [
    {
      provide: StorageService,
      inject: [ConfigService, PrismaService],
      useFactory: storageFactory,
    },
  ],
  exports: [StorageService],
})
export class MediaModule {}
