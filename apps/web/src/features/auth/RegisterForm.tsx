'use client';

import {
  displayNameSchema,
  emailSchema,
  isReservedUsername,
  LIMITS,
  passwordSchema,
  usernameSchema,
} from '@tc/shared';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { FormField } from '@/components/molecules/FormField';
import { api } from '@/lib/api/client';
import { ApiError } from './form-errors';
import { useAuthForm } from './useAuthForm';

type Field = 'email' | 'username' | 'displayName' | 'password';

async function register(body: Record<Field, string>) {
  const { error, response } = await api.POST('/api/auth/register', { body });
  if (!response.ok) throw new ApiError(response.status, error);
}

export function RegisterForm() {
  const { field, formError, onSubmit, isPending } = useAuthForm<Field>({
    initialValues: { email: '', username: '', displayName: '', password: '' },
    schemas: {
      email: emailSchema,
      username: usernameSchema,
      displayName: displayNameSchema,
      password: passwordSchema,
    },
    fieldMessages: {
      email: 'Enter a valid email.',
      username: `Use ${LIMITS.usernameMin}–${LIMITS.usernameMax} letters, numbers or underscores.`,
      displayName: `Enter your name (up to ${LIMITS.displayNameMaxLength} characters).`,
      password: `Use ${LIMITS.passwordMin} to ${LIMITS.passwordMax} characters.`,
    },
    fieldChecks: {
      username: (value) => (isReservedUsername(value) ? 'This username is reserved.' : undefined),
    },
    codes: {
      EMAIL_TAKEN: { field: 'email', message: 'That email is already registered.' },
      USERNAME_TAKEN: { field: 'username', message: 'That username is taken.' },
    },
    submit: register,
  });

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="flex flex-col gap-5 lg:gap-(--cell)"
      aria-label="Create account"
    >
      {formError && <InlineAlert data-testid="form-error">{formError}</InlineAlert>}
      <FormField
        id="register-display-name"
        data-testid="register-display-name"
        label="Name"
        autoComplete="name"
        maxLength={LIMITS.displayNameMaxLength}
        {...field('displayName')}
      />
      <FormField
        id="register-username"
        data-testid="register-username"
        label="Username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={LIMITS.usernameMax}
        {...field('username')}
      />
      <FormField
        id="register-email"
        data-testid="register-email"
        label="Email"
        type="email"
        autoComplete="email"
        {...field('email')}
      />
      <FormField
        id="register-password"
        data-testid="register-password"
        label="Password"
        type="password"
        autoComplete="new-password"
        {...field('password')}
      />
      <Button
        type="submit"
        size="lg"
        fullWidth
        disabled={isPending}
        data-testid="register-submit"
        className="mt-2 lg:mt-(--cell)"
      >
        {isPending ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  );
}
