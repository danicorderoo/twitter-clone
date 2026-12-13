import { ImageResponse } from 'next/og';

export const size = { width: 32, height: 32 };
export const contentType = 'image/png';

/**
 * Favicon estático: pixel azul ultramar. FaviconPulse.tsx lo anima en el cliente
 * (gris en reposo → azul en el pico); este PNG azul es el fallback de primer paint.
 */
export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#0047ff',
        display: 'flex',
      }}
    />,
    size,
  );
}
