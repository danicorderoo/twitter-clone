import { ImageResponse } from 'next/og';

export const size = { width: 32, height: 32 };
export const contentType = 'image/png';

/**
 * Favicon estático: pixel gris grafito. FaviconPulse.tsx lo anima en el cliente
 * una vez que JS carga; este PNG es el fallback de primer paint.
 */
export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#595c63',
        display: 'flex',
      }}
    />,
    size,
  );
}
