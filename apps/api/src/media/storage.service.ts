import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type ImageExt, mediaFileExt } from './image-type.js';

/**
 * Almacenamiento de las imágenes (posts y fotos de perfil). Es una abstracción para cambiar dónde
 * viven sin tocar los servicios: disco local (por defecto) o la base (`STORAGE_DRIVER=db`, para
 * hosts sin disco persistente). Un bucket (S3, R2…) sería otra implementación más.
 */
export abstract class StorageService {
  /** Guarda los bytes y devuelve el nombre generado (`uuid.ext`). */
  abstract save(data: Buffer, ext: ImageExt): Promise<string>;
  /** Borra el archivo; si no existe no falla (borrar dos veces es idempotente). */
  abstract remove(name: string): Promise<void>;
  /** Stream del archivo, o `null` si el nombre no es válido o no existe. */
  abstract open(name: string): Promise<Readable | null>;
}

/** Implementación en disco: una carpeta plana. */
export class LocalDiskStorage extends StorageService {
  constructor(private readonly dir: string) {
    super();
  }

  async save(data: Buffer, ext: ImageExt): Promise<string> {
    const name = `${randomUUID()}.${ext}`;
    await mkdir(this.dir, { recursive: true });
    await writeFile(resolve(this.dir, name), data, { flag: 'wx' });
    return name;
  }

  async remove(name: string): Promise<void> {
    if (!mediaFileExt(name)) return;
    await rm(resolve(this.dir, name), { force: true });
  }

  async open(name: string): Promise<Readable | null> {
    // Solo nombres generados por `save`: nada de `..`, barras ni rutas absolutas.
    if (!mediaFileExt(name)) return null;
    const path = resolve(this.dir, name);
    try {
      if (!(await stat(path)).isFile()) return null;
    } catch {
      return null;
    }
    return createReadStream(path);
  }
}

/** Implementación en Postgres: tabla `stored_files` (nombre → bytes). */
export class DbStorage extends StorageService {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async save(data: Buffer, ext: ImageExt): Promise<string> {
    const name = `${randomUUID()}.${ext}`;
    await this.prisma.storedFile.create({
      data: { name, data: new Uint8Array(data) },
    });
    return name;
  }

  async remove(name: string): Promise<void> {
    if (!mediaFileExt(name)) return;
    await this.prisma.storedFile.deleteMany({ where: { name } });
  }

  async open(name: string): Promise<Readable | null> {
    if (!mediaFileExt(name)) return null;
    const file = await this.prisma.storedFile.findUnique({
      where: { name },
      select: { data: true },
    });
    return file ? Readable.from([Buffer.from(file.data)]) : null;
  }
}

/** Provider con `STORAGE_DRIVER=db`: la base de la app. */
@Injectable()
export class PrismaDbStorage extends DbStorage {
  constructor(prisma: PrismaService) {
    super(prisma);
  }
}

/** Provider por defecto: disco local en `UPLOADS_DIR` (relativa al directorio de trabajo). */
@Injectable()
export class UploadsDirStorage extends LocalDiskStorage {
  constructor(config: ConfigService<Env, true>) {
    super(resolve(config.get('UPLOADS_DIR', { infer: true })));
  }
}
