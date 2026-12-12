import { z } from 'zod';
import {
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  baseItem,
  confirmationId,
  docClient,
  nowIso,
} from '../_shared/dynamo';
import { env } from '../_shared/env';
import { AppError } from '../_shared/errors';
import { route } from '../_shared/handler';

type Item = Record<string, unknown>;

const get = async (table: string, key: Record<string, unknown>) =>
  ((await docClient.send(new GetCommand({ TableName: table, Key: key })))
    .Item ?? undefined) as Item | undefined;

const gsiStatusUpdated = (status: string, updatedAt: string) =>
  `${status}#${updatedAt}`;

async function getAgreement(id: string, sub: string): Promise<Item> {
  const a = await get(env.agreementsTable(), { id });
  if (!a) throw new AppError('NOT_FOUND');
  if (!(a.participantIds as string[]).includes(sub)) {
    throw new AppError('FORBIDDEN');
  }
  return a;
}

const counterpartOf = (a: Item, sub: string) =>
  a.participantAId === sub ? (a.participantBId as string) : (a.participantAId as string);

async function toAgreementView(a: Item, sub: string): Promise<Item> {
  const counterpartId = counterpartOf(a, sub);
  const [counterpart, proposal] = await Promise.all([
    get(env.usersTable(), { id: counterpartId }),
    a.proposalId
      ? get(env.proposalsTable(), { id: a.proposalId as string })
      : undefined,
  ]);
  const pubs = await Promise.all(
    [
      [env.offersTable(), proposal?.senderOfferId],
      [env.offersTable(), proposal?.receiverOfferId],
      [env.needsTable(), proposal?.requestedNeedId],
    ]
      .filter(([, id]) => typeof id === 'string')
      .map(([t, id]) => get(t as string, { id: id as string })),
  );
  const [sOffer, rOffer, need] = pubs;
  const confirmations = await docClient.send(
    new QueryCommand({
      TableName: env.confirmationsTable(),
      IndexName: 'byAgreement',
      KeyConditionExpression: 'agreementId = :a',
      ExpressionAttributeValues: { ':a': a.id },
    }),
  );
  return {
    id: a.id,
    proposalId: a.proposalId,
    status: a.status,
    termsSnapshot: a.termsSnapshot,
    acceptedAt: a.acceptedAt,
    startedAt: a.startedAt ?? null,
    completedAt: a.completedAt ?? null,
    participantAId: a.participantAId,
    participantBId: a.participantBId,
    confirmedByA: a.confirmedByA,
    confirmedByB: a.confirmedByB,
    iAmA: a.participantAId === sub,
    counterpartId,
    counterpartDisplayName: (counterpart?.displayName as string) ?? null,
    counterpartCity: (counterpart?.city as string) ?? null,
    senderOfferTitle: (sOffer?.title as string) ?? null,
    receiverOfferTitle: (rOffer?.title as string) ?? null,
    requestedNeedTitle: (need?.title as string) ?? null,
    confirmations: ((confirmations.Items ?? []) as Item[]).map((c) => ({
      participantId: c.participantId,
      notes: c.notes ?? null,
      confirmedAt: c.confirmedAt,
    })),
    updatedAt: a.updatedAt,
  };
}

