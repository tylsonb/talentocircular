import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  BatchGetCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
} from '@aws-sdk/lib-dynamodb';
import { baseItem, docClient, nowIso } from '../_shared/dynamo';
import { env } from '../_shared/env';
import { AppError } from '../_shared/errors';
import { route } from '../_shared/handler';
import {
  gsiStatusCreated,
  normalizeSearchText,
  profileCompleted,
  toPublicNeed,
  toPublicOffer,
  toPublicProfile,
} from './projections';

// ---------- helpers DynamoDB ----------

type Item = Record<string, unknown>;

async function get(table: string, id: string): Promise<Item | undefined> {
  const res = await docClient.send(
    new GetCommand({ TableName: table, Key: { id } }),
  );
  return res.Item as Item | undefined;
}

async function put(table: string, item: Item, condition?: string): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: table,
      Item: item,
      ...(condition ? { ConditionExpression: condition } : {}),
    }),
  );
}

const ACTIVE_GSI_PREFIX = 'ACTIVE#';

async function queryActiveByCategory(
  table: string,
  indexName: string,
  categoryId: string,
  limit: number,
  nextToken?: string,
): Promise<{ items: Item[]; nextToken: string | null }> {
  const res = await docClient.send(
    new QueryCommand({
      TableName: table,
      IndexName: indexName,
      KeyConditionExpression:
        'categoryId = :c AND begins_with(gsiStatusCreated, :p)',
      ExpressionAttributeValues: { ':c': categoryId, ':p': ACTIVE_GSI_PREFIX },
      ScanIndexForward: false,
      Limit: limit,
      ...(nextToken
        ? { ExclusiveStartKey: JSON.parse(decode(nextToken)) }
        : {}),
    }),
  );
  return {
    items: (res.Items ?? []) as Item[],
    nextToken: res.LastEvaluatedKey ? encode(res.LastEvaluatedKey) : null,
  };
}

const encode = (k: unknown) => Buffer.from(JSON.stringify(k)).toString('base64');
const decode = (t: string) => Buffer.from(t, 'base64').toString('utf8');

async function activeCategoryIds(): Promise<string[]> {
  const res = await docClient.send(
    new QueryCommand({
      TableName: env.categoriesTable(),
      IndexName: 'byScope',
      KeyConditionExpression: '#s = :scope',
      ExpressionAttributeNames: { '#s': 'scope' },
      ExpressionAttributeValues: { ':scope': 'ALL' },
    }),
  );
  return ((res.Items ?? []) as Item[])
    .filter((c) => c.isActive === true)
    .map((c) => c.id as string);
}

// Enriquece publicaciones con nombres de dueño, categoría y skill (lot en una
// sola BatchGet por tabla).
async function publicationContext(
  items: Item[],
): Promise<Map<string, string | null>> {
  const names = new Map<string, string | null>();
  const fetchNames = async (table: string, ids: string[], field = 'name') => {
    const unique = [...new Set(ids.filter(Boolean))];
    if (unique.length === 0) return;
    const res = await docClient.send(
      new BatchGetCommand({
        RequestItems: { [table]: { Keys: unique.map((id) => ({ id })) } },
      }),
    );
    for (const it of (res.Responses?.[table] ?? []) as Item[]) {
      names.set(`${table}:${it.id}`, (it[field] as string) ?? null);
    }
  };
  await fetchNames(env.usersTable(), items.map((i) => i.ownerId as string), 'displayName');
  await fetchNames(env.categoriesTable(), items.map((i) => i.categoryId as string));
  await fetchNames(env.skillsTable(), items.map((i) => i.skillId as string));
  return names;
}

const ctxFor = (
  item: Item,
  names: Map<string, string | null>,
): { ownerDisplayName: string | null; categoryName: string | null; skillName: string | null } => ({
  ownerDisplayName: names.get(`${env.usersTable()}:${item.ownerId}`) ?? null,
  categoryName: names.get(`${env.categoriesTable()}:${item.categoryId}`) ?? null,
  skillName: names.get(`${env.skillsTable()}:${item.skillId}`) ?? null,
});

// Filtros post-query en memoria (dataset pequeño de demo).
function matchesFilters(
  item: Item,
  f: { city?: string; modality?: string; keyword?: string },
): boolean {
  if (f.city && item.city !== f.city) return false;
  if (f.modality && item.modality !== f.modality) return false;
  if (
    f.keyword &&
    !(item.searchText as string).includes(normalizeSearchText(f.keyword))
  )
    return false;
  return true;
}

