import {
  QueryCommand,
  ScanCommand,
  GetCommand,
} from '@aws-sdk/lib-dynamodb';
import { z } from 'zod';
import { route } from '../_shared/handler';
import { docClient } from '../_shared/dynamo';
import { env } from '../_shared/env';

type Item = Record<string, unknown>;

// --- Helpers de lectura paginada (volumen piloto: cientos de filas) ---

async function queryCount(
  table: string,
  index: string,
  keyName: string,
  keyValue: string,
): Promise<number> {
  let total = 0;
  let lastKey: Record<string, unknown> | undefined;
  do {
    const res = await docClient.send(
      new QueryCommand({
        TableName: table,
        IndexName: index,
        KeyConditionExpression: '#k = :v',
        ExpressionAttributeNames: { '#k': keyName },
        ExpressionAttributeValues: { ':v': keyValue },
        Select: 'COUNT',
        ExclusiveStartKey: lastKey,
      }),
    );
    total += res.Count ?? 0;
    lastKey = res.LastEvaluatedKey;
  } while (lastKey);
  return total;
}

async function queryAll(
  table: string,
  index: string,
  keyName: string,
  keyValue: string,
): Promise<Item[]> {
  const items: Item[] = [];
  let lastKey: Record<string, unknown> | undefined;
  do {
    const res = await docClient.send(
      new QueryCommand({
        TableName: table,
        IndexName: index,
        KeyConditionExpression: '#k = :v',
        ExpressionAttributeNames: { '#k': keyName },
        ExpressionAttributeValues: { ':v': keyValue },
        ExclusiveStartKey: lastKey,
      }),
    );
    items.push(...((res.Items ?? []) as Item[]));
    lastKey = res.LastEvaluatedKey;
  } while (lastKey);
  return items;
}

// MVP (data-model §7.3): conteos de propuestas vía Scan admin-only, fuera del
// camino de usuarios. Con volumen de piloto es aceptable.
async function scanCount(table: string, filterStatus?: string): Promise<number> {
  let total = 0;
  let lastKey: Record<string, unknown> | undefined;
  do {
    const res = await docClient.send(
      new ScanCommand({
        TableName: table,
        Select: 'COUNT',
        ...(filterStatus
          ? {
              FilterExpression: '#s = :s',
              ExpressionAttributeNames: { '#s': 'status' },
              ExpressionAttributeValues: { ':s': filterStatus },
            }
          : {}),
        ExclusiveStartKey: lastKey,
      }),
    );
    total += res.Count ?? 0;
    lastKey = res.LastEvaluatedKey;
  } while (lastKey);
  return total;
}

async function scanAll(table: string, filterStatus?: string): Promise<Item[]> {
  const items: Item[] = [];
  let lastKey: Record<string, unknown> | undefined;
  do {
    const res = await docClient.send(
      new ScanCommand({
        TableName: table,
        ...(filterStatus
          ? {
              FilterExpression: '#s = :s',
              ExpressionAttributeNames: { '#s': 'status' },
              ExpressionAttributeValues: { ':s': filterStatus },
            }
          : {}),
        ExclusiveStartKey: lastKey,
      }),
    );
    items.push(...((res.Items ?? []) as Item[]));
    lastKey = res.LastEvaluatedKey;
  } while (lastKey);
  return items;
}

// termsSnapshot/proposedTerms vienen como AWSJSON (posible doble-encoding).
function parseTerms(raw: unknown): {
  offered?: { title?: string; hours?: number };
  requested?: { title?: string; hours?: number };
} {
  try {
    let parsed: unknown = raw;
    for (let i = 0; i < 2 && typeof parsed === 'string'; i++) {
      parsed = JSON.parse(parsed);
    }
    return (parsed ?? {}) as {
      offered?: { title?: string; hours?: number };
      requested?: { title?: string; hours?: number };
    };
  } catch {
    return {};
  }
}

const usersById = new Map<string, Item>();
async function userDisplayName(id: unknown): Promise<string | null> {
  if (typeof id !== 'string' || !id) return null;
  let u = usersById.get(id);
  if (!u) {
    const res = await docClient.send(
      new GetCommand({ TableName: env.usersTable(), Key: { id } }),
    );
    u = (res.Item ?? {}) as Item;
    usersById.set(id, u);
  }
  return (u?.displayName as string) ?? null;
}

async function categoryNames(): Promise<Map<string, string>> {
  const items = await scanAll(env.categoriesTable());
  const map = new Map<string, string>();
  for (const c of items) {
    if (c.isActive === false) continue;
    map.set(c.id as string, (c.name as string) ?? '');
  }
  return map;
}

const pageArgs = z
  .object({
    status: z.string().nullish(),
    limit: z.number().int().positive().max(100).nullish(),
    nextToken: z.string().nullish(),
  })
  .strict();

// Paginación en memoria sobre el dataset completo (volumen piloto): nextToken
// es el offset serializado.
function paginate<T>(items: T[], input: { limit?: number | null; nextToken?: string | null }) {
  const limit = input.limit ?? 25;
  const offset = Number.parseInt(input.nextToken ?? '0', 10) || 0;
  const page = items.slice(offset, offset + limit);
  const next = offset + limit < items.length ? String(offset + limit) : null;
  return { items: page, nextToken: next };
}

