import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Amplify } from 'aws-amplify';
import { signIn, signOut } from 'aws-amplify/auth';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';
import {
  BOOL,
  LS,
  N,
  S,
  adminAddToGroup,
  adminCreateUser,
  adminDeleteUser,
  adminGetSub,
  awsJson,
  deleteItem,
  findFunctionRoleArn,
  findTableName,
  outputs,
  putItem,
  roleInlinePolicy,
  roleNameFromArn,
  simulate,
} from './helpers/operator';
import { appErrorCode } from '../../src/lib/api/errors';

// TC-006.4/006.5: matriz de autorización real contra el sandbox.
// Usuarios: A y B (grupo USER), ADMIN (grupo ADMIN). Datos sembrados en
// DynamoDB con credenciales de operador; las consultas pasan por AppSync.
const PASSWORD = 'TestPass1234';
const run = `authz${Date.now()}`;
const emailA = `${run}-a@example.com`;
const emailB = `${run}-b@example.com`;
const emailAdmin = `${run}-admin@example.com`;

let subA: string;
let subB: string;
let subAdmin: string;
const randSub = '00000000-0000-4000-8000-000000000000'; // participante no-B

const tables: Record<string, string> = {};
let offerAId: string;
let offerBId: string;
let categoryId: string;
let proposalId: string;
let notificationId: string;
let offersTableArn: string;
let reportsTableArn: string;
let matchingRoleArn: string;
let catalogRoleArn: string;

const now = () => new Date().toISOString();

beforeAll(async () => {
  Amplify.configure(outputs);

  // --- usuarios ---
  adminCreateUser(emailA, PASSWORD);
  adminCreateUser(emailB, PASSWORD);
  adminCreateUser(emailAdmin, PASSWORD);
  adminAddToGroup(emailA, 'USER');
  adminAddToGroup(emailB, 'USER');
  adminAddToGroup(emailAdmin, 'ADMIN');
  subA = adminGetSub(emailA);
  subB = adminGetSub(emailB);
  subAdmin = adminGetSub(emailAdmin);

  // --- tablas ---
  for (const model of [
    'Users',
    'Offers',
    'Categories',
    'ExchangeProposals',
    'Notifications',
    'Reports',
  ]) {
    tables[model] = findTableName(model);
  }
  offersTableArn = awsJson<{ Table: { TableArn: string } }>([
    'dynamodb',
    'describe-table',
    '--table-name',
    tables.Offers,
  ]).Table.TableArn;
  reportsTableArn = awsJson<{ Table: { TableArn: string } }>([
    'dynamodb',
    'describe-table',
    '--table-name',
    tables.Reports,
  ]).Table.TableArn;

  matchingRoleArn = findFunctionRoleArn('matching');
  catalogRoleArn = findFunctionRoleArn('catalog');

  // --- semilla (data-model §8: __typename/createdAt/updatedAt) ---
  const seedUser = (sub: string, email: string) => ({
    id: S(sub),
    cognitoSub: S(sub),
    firstName: S('Test'),
    lastName: S('Authz'),
    displayName: S(`authz-${sub.slice(0, 8)}`),
    email: S(email),
    countryCode: S('CL'),
    status: S('ACTIVE'),
    profileCompleted: BOOL(true),
    ratingCount: N(0),
    ratingSum: N(0),
    fulfillmentSum: N(0),
    communicationSum: N(0),
    completedExchanges: N(0),
    version: N(1),
    createdAt: S(now()),
    updatedAt: S(now()),
    __typename: S('Users'),
  });
  putItem(tables.Users, seedUser(subA, emailA));
  putItem(tables.Users, seedUser(subB, emailB));
  putItem(tables.Users, seedUser(subAdmin, emailAdmin));

  offerAId = randomUUID();
  offerBId = randomUUID();
  const seedOffer = (id: string, ownerSub: string) => ({
    id: S(id),
    ownerId: S(ownerSub),
    skillId: S(randomUUID()),
    categoryId: S(randomUUID()),
    title: S(`authz offer ${id.slice(0, 8)}`),
    description: S('semilla authz'),
    modality: S('ONLINE'),
    estimatedHours: N(2),
    status: S('ACTIVE'),
    searchText: S('authz'),
    gsiStatusCreated: S(`ACTIVE#${now()}`),
    version: N(1),
    createdAt: S(now()),
    updatedAt: S(now()),
    __typename: S('Offers'),
  });
  putItem(tables.Offers, seedOffer(offerAId, subA));
  putItem(tables.Offers, seedOffer(offerBId, subB));

  categoryId = randomUUID();
  putItem(tables.Categories, {
    id: S(categoryId),
    name: S(`authz-${run}`),
    slug: S(`authz-${run}`),
    scope: S('GENERAL'),
    isActive: BOOL(true),
    createdAt: S(now()),
    updatedAt: S(now()),
    __typename: S('Categories'),
  });

  proposalId = randomUUID();
  putItem(tables.ExchangeProposals, {
    id: S(proposalId),
    senderId: S(subA),
    receiverId: S(randSub),
    proposedTerms: S('{"seed":true}'),
    status: S('PENDING'),
    participantIds: LS([subA, randSub]),
    currentRevision: N(1),
    gsiStatusUpdated: S(`PENDING#${now()}`),
    lockKey: S(`PROPOSAL#${[subA, randSub].sort().join('#')}`),
    version: N(1),
    createdAt: S(now()),
    updatedAt: S(now()),
    __typename: S('ExchangeProposals'),
  });

  notificationId = randomUUID();
  putItem(tables.Notifications, {
    id: S(notificationId),
    recipientId: S(subA),
    eventType: S('AGREEMENT_CREATED'),
    title: S('t'),
    body: S('b'),
    emailStatus: S('PENDING'),
    version: N(1),
    createdAt: S(now()),
    updatedAt: S(now()),
    __typename: S('Notifications'),
  });
}, 180_000);

