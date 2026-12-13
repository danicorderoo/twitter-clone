import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AnnouncerProvider, useAnnounce } from './LiveAnnouncer';

function Announcer({ onReady }: { onReady: (announce: (message: string) => void) => void }) {
  onReady(useAnnounce());
  return null;
}

function setup() {
  let announce: (message: string) => void = () => {};
  render(
    <AnnouncerProvider>
      <Announcer onReady={(fn) => (announce = fn)} />
    </AnnouncerProvider>,
  );
  return { announce: (message: string) => act(() => announce(message)) };
}

describe('LiveAnnouncer', () => {
  it('es una sola región viva educada, vacía al empezar y fuera de la vista', () => {
    setup();

    const region = screen.getByRole('status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveAttribute('aria-atomic', 'true');
    expect(region).toHaveClass('sr-only');
    expect(region).toHaveTextContent('');
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('anuncia el mensaje en la región', async () => {
    const { announce } = setup();

    await announce('Your post was sent.');

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Your post was sent.'),
    );
  });

  it('un mensaje repetido se vuelve a anunciar: la región se vacía y se vuelve a escribir', async () => {
    const { announce } = setup();
    await announce('Post deleted.');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Post deleted.'));

    await announce('Post deleted.');

    // Si el texto no cambiara, el lector no lo leería otra vez.
    expect(screen.getByRole('status')).toHaveTextContent('');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Post deleted.'));
  });

  it('sin provider, anunciar no hace nada (no rompe componentes montados sueltos)', () => {
    const { result } = renderHook(() => useAnnounce());

    expect(() => result.current('Hello')).not.toThrow();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
