import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { router } from '@/test/router';
import { server } from '@/test/server';
import { RegisterForm } from './RegisterForm';

vi.mock('next/navigation', async () => (await import('@/test/router')).mockNavigation());

type Ui = ReturnType<typeof renderWithProviders>['user'];

async function fill(
  ui: Ui,
  values: Partial<Record<'email' | 'username' | 'display-name' | 'password', string>>,
) {
  for (const [field, value] of Object.entries(values)) {
    if (value) await ui.type(screen.getByTestId(`register-${field}`), value);
  }
}

const valid = {
  email: 'ana@pulse.test',
  username: 'ana_b',
  'display-name': 'Ana Bello',
  password: 'correct-horse-42',
};

describe('RegisterForm', () => {
  beforeEach(() => vi.clearAllMocks());

  it('crea la cuenta con los cuatro campos y va a /home', async () => {
    let sent: unknown;
    server.use(
      http.post('/api/auth/register', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    const { user: ui } = renderWithProviders(<RegisterForm />);

    await fill(ui, valid);
    await ui.click(screen.getByTestId('register-submit'));

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/home'));
    expect(sent).toEqual({
      email: 'ana@pulse.test',
      username: 'ana_b',
      displayName: 'Ana Bello',
      password: 'correct-horse-42',
    });
  });

  it('valida cada campo en el cliente con los límites compartidos', async () => {
    const called = vi.fn();
    server.use(http.post('/api/auth/register', called));
    const { user: ui } = renderWithProviders(<RegisterForm />);

    await fill(ui, { email: 'ana@', username: 'a-b', password: 'short' });
    await ui.click(screen.getByTestId('register-submit'));

    expect(screen.getByTestId('register-email-error')).toHaveTextContent('Enter a valid email');
    expect(screen.getByTestId('register-username-error')).toHaveTextContent(
      '3–15 letters, numbers or underscores',
    );
    expect(screen.getByTestId('register-display-name-error')).toHaveTextContent('Enter your name');
    expect(screen.getByTestId('register-password-error')).toHaveTextContent('8 to 72 characters');
    expect(called).not.toHaveBeenCalled();
  });

  it('un username reservado se avisa antes de enviar, con su propio mensaje', async () => {
    const called = vi.fn();
    server.use(http.post('/api/auth/register', called));
    const { user: ui } = renderWithProviders(<RegisterForm />);

    await fill(ui, { ...valid, username: 'Search' });
    await ui.click(screen.getByTestId('register-submit'));

    expect(screen.getByTestId('register-username-error')).toHaveTextContent(
      'This username is reserved.',
    );
    expect(called).not.toHaveBeenCalled();
  });

  it('al corregir un campo se borra su error', async () => {
    const { user: ui } = renderWithProviders(<RegisterForm />);

    await ui.click(screen.getByTestId('register-submit'));
    expect(screen.getByTestId('register-email-error')).toBeInTheDocument();

    await ui.type(screen.getByTestId('register-email'), 'a');

    expect(screen.queryByTestId('register-email-error')).not.toBeInTheDocument();
    expect(screen.getByTestId('register-username-error')).toBeInTheDocument();
  });

  it.each([
    ['EMAIL_TAKEN', 'register-email-error', 'That email is already registered'],
    ['USERNAME_TAKEN', 'register-username-error', 'That username is taken'],
  ])(
    'con %s muestra el error junto al campo y conserva lo escrito',
    async (code, testId, message) => {
      server.use(
        http.post('/api/auth/register', () =>
          HttpResponse.json({ statusCode: 409, code, message: '…' }, { status: 409 }),
        ),
      );
      const { user: ui } = renderWithProviders(<RegisterForm />);

      await fill(ui, valid);
      await ui.click(screen.getByTestId('register-submit'));

      expect(await screen.findByTestId(testId)).toHaveTextContent(message);
      expect(screen.getByTestId('register-username')).toHaveValue('ana_b');
      expect(screen.getByTestId('register-password')).toHaveValue('correct-horse-42');
      expect(router.replace).not.toHaveBeenCalled();
    },
  );

  it('muestra junto a cada campo los errores de validación que devuelva la API', async () => {
    server.use(
      http.post('/api/auth/register', () =>
        HttpResponse.json(
          { statusCode: 400, code: 'VALIDATION_ERROR', message: '…', fields: { username: ['…'] } },
          { status: 400 },
        ),
      ),
    );
    const { user: ui } = renderWithProviders(<RegisterForm />);

    await fill(ui, valid);
    await ui.click(screen.getByTestId('register-submit'));

    expect(await screen.findByTestId('register-username-error')).toBeInTheDocument();
    expect(screen.queryByTestId('form-error')).not.toBeInTheDocument();
  });

  it('si la API no responde muestra un error genérico', async () => {
    server.use(http.post('/api/auth/register', () => HttpResponse.error()));
    const { user: ui } = renderWithProviders(<RegisterForm />);

    await fill(ui, valid);
    await ui.click(screen.getByTestId('register-submit'));

    expect(await screen.findByTestId('form-error')).toHaveTextContent('Something went wrong');
  });
});