export const handler = route({
  getAdminMetrics: {
    auth: 'admin',
    schema: z.object({}).strict(),
    run: async () => {
      const usersTable = env.usersTable();
      const offersTable = env.offersTable();
      const needsTable = env.needsTable();
      const agreementsTable = env.agreementsTable();
      const proposalsTable = env.proposalsTable();

      const [users, activeOffers, activeNeeds, totalProposals, acceptedProposals] =
        await Promise.all([
          Promise.all([
            queryAll(usersTable, 'byStatus', 'status', 'ACTIVE'),
            queryAll(usersTable, 'byStatus', 'status', 'SUSPENDED'),
          ]),
          queryCount(offersTable, 'byStatus', 'status', 'ACTIVE'),
          queryCount(needsTable, 'byStatus', 'status', 'ACTIVE'),
          scanCount(proposalsTable),
          scanCount(proposalsTable, 'ACCEPTED'),
        ]);
      const allUsers = [...users[0], ...users[1]];
      const profilesCompleted = allUsers.filter(
        (u) => u.profileCompleted === true,
      ).length;

      const [completedAgreements, inProgressAgreements, completedItems] =
        await Promise.all([
          queryCount(agreementsTable, 'byStatus', 'status', 'COMPLETED'),
          queryCount(agreementsTable, 'byStatus', 'status', 'IN_PROGRESS'),
          queryAll(agreementsTable, 'byStatus', 'status', 'COMPLETED'),
        ]);
      const hoursExchanged = completedItems.reduce((sum, a) => {
        const t = parseTerms(a.termsSnapshot);
        return sum + (t.offered?.hours ?? 0) + (t.requested?.hours ?? 0);
      }, 0);

      // Top categorías: ofertas + necesidades ACTIVE por categoría.
      const [offerItems, needItems, cats] = await Promise.all([
        queryAll(offersTable, 'byStatus', 'status', 'ACTIVE'),
        queryAll(needsTable, 'byStatus', 'status', 'ACTIVE'),
        categoryNames(),
      ]);
      const counts = new Map<string, number>();
      for (const p of [...offerItems, ...needItems]) {
        const cid = p.categoryId as string;
        if (cid) counts.set(cid, (counts.get(cid) ?? 0) + 1);
      }
      const topCategories = [...counts.entries()]
        .map(([categoryId, count]) => ({
          categoryId,
          name: cats.get(categoryId) ?? categoryId,
          count,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);

      return {
        totalUsers: allUsers.length,
        profilesCompleted,
        activeOffers,
        activeNeeds,
        totalProposals,
        acceptedProposals,
        completedAgreements,
        inProgressAgreements,
        hoursExchanged,
        topCategories,
        generatedAt: new Date().toISOString(),
      };
    },
  },

  listUsersForAdmin: {
    auth: 'admin',
    schema: pageArgs,
    run: async ({ input }) => {
      const items = input.status
        ? await queryAll(env.usersTable(), 'byStatus', 'status', input.status)
        : await scanAll(env.usersTable());
      items.sort(
        (a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')),
      );
      return paginate(
        items.map((u) => ({
          id: u.id,
          displayName: u.displayName ?? null,
          city: u.city ?? null,
          status: u.status,
          profileCompleted: u.profileCompleted ?? false,
          completedExchanges: u.completedExchanges ?? 0,
          createdAt: u.createdAt,
        })),
        input,
      );
    },
  },

  listPublicationsForAdmin: {
    auth: 'admin',
    schema: pageArgs.extend({ kind: z.enum(['OFFER', 'NEED']) }).strict(),
    run: async ({ input }) => {
      const table = input.kind === 'OFFER' ? env.offersTable() : env.needsTable();
      const items = input.status
        ? await queryAll(table, 'byStatus', 'status', input.status)
        : await scanAll(table);
      items.sort(
        (a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')),
      );
      const cats = await categoryNames();
      return paginate(
        await Promise.all(
          items.map(async (p) => ({
            id: p.id,
            kind: input.kind,
            title: p.title ?? null,
            categoryName: cats.get(p.categoryId as string) ?? null,
            ownerDisplayName: await userDisplayName(p.ownerId),
            status: p.status,
            createdAt: p.createdAt,
          })),
        ),
        input,
      );
    },
  },

  listAgreementsForAdmin: {
    auth: 'admin',
    schema: pageArgs,
    run: async ({ input }) => {
      const items = input.status
        ? await queryAll(env.agreementsTable(), 'byStatus', 'status', input.status)
        : await scanAll(env.agreementsTable());
      items.sort(
        (a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')),
      );
      return paginate(
        await Promise.all(
          items.map(async (a) => {
            const t = parseTerms(a.termsSnapshot);
            return {
              id: a.id,
              participantADisplayName: await userDisplayName(a.participantAId),
              participantBDisplayName: await userDisplayName(a.participantBId),
              status: a.status,
              offeredTitle: t.offered?.title ?? null,
              requestedTitle: t.requested?.title ?? null,
              acceptedAt: a.acceptedAt ?? null,
              startedAt: a.startedAt ?? null,
              completedAt: a.completedAt ?? null,
            };
          }),
        ),
        input,
      );
    },
  },
});
