import { randomUUID } from 'node:crypto';
import { createReadStream, type ReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { type ImageExt, mediaFileExt } from './image-type.js';

/**
 * Almacenamiento de las imágenes de los posts. Es una abstracción para poder cambiar el disco local
 * por un bucket (S3, R2…) sin tocar los servicios; los tests usan una carpeta temporal.
 */
export abstract class StorageService {
  /** Guarda los bytes y devuelve el nombre generado (`uuid.ext`). */
  abstract save(data: Buffer, ext: ImageExt): Promise<string>;
  /** Borra el archivo; si no existe no falla (borrar dos veces es idempotente). */
  abstract remove(name: string): Promise<void>;
  /** Stream del archivo, o `null` si el nombre no es válido o no existe. */
  abstract open(name: string): Promise<ReadStream | null>;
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

  async open(name: string): Promise<ReadStream | null> {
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

/** Provider por defecto: disco local en `UPLOADS_DIR` (relativa al directorio de trabajo). */
@Injectable()
export class UploadsDirStorage extends LocalDiskStorage {
  constructor(config: ConfigService<Env, true>) {
    super(resolve(config.get('UPLOADS_DIR', { infer: true })));
  }
}
