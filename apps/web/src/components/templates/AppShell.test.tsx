import { render, screen, within } from '@testing-library/react';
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
    expect(screen.getByTestId('app-shell-main')).not.toHaveClass('pb-bottom-nav');
  });

  it('con navegación reserva el alto de la barra inferior en mobile', () => {
    render(
      <AppShell nav={<span>nav</span>}>
        <p>Content</p>
      </AppShell>,
    );

    expect(screen.getByTestId('app-shell-main')).toHaveClass('pb-bottom-nav', 'sm:pb-0');
  });
});
