import { resolve } from 'node:path';
import { z } from 'zod';

const postgresUrl = z.url({
  protocol: /^postgres(ql)?$/,
  error: 'debe ser una URL postgresql://',
});

const booleanText = z
  .enum(['true', 'false'], { error: 'debe ser true o false' })
  .transform((value) => value === 'true');

/** Variables de entorno de la API. Toda variable nueva va también a `.env.example`. */
export const envSchema = z.object({
  DATABASE_URL: postgresUrl,
  DATABASE_URL_TEST: postgresUrl.optional(),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  /**
   * Interfaz donde escucha la API. Sin valor, todas (desarrollo y docker compose). En el contenedor
   * de Render, `127.0.0.1`: solo Next le habla y el único puerto expuesto es el de la web.
   */
  API_HOST: z.string().min(1, 'no puede estar vacía').optional(),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(7),
  COOKIE_SECURE: booleanText.default(false),
  UPLOADS_DIR: z.string().min(1).default('./uploads'),
  /**
   * Dónde se guardan las imágenes: `disk` (carpeta `UPLOADS_DIR`) o `db` (tabla `stored_files`,
   * para hosts sin disco persistente como el plan gratuito de Render).
   */
  STORAGE_DRIVER: z
    .enum(['disk', 'db'], { error: 'debe ser disk o db' })
    .default('disk'),
  /**
   * Desde dónde se confía en `X-Forwarded-For` para saber la IP real del cliente (rate limit por
   * IP): valor de `trust proxy` de Express. `loopback` = Next en la misma máquina (desarrollo);
   * en Docker, Next llega desde la red interna del compose.
   */
  TRUST_PROXY: z.string().min(1).default('loopback'),
});

export type Env = z.infer<typeof envSchema>;

/** Valida el entorno al arrancar; el error nombra cada variable faltante o inválida. */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const detail = result.error.issues
      .map((issue) => {
        const name = issue.path.join('.');
        const reason =
          config[name] === undefined ? 'falta (es requerida)' : issue.message;
        return `${name}: ${reason}`;
      })
      .join('; ');
    throw new Error(
      `Configuración inválida (revisá el .env de la raíz): ${detail}`,
    );
  }
  return result.data;
}

/**
 * El `.env` vive en la raíz del monorepo. pnpm corre la API con cwd en `apps/api`;
 * también se contempla arrancarla desde la raíz. Las variables ya definidas en el
 * entorno (CI) tienen prioridad sobre el archivo.
 */
export const envFilePaths = [
  resolve(process.cwd(), '../../.env'),
  resolve(process.cwd(), '.env'),
];
