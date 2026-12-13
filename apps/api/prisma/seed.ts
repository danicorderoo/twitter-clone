import { resolve } from 'node:path';
import { config } from 'dotenv';

// Mismo archivo de entorno de la raíz que usa prisma.config.ts; una DATABASE_URL ya definida
// en el entorno tiene prioridad. Se carga antes del seed (por eso el import es dinámico).
config({ path: resolve(import.meta.dirname, '../../../.env'), quiet: true });

await import('../src/scripts/seed.js');
