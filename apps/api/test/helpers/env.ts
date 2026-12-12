import { resolve } from 'node:path';
import { config } from 'dotenv';

export const API_ROOT = resolve(import.meta.dirname, '../..');

/**
 * Carga el .env de la raíz (sin pisar variables ya definidas, como en CI) y hace que
 * DATABASE_URL apunte a la base de test, así la app de los tests nunca toca la de desarrollo.
 */
export function loadTestEnv(): string {
  config({ path: resolve(API_ROOT, '../../.env'), quiet: true });

  const testUrl = process.env['DATABASE_URL_TEST'];
  if (!testUrl) {
    throw new Error(
      'Falta DATABASE_URL_TEST: los tests de integración necesitan su propia base.',
    );
  }
  // resetDb() trunca todas las tablas: se exige una base cuyo nombre termine en _test.
  const dbName = new URL(testUrl).pathname.replace(/^\//, '');
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `DATABASE_URL_TEST apunta a "${dbName}"; el nombre de la base debe terminar en _test.`,
    );
  }

  process.env['DATABASE_URL'] = testUrl;
  return testUrl;
}
