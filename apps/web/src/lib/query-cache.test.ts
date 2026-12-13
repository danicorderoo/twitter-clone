import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { cancelPatchableQueries } from './query-cache';

/** Deja una query con un fetch en curso que nunca termina solo, y devuelve si fue cancelada. */
function inFlight(queryClient: QueryClient, queryKey: string[], data?: string) {
  if (data !== undefined) queryClient.setQueryData(queryKey, data);
  let cancelled = false;
  void queryClient
    .fetchQuery({
      queryKey,
      queryFn: ({ signal }) =>
        new Promise<string>((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            cancelled = true;
            reject(new Error('abort'));
          });
        }),
      staleTime: 0,
    })
    .catch(() => undefined);
  return () => cancelled;
}

describe('cancelPatchableQueries', () => {
  it('cancela solo las queries con datos bajo las raíces dadas', async () => {
    const queryClient = new QueryClient();
    const timelineRefetch = inFlight(queryClient, ['timeline'], 'page 1');
    const profileRefetch = inFlight(queryClient, ['profile', 'beto', 'tweets'], 'posts');
    const firstLoad = inFlight(queryClient, ['profile', 'carla']);
    const unrelated = inFlight(queryClient, ['search', 'ana'], 'results');

    await cancelPatchableQueries(queryClient, [['timeline'], ['profile']]);

    expect(timelineRefetch()).toBe(true);
    expect(profileRefetch()).toBe(true);
    // Una primera carga no se cancela: quedaría "pendiente" sin fetch, colgada.
    expect(firstLoad()).toBe(false);
    // Fuera de las raíces no se toca nada.
    expect(unrelated()).toBe(false);
    // La cancelación conserva los datos que ya había.
    expect(queryClient.getQueryData(['timeline'])).toBe('page 1');
  });
});
