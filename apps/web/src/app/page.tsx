import { AppShell } from '@/components/templates/AppShell';

export default function Home() {
  return (
    <AppShell>
      <header className="sticky top-0 z-10 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md">
        <h1 className="text-xl font-bold">Inicio</h1>
      </header>
    </AppShell>
  );
}
