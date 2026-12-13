import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/archivo/wdth.css';
import './globals.css';
import { FaviconPulse } from '@/components/atoms/FaviconPulse';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: { default: 'Pulse', template: '%s / Pulse' },
  description: 'Post, follow and keep up with what moves you.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // El contenido llega hasta los bordes en pantallas con notch; la barra inferior reserva la
  // safe area. Sin maximumScale ni userScalable: el zoom queda libre.
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0b0c' },
  ],
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body className="bg-background min-h-dvh font-sans text-foreground text-base antialiased">
        <FaviconPulse />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
