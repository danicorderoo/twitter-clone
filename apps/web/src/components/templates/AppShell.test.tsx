import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Link from 'next/link';
import { AppShell } from './AppShell';

describe('AppShell', () => {
  it('ubica cada región en su landmark accesible', () => {
    render(
      <AppShell nav={<Link href="/home">Home</Link>} aside={<p>Who to follow</p>}>
        <h1>Timeline</h1>
      </AppShell>,
    );

    const nav = screen.getByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('main')).getByRole('heading', { name: 'Timeline' }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('complementary', { name: 'Suggestions' })).getByText('Who to follow'),
    ).toBeInTheDocument();
  });

  it('sin navegación ni columna derecha muestra solo la columna central, sin reservar la barra inferior', () => {
    render(
      <AppShell>
        <p>Content</p>
      </AppShell>,
    );

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.getByTestId('app-shell-main')).toHaveTextContent('Content');
    expect(screen.getByTestId('app-shell-main')).not.toHaveClass('pb-bottom-nav-safe');
  });

  it('con navegación reserva el alto de la barra inferior en mobile', () => {
    render(
      <AppShell nav={<span>nav</span>}>
        <p>Content</p>
      </AppShell>,
    );

    // La barra inferior suma la safe area del indicador de inicio (iPhone con notch).
    expect(screen.getByTestId('app-shell-main')).toHaveClass('pb-bottom-nav-safe', 'sm:pb-0');
    expect(screen.getByTestId('app-shell-nav')).toHaveClass('h-bottom-nav-safe', 'pb-safe-bottom');
  });

  it('el primer Tab llega a "Skip to content", que lleva el foco al contenido principal', async () => {
    const user = userEvent.setup();
    render(
      <AppShell nav={<Link href="/home">Home</Link>}>
        <h1>Timeline</h1>
      </AppShell>,
    );

    await user.tab();
    const skip = screen.getByRole('link', { name: 'Skip to content' });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute('href', '#main-content');

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    // Enfocable por programa (el destino del link) pero fuera del recorrido con Tab.
    expect(main).toHaveAttribute('tabindex', '-1');
    // jsdom no sigue los anclas: se verifica que el destino acepte el foco (el salto real, en e2e).
    main.focus();
    expect(main).toHaveFocus();
  });
});
