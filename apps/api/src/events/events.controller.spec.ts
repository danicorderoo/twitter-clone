import type { MessageEvent } from '@nestjs/common';
import { Subject } from 'rxjs';
import type { EventsService } from './events.service.js';
import { EventsController, HEARTBEAT_MS } from './events.controller.js';

describe('EventsController', () => {
  afterEach(() => vi.useRealTimers());

  it('mezcla los eventos del usuario con un latido cada 25 s', () => {
    vi.useFakeTimers();
    const own = new Subject<MessageEvent>();
    const events = { connect: vi.fn(() => own) } as unknown as EventsService;
    const received: MessageEvent[] = [];

    const subscription = new EventsController(events)
      .stream({ id: 'beto', username: 'beto' }, { setHeader: vi.fn() })
      .subscribe((event) => received.push(event));
    own.next({ type: 'post', data: { id: 'p1', authorId: 'ana' } });
    vi.advanceTimersByTime(HEARTBEAT_MS * 2);
    subscription.unsubscribe();

    expect(HEARTBEAT_MS).toBe(25_000);
    expect(events.connect).toHaveBeenCalledWith('beto');
    expect(received.map((event) => event.type)).toEqual([
      'post',
      'ping',
      'ping',
    ]);
  });

  it('pide a los proxies que no acumulen la respuesta', () => {
    const events = {
      connect: vi.fn(() => new Subject<MessageEvent>()),
    } as unknown as EventsService;
    const setHeader = vi.fn();

    new EventsController(events).stream(
      { id: 'beto', username: 'beto' },
      {
        setHeader,
      },
    );

    expect(setHeader).toHaveBeenCalledWith('X-Accel-Buffering', 'no');
  });
});
