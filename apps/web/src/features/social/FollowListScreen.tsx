import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { AppShell } from '@/components/templates/AppShell';
import { LogoutButton } from '@/features/auth/LogoutButton';
import { createServerApi } from '@/lib/api/server';
import { FollowList, FollowListSkeleton } from './FollowList';
import { FOLLOW_LIST_COPY, type FollowListKind } from './follow-list';
import type { UserPage } from './social-cache';

export interface FollowListScreenProps {
  /** Promesa de params de la ruta: se espera dentro del Suspense para no bloquear el shell. */
  params: Promise<{ username: string }>;
  kind: FollowListKind;
}

/** Pantalla de seguidores o seguidos: shell estático (encabezado) y la lista en streaming. */
export function FollowListScreen({ params, kind }: FollowListScreenProps) {
  const copy = FOLLOW_LIST_COPY[kind];
  return (
    <AppShell>
      <header className="top-0 z-10 sticky flex justify-between items-center bg-background px-4 py-2 border-border border-b">
        <h1 className="font-bold font-stretch-expanded text-xl tracking-[-0.01em]">{copy.title}</h1>
        <LogoutButton />
      </header>
      <Suspense fallback={<FollowListSkeleton />}>
        <FollowListSection params={params} kind={kind} />
      </Suspense>
    </AppShell>
  );
}

/**
 * Parte dinámica de la pantalla: lee el username, trae la primera página reenviando la cookie
 * de sesión y se la pasa a la lista con scroll infinito. Si el perfil no existe responde con la
 * página 404; otros errores de la API quedan para el reintento del cliente.
 */
async function FollowListSection({ params, kind }: FollowListScreenProps) {
  const { username } = await params;
  const api = await createServerApi();
  const result =
    kind === 'followers'
      ? await api.GET('/api/users/{username}/followers', {
          params: { path: { username }, query: {} },
        })
      : await api.GET('/api/users/{username}/following', {
          params: { path: { username }, query: {} },
        });

  if (result.error && result.response.status === 404) notFound();
  const initialPage: UserPage | undefined = result.data;

  return <FollowList username={username} kind={kind} initialPage={initialPage} />;
}
