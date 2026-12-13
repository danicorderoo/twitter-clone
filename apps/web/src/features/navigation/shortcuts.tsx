'use client';

import type { Virtualizer } from '@tanstack/react-virtual';
import { useRouter } from 'next/navigation';
import {
  createContext,
  type ReactNode,
  type RefObject,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { DESKTOP_QUERY } from '@/lib/use-media-query';
import { ShortcutsDialog } from './ShortcutsDialog';

/** Lo que registra una lista de posts para que `j`/`k` la recorran. */
interface PostNavigator {
  move: (delta: 1 | -1) => void;
}

/**
 * Acciones que registran los componentes montados (la lista de posts visible, el diálogo de nuevo
 * post). El listener único las llama; así nadie levanta su estado para que lo use un atajo.
 */
interface Registry {
  navigator: () => PostNavigator | null;
  compose: () => (() => void) | null;
  /** Registra la acción y devuelve la función que la quita (si sigue siendo la registrada). */
  registerNavigator: (navigator: PostNavigator) => () => void;
  registerCompose: (open: () => void) => () => void;
}

function createRegistry(): Registry {
  let navigator: PostNavigator | null = null;
  let compose: (() => void) | null = null;
  return {
    navigator: () => navigator,
    compose: () => compose,
    registerNavigator: (next) => {
      navigator = next;
      return () => {
        if (navigator === next) navigator = null;
      };
    },
    registerCompose: (next) => {
      compose = next;
      return () => {
        if (compose === next) compose = null;
      };
    },
  };
}

const ShortcutsContext = createContext<Registry | null>(null);

/** Foco en un campo donde se escribe: ahí las letras son texto, no atajos. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.closest('input, textarea, select, [contenteditable="true"]') !== null
  );
}

/** Espera a que aparezca un elemento (p. ej. tras navegar) y lo enfoca; se rinde a los ~2 s. */
function focusWhenReady(selector: string, frames = 120) {
  const element = document.querySelector<HTMLElement>(selector);
  if (element) element.focus();
  else if (frames > 0) requestAnimationFrame(() => focusWhenReady(selector, frames - 1));
}

/**
 * Atajos de teclado de las pantallas con sesión (un solo listener de `keydown`):
 * `j`/`k` post siguiente/anterior, `l` like del post enfocado, `r` responderle, `n` nuevo post, `/` búsqueda y
 * `?` la ayuda. Se ignoran al escribir, con Ctrl/Meta/Alt o con un diálogo abierto, y solo se
 * cancela la acción del navegador en las teclas que se manejan.
 */
export function ShortcutsProvider({ children }: { children: ReactNode }) {
  const [registry] = useState(createRegistry);
  const router = useRouter();
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (document.querySelector('dialog[open]')) return;

      const actions: Record<string, () => void> = {
        j: () => registry.navigator()?.move(1),
        k: () => registry.navigator()?.move(-1),
        l: () => {
          const card = (document.activeElement as HTMLElement | null)?.closest('article');
          card?.querySelector<HTMLButtonElement>('[data-testid="like-button"]')?.click();
        },
        r: () => {
          const card = (document.activeElement as HTMLElement | null)?.closest('article');
          card?.querySelector<HTMLButtonElement>('[data-testid="reply-button"]')?.click();
        },
        n: () => registry.compose()?.(),
        '/': () => {
          const aside = document.querySelector<HTMLElement>('[data-testid="aside-search-input"]');
          if (aside && window.matchMedia?.(DESKTOP_QUERY).matches) aside.focus();
          else {
            router.push('/search');
            focusWhenReady('[data-testid="search-input"]');
          }
        },
        '?': () => setHelpOpen(true),
      };
      const action = actions[event.key];
      if (!action) return;
      event.preventDefault();
      action();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [registry, router]);

  return (
    <ShortcutsContext.Provider value={registry}>
      {children}
      <ShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </ShortcutsContext.Provider>
  );
}

/** Registra la acción que abre el compositor (`n`). Sin provider, no hace nada. */
export function useComposeShortcut(open: () => void) {
  const registry = useContext(ShortcutsContext);
  const latest = useRef(open);
  useLayoutEffect(() => {
    latest.current = open;
  });
  useEffect(() => {
    return registry?.registerCompose(() => latest.current());
  }, [registry]);
}

interface PostListOptions {
  virtualizer: Virtualizer<Window, Element>;
  listRef: RefObject<HTMLElement | null>;
  count: number;
}

/** Enfoca la tarjeta de la fila `index` cuando el virtualizador ya la montó. */
function focusRow(list: HTMLElement, index: number, frames = 10) {
  const card = list.querySelector<HTMLElement>(`[data-index="${index}"] article`);
  if (card) card.focus({ preventScroll: true });
  else if (frames > 0) requestAnimationFrame(() => focusRow(list, index, frames - 1));
}

function move({ virtualizer, listRef, count }: PostListOptions, delta: 1 | -1) {
  const list = listRef.current;
  if (!list || count === 0) return;
  const row = (document.activeElement as HTMLElement | null)?.closest('[data-index]');
  const current = row && list.contains(row) ? Number(row.getAttribute('data-index')) : null;
  // Sin post enfocado, se empieza por el primero que está a la vista.
  const firstVisible =
    virtualizer.getVirtualItems().find((item) => item.end > window.scrollY)?.index ?? 0;
  const target =
    current === null ? firstVisible : Math.min(count - 1, Math.max(0, current + delta));
  // Lo trae a la vista aunque no esté montado (lista virtualizada); acercarse al final ya pide
  // la página siguiente.
  virtualizer.scrollToIndex(target, { align: 'center' });
  focusRow(list, target);
}

/**
 * Registra una lista virtualizada de posts para `j`/`k`: la que esté montada (timeline o posts
 * del perfil) es la que se recorre.
 */
export function usePostNavigator(options: PostListOptions) {
  const registry = useContext(ShortcutsContext);
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });
  useEffect(() => {
    return registry?.registerNavigator({ move: (delta) => move(latest.current, delta) });
  }, [registry]);
}
