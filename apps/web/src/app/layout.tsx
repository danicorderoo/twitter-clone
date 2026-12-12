import type { Metadata, Viewport } from 'next';
// Archivo variable con eje de ancho, autoalojada (sin depender de Google Fonts en el build).
import '@fontsource-variable/archivo/wdth.css';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: { default: 'Pulse', template: '%s / Pulse' },
  description: 'Post, follow and keep up with what moves you.',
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
      <body className="min-h-dvh bg-background font-sans text-base text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
