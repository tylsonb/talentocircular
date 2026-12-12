import type { ZodType } from 'zod';
import { assertActiveUser } from './assert-active-user';
import { AppError } from './errors';
import { logger, type Logger } from './logger';

export type AuthLevel = 'guest' | 'user' | 'admin';

export interface OpContext<Input> {
  sub: string | undefined;
  groups: string[];
  email: string | undefined;
  input: Input;
  log: Logger;
}

export interface Op<Input, Output> {
  auth: AuthLevel;
  // default true para auth 'user'|'admin': exige perfil Users ACTIVE.
  requireProfile?: boolean;
  schema: ZodType<Input>;
  run: (ctx: OpContext<Input>) => Promise<Output> | Output;
}

interface ResolverEvent {
  info?: { fieldName?: string };
  identity?: Record<string, unknown> | null;
  arguments?: Record<string, unknown>;
  request?: { headers?: Record<string, string> };
}

// design §10.1: la identidad se lee solo de event.identity (sub + groups),
// nunca de arguments.
export const route =
  (table: Record<string, Op<unknown, unknown>>) =>
  async (event: ResolverEvent): Promise<unknown> => {
    const fieldName =
      event.info?.fieldName ??
      (event as Record<string, unknown>).fieldName ??
      '';
    const log = logger.child({
      requestId: event.request?.headers?.['x-amzn-requestid'],
      field: fieldName,
    });

    const identity = event.identity ?? undefined;
    const sub =
      identity && typeof identity.sub === 'string' ? identity.sub : undefined;
    const groupsClaim = identity?.groups ?? identity?.['cognito:groups'];
    const groups = Array.isArray(groupsClaim)
      ? groupsClaim.filter((g): g is string => typeof g === 'string')
      : typeof groupsClaim === 'string'
        ? groupsClaim.split(/[\s,]+/).filter(Boolean)
        : [];
    const claims = identity?.claims as Record<string, unknown> | undefined;
    const emailClaim = identity?.email ?? claims?.email;
    const email = typeof emailClaim === 'string' ? emailClaim : undefined;

    const op = table[fieldName] as Op<unknown, unknown> | undefined;
    if (!op) throw new AppError('NOT_FOUND');

    if (op.auth === 'user' || op.auth === 'admin') {
      if (!sub) throw new AppError('UNAUTHENTICATED');
      if (op.requireProfile !== false) await assertActiveUser(sub);
    }
    if (op.auth === 'admin' && !groups.includes('ADMIN')) {
      throw new AppError('FORBIDDEN');
    }

    const input = op.schema.safeParse(event.arguments ?? {});
    if (!input.success) {
      throw new AppError('VALIDATION_ERROR', input.error.flatten());
    }

    const result = await op.run({ sub, groups, email, input: input.data, log });
    log.info('ok');
    return result;
  };
