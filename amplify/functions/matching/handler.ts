import { z } from 'zod';
import { BatchGetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { docClient } from '../_shared/dynamo';
import { env } from '../_shared/env';
import { route } from '../_shared/handler';
import { toPublicNeed, toPublicOffer } from '../catalog/projections';
import { compareMatches, scoreCandidate, type Pub } from './scoring';

type Item = Record<string, unknown>;

const ACTIVE_PREFIX = 'ACTIVE#';

async function myActive(table: string, sub: string): Promise<Item[]> {
  const res = await docClient.send(
    new QueryCommand({
      TableName: table,
      IndexName: 'byOwner',
      KeyConditionExpression: 'ownerId = :o',
      ExpressionAttributeValues: { ':o': sub },
    }),
  );
  return ((res.Items ?? []) as Item[]).filter((i) => i.status === 'ACTIVE');
}

async function activeByCategory(table: string, categoryId: string): Promise<Item[]> {
  const res = await docClient.send(
    new QueryCommand({
      TableName: table,
      IndexName: 'byCategoryStatus',
      KeyConditionExpression:
        'categoryId = :c AND begins_with(gsiStatusCreated, :p)',
      ExpressionAttributeValues: { ':c': categoryId, ':p': ACTIVE_PREFIX },
      ScanIndexForward: false,
      Limit: 100,
    }),
  );
  return (res.Items ?? []) as Item[];
}

async function getUsers(ids: string[]): Promise<Map<string, Item>> {
  const unique = [...new Set(ids)];
  const map = new Map<string, Item>();
  if (unique.length === 0) return map;
  const res = await docClient.send(
    new BatchGetCommand({
      RequestItems: {
        [env.usersTable()]: { Keys: unique.map((id) => ({ id })) },
      },
    }),
  );
  for (const u of (res.Responses?.[env.usersTable()] ?? []) as Item[]) {
    map.set(u.id as string, u);
  }
  return map;
}

async function names(table: string, ids: unknown[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const unique = [...new Set(ids.filter((i): i is string => typeof i === 'string'))];
  if (unique.length === 0) return map;
  const res = await docClient.send(
    new BatchGetCommand({
      RequestItems: { [table]: { Keys: unique.map((id) => ({ id })) } },
    }),
  );
  for (const it of (res.Responses?.[table] ?? []) as Item[]) {
    map.set(it.id as string, it.name as string);
  }
  return map;
}

const asPub = (i: Item, skillName?: string | null, categoryName?: string | null): Pub => ({
  id: i.id as string,
  ownerId: i.ownerId as string,
  categoryId: i.categoryId as string | undefined,
  skillId: i.skillId as string | undefined,
  skillName: skillName ?? (i.skillName as string | undefined),
  categoryName: categoryName ?? (i.categoryName as string | undefined),
  title: i.title as string | undefined,
  city: i.city as string | undefined,
  commune: i.commune as string | undefined,
  modality: i.modality as string | undefined,
  status: i.status as string | undefined,
  createdAt: i.createdAt as string | undefined,
});

type MatchOut = {
  id: string;
  kind: 'OFFER_FOR_MY_NEED' | 'NEED_FOR_MY_OFFER';
  score: number;
  reciprocal: boolean;
  reasons: string[];
  myPublicationId: string;
  myPublicationTitle: string | null;
  theirOffer: unknown;
  theirNeed: unknown;
  counterpart: { id: string; displayName: string | null; city: string | null };
  createdAt: string | null;
};

export const handler = route({
  getMyMatches: {
    auth: 'user',
    schema: z.object({}).strict(),
    run: async ({ sub }) => {
      const [myOffers, myNeeds] = await Promise.all([
        myActive(env.offersTable(), sub!),
        myActive(env.needsTable(), sub!),
      ]);

      // Candidatos: ofertas ajenas en las categorías de mis necesidades y
      // necesidades ajenas en las categorías de mis ofertas (AP-15).
      const needCats = [...new Set(myNeeds.map((n) => n.categoryId as string))];
      const offerCats = [...new Set(myOffers.map((o) => o.categoryId as string))];
      const [offerCands, needCands] = await Promise.all([
        Promise.all(needCats.map((c) => activeByCategory(env.offersTable(), c))),
        Promise.all(offerCats.map((c) => activeByCategory(env.needsTable(), c))),
      ]);
      const offers = offerCands.flat().filter((o) => o.ownerId !== sub);
      const needs = needCands.flat().filter((n) => n.ownerId !== sub);

      const users = await getUsers([
        ...offers.map((o) => o.ownerId as string),
        ...needs.map((n) => n.ownerId as string),
      ]);
      const active = (i: Item) => users.get(i.ownerId as string)?.status === 'ACTIVE';
      const cOffers = offers.filter(active);
      const cNeeds = needs.filter(active);

      const skillNames = await names(env.skillsTable(), [
        ...myOffers, ...myNeeds, ...cOffers, ...cNeeds,
      ].map((i) => i.skillId));
      const catNames = await names(env.categoriesTable(), [
        ...myOffers, ...myNeeds, ...cOffers, ...cNeeds,
      ].map((i) => i.categoryId));

      // Reciprocidad: la contraparte también tiene una necesidad/oferta que
      // coincide por skill o categoría con el otro lado de mis publicaciones.
      const needsByOwner = new Map<string, Item[]>();
      for (const n of cNeeds) {
        const list = needsByOwner.get(n.ownerId as string) ?? [];
        list.push(n);
        needsByOwner.set(n.ownerId as string, list);
      }
      const offersByOwner = new Map<string, Item[]>();
      for (const o of cOffers) {
        const list = offersByOwner.get(o.ownerId as string) ?? [];
        list.push(o);
        offersByOwner.set(o.ownerId as string, list);
      }
      const matches = (a: Item, b: Item) =>
        (a.skillId && a.skillId === b.skillId) || a.categoryId === b.categoryId;

      const out: MatchOut[] = [];
      const seen = new Set<string>();
      const push = (
        kind: MatchOut['kind'],
        mine: Item,
        theirs: Item,
        reciprocal: boolean,
      ) => {
        const key = `${kind}:${mine.id}:${theirs.id}`;
        if (seen.has(key)) return;
        seen.add(key);
        const owner = users.get(theirs.ownerId as string);
        const skillName = skillNames.get(theirs.skillId as string);
        const catName = catNames.get(theirs.categoryId as string);
        const { score, reasons } = scoreCandidate(
          kind,
          asPub(mine),
          asPub(theirs, skillName, catName),
          reciprocal,
        );
        const ctx = {
          ownerDisplayName: (owner?.displayName as string) ?? null,
          categoryName: catName ?? null,
          skillName: skillName ?? null,
        };
        out.push({
          id: key,
          kind,
          score,
          reciprocal,
          reasons,
          myPublicationId: mine.id as string,
          myPublicationTitle: (mine.title as string) ?? null,
          theirOffer: kind === 'OFFER_FOR_MY_NEED' ? toPublicOffer(theirs, ctx) : null,
          theirNeed: kind === 'NEED_FOR_MY_OFFER' ? toPublicNeed(theirs, ctx) : null,
          counterpart: {
            id: theirs.ownerId as string,
            displayName: (owner?.displayName as string) ?? null,
            city: (owner?.city as string) ?? null,
          },
          createdAt: (theirs.createdAt as string) ?? null,
        });
      };

      for (const mine of myNeeds) {
        for (const theirs of cOffers) {
          if (!matches(mine, theirs)) continue;
          const reciprocal = (needsByOwner.get(theirs.ownerId as string) ?? []).some(
            (theirNeed) => myOffers.some((o) => matches(o, theirNeed)),
          );
          push('OFFER_FOR_MY_NEED', mine, theirs, reciprocal);
        }
      }
      for (const mine of myOffers) {
        for (const theirs of cNeeds) {
          if (!matches(mine, theirs)) continue;
          const reciprocal = (offersByOwner.get(theirs.ownerId as string) ?? []).some(
            (theirOffer) => myNeeds.some((n) => matches(n, theirOffer)),
          );
          push('NEED_FOR_MY_OFFER', mine, theirs, reciprocal);
        }
      }

      out.sort(compareMatches);
      return out.slice(0, 30);
    },
  },
});

