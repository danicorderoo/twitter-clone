import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthLayout } from '@/components/templates/AuthLayout';
import { RegisterForm } from '@/features/auth/RegisterForm';

export const metadata: Metadata = { title: 'Create your account' };

export default function RegisterPage() {
  return (
    <AuthLayout
      title="Create your account"
      footer={
        <>
          Already have an account?{' '}
          <Link
            href="/login"
            data-testid="go-to-login"
            className="font-medium text-accent-ink underline-offset-4 hover:underline"
          >
            Log in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthLayout>
  );
}