afterAll(async () => {
  const idKey = (id: string) => ({ id: S(id) });
  for (const [model, id] of [
    ['Offers', offerAId],
    ['Offers', offerBId],
    ['Categories', categoryId],
    ['ExchangeProposals', proposalId],
    ['Notifications', notificationId],
    ['Users', subA],
    ['Users', subB],
    ['Users', subAdmin],
  ]) {
    try {
      deleteItem(tables[model], idKey(id));
    } catch {
      // best-effort
    }
  }
  for (const email of [emailA, emailB, emailAdmin]) {
    try {
      adminDeleteUser(email);
    } catch {
      // best-effort
    }
  }
});

async function clientAs(email: string) {
  await signOut().catch(() => {});
  await signIn({ username: email, password: PASSWORD });
  return generateClient<Schema>({ authMode: 'userPool' });
}

// AppSync devuelve { data: null, errors: [...] } en denegados; en listas
// filtra lo no autorizado (items vacío o errors).
const denied = (r: { data?: unknown; errors?: unknown[] }) =>
  !r.data || (r.errors?.length ?? 0) > 0;

describe('authz: invitado (identityPool)', () => {
  it('lee Categories pero no ping ni Offers', async () => {
    await signOut().catch(() => {});
    const guest = generateClient<Schema>({ authMode: 'identityPool' });

    const cats = await guest.models.Categories.list();
    expect(cats.data.some((c) => c.id === categoryId)).toBe(true);

    const ping = await guest.queries.ping();
    expect(ping.errors?.length).toBeGreaterThan(0);
    expect(ping.data).toBeNull();

    const offers = await guest.models.Offers.list();
    expect(denied(offers) || offers.data.length === 0).toBe(true);
  });
});

