import { AppShell } from '@/components/templates/AppShell';
import { LogoutButton } from '@/features/auth/LogoutButton';

/** Pantalla 404 cuando el username no existe en la plataforma. */
export default function ProfileNotFound() {
  return (
    <AppShell>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-2">
        <h1 className="text-xl font-bold tracking-[-0.01em] font-stretch-expanded">Profile</h1>
        <LogoutButton />
      </header>
      <section className="flex flex-col items-start gap-3 px-4 py-10">
        <h2 className="text-xl font-bold tracking-[-0.01em] font-stretch-expanded">
          This account doesn&apos;t exist
        </h2>
        <p className="max-w-[44ch] text-base text-muted">
          Try searching for another username.
        </p>
      </section>
    </AppShell>
  );
}
