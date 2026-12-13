import type { Metadata, Viewport } from 'next';
// Archivo variable con eje de ancho, autoalojada (sin depender de Google Fonts en el build).
import '@fontsource-variable/archivo/wdth.css';
import './globals.css';
import { FaviconPulse } from '@/components/atoms/FaviconPulse';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: { default: 'Pulse', template: '%s / Pulse' },
  description: 'Post, follow and keep up with what moves you.',
  icons: [
    // SVG animado: Chrome y Firefox lo animan directo en el tab.
    { rel: 'icon', type: 'image/svg+xml', url: '/favicon.svg' },
    // PNG fallback: Safari y primer paint antes de que el SVG cargue.
    { rel: 'icon', type: 'image/png', url: '/icon.png', sizes: '32x32' },
  ],
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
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
