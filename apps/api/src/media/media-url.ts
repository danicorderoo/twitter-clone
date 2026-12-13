/** URL pública de un archivo del almacenamiento (`/api/media/<nombre>`), o `null` si no hay. */
export function mediaUrl(name: string | null): string | null {
  return name ? `/api/media/${name}` : null;
}
