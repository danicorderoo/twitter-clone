import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';

/** Hash de contraseñas con argon2id (el algoritmo por defecto de `@node-rs/argon2`). */
@Injectable()
export class PasswordService {
  private dummy: Promise<string> | undefined;

  hash(password: string): Promise<string> {
    return hash(password);
  }

  /**
   * Con `storedHash = null` (el email no existe) verifica igual contra un hash ficticio,
   * para que el tiempo de respuesta no revele si la cuenta existe. Nunca lanza.
   */
  async verify(storedHash: string | null, password: string): Promise<boolean> {
    try {
      if (storedHash === null) {
        await verify(await this.dummyHash(), password);
        return false;
      }
      return await verify(storedHash, password);
    } catch {
      return false;
    }
  }

  private dummyHash(): Promise<string> {
    this.dummy ??= hash('pulse-dummy-password-for-timing');
    return this.dummy;
  }
}
