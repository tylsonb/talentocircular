import { z } from 'zod';
import { GetCommand } from '@aws-sdk/lib-dynamodb';
import { docClient, nowIso } from '../_shared/dynamo';
import { env } from '../_shared/env';
import { AppError } from '../_shared/errors';
import { route } from '../_shared/handler';

const profileArgs = {
  displayName: z.string().min(2).max(60),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  bio: z.string().max(500).optional(),
  city: z.string().optional(),
  commune: z.string().optional(),
  modality: z.enum(['ONLINE', 'IN_PERSON', 'HYBRID']).optional(),
  portfolioUrl: z.string().optional(),
  phone: z.string().optional(),
  avatarKey: z.string().optional(),
};

const notImplemented = () => {
  throw new AppError('NOT_IMPLEMENTED');
};

export const handler = route({
  // TC-004.6: humo AppSync → Lambda → DynamoDB. Sin requireProfile: el usuario
  // recién confirmado aún no tiene fila en Users.
  ping: {
    auth: 'user',
    requireProfile: false,
    schema: z.object({}).strict(),
    run: async () => {
      await docClient.send(
        new GetCommand({
          TableName: env.categoriesTable(),
          Key: { id: '__ping__' },
        }),
      );
      return { ok: true, at: nowIso(), stage: env.stage() };
    },
  },
  createMyProfile: {
    auth: 'user',
    schema: z.object(profileArgs).strict(),
    run: notImplemented,
  },
  updateMyProfile: {
    auth: 'user',
    schema: z.object(profileArgs).partial().strict(),
    run: notImplemented,
  },
  getPublicProfile: {
    auth: 'guest',
    schema: z.object({ id: z.string() }).strict(),
    run: notImplemented,
  },
  listPublicProfiles: {
    auth: 'guest',
    schema: z
      .object({
        limit: z.number().int().min(1).max(50).optional(),
        nextToken: z.string().optional(),
      })
      .strict(),
    run: notImplemented,
  },
});
