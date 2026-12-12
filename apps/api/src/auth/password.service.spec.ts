import { PasswordService } from './password.service.js';

describe('PasswordService', () => {
  const passwords = new PasswordService();

  it('guarda la contraseña como hash argon2id con sal aleatoria', async () => {
    const first = await passwords.hash('correct-horse-42');
    const second = await passwords.hash('correct-horse-42');

    expect(first).toMatch(/^\$argon2id\$/);
    expect(first).not.toContain('correct-horse-42');
    expect(first).not.toBe(second);
  });

  it('verifica la contraseña correcta y rechaza la incorrecta', async () => {
    const hash = await passwords.hash('correct-horse-42');

    await expect(passwords.verify(hash, 'correct-horse-42')).resolves.toBe(
      true,
    );
    await expect(passwords.verify(hash, 'Correct-horse-42')).resolves.toBe(
      false,
    );
  });

  it('sin hash (usuario inexistente) verifica igual contra un hash ficticio y devuelve false', async () => {
    const spy = vi.spyOn(
      passwords as unknown as { dummyHash: () => Promise<string> },
      'dummyHash',
    );

    await expect(passwords.verify(null, 'correct-horse-42')).resolves.toBe(
      false,
    );
    expect(spy).toHaveBeenCalledOnce();
  });

  it('devuelve false si el hash guardado está corrupto, sin lanzar', async () => {
    await expect(
      passwords.verify('no-es-un-hash', 'correct-horse-42'),
    ).resolves.toBe(false);
  });
});
