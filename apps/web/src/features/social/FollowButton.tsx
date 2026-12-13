'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { useCurrentUser } from '@/features/auth/useCurrentUser';
import { useFollow } from './useFollow';

export const FOLLOW_ERROR = "Couldn't save your follow. Try again.";

export interface FollowButtonProps {
  username: string;
  /** Estado actual de la relación, según los datos que ya tiene la pantalla. */
  following: boolean;
  /** `followerCount` actual de la cuenta, si la pantalla lo conoce. */
  followerCount?: number;
}

/** Botón "Follow" / "Following" con actualización optimista; no aparece en el perfil propio. */
export function FollowButton({ username, following, followerCount }: FollowButtonProps) {
  const { data: me } = useCurrentUser();
  const follow = useFollow({ username, following, followerCount });
  // Evita mandar dos pedidos si llegan dos clics antes de que React deshabilite el botón.
  const inFlight = useRef(false);
  // Estado que mostraban los props al hacer clic. La respuesta de la API vale solo mientras los
  // props sigan así (p. ej. la cabecera del perfil, con props del servidor); si llegan datos más
  // nuevos, mandan los props.
  const [clickedFrom, setClickedFrom] = useState<boolean | null>(null);
  if (clickedFrom !== null && clickedFrom !== following) setClickedFrom(null);

  // En el propio perfil no hay nada que seguir.
  if (me && me.username.toLowerCase() === username.toLowerCase()) return null;

  // Estado mostrado: el destino mientras la mutación vuela, el confirmado después, el inicial si no.
  const pending = follow.isPending && typeof follow.variables === 'boolean';
  const target = pending ? (follow.variables as boolean) : undefined;
  const confirmed = pending || clickedFrom === null ? undefined : follow.data?.following;
  const shown = target ?? confirmed ?? following;

  return (
    <div className="flex flex-col items-stretch gap-2">
      <Button
        data-testid="follow-button"
        aria-pressed={shown}
        variant={shown ? 'outline' : 'primary'}
        disabled={follow.isPending}
        onClick={() => {
          if (inFlight.current) return;
          inFlight.current = true;
          setClickedFrom(following);
          follow.reset();
          follow.mutate(!shown, {
            onSettled: () => {
              inFlight.current = false;
            },
          });
        }}
      >
        {shown ? 'Following' : 'Follow'}
      </Button>
      {follow.isError && <InlineAlert>{FOLLOW_ERROR}</InlineAlert>}
    </div>
  );
}
