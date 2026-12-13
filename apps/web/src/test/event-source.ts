import { act } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * `EventSource` falso (jsdom no lo trae): registra las instancias abiertas y deja emitir eventos
 * como los manda `GET /api/events`.
 */
export class FakeEventSource {
  static instances: FakeEventSource[] = [];
  readonly listeners = new Map<string, Set<(event: MessageEvent) => void>>();
  closed = false;

  constructor(readonly url: string) {
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: (event: MessageEvent) => void) {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }

  removeEventListener(type: string, listener: (event: MessageEvent) => void) {
    this.listeners.get(type)?.delete(listener);
  }

  close() {
    this.closed = true;
  }

  /** Emite un evento con `data` serializado a JSON, dentro de `act`. */
  emit(type: string, data: unknown) {
    act(() => {
      const event = new MessageEvent(type, { data: JSON.stringify(data) });
      this.listeners.get(type)?.forEach((listener) => listener(event));
    });
  }

  /** La conexión abierta (la última creada y no cerrada). */
  static current(): FakeEventSource {
    const open = FakeEventSource.instances.filter((source) => !source.closed);
    const last = open.at(-1);
    if (!last) throw new Error('No hay ninguna conexión SSE abierta');
    return last;
  }
}

/** Reemplaza `EventSource` global por el falso; devolver la función en `afterEach` lo restaura. */
export function stubEventSource() {
  FakeEventSource.instances = [];
  vi.stubGlobal('EventSource', FakeEventSource);
}
