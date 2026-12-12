import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppShell } from './AppShell';

describe('AppShell', () => {
  it('ubica cada región en su landmark accesible', () => {
    render(
      <AppShell nav={<a href="/home">Inicio</a>} aside={<p>A quién seguir</p>}>
        <h1>Timeline</h1>
      </AppShell>,
    );

    const nav = screen.getByRole('navigation', { name: 'Principal' });
    expect(within(nav).getByRole('link', { name: 'Inicio' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('main')).getByRole('heading', { name: 'Timeline' }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('complementary', { name: 'Sugerencias' })).getByText(
        'A quién seguir',
      ),
    ).toBeInTheDocument();
  });

  it('sin navegación ni columna derecha muestra solo la columna central, sin reservar la barra inferior', () => {
    render(
      <AppShell>
        <p>Contenido</p>
      </AppShell>,
    );

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(screen.getByTestId('app-shell-main')).toHaveTextContent('Contenido');
    expect(screen.getByTestId('app-shell-main')).not.toHaveClass('pb-bottom-nav');
  });

  it('con navegación reserva el alto de la barra inferior en mobile', () => {
    render(
      <AppShell nav={<span>nav</span>}>
        <p>Contenido</p>
      </AppShell>,
    );

    expect(screen.getByTestId('app-shell-main')).toHaveClass('pb-bottom-nav', 'sm:pb-0');
  });
});
