import type { MetadataRoute } from 'next';

/**
 * Web App Manifest (Next lo sirve en `/manifest.webmanifest` y lo enlaza en el `<head>`): Pulse se
 * instala como app y abre en el timeline. Los íconos salen de `scripts/generate-icons.mjs`.
 *
 * Sin Service Worker, a propósito: todo lo que muestra Pulse es contenido con sesión y siempre
 * fresco; cachearlo sin una estrategia de invalidación mostraría datos viejos o de otra sesión.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Pulse',
    short_name: 'Pulse',
    description: 'Post, follow and keep up with what moves you.',
    start_url: '/home',
    scope: '/',
    display: 'standalone',
    // Fondo de Pulse para la pantalla de arranque y la barra, igual que el `theme-color` del layout
    // (el ultramar queda en el ícono, que es donde la marca se ve en el sistema).
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
