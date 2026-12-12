import { DynamoDBClient, TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import type { TransactWriteCommandInput } from '@aws-sdk/lib-dynamodb';
import { AppError } from './errors';

// data-model §8: las Lambdas escriben DynamoDB directamente (DM-03) e incluyen
// __typename, createdAt, updatedAt en cada item.
const ddb = new DynamoDBClient({});
export const docClient = DynamoDBDocumentClient.from(ddb, {
  marshallOptions: { removeUndefinedValues: true },
});

export function nowIso(): string {
  return new Date().toISOString();
}

export function baseItem(typename: string): Record<string, unknown> {
  const now = nowIso();
  return { __typename: typename, createdAt: now, updatedAt: now };
}

const MAX_RETRIES = 3;

// Transacción con ClientRequestToken (idempotencia, design §12). Reintenta
// hasta 3 veces ante conflicto transaccional; un ConditionalCheckFailed es
// un CONFLICT de negocio, no se reintenta.
export async function transactWrite(
  transactItems: NonNullable<TransactWriteCommandInput['TransactItems']>,
  options: { clientRequestToken: string },
): Promise<void> {
  let attempt = 0;
  for (;;) {
    try {
      await docClient.send(
        new TransactWriteCommand({
          TransactItems: transactItems,
          ClientRequestToken: options.clientRequestToken,
        }),
      );
      return;
    } catch (err) {
      if (err instanceof TransactionCanceledException) {
        const reasons = err.CancellationReasons ?? [];
        if (reasons.some((r) => r.Code === 'ConditionalCheckFailed')) {
          throw new AppError('CONFLICT');
        }
        attempt += 1;
        if (attempt >= MAX_RETRIES) throw err;
        continue;
      }
      throw err;
    }
  }
}

// Claves canónicas deterministas (data-model §4.14, design §12.1).
export function proposalLockKey(subA: string, subB: string, pubIds: string[]): string {
  const [a, b] = [subA, subB].sort();
  const pubs = [...pubIds].sort();
  return `PROPOSAL#${a}#${b}#${pubs.join('#')}`;
}

export function agreementId(proposalId: string): string {
  return `agr_${proposalId}`;
}

export function confirmationId(agreementId: string, participantId: string): string {
  return `${agreementId}#${participantId}`;
}

export function reviewId(agreementId: string, reviewerId: string): string {
  return `${agreementId}#${reviewerId}`;
}

export function notificationId(eventId: string, recipientId: string): string {
  return `${eventId}#${recipientId}`;
}
