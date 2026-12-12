'use client';

import { useEffect, useRef } from 'react';

/** Cuántas celdas laten a la vez como máximo. */
const PULSES = 22;

function random(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Celdas de la grilla de construcción que se encienden y apagan al azar, cada una a su ritmo:
 * muchas voces latiendo por una misma idea. Va de fondo en un contenedor `relative` con
 * `.construction-grid`; las celdas caen dentro de los filetes de la grilla (`--cell`).
 * Decorativo (`aria-hidden`); con «reducir movimiento» no anima.
 */
export function PulseField() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const field = ref.current;
    if (!field || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const pulses = [...field.children] as HTMLElement[];

    // Lleva una celda a otra posición al azar de la grilla y le da un ritmo nuevo.
    const place = (pulse: HTMLElement) => {
      const cell = pulse.offsetWidth + 1;
      const cols = Math.max(1, Math.floor(field.clientWidth / cell));
      const rows = Math.max(1, Math.floor(field.clientHeight / cell));
      pulse.style.setProperty('--col', String(Math.floor(Math.random() * cols)));
      pulse.style.setProperty('--row', String(Math.floor(Math.random() * rows)));
      pulse.style.setProperty('--peak', random(0.14, 0.42).toFixed(2));
      pulse.style.animationDuration = `${random(1.6, 3.4).toFixed(2)}s`;
    };

    const onIteration = (event: AnimationEvent) => place(event.currentTarget as HTMLElement);
    pulses.forEach((pulse) => {
      place(pulse);
      pulse.style.animationDelay = `${random(0, 3).toFixed(2)}s`;
      pulse.addEventListener('animationiteration', onIteration);
      pulse.dataset.live = '';
    });
    return () =>
      pulses.forEach((pulse) => pulse.removeEventListener('animationiteration', onIteration));
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {Array.from({ length: PULSES }, (_, index) => (
        <span key={index} className="pulse-cell" />
      ))}
    </div>
  );
}