async function resolveContext(item: Item): Promise<{
  owner: Item | undefined;
  category: Item | undefined;
  skill: Item | undefined;
}> {
  const [owner, category, skill] = await Promise.all([
    get(env.usersTable(), item.ownerId as string),
    get(env.categoriesTable(), item.categoryId as string),
    get(env.skillsTable(), item.skillId as string),
  ]);
  return { owner, category, skill };
}

// ---------- schemas ----------

const modality = z.enum(['ONLINE', 'IN_PERSON', 'HYBRID']);

const profileArgs = {
  displayName: z.string().min(2).max(60),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  bio: z.string().max(500).nullish(),
  city: z.string().nullish(),
  commune: z.string().nullish(),
  modality: modality.nullish(),
  portfolioUrl: z.string().nullish(),
  phone: z.string().nullish(),
  avatarKey: z.string().nullish(),
};

const offerArgs = {
  skillId: z.string().min(1),
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(2000),
  modality,
  city: z.string().nullish(),
  commune: z.string().nullish(),
  estimatedHours: z.number().positive().max(1000),
  availability: z.string().max(200).nullish(),
  requirements: z.string().max(500).nullish(),
};

const needArgs = {
  skillId: z.string().min(1),
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(2000),
  modality,
  city: z.string().nullish(),
  commune: z.string().nullish(),
  expectedHours: z.number().positive().max(1000),
  deadline: z.string().min(8),
};

// El cliente generado envía null explícito para argumentos omitidos; las
// mutaciones de update aceptan cualquier subconjunto de campos.
const nullishShape = (shape: z.ZodRawShape): z.ZodRawShape =>
  Object.fromEntries(
    Object.entries(shape).map(([k, v]) => [k, (v as z.ZodTypeAny).nullish()]),
  );

const defined = (o: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== null && v !== undefined),
  );

const listArgs = z
  .object({
    categoryId: z.string().nullish(),
    city: z.string().nullish(),
    modality: modality.nullish(),
    keyword: z.string().max(120).nullish(),
    limit: z.number().int().min(1).max(50).nullish(),
    nextToken: z.string().nullish(),
  })
  .strict();

// ---------- lógica compartida oferta/necesidad ----------

async function requireActiveSkill(skillId: string): Promise<Item> {
  const skill = await get(env.skillsTable(), skillId);
  if (!skill || skill.isActive !== true) throw new AppError('NOT_FOUND');
  return skill;
}

type PublicationKind = 'offer' | 'need';

const pubTable = (kind: PublicationKind) =>
  kind === 'offer' ? env.offersTable() : env.needsTable();

async function createPublication(
  kind: PublicationKind,
  sub: string,
  input: Record<string, unknown>,
): Promise<Item> {
  const skill = await requireActiveSkill(input.skillId as string);
  const category = await get(env.categoriesTable(), skill.categoryId as string);
  const created = nowIso();
  const item: Item = {
    ...baseItem(kind === 'offer' ? 'Offers' : 'Needs'),
    id: randomUUID(),
    ownerId: sub,
    skillId: skill.id,
    categoryId: skill.categoryId,
    status: 'ACTIVE',
    searchText: normalizeSearchText(
      input.title as string,
      input.description as string,
      skill.name as string,
      category?.name as string | undefined,
    ),
    gsiStatusCreated: gsiStatusCreated('ACTIVE', created),
    version: 1,
    ...defined(input),
  };
  await put(pubTable(kind), item);
  return item;
}

async function updatePublication(
  kind: PublicationKind,
  sub: string,
  input: Record<string, unknown> & { id: string },
): Promise<Item> {
  const table = pubTable(kind);
  const current = await get(table, input.id);
  if (!current) throw new AppError('NOT_FOUND');
  if (current.ownerId !== sub) throw new AppError('FORBIDDEN');
  if (current.status !== 'ACTIVE' && current.status !== 'PAUSED') {
    throw new AppError('INVALID_STATE_TRANSITION');
  }

  const fields: Record<string, unknown> = defined({ ...input });
  delete fields.id;
  const merged: Item = { ...current, ...fields };
  if (fields.skillId) {
    const skill = await requireActiveSkill(fields.skillId as string);
    merged.skillId = skill.id;
    merged.categoryId = skill.categoryId;
  }
  const skill = await get(env.skillsTable(), merged.skillId as string);
  const category = await get(
    env.categoriesTable(),
    merged.categoryId as string,
  );
  merged.searchText = normalizeSearchText(
    merged.title as string,
    merged.description as string,
    skill?.name as string | undefined,
    category?.name as string | undefined,
  );
  merged.updatedAt = nowIso();
  merged.version = (current.version as number) + 1;
  await put(table, merged);
  return merged;
}

