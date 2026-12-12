import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthLayout } from '@/components/templates/AuthLayout';
import { LoginForm } from '@/features/auth/LoginForm';

export const metadata: Metadata = { title: 'Log in' };

export default function LoginPage() {
  return (
    <AuthLayout
      title="Log in to Pulse"
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link
            href="/register"
            data-testid="go-to-register"
            className="font-medium text-accent-ink underline-offset-4 hover:underline"
          >
            Sign up
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthLayout>
  );
}
