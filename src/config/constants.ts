/**
 * Configuración de entorno de APIs de Limenka 360
 */

export const ISPRODUCTION: string =
  process.env.NEXT_PUBLIC_IS_PRODUCTION ??
  (process.env.NODE_ENV === 'production' ? 'true' : 'false');

export const URL: string =
  ISPRODUCTION === 'true'
    ? 'https://serviceapi.limenka360.com/'
    : 'https://apidev.limenka360.com/';

export const URL_SPACE: string =
  ISPRODUCTION === 'true'
    ? 'https://limenka.sfo3.digitaloceanspaces.com/'
    : 'https://crm-desarrollo.sfo3.digitaloceanspaces.com/';

/**
 * Resuelve la URL pública de un archivo alojado en DigitalOcean Spaces.
 * Si ya incluye http/https la devuelve intacta; si es una ruta relativa antepone URL_SPACE.
 */
export function buildSpaceFileUrl(rawUrl?: string | null): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = URL_SPACE.replace(/\/+$/, '');
  const path = trimmed.replace(/^\/+/, '');
  return `${base}/${path}`;
}

export const API_CONFIG = {
  isProduction: ISPRODUCTION === 'true',
  baseUrl: URL,
  spaceUrl: URL_SPACE,
  timeout: 30000,
};

