import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  agreementId,
  baseItem,
  docClient,
  nowIso,
  proposalLockKey,
} from '../_shared/dynamo';
import { env } from '../_shared/env';
import { AppError } from '../_shared/errors';
import { route } from '../_shared/handler';

type Item = Record<string, unknown>;

const get = async (table: string, id: string): Promise<Item | undefined> =>
  ((await docClient.send(new GetCommand({ TableName: table, Key: { id } })))
    .Item ?? undefined) as Item | undefined;

const termsSchema = z.object({
  offered: z.object({ title: z.string(), hours: z.number().positive() }),
  requested: z.object({ title: z.string(), hours: z.number().positive() }),
  modality: z.string().nullish(),
  dueDate: z.string().nullish(),
  conditions: z.string().max(1000).nullish(),
});

const createArgs = z
  .object({
    receiverId: z.string().min(1),
    senderOfferId: z.string().nullish(),
    receiverOfferId: z.string().nullish(),
    requestedNeedId: z.string().nullish(),
    message: z.string().max(1000).nullish(),
    terms: termsSchema,
  })
  .strict();

const gsiStatusUpdated = (status: string, updatedAt: string) =>
  `${status}#${updatedAt}`;

async function assertPublication(
  table: string,
  id: string,
  expectedOwner: string,
): Promise<Item> {
  const pub = await get(table, id);
  if (!pub || pub.status !== 'ACTIVE') throw new AppError('NOT_FOUND');
  if (pub.ownerId !== expectedOwner) throw new AppError('FORBIDDEN');
  return pub;
}

async function getProposal(id: string): Promise<Item> {
  const p = await get(env.proposalsTable(), id);
  if (!p) throw new AppError('NOT_FOUND');
  return p;
}

