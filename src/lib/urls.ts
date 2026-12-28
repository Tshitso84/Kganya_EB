const rawBaseUrl = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
const rawApiBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

/**
 * Resolves a public/ asset path against Vite's configured base path
 * so images and icons work both at `/` and on GitHub Pages subpaths (`/<repo>/`).
 */
export function assetUrl(filePath: string): string {
  const clean = filePath.replace(/^\/+/, '');
  return `${rawBaseUrl}/${clean}`;
}

/**
 * Resolves `/api/*` requests against `VITE_API_BASE_URL` when a separate
 * backend is configured (for example, when hosting the frontend on GitHub Pages).
 */
export function apiUrl(input: string): string {
  if (!rawApiBase) return input;
  if (input.startsWith('http://') || input.startsWith('https://')) return input;
  const clean = input.startsWith('/') ? input : `/${input}`;
  return `${rawApiBase}${clean}`;
}
