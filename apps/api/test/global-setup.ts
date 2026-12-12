import { execSync } from 'node:child_process';
import { API_ROOT, loadTestEnv } from './helpers/env.js';

/** Una vez por corrida: aplica las migraciones a la base de test (nunca `migrate reset`). */
export default function setup(): void {
  const testUrl = loadTestEnv();
  execSync('pnpm exec prisma migrate deploy', {
    cwd: API_ROOT,
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: 'inherit',
  });
}
