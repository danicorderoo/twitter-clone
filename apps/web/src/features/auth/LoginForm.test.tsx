import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { router } from '@/test/router';
import { server } from '@/test/server';
import { LoginForm } from './LoginForm';

vi.mock('next/navigation', async () => (await import('@/test/router')).mockNavigation());

const user = {
  id: '6f1c0e4a-1111-4222-8333-944445555666',
  email: 'ana@pulse.test',
  username: 'ana',
  displayName: 'Ana',
  bio: '',
  followerCount: 0,
  followingCount: 0,
  tweetCount: 0,
  createdAt: '2026-12-12T12:00:00.000Z',
};

async function fillAndSubmit(
  ui: ReturnType<typeof renderWithProviders>['user'],
  email: string,
  password: string,
) {
  await ui.type(screen.getByTestId('login-email'), email);
  await ui.type(screen.getByTestId('login-password'), password);
  await ui.click(screen.getByTestId('login-submit'));
}

describe('LoginForm', () => {
  beforeEach(() => vi.clearAllMocks());

  it('con credenciales correctas envía email y contraseña y va a /home', async () => {
    let sent: unknown;
    server.use(
      http.post('/api/auth/login', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(user);
      }),
    );
    const { user: ui } = renderWithProviders(<LoginForm />);

    await fillAndSubmit(ui, 'ana@pulse.test', 'correct-horse-42');

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/home'));
    expect(sent).toEqual({ email: 'ana@pulse.test', password: 'correct-horse-42' });
  });

  it('con credenciales incorrectas muestra el error sin perder lo escrito', async () => {
    server.use(
      http.post('/api/auth/login', () =>
        HttpResponse.json(
          {
            statusCode: 401,
            code: 'INVALID_CREDENTIALS',
            message: 'Email o contraseña incorrectos',
          },
          { status: 401 },
        ),
      ),
    );
    const { user: ui } = renderWithProviders(<LoginForm />);

    await fillAndSubmit(ui, 'ana@pulse.test', 'wrong-password');

    expect(await screen.findByTestId('form-error')).toHaveTextContent('Invalid email or password');
    expect(screen.getByTestId('login-email')).toHaveValue('ana@pulse.test');
    expect(screen.getByTestId('login-password')).toHaveValue('wrong-password');
    expect(screen.getByTestId('login-submit')).toBeEnabled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('valida en el cliente antes de llamar a la API', async () => {
    const called = vi.fn();
    server.use(http.post('/api/auth/login', called));
    const { user: ui } = renderWithProviders(<LoginForm />);

    await ui.type(screen.getByTestId('login-email'), 'no-es-email');
    await ui.click(screen.getByTestId('login-submit'));

    expect(screen.getByTestId('login-email-error')).toHaveTextContent('Enter a valid email');
    expect(screen.getByTestId('login-password-error')).toHaveTextContent('Enter your password');
    expect(screen.getByTestId('login-email')).toHaveAttribute('aria-invalid', 'true');
    expect(called).not.toHaveBeenCalled();
  });

  it('avisa cuando se superó el límite de intentos', async () => {
    server.use(
      http.post('/api/auth/login', () =>
        HttpResponse.json(
          { statusCode: 429, code: 'TOO_MANY_REQUESTS', message: '…' },
          { status: 429 },
        ),
      ),
    );
    const { user: ui } = renderWithProviders(<LoginForm />);

    await fillAndSubmit(ui, 'ana@pulse.test', 'whatever-123');

    expect(await screen.findByTestId('form-error')).toHaveTextContent('Too many attempts');
  });

  it('deshabilita el botón mientras se envía', async () => {
    let release: () => void = () => {};
    server.use(
      http.post('/api/auth/login', async () => {
        await new Promise<void>((resolve) => (release = resolve));
        return HttpResponse.json(user);
      }),
    );
    const { user: ui } = renderWithProviders(<LoginForm />);

    await fillAndSubmit(ui, 'ana@pulse.test', 'correct-horse-42');

    expect(await screen.findByRole('button', { name: 'Logging in…' })).toBeDisabled();
    release();
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/home'));
  });
});
