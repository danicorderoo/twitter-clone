import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderOptions } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { AnnouncerProvider } from '@/components/atoms/LiveAnnouncer';

/**
 * Renderiza con los providers de la app (un QueryClient nuevo por test, sin reintentos, y el
 * anunciador de lectores de pantalla) y devuelve `user` y el cliente.
 */
export function renderWithProviders(ui: ReactElement, options?: RenderOptions) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    user: userEvent.setup(),
    queryClient,
    // Como `wrapper`: `rerender(ui)` conserva los providers y no remonta el componente.
    ...render(ui, {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>
          <AnnouncerProvider>{children}</AnnouncerProvider>
        </QueryClientProvider>
      ),
      ...options,
    }),
  };
}
