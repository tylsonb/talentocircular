import { describe, expect, it } from 'vitest';
import { AppError } from './errors';

describe('AppError', () => {
  it('name = código (AppSync lo usa como errorType)', () => {
    expect(new AppError('UNAUTHENTICATED').name).toBe('UNAUTHENTICATED');
    expect(new AppError('FORBIDDEN').name).toBe('FORBIDDEN');
    expect(new AppError('NOT_FOUND').name).toBe('NOT_FOUND');
    expect(new AppError('USER_SUSPENDED').name).toBe('USER_SUSPENDED');
    expect(new AppError('NOT_IMPLEMENTED').name).toBe('NOT_IMPLEMENTED');
    expect(new AppError('RATE_LIMITED').name).toBe('RATE_LIMITED');
    expect(new AppError('INVALID_STATE_TRANSITION').name).toBe(
      'INVALID_STATE_TRANSITION',
    );
  });
  it('guarda details (VALIDATION_ERROR/CONFLICT)', () => {
    const e = new AppError('VALIDATION_ERROR', { fieldErrors: { a: ['x'] } });
    expect(e.name).toBe('VALIDATION_ERROR');
    expect(e.details).toEqual({ fieldErrors: { a: ['x'] } });
    expect(e.message).toContain('VALIDATION_ERROR');
  });
});
