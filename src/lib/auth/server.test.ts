import { describe, expect, it } from 'vitest';
import { hasRole, type ServerSession } from './server';

const base: ServerSession = { userId: 'u1', email: null, groups: ['USER'] };

describe('hasRole', () => {
  it('true si el grupo está presente', () => {
    expect(hasRole(base, 'USER')).toBe(true);
    expect(hasRole({ ...base, groups: ['USER', 'ADMIN'] }, 'ADMIN')).toBe(true);
  });
  it('false si falta el grupo o no hay sesión', () => {
    expect(hasRole(base, 'ADMIN')).toBe(false);
    expect(hasRole(null, 'USER')).toBe(false);
    expect(hasRole({ ...base, groups: [] }, 'USER')).toBe(false);
  });
});
