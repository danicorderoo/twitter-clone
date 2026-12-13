'use client';

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

type Announce = (message: string) => void;

const AnnouncerContext = createContext<Announce>(() => {});

/**
 * Región viva única de la app (`role="status"`, `aria-live="polite"`): los lectores de pantalla
 * leen lo que se escribe acá sin mover el foco ni interrumpir. Es para confirmar acciones que
 * terminaron bien ("Your post was sent."); los errores siguen siendo alertas donde ocurren.
 */
export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const frame = useRef<number | null>(null);

  const announce = useCallback<Announce>((next) => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    // Se vacía y se escribe en el frame siguiente: así un mensaje igual al anterior también
    // cambia el texto de la región y el lector lo vuelve a leer.
    setMessage('');
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      setMessage(next);
    });
  }, []);

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  return (
    <AnnouncerContext.Provider value={announce}>
      {children}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-testid="live-announcer"
        className="sr-only"
      >
        {message}
      </div>
    </AnnouncerContext.Provider>
  );
}

/** Devuelve `announce(message)`. Fuera de `AnnouncerProvider` no hace nada. */
export function useAnnounce(): Announce {
  return useContext(AnnouncerContext);
}
