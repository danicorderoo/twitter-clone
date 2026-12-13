import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { storageFactory } from './media.module.js';
import { DbStorage, LocalDiskStorage } from './storage.service.js';

const config = (values: Partial<Env>) =>
  ({
    get: (key: keyof Env) => values[key],
  }) as unknown as ConfigService<Env, true>;
const prisma = {} as PrismaService;

describe('storageFactory', () => {
  it('con STORAGE_DRIVER=db guarda en la base', () => {
    const storage = storageFactory(
      config({ STORAGE_DRIVER: 'db', UPLOADS_DIR: './uploads' }),
      prisma,
    );
    expect(storage).toBeInstanceOf(DbStorage);
  });

  it('con disk (el valor por defecto) guarda en UPLOADS_DIR', () => {
    const storage = storageFactory(
      config({ STORAGE_DRIVER: 'disk', UPLOADS_DIR: './uploads' }),
      prisma,
    );
    expect(storage).toBeInstanceOf(LocalDiskStorage);
    expect(storage).not.toBeInstanceOf(DbStorage);
  });
});
