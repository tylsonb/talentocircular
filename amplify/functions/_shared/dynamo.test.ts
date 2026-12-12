import { describe, expect, it, vi } from 'vitest';
import { TransactionCanceledException } from '@aws-sdk/client-dynamodb';

const send = vi.hoisted(() => vi.fn());

vi.mock('@aws-sdk/lib-dynamodb', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@aws-sdk/lib-dynamodb')>();
  return {
    ...mod,
    DynamoDBDocumentClient: {
      from: () => ({ send }),
    },
  };
});

import {
  agreementId,
  baseItem,
  confirmationId,
  notificationId,
  proposalLockKey,
  reviewId,
  transactWrite,
} from './dynamo';
import { AppError } from './errors';

describe('claves canónicas (§4.14)', () => {
  it('proposalLockKey es simétrica en los subs y ordena pubs', () => {
    const k1 = proposalLockKey('subA', 'subB', ['p2', 'p1']);
    const k2 = proposalLockKey('subB', 'subA', ['p1', 'p2']);
    expect(k1).toBe(k2);
    expect(k1).toBe('PROPOSAL#subA#subB#p1#p2');
  });
  it('agreementId/confirmationId/reviewId/notificationId', () => {
    expect(agreementId('prop1')).toBe('agr_prop1');
    expect(confirmationId('agr_1', 'subX')).toBe('agr_1#subX');
    expect(reviewId('agr_1', 'subX')).toBe('agr_1#subX');
    expect(notificationId('EV', 'subX')).toBe('EV#subX');
  });
});

describe('baseItem', () => {
  it('agrega __typename, createdAt y updatedAt (DM-03)', () => {
    const item = baseItem('Offers');
    expect(item.__typename).toBe('Offers');
    expect(item.createdAt).toBe(item.updatedAt);
    expect(new Date(item.createdAt as string).toString()).not.toBe(
      'Invalid Date',
    );
  });
});

describe('transactWrite', () => {
  // Nota: `send.mockReset()` dentro de beforeEach rompe mockRejectedValue
  // (quirk de vitest/tinyspy); se resetea dentro de cada test.
  const item = { Put: { TableName: 't', Item: {} } };
  const opts = { clientRequestToken: 'tok-1' };

  it('éxito a la primera', async () => {
    send.mockReset();
    send.mockResolvedValue({});
    await transactWrite([item], opts);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('reintenta conflicto transaccional hasta 3 veces', async () => {
    send.mockReset();
    send.mockRejectedValue(
      new TransactionCanceledException({
        message: 'conflict',
        $metadata: {},
      }),
    );
    await expect(transactWrite([item], opts)).rejects.toBeInstanceOf(
      TransactionCanceledException,
    );
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('ConditionalCheckFailed → CONFLICT sin reintentar', async () => {
    send.mockReset();
    send.mockRejectedValue(
      new TransactionCanceledException({
        message: 'cancelled',
        CancellationReasons: [{ Code: 'ConditionalCheckFailed' }],
        $metadata: {},
      }),
    );
    const promise = transactWrite([item], opts);
    await expect(promise).rejects.toBeInstanceOf(AppError);
    await expect(promise).rejects.toMatchObject({ name: 'CONFLICT' });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('otros errores no se reintentan', async () => {
    send.mockReset();
    send.mockRejectedValue(new Error('boom'));
    await expect(transactWrite([item], opts)).rejects.toThrow('boom');
    expect(send).toHaveBeenCalledTimes(1);
  });
});