export const handler = route({
  startAgreement: {
    auth: 'user',
    schema: z.object({ id: z.string() }).strict(),
    run: async ({ sub, input }) => {
      const a = await getAgreement(input.id, sub!);
      if (a.status !== 'ACCEPTED') throw new AppError('INVALID_STATE_TRANSITION');
      const now = nowIso();
      await updateAgreement(a, {
        UpdateExpression:
          'SET #s = :s, startedAt = :st, gsiStatusUpdated = :g, updatedAt = :u, version = version + :one',
        ExpressionAttributeValues: {
          ':s': 'IN_PROGRESS',
          ':st': now,
          ':g': gsiStatusUpdated('IN_PROGRESS', now),
          ':u': now,
          ':v': a.version,
          ':one': 1,
          ':p': 'ACCEPTED',
        },
      });
      return toAgreementView({ ...a, status: 'IN_PROGRESS', startedAt: now }, sub!);
    },
  },

  confirmCommitment: {
    auth: 'user',
    schema: z.object({ id: z.string(), notes: z.string().max(500).nullish() }).strict(),
    run: async ({ sub, input }) => {
      const a = await getAgreement(input.id, sub!);
      if (a.status !== 'IN_PROGRESS' && a.status !== 'ACCEPTED') {
        throw new AppError('INVALID_STATE_TRANSITION');
      }
      const iamA = a.participantAId === sub;
      const alreadyMine = iamA ? a.confirmedByA : a.confirmedByB;
      if (alreadyMine) return toAgreementView(a, sub!); // idempotente
      const now = nowIso();
      // Registra mi confirmación (idempotente por clave canónica).
      try {
        await docClient.send(
          new PutCommand({
            TableName: env.confirmationsTable(),
            Item: {
              ...baseItem('ExchangeConfirmations'),
              id: confirmationId(input.id, sub!),
              agreementId: input.id,
              participantId: sub,
              confirmationType: 'COMMITMENT_FULFILLED',
              notes: input.notes ?? undefined,
              participantIds: a.participantIds,
              confirmedAt: now,
            },
            ConditionExpression: 'attribute_not_exists(id)',
          }),
        );
      } catch (err) {
        if ((err as { name?: string }).name === 'ConditionalCheckFailedException') {
          return toAgreementView(a, sub!);
        }
        throw err;
      }
      const flag = iamA ? 'confirmedByA' : 'confirmedByB';
      const bothDone = iamA ? a.confirmedByB === true : a.confirmedByA === true;
      if (bothDone) {
        // Segunda confirmación → COMPLETED + contadores en ambos usuarios.
        const other = counterpartOf(a, sub!);
        await docClient
          .send(
            new TransactWriteCommand({
              TransactItems: [
                {
                  Update: {
                    TableName: env.agreementsTable(),
                    Key: { id: a.id },
                    UpdateExpression: `SET #s = :s, ${flag} = :t, completedAt = :c, gsiStatusUpdated = :g, updatedAt = :u, version = version + :one`,
                    ConditionExpression: 'version = :v',
                    ExpressionAttributeNames: { '#s': 'status' },
                    ExpressionAttributeValues: {
                      ':s': 'COMPLETED',
                      ':t': true,
                      ':c': now,
                      ':g': gsiStatusUpdated('COMPLETED', now),
                      ':u': now,
                      ':v': a.version,
                      ':one': 1,
                    },
                  },
                },
                {
                  Update: {
                    TableName: env.usersTable(),
                    Key: { id: sub },
                    UpdateExpression: 'ADD completedExchanges :one SET updatedAt = :u',
                    ExpressionAttributeValues: { ':one': 1, ':u': now },
                  },
                },
                {
                  Update: {
                    TableName: env.usersTable(),
                    Key: { id: other },
                    UpdateExpression: 'ADD completedExchanges :one SET updatedAt = :u',
                    ExpressionAttributeValues: { ':one': 1, ':u': now },
                  },
                },
              ],
            }),
          )
          .catch((err) => {
            if ((err as { name?: string }).name === 'TransactionCanceledException') {
              throw new AppError('CONFLICT');
            }
            throw err;
          });
        return toAgreementView(
          { ...a, status: 'COMPLETED', completedAt: now, [flag]: true },
          sub!,
        );
      }
      await updateAgreement(a, {
        UpdateExpression: `SET ${flag} = :t, updatedAt = :u, version = version + :one`,
        ExpressionAttributeValues: { ':t': true, ':u': now, ':v': a.version, ':one': 1 },
        conditionOnStatus: false,
      });
      return toAgreementView({ ...a, [flag]: true }, sub!);
    },
  },

  listMyAgreements: {
    auth: 'user',
    schema: z.object({}).strict(),
    run: async ({ sub }) => {
      const query = (index: string, key: string) =>
        docClient.send(
          new QueryCommand({
            TableName: env.agreementsTable(),
            IndexName: index,
            KeyConditionExpression: `${key} = :s`,
            ExpressionAttributeValues: { ':s': sub },
            ScanIndexForward: false,
          }),
        );
      const [a, b] = await Promise.all([
        query('byParticipantA', 'participantAId'),
        query('byParticipantB', 'participantBId'),
      ]);
      const all = [...(a.Items ?? []), ...(b.Items ?? [])] as Item[];
      const unique = [...new Map(all.map((x) => [x.id as string, x])).values()];
      unique.sort((x, y) =>
        String(y.gsiStatusUpdated).localeCompare(String(x.gsiStatusUpdated)),
      );
      return Promise.all(
        unique.map(async (x) => ({
          id: x.id,
          proposalId: x.proposalId,
          status: x.status,
          acceptedAt: x.acceptedAt,
          startedAt: x.startedAt ?? null,
          completedAt: x.completedAt ?? null,
          counterpartId: counterpartOf(x, sub!),
          counterpartDisplayName:
            ((await get(env.usersTable(), { id: counterpartOf(x, sub!) }))
              ?.displayName as string) ?? null,
          termsSnapshot: x.termsSnapshot,
        })),
      );
    },
  },

  getAgreementDetail: {
    auth: 'user',
    schema: z.object({ id: z.string() }).strict(),
    run: async ({ sub, input }) => {
      const a = await getAgreement(input.id, sub!);
      return toAgreementView(a, sub!);
    },
  },
});

async function updateAgreement(
  a: Item,
  opts: {
    UpdateExpression: string;
    ExpressionAttributeValues: Record<string, unknown>;
    conditionOnStatus?: boolean;
  },
) {
  const values = { ...opts.ExpressionAttributeValues };
  const ConditionExpression =
    opts.conditionOnStatus === false ? 'version = :v' : 'version = :v AND #s = :p';
  await docClient
    .send(
      new UpdateCommand({
        TableName: env.agreementsTable(),
        Key: { id: a.id },
        UpdateExpression: opts.UpdateExpression,
        ConditionExpression,
        ExpressionAttributeNames: opts.conditionOnStatus === false ? undefined : { '#s': 'status' },
        ExpressionAttributeValues: values,
      }),
    )
    .catch((err) => {
      if ((err as { name?: string }).name === 'ConditionalCheckFailedException') {
        throw new AppError('CONFLICT');
      }
      throw err;
    });
}
