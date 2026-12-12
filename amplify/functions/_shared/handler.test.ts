import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const assertActiveUser = vi.hoisted(() => vi.fn());
vi.mock('./assert-active-user', () => ({ assertActiveUser }));

import { AppError } from './errors';
import { route, type Op } from './handler';

const run = vi.hoisted(() => vi.fn(() => ({ done: true })));

function makeOp(over: Partial<Op<unknown, unknown>> = {}): Op<unknown, unknown> {
  return {
    auth: 'user',
    schema: z.object({}).strict(),
    run,
    ...over,
  } as Op<unknown, unknown>;
}

function event(
  field = 'op',
  identity: Record<string, unknown> | null = { sub: 'sub-1' },
) {
  return {
    info: { fieldName: field },
    identity,
    arguments: {},
    request: { headers: {} },
  };
}

describe('route()', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    assertActiveUser.mockResolvedValue(undefined);
  });

  it('op desconocida → NOT_FOUND', async () => {
    await expect(route({})(event('nope'))).rejects.toMatchObject({
      name: 'NOT_FOUND',
    });
  });

  it('guest sin identidad ejecuta', async () => {
    const h = route({ g: makeOp({ auth: 'guest' }) });
    await expect(h(event('g', null))).resolves.toEqual({ done: true });
    expect(assertActiveUser).not.toHaveBeenCalled();
  });

  it('user sin sub → UNAUTHENTICATED', async () => {
    const h = route({ u: makeOp() });
    await expect(h(event('u', null))).rejects.toMatchObject({
      name: 'UNAUTHENTICATED',
    });
    await expect(h(event('u', { groups: ['USER'] }))).rejects.toMatchObject({
      name: 'UNAUTHENTICATED',
    });
  });

  it('user con sub → assertActiveUser y run', async () => {
    const h = route({ u: makeOp() });
    await expect(h(event('u'))).resolves.toEqual({ done: true });
    expect(assertActiveUser).toHaveBeenCalledWith('sub-1');
  });

  it('suspended propaga USER_SUSPENDED', async () => {
    assertActiveUser.mockRejectedValue(new AppError('USER_SUSPENDED'));
    const h = route({ u: makeOp() });
    await expect(h(event('u'))).rejects.toMatchObject({
      name: 'USER_SUSPENDED',
    });
  });

  it('perfil ausente propaga FORBIDDEN', async () => {
    assertActiveUser.mockRejectedValue(new AppError('FORBIDDEN'));
    const h = route({ u: makeOp() });
    await expect(h(event('u'))).rejects.toMatchObject({ name: 'FORBIDDEN' });
  });

  it('requireProfile:false omite assertActiveUser', async () => {
    const h = route({ u: makeOp({ requireProfile: false }) });
    await h(event('u'));
    expect(assertActiveUser).not.toHaveBeenCalled();
  });

  it('admin sin grupo ADMIN → FORBIDDEN', async () => {
    const h = route({ a: makeOp({ auth: 'admin' }) });
    await expect(
      h(event('a', { sub: 's', groups: ['USER'] })),
    ).rejects.toMatchObject({ name: 'FORBIDDEN' });
    expect(run).not.toHaveBeenCalled();
  });

  it('admin con grupo ADMIN ejecuta', async () => {
    const h = route({ a: makeOp({ auth: 'admin' }) });
    await expect(
      h(event('a', { sub: 's', groups: ['USER', 'ADMIN'] })),
    ).resolves.toEqual({ done: true });
  });

  it('zod inválido → VALIDATION_ERROR con detalles', async () => {
    const h = route({ u: makeOp() });
    const e = event('u');
    e.arguments = { extra: 1 };
    try {
      await h(e);
      expect.unreachable();
    } catch (err) {
      expect(err).toMatchObject({ name: 'VALIDATION_ERROR' });
      expect((err as AppError).details).toBeTruthy();
    }
  });

  it('la identidad nunca sale de arguments', async () => {
    const h = route({
      u: makeOp({ schema: z.object({ sub: z.string().optional() }) }),
    });
    const e = event('u');
    e.arguments = { sub: 'attacker' };
    await h(e);
    // ctx.sub viene de identity.sub; el 'attacker' solo llega como input.
    expect(run).toHaveBeenCalledWith(
      expect.objectContaining({
        sub: 'sub-1',
        input: { sub: 'attacker' },
      }),
    );
  });
});