async function closePublication(
  kind: PublicationKind,
  sub: string,
  id: string,
): Promise<Item> {
  const table = pubTable(kind);
  const current = await get(table, id);
  if (!current) throw new AppError('NOT_FOUND');
  if (current.ownerId !== sub) throw new AppError('FORBIDDEN');
  if (current.status !== 'ACTIVE' && current.status !== 'PAUSED') {
    throw new AppError('INVALID_STATE_TRANSITION');
  }
  const updated: Item = {
    ...current,
    status: 'CLOSED',
    gsiStatusCreated: gsiStatusCreated('CLOSED', current.createdAt as string),
    updatedAt: nowIso(),
    version: (current.version as number) + 1,
  };
  await put(table, updated);
  return updated;
}

async function listPublications(
  kind: PublicationKind,
  input: z.infer<typeof listArgs>,
  mapItem: (item: Item, ctx: ReturnType<typeof ctxFor>) => unknown,
) {
  const limit = input.limit ?? 20;
  const filters = {
    city: input.city,
    modality: input.modality,
    keyword: input.keyword,
  };

  let raw: Item[] = [];
  let nextToken: string | null = null;
  if (input.categoryId) {
    const page = await queryActiveByCategory(
      pubTable(kind),
      'byCategoryStatus',
      input.categoryId,
      limit * 3,
      input.nextToken,
    );
    raw = page.items;
    nextToken = page.nextToken;
  } else {
    // AP-19 fan-out: una página por categoría activa, merge por createdAt desc.
    const cats = await activeCategoryIds();
    const pages = await Promise.all(
      cats.map((c) =>
        queryActiveByCategory(pubTable(kind), 'byCategoryStatus', c, limit),
      ),
    );
    raw = pages.flatMap((p) => p.items);
    nextToken = null;
  }

  const filtered = raw
    .filter((i) => matchesFilters(i, filters))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, limit);
  const names = await publicationContext(filtered);
  return {
    items: filtered.map((i) => mapItem(i, ctxFor(i, names))),
    nextToken,
  };
}

async function getPublication(
  kind: PublicationKind,
  sub: string | undefined,
  id: string,
  mapItem: (item: Item, ctx: ReturnType<typeof ctxFor>) => unknown,
) {
  const item = await get(pubTable(kind), id);
  if (!item) throw new AppError('NOT_FOUND');
  if (item.status !== 'ACTIVE' && item.ownerId !== sub) {
    throw new AppError('NOT_FOUND');
  }
  const { owner, category, skill } = await resolveContext(item);
  return mapItem(item, {
    ownerDisplayName: (owner?.displayName as string) ?? null,
    categoryName: (category?.name as string) ?? null,
    skillName: (skill?.name as string) ?? null,
  });
}

// ---------- route table ----------

