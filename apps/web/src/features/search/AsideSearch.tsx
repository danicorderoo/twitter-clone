'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { TextInput } from '@/components/atoms/TextInput';
import { useClientPathname } from '@/lib/client-pathname';

/**
 * Búsqueda de la columna derecha (desde `lg:`): lleva a `/search?q=…`. En la propia pantalla de
 * búsqueda no se muestra, para no tener dos campos iguales. Depende de la URL, así que aparece al
 * hidratar: mejor que aparezca en las demás pantallas a que desaparezca en /search.
 */
export function AsideSearch() {
  const { pathname, probe } = useClientPathname();
  return (
    <>
      {probe}
      {pathname !== null && pathname !== '/search' && <AsideSearchForm />}
    </>
  );
}

function AsideSearchForm() {
  const router = useRouter();
  const [query, setQuery] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const term = query.trim();
    if (term) router.push(`/search?q=${encodeURIComponent(term)}`);
  };

  return (
    <form role="search" aria-label="Search Pulse" onSubmit={submit} className="py-3">
      <TextInput
        data-testid="aside-search-input"
        type="search"
        placeholder="Search people"
        aria-label="Search people"
        autoComplete="off"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
    </form>
  );
}
