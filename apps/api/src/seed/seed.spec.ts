import { toUsername } from './seed.js';

describe('toUsername', () => {
  it('quita acentos y símbolos y une nombre y apellido con guion bajo', () => {
    expect(toUsername('José', "O'Connor-Díaz", new Set())).toBe(
      'jose_oconnordia',
    );
  });

  it('nunca supera los 15 caracteres', () => {
    expect(toUsername('Maximiliano', 'Fernández', new Set())).toHaveLength(15);
  });

  it('si el nombre ya está tomado agrega un número sin pasarse del largo', () => {
    const taken = new Set<string>();

    const first = toUsername('Maximiliano', 'Fernández', taken);
    const second = toUsername('Maximiliano', 'Fernández', taken);
    const third = toUsername('Maximiliano', 'Fernández', taken);

    expect(first).toBe('maximiliano_fer');
    expect(second).toBe('maximiliano_fe2');
    expect(third).toBe('maximiliano_fe3');
    expect(taken).toEqual(new Set([first, second, third]));
  });
});
