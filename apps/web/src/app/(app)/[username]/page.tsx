import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Avatar } from '@/components/atoms/Avatar';
import { FollowStats } from '@/components/molecules/FollowStats';
import { LogoutButton } from '@/features/auth/LogoutButton';
import { EditProfileDialog } from '@/features/profiles/EditProfileDialog';
import { FollowButton } from '@/features/social/FollowButton';
import { ProfileTweetFeed } from '@/features/profiles/ProfileTweetFeed';
import { createServerApi } from '@/lib/api/server';
import type { components } from '@/lib/api/schema';

type UserProfile = components['schemas']['UserProfileResponse'];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  return { title: `@${username}` };
}

/** Cabecera del perfil: avatar, nombre, @username, bio y contadores. */
function ProfileHeader({ profile }: { profile: UserProfile }) {
  return (
    <section
      data-testid="profile-header"
      className="flex flex-col gap-4 px-4 py-5 border-border border-b"
    >
      {/* Primera fila: avatar + acción principal */}
      <div className="flex justify-between items-start gap-4">
        <Avatar
          id={profile.id}
          name={profile.displayName}
          size="lg"
          avatarUrl={profile.avatarUrl}
        />
        {profile.isMe ? (
          <div className="flex items-center gap-2">
            <EditProfileDialog
              username={profile.username}
              initialDisplayName={profile.displayName}
              initialBio={profile.bio}
              initialAvatarUrl={profile.avatarUrl}
              userId={profile.id}
            />
            {/* Sin barra lateral en mobile, cerrar sesión vive en el perfil propio. */}
            <div className="sm:hidden">
              <LogoutButton />
            </div>
          </div>
        ) : (
          <FollowButton
            username={profile.username}
            following={profile.followedByMe}
            followerCount={profile.followerCount}
          />
        )}
      </div>

      {/* Nombre y @username */}
      <div className="flex flex-col gap-0.5">
        <span
          data-testid="profile-username"
          className="font-bold font-stretch-expanded text-xl leading-tight tracking-[-0.01em]"
        >
          {profile.displayName}
        </span>
        <span className="text-muted text-base">@{profile.username}</span>
      </div>

      {/* Bio */}
      {profile.bio ? (
        <p data-testid="profile-bio" className="text-base break-words whitespace-pre-wrap">
          {profile.bio}
        </p>
      ) : (
        <p data-testid="profile-bio" className="sr-only">
          No bio
        </p>
      )}

      {/* Contadores: followers / following */}
      <FollowStats
        username={profile.username}
        followerCount={profile.followerCount}
        followingCount={profile.followingCount}
      />
    </section>
  );
}

/** Cabecera esqueleto mientras el perfil carga. */
function ProfileHeaderSkeleton() {
  return (
    <section aria-hidden="true" className="flex flex-col gap-4 px-4 py-5 border-border border-b">
      <div className="flex justify-between items-start gap-4">
        <span className="bg-hover size-16 animate-pulse motion-reduce:animate-none shrink-0" />
        <span className="bg-hover mt-1 w-24 h-9 animate-pulse motion-reduce:animate-none" />
      </div>
      <div className="flex flex-col gap-2">
        <span className="bg-hover w-2/5 h-5 animate-pulse motion-reduce:animate-none" />
        <span className="bg-hover w-1/4 h-4 animate-pulse motion-reduce:animate-none" />
      </div>
      <span className="bg-hover w-3/5 h-4 animate-pulse motion-reduce:animate-none" />
    </section>
  );
}

/** Tweet-feed esqueleto usado en el Suspense. */
function TweetFeedSkeleton() {
  return (
    <div aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex gap-3 px-4 py-3 border-border border-b">
          <span className="bg-hover size-10 animate-pulse motion-reduce:animate-none shrink-0" />
          <div className="flex flex-col flex-1 gap-2 pt-1">
            <span className="bg-hover w-2/5 h-3 animate-pulse motion-reduce:animate-none" />
            <span className="bg-hover w-full h-3 animate-pulse motion-reduce:animate-none" />
            <span className="bg-hover w-3/5 h-3 animate-pulse motion-reduce:animate-none" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Sección de contenido dinámico: obtiene el perfil por SSR y muestra la cabecera.
 * Si el perfil no existe llama a `notFound()`.
 */
async function ProfileSection({ username }: { username: string }) {
  const api = await createServerApi();
  const { data, error, response } = await api.GET('/api/users/{username}', {
    params: { path: { username } },
  });

  if (error) {
    if (response.status === 404) notFound();
    // Otros errores (5xx, 401) caen en el error boundary del layout.
    throw error;
  }

  return (
    <>
      <ProfileHeader profile={data} />
      <ProfileTweetFeed username={data.username} />
    </>
  );
}

type ProfileParams = Promise<{ username: string }>;

/** `@username` del encabezado: lee los params dentro de su propio Suspense. */
async function ProfileTitle({ params }: { params: ProfileParams }) {
  const { username } = await params;
  return <>@{username}</>;
}

/** Lee los params y monta la sección del perfil (dentro del Suspense de la página). */
async function ProfileContent({ params }: { params: ProfileParams }) {
  const { username } = await params;
  return <ProfileSection username={username} />;
}

/**
 * Página de perfil público: cabecera SSR + lista de posts con scroll infinito.
 * Ruta: `/:username`
 *
 * La página es síncrona y pasa la promesa de `params` a componentes dentro de `<Suspense>`:
 * con cacheComponents, leer `params` (o cookies) fuera de un Suspense bloquea el prerender y
 * rompe `next build`. Así el shell (encabezado y esqueletos) se prerenderiza y el resto llega
 * en streaming.
 */
export default function ProfilePage({ params }: { params: ProfileParams }) {
  return (
    <>
      <header className="top-0 z-10 sticky flex justify-between items-center bg-background px-4 py-2 border-border border-b">
        <h1 className="font-bold font-stretch-expanded text-xl tracking-[-0.01em]">
          <Suspense fallback="Profile">
            <ProfileTitle params={params} />
          </Suspense>
        </h1>
      </header>

      <Suspense
        fallback={
          <>
            <ProfileHeaderSkeleton />
            <TweetFeedSkeleton />
          </>
        }
      >
        <ProfileContent params={params} />
      </Suspense>
    </>
  );
}