describe('authz: usuario A', () => {
  it('ping responde ok:true (AppSync→Lambda→DynamoDB)', async () => {
    const a = await clientAs(emailA);
    const res = await a.queries.ping();
    expect(res.data?.ok).toBe(true);
    expect(res.data?.stage).toBeTruthy();
  });

  it('lee su Offer y listOffersByOwner(subA); no lee la de B', async () => {
    const a = await clientAs(emailA);

    const own = await a.models.Offers.get({ id: offerAId });
    expect(own.data?.id).toBe(offerAId);

    const ownList = await a.models.Offers.listOffersByOwner({
      ownerId: subA,
    });
    expect(ownList.data.some((o) => o.id === offerAId)).toBe(true);

    const other = await a.models.Offers.get({ id: offerBId });
    expect(denied(other)).toBe(true);

    const otherList = await a.models.Offers.listOffersByOwner({
      ownerId: subB,
    });
    // AppSync puede denegar la query (data null + errors) o devolverla vacía.
    expect(
      denied(otherList) || !otherList.data?.some((o) => o.id === offerBId),
    ).toBe(true);
  });

  it('lee la propuesta donde participa; B no la lee (riesgo 7.1-1)', async () => {
    const a = await clientAs(emailA);
    const get = await a.models.ExchangeProposals.get({ id: proposalId });
    expect(get.data?.id).toBe(proposalId);

    const bySender = await a.models.ExchangeProposals.listProposalsBySender({
      senderId: subA,
    });
    expect(bySender.data.some((p) => p.id === proposalId)).toBe(true);

    const b = await clientAs(emailB);
    const getB = await b.models.ExchangeProposals.get({ id: proposalId });
    // RIESGO 7.1-1: si B puede leer la propuesta, fallar ruidosamente.
    expect(denied(getB)).toBe(true);
    const bySenderB = await b.models.ExchangeProposals.listProposalsBySender({
      senderId: subA,
    });
    expect(bySenderB.data.some((p) => p.id === proposalId)).toBe(false);
  });

  it('lee su Notification; B no la lee', async () => {
    const a = await clientAs(emailA);
    const own = await a.models.Notifications.get({ id: notificationId });
    expect(own.data?.id).toBe(notificationId);

    const b = await clientAs(emailB);
    const other = await b.models.Notifications.get({ id: notificationId });
    expect(denied(other)).toBe(true);
  });

  it('createMyProfile duplicado → CONFLICT (AppError→código en message)', async () => {
    const a = await clientAs(emailA);
    const res = await a.mutations.createMyProfile({
      displayName: 'Usuario A',
      firstName: 'A',
      lastName: 'Test',
    });
    // A ya tiene perfil sembrado: attribute_not_exists → CONFLICT.
    // AppSync enmascara errorType como Lambda:Unhandled; el código viaja en
    // el prefijo del message — misma lógica que usa el frontend.
    expect(appErrorCode(res)).toBe('CONFLICT');
  });
});

describe('authz: ADMIN', () => {
  it('getAdminMetrics: USER denegado; ADMIN recibe datos', async () => {
    const a = await clientAs(emailA);
    const deniedRes = await a.queries.getAdminMetrics();
    expect(denied(deniedRes)).toBe(true);

    const admin = await clientAs(emailAdmin);
    const okRes = await admin.queries.getAdminMetrics();
    expect(okRes.errors?.length ?? 0).toBe(0);
    expect(okRes.data?.totalUsers).toBeGreaterThanOrEqual(3);
    expect(okRes.data?.activeOffers).toBeGreaterThanOrEqual(2);
  });

  it('lee las Offers de A y de B', async () => {
    const admin = await clientAs(emailAdmin);
    expect((await admin.models.Offers.get({ id: offerAId })).data?.id).toBe(
      offerAId,
    );
    expect((await admin.models.Offers.get({ id: offerBId })).data?.id).toBe(
      offerBId,
    );
  });
});

