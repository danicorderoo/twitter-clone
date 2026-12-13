import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

/** Apple touch icon: pixel azul ultramar (el color de pico de la animación). */
export default function AppleIcon() {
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
