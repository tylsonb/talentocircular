// §15.4: el parámetro `next` solo acepta rutas internas relativas
// (defensa contra open redirect).
const INVALID_PATH_CHARS = /[\\]|[\u0000-\u001F\u007F]/;

export function safeRedirectPath(
  next: string | null | undefined,
  fallback = '/dashboard',
): string {
  if (typeof next !== 'string' || next.length === 0) return fallback;
  if (!next.startsWith('/') || next.startsWith('//')) return fallback;
  if (INVALID_PATH_CHARS.test(next)) return fallback;
  const url = new URL(next, 'http://internal.invalid');
  if (url.origin !== 'http://internal.invalid') return fallback;
  return url.pathname + url.search + url.hash;
}
