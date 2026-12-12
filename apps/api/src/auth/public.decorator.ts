import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** El endpoint (o controller) se atiende sin sesión: `SessionGuard` lo deja pasar. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