export const handler = route({
  // TC-004.6: humo AppSync → Lambda → DynamoDB. Sin requireProfile: el usuario
  // recién confirmado aún no tiene fila en Users.
  ping: {
    auth: 'user',
    requireProfile: false,
    schema: z.object({}).strict(),
    run: async () => {
      await get(env.categoriesTable(), '__ping__');
      return { ok: true, at: nowIso(), stage: env.stage() };
    },
  },

  // ---- Perfil propio (TC-011) ----
  createMyProfile: {
    auth: 'user',
    requireProfile: false,
    schema: z.object(profileArgs).strict(),
    run: async ({ sub, email, input }) => {
      const item: Item = {
        ...baseItem('Users'),
        id: sub,
        cognitoSub: sub,
        // AWSEmail exige un formato válido: sin claim no puede quedar vacío.
        email: email || `user-${sub}@talentocircular.local`,
        countryCode: 'CL',
        status: 'ACTIVE',
        profileCompleted: profileCompleted(input),
        ratingCount: 0,
        ratingSum: 0,
        fulfillmentSum: 0,
        communicationSum: 0,
        completedExchanges: 0,
        version: 1,
        ...defined(input as Record<string, unknown>),
      };
      try {
        await put(env.usersTable(), item, 'attribute_not_exists(id)');
      } catch (err) {
        if ((err as { name?: string }).name === 'ConditionalCheckFailedException') {
          throw new AppError('CONFLICT');
        }
        throw err;
      }
      return item;
    },
  },
  updateMyProfile: {
    auth: 'user',
    requireProfile: false,
    schema: z.object(nullishShape(profileArgs)).strict(),
    run: async ({ sub, input }) => {
      const current = await get(env.usersTable(), sub!);
      if (!current) throw new AppError('NOT_FOUND');
      const merged: Item = {
        ...current,
        ...defined(input as Record<string, unknown>),
        updatedAt: nowIso(),
        version: (current.version as number) + 1,
      };
      merged.profileCompleted = profileCompleted(merged);
      await put(env.usersTable(), merged);
      return merged;
    },
  },

  // ---- Perfil público (AP-19) ----
  getPublicProfile: {
    auth: 'guest',
    schema: z.object({ id: z.string() }).strict(),
    run: async ({ input }) => {
      const user = await get(env.usersTable(), input.id);
      if (!user || user.status !== 'ACTIVE') throw new AppError('NOT_FOUND');
      return toPublicProfile(user);
    },
  },
  listPublicProfiles: {
    auth: 'guest',
    schema: z
      .object({
        limit: z.number().int().min(1).max(50).nullish(),
        nextToken: z.string().nullish(),
      })
      .strict(),
    run: async ({ input }) => {
      const res = await docClient.send(
        new QueryCommand({
          TableName: env.usersTable(),
          IndexName: 'byStatus',
          KeyConditionExpression: '#s = :s',
          ExpressionAttributeNames: { '#s': 'status' },
          ExpressionAttributeValues: { ':s': 'ACTIVE' },
          ScanIndexForward: false,
          Limit: input.limit ?? 20,
          ...(input.nextToken
            ? { ExclusiveStartKey: JSON.parse(decode(input.nextToken)) }
            : {}),
        }),
      );
      const items = (res.Items ?? []) as Item[];
      return {
        items: items.map(toPublicProfile),
        nextToken: res.LastEvaluatedKey ? encode(res.LastEvaluatedKey) : null,
      };
    },
  },

  // ---- Ofertas ----
  createOffer: {
    auth: 'user',
    schema: z.object(offerArgs).strict(),
    run: ({ sub, input }) => createPublication('offer', sub!, input),
  },
  updateOffer: {
    auth: 'user',
    schema: z
      .object(nullishShape(offerArgs))
      .extend({ id: z.string() })
      .strict(),
    run: ({ sub, input }) =>
      updatePublication('offer', sub!, input as Record<string, unknown> & { id: string }),
  },
  closeOffer: {
    auth: 'user',
    schema: z.object({ id: z.string() }).strict(),
    run: ({ sub, input }) => closePublication('offer', sub!, input.id),
  },
  getOffer: {
    auth: 'guest',
    schema: z.object({ id: z.string() }).strict(),
    run: ({ sub, input }) => getPublication('offer', sub, input.id, toPublicOffer),
  },
  listPublicOffers: {
    auth: 'guest',
    schema: listArgs,
    run: ({ input }) => listPublications('offer', input, toPublicOffer),
  },

  // ---- Necesidades ----
  createNeed: {
    auth: 'user',
    schema: z.object(needArgs).strict(),
    run: ({ sub, input }) => createPublication('need', sub!, input),
  },
  updateNeed: {
    auth: 'user',
    schema: z
      .object(nullishShape(needArgs))
      .extend({ id: z.string() })
      .strict(),
    run: ({ sub, input }) =>
      updatePublication('need', sub!, input as Record<string, unknown> & { id: string }),
  },
  closeNeed: {
    auth: 'user',
    schema: z.object({ id: z.string() }).strict(),
    run: ({ sub, input }) => closePublication('need', sub!, input.id),
  },
  getNeed: {
    auth: 'guest',
    schema: z.object({ id: z.string() }).strict(),
    run: ({ sub, input }) => getPublication('need', sub, input.id, toPublicNeed),
  },
  listPublicNeeds: {
    auth: 'guest',
    schema: listArgs,
    run: ({ input }) => listPublications('need', input, toPublicNeed),
  },
});
