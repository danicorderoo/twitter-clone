'use client';

import { useSearchParams } from 'next/navigation';
import { useDeferredValue, useState } from 'react';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { TextInput } from '@/components/atoms/TextInput';
import { UserRow } from '@/components/molecules/UserRow';
import { FollowButton } from '@/features/social/FollowButton';
import { TrendingPosts } from '@/features/tweets/TrendingPosts';
import { useSearch } from './useSearch';

/** Esqueleto de fila mientras carga la búsqueda. */
function UserRowSkeleton() {
  return (
    <div aria-hidden="true" className="flex items-center gap-3 px-4 py-3 border-border border-b">
      <span className="bg-hover size-10 animate-pulse motion-reduce:animate-none shrink-0" />
      <div className="flex flex-col flex-1 gap-2">
        <span className="bg-hover w-1/3 h-3 animate-pulse motion-reduce:animate-none" />
        <span className="bg-hover w-2/5 h-3 animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/**
 * Pantalla de búsqueda de usuarios.
 * El input aplica debounce de 300 ms con `useDeferredValue`; mientras la request vuela
 * la lista muestra esqueletos; cuando no hay resultados muestra un estado vacío con texto en inglés.
 */
export function SearchPage() {
  // La búsqueda de la columna derecha llega con `?q=`.
  const initialQuery = useSearchParams().get('q') ?? '';
  const [inputValue, setInputValue] = useState(initialQuery);
  // `useDeferredValue` difiere la actualización del término de búsqueda hasta que React tenga
  // tiempo libre, lo que actúa como debounce orgánico en transiciones urgentes vs. diferidas.
  const deferredQuery = useDeferredValue(inputValue);

  const { users, isPending, isError } = useSearch(deferredQuery);
  const hasQuery = deferredQuery.trim().length > 0;
  // La lista está "obsoleta" cuando el input ya cambió pero la query diferida aún no.
  const isStale = inputValue !== deferredQuery;

  return (
    <div className="flex flex-col">
      {/* Campo de búsqueda */}
      <div className="px-4 py-3 border-border border-b">
        <TextInput
          data-testid="search-input"
          type="search"
          placeholder="Search people"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          aria-label="Search people"
          autoComplete="off"
        />
      </div>

      {/* Sin consulta todavía: los posts virales (en mobile es el único lugar donde están). */}
      {!hasQuery && (
        <>
          <p className="px-4 pt-6 pb-2 text-muted text-base">
            Search for people by name or username.
          </p>
          <TrendingPosts variant="page" />
        </>
      )}

      {/* Estado: cargando */}
      {hasQuery && (isPending || isStale) && (
        <div
          data-testid="search-loading"
          aria-busy="true"
          aria-label="Searching…"
          aria-live="polite"
        >
          {Array.from({ length: 4 }, (_, i) => (
            <UserRowSkeleton key={i} />
          ))}
        </div>
      )}

      {/* Estado: error */}
      {hasQuery && isError && !isPending && !isStale && (
        <div className="px-4 py-6">
          <InlineAlert data-testid="search-error">
            Something went wrong. Try searching again.
          </InlineAlert>
        </div>
      )}

      {/* Estado: vacío */}
      {hasQuery && !isPending && !isStale && !isError && users.length === 0 && (
        <section data-testid="search-empty" className="flex flex-col items-start gap-3 px-4 py-10">
          <h2 className="font-bold font-stretch-expanded text-xl tracking-[-0.01em]">
            No results for &ldquo;{deferredQuery}&rdquo;
          </h2>
          <p className="max-w-[44ch] text-muted text-base">Try a different name or username.</p>
        </section>
      )}

      {/* Resultados */}
      {hasQuery && !isPending && !isStale && !isError && users.length > 0 && (
        <ul aria-label="Search results">
          {users.map((user) => (
            <li key={user.id} data-testid="search-result">
              <UserRow user={user}>
                <FollowButton username={user.username} following={user.followedByMe} />
              </UserRow>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
