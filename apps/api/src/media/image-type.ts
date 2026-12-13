import { LIMITS } from '@tc/shared';

/** Formatos de imagen aceptados en los posts, con su extensión y tipo MIME. */
export const IMAGE_TYPES = {
  jpg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
} as const;

export type ImageExt = keyof typeof IMAGE_TYPES;

/** Tamaño máximo de una imagen adjunta (5 MB), el mismo que valida la web. */
export const MAX_IMAGE_BYTES = LIMITS.imageMaxBytes;

const startsWith = (data: Uint8Array, bytes: number[], offset = 0) =>
  data.length >= offset + bytes.length &&
  bytes.every((byte, index) => data[offset + index] === byte);

/**
 * Tipo real de una imagen según sus primeros bytes (_magic bytes_), sin confiar en la extensión
 * ni en el `Content-Type` que manda el cliente. `null` si no es un formato aceptado.
 */
export function detectImageType(data: Uint8Array): ImageExt | null {
  if (startsWith(data, [0xff, 0xd8, 0xff])) return 'jpg';
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return 'png';
  if (startsWith(data, [0x47, 0x49, 0x46, 0x38])) return 'gif'; // GIF8 (GIF87a / GIF89a)
  // RIFF <tamaño de 4 bytes> WEBP
  if (
    startsWith(data, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(data, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return 'webp';
  }
  return null;
}

/** Nombres que genera el almacenamiento (`uuid.ext`): cualquier otro se rechaza (path traversal). */
export const MEDIA_FILE_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|gif|webp)$/;

/** Extensión de un nombre válido del almacenamiento, o `null` si el nombre no es válido. */
export function mediaFileExt(name: string): ImageExt | null {
  const match = MEDIA_FILE_PATTERN.exec(name);
  return match ? (match[1] as ImageExt) : null;
}
