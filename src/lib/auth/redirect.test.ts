import { describe, expect, it } from 'vitest';
import { safeRedirectPath } from './redirect';

const FALLBACK = '/dashboard';

describe('safeRedirectPath — open redirect', () => {
  it.each([
    'https://evil.com',
    'http://evil.com/x',
    '//evil.com',
    '///evil.com',
    '/\\evil.com',
    '/\t/evil.com',
    'javascript:alert(1)',
    '',
    null,
    undefined,
    42 as unknown as string,
  ])('rechaza %j y usa el fallback', (input) => {
    expect(safeRedirectPath(input as string | null | undefined)).toBe(FALLBACK);
  });

  it('usa fallback personalizado', () => {
    expect(safeRedirectPath('//evil.com', '/inicio')).toBe('/inicio');
  });

  it('acepta rutas internas con query y hash', () => {
    expect(safeRedirectPath('/dashboard?x=1#a')).toBe('/dashboard?x=1#a');
    expect(safeRedirectPath('/mis-ofertas/nueva')).toBe('/mis-ofertas/nueva');
    expect(safeRedirectPath('/')).toBe('/');
  });
});
