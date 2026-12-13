import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { avatarHue, initials } from '@/lib/format';
import { Avatar } from './Avatar';

/**
 * Tests unitarios del Avatar placeholder (determinismo).
 * Requisito 3.1: mismo id → mismas iniciales y mismo color en todas las pantallas.
 */

describe('initials()', () => {
  it('devuelve la primera grafema en mayúscula de cada una de las dos primeras palabras', () => {
    expect(initials('Ana García')).toBe('AG');
    expect(initials('John Doe')).toBe('JD');
  });

  it('toma solo las dos primeras palabras aunque haya más', () => {
    expect(initials('María de los Ángeles')).toBe('MD');
  });

  it('con una sola palabra devuelve su primera letra', () => {
    expect(initials('Pulse')).toBe('P');
  });

  it('con espacios extra funciona igual', () => {
    expect(initials('  Ana  García  ')).toBe('AG');
  });

  it('con cadena vacía devuelve "?"', () => {
    expect(initials('')).toBe('?');
  });

  it('es determinista: múltiples llamadas con el mismo nombre dan el mismo resultado', () => {
    const name = 'Rosa Martínez';
    const first = initials(name);
    for (let i = 0; i < 20; i++) {
      expect(initials(name)).toBe(first);
    }
  });
});

describe('avatarHue()', () => {
  it('devuelve un número entre 0 y 359 inclusive', () => {
    const hue = avatarHue('550e8400-e29b-41d4-a716-446655440000');
    expect(hue).toBeGreaterThanOrEqual(0);
    expect(hue).toBeLessThan(360);
  });

  it('es determinista: el mismo id produce siempre el mismo tono', () => {
    const id = '550e8400-e29b-41d4-a716-446655440000';
    const first = avatarHue(id);
    for (let i = 0; i < 20; i++) {
      expect(avatarHue(id)).toBe(first);
    }
  });

  it('ids distintos producen tonos que pueden diferir (ninguna colisión trivial)', () => {
    const hueA = avatarHue('aaaa-0000');
    const hueB = avatarHue('bbbb-1111');
    // No es una garantía de unicidad, pero con estos valores concretos deben diferir.
    expect(hueA).not.toBe(hueB);
  });

  it('no depende de Math.random: resultado estable entre llamadas', () => {
    const id = 'user-123';
    const results = Array.from({ length: 50 }, () => avatarHue(id));
    const unique = new Set(results);
    expect(unique.size).toBe(1);
  });
});

describe('<Avatar />', () => {
  const id = '550e8400-e29b-41d4-a716-446655440000';
  const name = 'Ana García';

  it('muestra las iniciales correctas', () => {
    render(<Avatar id={id} name={name} />);
    expect(screen.getByText('AG')).toBeInTheDocument();
  });

  it('aplica el mismo CSS custom property en renders sucesivos (determinismo de color)', () => {
    const { container: c1 } = render(<Avatar id={id} name={name} />);
    const { container: c2 } = render(<Avatar id={id} name={name} />);
    const hue1 = (c1.firstElementChild as HTMLElement).style.getPropertyValue('--avatar-hue');
    const hue2 = (c2.firstElementChild as HTMLElement).style.getPropertyValue('--avatar-hue');
    expect(hue1).toBe(hue2);
    expect(hue1).not.toBe('');
  });

  it('tamaño sm aplica clase size-8', () => {
    const { container } = render(<Avatar id={id} name={name} size="sm" />);
    expect(container.firstElementChild).toHaveClass('size-8');
  });

  it('tamaño md (default) aplica clase size-10', () => {
    const { container } = render(<Avatar id={id} name={name} />);
    expect(container.firstElementChild).toHaveClass('size-10');
  });

  it('tamaño lg aplica clase size-16', () => {
    const { container } = render(<Avatar id={id} name={name} size="lg" />);
    expect(container.firstElementChild).toHaveClass('size-16');
  });

  it('mismo id → mismo --avatar-hue independientemente del componente renderizado', () => {
    const { container: c1 } = render(<Avatar id={id} name="Ana García" size="sm" />);
    const { container: c2 } = render(<Avatar id={id} name="Ana García" size="lg" />);
    const hue1 = (c1.firstElementChild as HTMLElement).style.getPropertyValue('--avatar-hue');
    const hue2 = (c2.firstElementChild as HTMLElement).style.getPropertyValue('--avatar-hue');
    expect(hue1).toBe(hue2);
  });
});

describe('<Avatar /> con foto subida', () => {
  const id = '550e8400-e29b-41d4-a716-446655440000';
  const avatarUrl = '/api/media/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png';

  it('muestra la foto en lugar de las iniciales, con el mismo tamaño', () => {
    const { container } = render(
      <Avatar id={id} name="Ana García" size="lg" avatarUrl={avatarUrl} />,
    );
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('src', avatarUrl);
    expect(screen.queryByText('AG')).not.toBeInTheDocument();
    expect(container.firstElementChild).toHaveClass('size-16');
  });

  it('es decorativa: alt vacío y fuera del árbol accesible (el nombre ya está al lado)', () => {
    const { container } = render(<Avatar id={id} name="Ana García" avatarUrl={avatarUrl} />);
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('con avatarUrl null vuelve al placeholder con iniciales', () => {
    const { container } = render(<Avatar id={id} name="Ana García" avatarUrl={null} />);
    expect(screen.getByText('AG')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });
});
