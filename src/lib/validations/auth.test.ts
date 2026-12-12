import { describe, expect, it } from 'vitest';
import {
  codeSchema,
  emailSchema,
  passwordSchema,
  resetPasswordSchema,
  signUpSchema,
} from './auth';

describe('passwordSchema (OP-11)', () => {
  it('acepta una contraseña válida', () => {
    expect(passwordSchema.safeParse('ClaveSegura1').success).toBe(true);
    expect(passwordSchema.safeParse('Abcdefghi1').success).toBe(true);
  });
  it('rechaza menos de 10 caracteres', () => {
    expect(passwordSchema.safeParse('Abcdef12').success).toBe(false);
    expect(passwordSchema.safeParse('Abcdef123').success).toBe(false);
  });
  it('rechaza sin mayúscula', () => {
    expect(passwordSchema.safeParse('abcdefgh12').success).toBe(false);
  });
  it('rechaza sin minúscula', () => {
    expect(passwordSchema.safeParse('ABCDEFGH12').success).toBe(false);
  });
  it('rechaza sin número', () => {
    expect(passwordSchema.safeParse('Abcdefghij').success).toBe(false);
  });
  it('no exige símbolos', () => {
    expect(passwordSchema.safeParse('Abcdefgh12').success).toBe(true);
    expect(passwordSchema.safeParse('Abcdefg12!').success).toBe(true);
  });
});

describe('emailSchema', () => {
  it('acepta correos válidos', () => {
    expect(emailSchema.safeParse('a@b.cl').success).toBe(true);
  });
  it('rechaza correos inválidos', () => {
    expect(emailSchema.safeParse('no-es-correo').success).toBe(false);
    expect(emailSchema.safeParse('').success).toBe(false);
  });
});

describe('codeSchema', () => {
  it('acepta 6 dígitos', () => {
    expect(codeSchema.safeParse('123456').success).toBe(true);
  });
  it('rechaza otros formatos', () => {
    expect(codeSchema.safeParse('12345').success).toBe(false);
    expect(codeSchema.safeParse('1234567').success).toBe(false);
    expect(codeSchema.safeParse('abcdef').success).toBe(false);
  });
});

describe('signUpSchema', () => {
  it('rechaza confirmación distinta', () => {
    const r = signUpSchema.safeParse({
      email: 'a@b.cl',
      password: 'ClaveSegura1',
      confirmPassword: 'ClaveSegura2',
    });
    expect(r.success).toBe(false);
  });
  it('acepta confirmación igual', () => {
    const r = signUpSchema.safeParse({
      email: 'a@b.cl',
      password: 'ClaveSegura1',
      confirmPassword: 'ClaveSegura1',
    });
    expect(r.success).toBe(true);
  });
});

describe('resetPasswordSchema', () => {
  it('exige código de 6 dígitos y contraseña con política', () => {
    expect(
      resetPasswordSchema.safeParse({
        email: 'a@b.cl',
        code: '123456',
        password: 'ClaveSegura1',
        confirmPassword: 'ClaveSegura1',
      }).success,
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({
        email: 'a@b.cl',
        code: '12345',
        password: 'ClaveSegura1',
        confirmPassword: 'ClaveSegura1',
      }).success,
    ).toBe(false);
  });
});
