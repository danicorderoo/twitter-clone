import { loadTestEnv } from './helpers/env.js';

// Corre en cada archivo de test antes de importar la app: DATABASE_URL → base de test.
loadTestEnv();