// Vista enriquecida para el frontend: datos de la contraparte y títulos de las
// publicaciones referenciadas (evita N+1 en el cliente).
async function toProposalView(p: Item, viewerSub: string): Promise<Item> {
  const counterpartId =
    p.senderId === viewerSub ? (p.receiverId as string) : (p.senderId as string);
  const [counterpart, sOffer, rOffer, need] = await Promise.all([
    get(env.usersTable(), counterpartId),
    p.senderOfferId ? get(env.offersTable(), p.senderOfferId as string) : undefined,
    p.receiverOfferId ? get(env.offersTable(), p.receiverOfferId as string) : undefined,
    p.requestedNeedId ? get(env.needsTable(), p.requestedNeedId as string) : undefined,
  ]);
  return {
    id: p.id,
    status: p.status,
    message: p.message ?? null,
    direction: p.senderId === viewerSub ? 'SENT' : 'RECEIVED',
    senderId: p.senderId,
    receiverId: p.receiverId,
    senderOfferId: p.senderOfferId ?? null,
    receiverOfferId: p.receiverOfferId ?? null,
    requestedNeedId: p.requestedNeedId ?? null,
    proposedTerms: p.proposedTerms,
    counterpartId,
    counterpartDisplayName: (counterpart?.displayName as string) ?? null,
    counterpartCity: (counterpart?.city as string) ?? null,
    senderOfferTitle: (sOffer?.title as string) ?? null,
    receiverOfferTitle: (rOffer?.title as string) ?? null,
    requestedNeedTitle: (need?.title as string) ?? null,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export const handler = route({
  createProposal: {
    auth: 'user',
    schema: createArgs,
    run: async ({ sub, input }) => {
      const i = input as z.infer<typeof createArgs>;
      if (i.receiverId === sub) throw new AppError('VALIDATION_ERROR');
      const receiver = await get(env.usersTable(), i.receiverId);
      if (!receiver || receiver.status !== 'ACTIVE') throw new AppError('NOT_FOUND');
      if (!i.senderOfferId && !i.receiverOfferId && !i.requestedNeedId) {
        throw new AppError('VALIDATION_ERROR');
      }
      const pubs: string[] = [];
      if (i.senderOfferId) {
        await assertPublication(env.offersTable(), i.senderOfferId, sub!);
        pubs.push(i.senderOfferId);
      }
      if (i.receiverOfferId) {
        await assertPublication(env.offersTable(), i.receiverOfferId, i.receiverId);
        pubs.push(i.receiverOfferId);
      }
      if (i.requestedNeedId) {
        await assertPublication(env.needsTable(), i.requestedNeedId, i.receiverId);
        pubs.push(i.requestedNeedId);
      }

      const id = randomUUID();
      const now = nowIso();
      const lockKey = proposalLockKey(sub!, i.receiverId, pubs);
      const proposal: Item = {
        ...baseItem('ExchangeProposals'),
        id,
        senderId: sub,
        receiverId: i.receiverId,
        senderOfferId: i.senderOfferId ?? undefined,
        receiverOfferId: i.receiverOfferId ?? undefined,
        requestedNeedId: i.requestedNeedId ?? undefined,
        message: i.message ?? undefined,
        proposedTerms: JSON.stringify(i.terms),
        status: 'PENDING',
        participantIds: [sub, i.receiverId],
        currentRevision: 1,
        gsiStatusUpdated: gsiStatusUpdated('PENDING', now),
        lockKey,
        version: 1,
      };
      const revision: Item = {
        ...baseItem('ProposalRevisions'),
        id: `${id}#1`,
        proposalId: id,
        version: 1,
        terms: JSON.stringify(i.terms),
        changedBy: sub,
        acceptedBySender: true,
        acceptedByReceiver: false,
        participantIds: [sub, i.receiverId],
      };
      try {
        await docClient.send(
          new TransactWriteCommand({
            TransactItems: [
              {
                Put: {
                  TableName: env.uniquenessLockTable(),
                  Item: {
                    ...baseItem('UniquenessLock'),
                    id: lockKey,
                    resourceType: 'PROPOSAL',
                    resourceId: id,
                  },
                  ConditionExpression: 'attribute_not_exists(id)',
                },
              },
              {
                Put: {
                  TableName: env.proposalsTable(),
                  Item: proposal,
                  ConditionExpression: 'attribute_not_exists(id)',
                },
              },
              {
                Put: {
                  TableName: env.revisionsTable(),
                  Item: revision,
                  ConditionExpression: 'attribute_not_exists(id)',
                },
              },
            ],
          }),
        );
      } catch (err) {
        if ((err as { name?: string }).name === 'TransactionCanceledException') {
          throw new AppError('CONFLICT');
        }
        throw err;
      }
      return toProposalView(proposal, sub!);
    },
  },

  acceptProposal: {
    auth: 'user',
    schema: z.object({ id: z.string() }).strict(),
    run: async ({ sub, input }) => {
      const p = await getProposal(input.id);
      if (p.receiverId !== sub) throw new AppError('FORBIDDEN');
      if (p.status !== 'PENDING') throw new AppError('INVALID_STATE_TRANSITION');
      const now = nowIso();
      const agrId = agreementId(input.id);
      const termsHash = createHash('sha256')
        .update(p.proposedTerms as string)
        .digest('hex');
      const agreement: Item = {
        ...baseItem('ExchangeAgreements'),
        id: agrId,
        proposalId: p.id,
        participantAId: p.senderId,
        participantBId: p.receiverId,
        termsSnapshot: p.proposedTerms,
        termsHash,
        status: 'ACCEPTED',
        acceptedAt: now,
        participantIds: p.participantIds,
        confirmedByA: false,
        confirmedByB: false,
        contactSharedByA: false,
        contactSharedByB: false,
        gsiStatusUpdated: gsiStatusUpdated('ACCEPTED', now),
        version: 1,
      };
      await docClient.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Update: {
                TableName: env.proposalsTable(),
                Key: { id: p.id },
                UpdateExpression:
                  'SET #s = :s, gsiStatusUpdated = :g, updatedAt = :u, version = version + :one',
                ConditionExpression: 'version = :v AND #s = :p',
                ExpressionAttributeNames: { '#s': 'status' },
                ExpressionAttributeValues: {
                  ':s': 'ACCEPTED',
                  ':p': 'PENDING',
                  ':g': gsiStatusUpdated('ACCEPTED', now),
                  ':u': now,
                  ':v': p.version,
                  ':one': 1,
                },
              },
            },
            {
              Put: {
                TableName: env.agreementsTable(),
                Item: agreement,
                ConditionExpression: 'attribute_not_exists(id)',
              },
            },
            {
              Delete: {
                TableName: env.uniquenessLockTable(),
                Key: { id: p.lockKey },
              },
            },
          ],
        }),
      ).catch((err) => {
        if ((err as { name?: string }).name === 'TransactionCanceledException') {
          throw new AppError('CONFLICT');
        }
        throw err;
      });
      return { id: agrId };
    },
  },

  rejectProposal: {
    auth: 'user',
    schema: z.object({ id: z.string() }).strict(),
    run: async ({ sub, input }) => {
      const p = await getProposal(input.id);
      if (p.receiverId !== sub) throw new AppError('FORBIDDEN');
      if (p.status !== 'PENDING') throw new AppError('INVALID_STATE_TRANSITION');
      await closeProposal(p, 'REJECTED');
      return toProposalView({ ...p, status: 'REJECTED' }, sub!);
    },
  },

  cancelProposal: {
    auth: 'user',
    schema: z.object({ id: z.string() }).strict(),
    run: async ({ sub, input }) => {
      const p = await getProposal(input.id);
      if (p.senderId !== sub) throw new AppError('FORBIDDEN');
      if (p.status !== 'PENDING') throw new AppError('INVALID_STATE_TRANSITION');
      await closeProposal(p, 'CANCELLED');
      return toProposalView({ ...p, status: 'CANCELLED' }, sub!);
    },
  },

  listMyProposals: {
    auth: 'user',
    schema: z.object({}).strict(),
    run: async ({ sub }) => {
      const [sent, received] = await Promise.all([
        docClient.send(
          new QueryCommand({
            TableName: env.proposalsTable(),
            IndexName: 'bySender',
            KeyConditionExpression: 'senderId = :s',
            ExpressionAttributeValues: { ':s': sub },
            ScanIndexForward: false,
          }),
        ),
        docClient.send(
          new QueryCommand({
            TableName: env.proposalsTable(),
            IndexName: 'byReceiverStatus',
            KeyConditionExpression: 'receiverId = :s',
            ExpressionAttributeValues: { ':s': sub },
            ScanIndexForward: false,
          }),
        ),
      ]);
      const all = [...(sent.Items ?? []), ...(received.Items ?? [])] as Item[];
      const unique = [...new Map(all.map((p) => [p.id as string, p])).values()];
      unique.sort((a, b) =>
        String(b.createdAt).localeCompare(String(a.createdAt)),
      );
      return Promise.all(unique.map((p) => toProposalView(p, sub!)));
    },
  },
});

async function closeProposal(p: Item, status: 'REJECTED' | 'CANCELLED') {
  const now = nowIso();
  await docClient
    .send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: env.proposalsTable(),
              Key: { id: p.id },
              UpdateExpression:
                'SET #s = :s, gsiStatusUpdated = :g, updatedAt = :u, version = version + :one',
              ConditionExpression: 'version = :v AND #s = :p',
              ExpressionAttributeNames: { '#s': 'status' },
              ExpressionAttributeValues: {
                ':s': status,
                ':p': 'PENDING',
                ':g': gsiStatusUpdated(status, now),
                ':u': now,
                ':v': p.version,
                ':one': 1,
              },
            },
          },
          {
            Delete: {
              TableName: env.uniquenessLockTable(),
              Key: { id: p.lockKey },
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
}
