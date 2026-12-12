import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { UserRow, type UserRowData } from './UserRow';

const user: UserRowData = {
  id: 'cccccccc-0000-4000-8000-000000000003',
  username: 'carla',
  displayName: 'Carla Ruiz',
};

describe('UserRow', () => {
  it('muestra avatar con iniciales y enlaces al perfil desde el nombre y el @username', () => {
    render(<UserRow user={user} />);

    expect(screen.getByTestId('user-row')).toBeInTheDocument();
    // Iniciales del avatar placeholder, derivadas del nombre visible.
    expect(screen.getByText('CR')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Carla Ruiz' })).toHaveAttribute('href', '/carla');
    expect(screen.getByRole('link', { name: '@carla' })).toHaveAttribute('href', '/carla');
  });

  it('renderiza acciones laterales cuando se pasan', () => {
    render(
      <UserRow user={user}>
        <button type="button">Follow</button>
      </UserRow>,
    );

    expect(screen.getByRole('button', { name: 'Follow' })).toBeInTheDocument();
  });
});
