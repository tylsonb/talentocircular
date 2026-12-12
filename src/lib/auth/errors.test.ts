import { describe, expect, it } from 'vitest';
import { mapAuthError } from './errors';

function named(name: string) {
  return Object.assign(new Error('x'), { name });
}

describe('mapAuthError', () => {
  it('NotAuthorized y UserNotFound devuelven el mismo mensaje', () => {
    const a = mapAuthError(named('NotAuthorizedException'));
    const b = mapAuthError(named('UserNotFoundException'));
    expect(a).toBe('Correo o contraseña incorrectos.');
    expect(b).toBe(a);
  });
  it('mapea errores de código', () => {
    expect(mapAuthError(named('CodeMismatchException'))).toContain('código');
    expect(mapAuthError(named('ExpiredCodeException'))).toContain('expiró');
  });
  it('mapea contraseña inválida y límites', () => {
    expect(mapAuthError(named('InvalidPasswordException'))).toContain(
      '10 caracteres',
    );
    expect(mapAuthError(named('LimitExceededException'))).toContain(
      'Demasiados intentos',
    );
    expect(mapAuthError(named('TooManyRequestsException'))).toContain(
      'Demasiados intentos',
    );
  });
  it('devuelve mensaje genérico para lo desconocido', () => {
    expect(mapAuthError(named('OtraCosa'))).toBe(
      'Ocurrió un error. Inténtalo de nuevo.',
    );
    expect(mapAuthError(new Error('x'))).toBe(
      'Ocurrió un error. Inténtalo de nuevo.',
    );
    expect(mapAuthError(undefined)).toBe(
      'Ocurrió un error. Inténtalo de nuevo.',
    );
  });
});
