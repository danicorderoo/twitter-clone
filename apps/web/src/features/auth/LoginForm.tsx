'use client';

import { emailSchema } from '@tc/shared';
import { z } from 'zod';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { FormField } from '@/components/molecules/FormField';
import { api } from '@/lib/api/client';
import { ApiError } from './form-errors';
import { useAuthForm } from './useAuthForm';

type Field = 'email' | 'password';

async function login(body: Record<Field, string>) {
  const { error, response } = await api.POST('/api/auth/login', { body });
  if (!response.ok) throw new ApiError(response.status, error);
}

export function LoginForm() {
  const { field, formError, onSubmit, isPending } = useAuthForm<Field>({
    initialValues: { email: '', password: '' },
    schemas: { email: emailSchema, password: z.string().min(1) },
    fieldMessages: { email: 'Enter a valid email.', password: 'Enter your password.' },
    codes: { INVALID_CREDENTIALS: { message: 'Invalid email or password' } },
    submit: login,
  });
  const email = field('email');
  const password = field('password');

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="flex flex-col gap-5 lg:gap-(--cell)"
      aria-label="Log in"
    >
      {formError && <InlineAlert data-testid="form-error">{formError}</InlineAlert>}
      <FormField
        id="login-email"
        data-testid="login-email"
        label="Email"
        type="email"
        autoComplete="email"
        {...email}
      />
      <FormField
        id="login-password"
        data-testid="login-password"
        label="Password"
        type="password"
        autoComplete="current-password"
        {...password}
      />
      <Button
        type="submit"
        size="lg"
        fullWidth
        disabled={isPending}
        data-testid="login-submit"
        className="mt-2 lg:mt-(--cell)"
      >
        {isPending ? 'Logging in…' : 'Log in'}
      </Button>
    </form>
  );
}