describe('authz: esquema generado (introspección)', () => {
  async function introspect(): Promise<{
    queryFields: string[];
    mutationFields: string[];
    subscriptionFields: string[] | null;
  }> {
    await signOut().catch(() => {});
    await signIn({ username: emailA, password: PASSWORD });
    const { fetchAuthSession } = await import('aws-amplify/auth');
    const session = await fetchAuthSession();
    const token = session.tokens?.idToken?.toString();
    const res = await fetch(outputs.data.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: token! },
      body: JSON.stringify({
        query:
          '{ __schema { queryType { fields { name } } mutationType { fields { name } } subscriptionType { fields { name } } } }',
      }),
    });
    const json = (await res.json()) as {
      data: {
        __schema: {
          queryType: { fields: { name: string }[] };
          mutationType: { fields: { name: string }[] };
          subscriptionType: { fields: { name: string }[] } | null;
        };
      };
    };
    return {
      queryFields: json.data.__schema.queryType.fields.map((f) => f.name),
      mutationFields: json.data.__schema.mutationType.fields.map((f) => f.name),
      subscriptionFields:
        json.data.__schema.subscriptionType?.fields.map((f) => f.name) ?? null,
    };
  }

  it('sin mutaciones de modelos ni queries de modelos técnicos', async () => {
    const { queryFields, mutationFields, subscriptionFields } =
      await introspect();

    // Solo las mutaciones personalizadas del catálogo; ninguna CRUD de modelo.
    expect(mutationFields.sort()).toEqual([
      'acceptProposal',
      'cancelProposal',
      'closeNeed',
      'closeOffer',
      'confirmCommitment',
      'createMyProfile',
      'createNeed',
      'createOffer',
      'createProposal',
      'rejectProposal',
      'startAgreement',
      'updateMyProfile',
      'updateNeed',
      'updateOffer',
    ]);

    for (const tech of [
      'UniquenessLock',
      'AdminAuditLog',
      'MetricSnapshot',
    ]) {
      expect(
        queryFields.filter((f) => f.toLowerCase().includes(tech.toLowerCase())),
      ).toEqual([]);
    }
    // queries de modelos de negocio presentes
    for (const q of [
      'getOffers',
      'listOffersByOwner',
      'listProposalsBySender',
      'listNotificationsByRecipient',
    ]) {
      expect(queryFields).toContain(q);
    }

    expect(subscriptionFields ?? []).toEqual([]);
  });
});

describe('authz: IAM mínimo (simulate-principal-policy)', () => {
  it('matching no puede escribir en Offers; sí consultar byCategoryStatus', () => {
    // Negativos por simulate-principal-policy (explicitDeny|implicitDeny = no permitido)
    expect(
      simulate(matchingRoleArn, ['dynamodb:PutItem'], [offersTableArn]),
    ).not.toBe('allowed');
    expect(
      simulate(matchingRoleArn, ['dynamodb:UpdateItem'], [offersTableArn]),
    ).not.toBe('allowed');
    // Positivo por inspección de la política inline (simulate no ve los SCP
    // de la organización y reporta explicitDeny incluso para lo permitido).
    const doc = roleInlinePolicy(roleNameFromArn(matchingRoleArn));
    const allows = doc.Statement.filter((s) => s.Effect === 'Allow');
    const idxArn = `${offersTableArn}/index/byCategoryStatus`;
    const grantsQueryOnIndex = allows.some((s) => {
      const actions = Array.isArray(s.Action) ? s.Action : [s.Action];
      const resources = Array.isArray(s.Resource) ? s.Resource : [s.Resource];
      return actions.includes('dynamodb:Query') && resources.includes(idxArn);
    });
    expect(grantsQueryOnIndex).toBe(true);
    const grantsWrite = allows.some((s) => {
      const actions = Array.isArray(s.Action) ? s.Action : [s.Action];
      const resources = Array.isArray(s.Resource) ? s.Resource : [s.Resource];
      return (
        actions.some((a) =>
          ['dynamodb:PutItem', 'dynamodb:UpdateItem', 'dynamodb:DeleteItem'].includes(a),
        ) && resources.some((r) => r.startsWith(offersTableArn))
      );
    });
    expect(grantsWrite).toBe(false);
  });

  it('catalog no puede escribir en Reports', () => {
    expect(
      simulate(catalogRoleArn, ['dynamodb:PutItem'], [reportsTableArn]),
    ).not.toBe('allowed');
    const doc = roleInlinePolicy(roleNameFromArn(catalogRoleArn));
    const touchesReports = doc.Statement.some((s) => {
      const resources = Array.isArray(s.Resource) ? s.Resource : [s.Resource];
      return resources.some((r) => r.startsWith(reportsTableArn));
    });
    expect(touchesReports).toBe(false);
  });
});
