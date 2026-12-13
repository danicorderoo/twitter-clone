'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { type ReactNode, useState } from 'react';
import { AnnouncerProvider } from '@/components/atoms/LiveAnnouncer';

/**
 * Un QueryClient por pestaña del navegador (no compartido entre requests del servidor), la
 * configuración de Motion y la región viva que anuncia las acciones confirmadas.
 */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      {/* Con «reducir movimiento» activo, Motion salta las transiciones de transform y layout. */}
      <MotionConfig reducedMotion="user">
        <AnnouncerProvider>{children}</AnnouncerProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
