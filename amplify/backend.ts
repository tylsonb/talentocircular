import { defineBackend } from '@aws-amplify/backend';
import { PolicyStatement } from 'aws-cdk-lib/aws-iam';
import type { IFunction } from 'aws-cdk-lib/aws-lambda';
import { CfnFunction } from 'aws-cdk-lib/aws-lambda';
import { LogRetention, RetentionDays } from 'aws-cdk-lib/aws-logs';
import type { ITable } from 'aws-cdk-lib/aws-dynamodb';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { catalog } from './functions/catalog/resource';
import { matching } from './functions/matching/resource';
import { proposals } from './functions/proposals/resource';
import { agreements } from './functions/agreements/resource';
import { notifications } from './functions/notifications/resource';
import { moderation } from './functions/moderation/resource';

const backend = defineBackend({
  auth,
  data,
  catalog,
  matching,
  proposals,
  agreements,
  notifications,
  moderation,
});

const { cfnUserPool, cfnUserPoolClient } = backend.auth.resources.cfnResources;

// OP-11: política de contraseñas (mínimo 10, mayúscula, minúscula, número).
cfnUserPool.policies = {
  passwordPolicy: {
    minimumLength: 10,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSymbols: false,
    temporaryPasswordValidityDays: 7,
  },
};

cfnUserPoolClient.preventUserExistenceErrors = 'ENABLED';

// ---- TC-005.5/006: env vars + IAM mínimo por Lambda (design §10) ----

const tables = backend.data.resources.tables;

const READ_ACTIONS = ['dynamodb:GetItem', 'dynamodb:BatchGetItem', 'dynamodb:Query'];
const WRITE_ACTIONS = [
  'dynamodb:PutItem',
  'dynamodb:UpdateItem',
  'dynamodb:DeleteItem',
  'dynamodb:ConditionCheckItem',
];

function grantTable(
  fn: IFunction,
  model: keyof typeof tables,
  access: 'read' | 'write',
  indexes: string[] = [],
): void {
  const table: ITable = tables[model];
  const actions = access === 'read' ? READ_ACTIONS : [...READ_ACTIONS, ...WRITE_ACTIONS];
  fn.addToRolePolicy(
    new PolicyStatement({
      actions,
      resources: [
        table.tableArn,
        ...indexes.map((i) => `${table.tableArn}/index/${i}`),
      ],
    }),
  );
}

type FnSpec = (typeof backend)['catalog'];

const fns: Record<string, FnSpec> = {
  catalog: backend.catalog,
  matching: backend.matching,
  proposals: backend.proposals,
  agreements: backend.agreements,
  notifications: backend.notifications,
  moderation: backend.moderation,
};

const INDEX_BY_CATEGORY_STATUS = 'byCategoryStatus';
const INDEX_BY_STATUS = 'byStatus';
const INDEX_BY_SENDER = 'bySender';
const INDEX_BY_RECEIVER_STATUS = 'byReceiverStatus';
const INDEX_BY_PROPOSAL = 'byProposal';
const INDEX_BY_PARTICIPANT_A = 'byParticipantA';
const INDEX_BY_PARTICIPANT_B = 'byParticipantB';
const INDEX_BY_AGREEMENT = 'byAgreement';
const INDEX_BY_REVIEWED_USER = 'byReviewedUser';
const INDEX_BY_RECIPIENT = 'byRecipient';
const INDEX_BY_SCOPE = 'byScope';
const INDEX_BY_CATEGORY = 'byCategory';
const INDEX_BY_ADMIN = 'byAdmin';
const INDEX_BY_TARGET = 'byTarget';
const INDEX_BY_OWNER = 'byOwner';

// Nombre de variable de entorno → modelo (tabla real leída de CDK, TC-005.5).
const TABLE_ENV: Record<string, keyof typeof tables> = {
  USERS_TABLE: 'Users',
  BUSINESS_PROFILES_TABLE: 'BusinessProfiles',
  CATEGORIES_TABLE: 'Categories',
  SKILLS_TABLE: 'Skills',
  OFFERS_TABLE: 'Offers',
  NEEDS_TABLE: 'Needs',
  PROPOSALS_TABLE: 'ExchangeProposals',
  REVISIONS_TABLE: 'ProposalRevisions',
  AGREEMENTS_TABLE: 'ExchangeAgreements',
  CONFIRMATIONS_TABLE: 'ExchangeConfirmations',
  REVIEWS_TABLE: 'Reviews',
  REPORTS_TABLE: 'Reports',
  NOTIFICATIONS_TABLE: 'Notifications',
  UNIQUENESS_LOCK_TABLE: 'UniquenessLock',
  ADMIN_AUDIT_LOG_TABLE: 'AdminAuditLog',
  METRIC_SNAPSHOT_TABLE: 'MetricSnapshot',
};

function wire(
  fn: FnSpec,
  envTables: (keyof typeof TABLE_ENV)[],
  grants: { model: keyof typeof tables; access: 'read' | 'write'; indexes?: string[] }[],
  extraEnv: Record<string, string> = {},
): void {
  for (const envName of envTables) {
    fn.addEnvironment(envName, tables[TABLE_ENV[envName]].tableName);
  }
  fn.addEnvironment('STAGE', backend.stack.stackName);
  fn.addEnvironment('LOG_LEVEL', 'info');
  for (const [k, v] of Object.entries(extraEnv)) fn.addEnvironment(k, v);
  for (const g of grants)
    grantTable(fn.resources.lambda as IFunction, g.model, g.access, g.indexes ?? []);
}

wire(
  fns.catalog,
  [
    'USERS_TABLE',
    'BUSINESS_PROFILES_TABLE',
    'CATEGORIES_TABLE',
    'SKILLS_TABLE',
    'OFFERS_TABLE',
    'NEEDS_TABLE',
    'REVIEWS_TABLE',
  ],
  [
    { model: 'Users', access: 'write', indexes: [INDEX_BY_STATUS] },
    { model: 'BusinessProfiles', access: 'write', indexes: [INDEX_BY_OWNER] },
    { model: 'Offers', access: 'write', indexes: [INDEX_BY_CATEGORY_STATUS, INDEX_BY_STATUS] },
    { model: 'Needs', access: 'write', indexes: [INDEX_BY_CATEGORY_STATUS, INDEX_BY_STATUS] },
    { model: 'Categories', access: 'read', indexes: [INDEX_BY_SCOPE] },
    { model: 'Skills', access: 'read', indexes: [INDEX_BY_CATEGORY] },
    { model: 'Reviews', access: 'read', indexes: [INDEX_BY_REVIEWED_USER, INDEX_BY_AGREEMENT] },
  ],
);

wire(
  fns.matching,
  ['USERS_TABLE', 'OFFERS_TABLE', 'NEEDS_TABLE', 'CATEGORIES_TABLE', 'SKILLS_TABLE'],
  [
    { model: 'Offers', access: 'read', indexes: [INDEX_BY_CATEGORY_STATUS, INDEX_BY_OWNER] },
    { model: 'Needs', access: 'read', indexes: [INDEX_BY_CATEGORY_STATUS, INDEX_BY_OWNER] },
    { model: 'Users', access: 'read' },
    { model: 'Categories', access: 'read' },
    { model: 'Skills', access: 'read' },
  ],
);

wire(
  fns.proposals,
  [
    'USERS_TABLE',
    'OFFERS_TABLE',
    'NEEDS_TABLE',
    'PROPOSALS_TABLE',
    'REVISIONS_TABLE',
    'UNIQUENESS_LOCK_TABLE',
    'AGREEMENTS_TABLE',
    'NOTIFICATIONS_TABLE',
  ],
  [
    { model: 'Offers', access: 'read' },
    { model: 'Needs', access: 'read' },
    { model: 'Users', access: 'read' },
    { model: 'ExchangeProposals', access: 'write', indexes: [INDEX_BY_SENDER, INDEX_BY_RECEIVER_STATUS] },
    { model: 'ProposalRevisions', access: 'write', indexes: [INDEX_BY_PROPOSAL] },
    { model: 'UniquenessLock', access: 'write' },
    { model: 'ExchangeAgreements', access: 'write' },
    { model: 'Notifications', access: 'write' },
  ],
);

wire(
  fns.agreements,
  [
    'USERS_TABLE',
    'AGREEMENTS_TABLE',
    'CONFIRMATIONS_TABLE',
    'REVIEWS_TABLE',
    'REPORTS_TABLE',
    'NOTIFICATIONS_TABLE',
    'PROPOSALS_TABLE',
    'OFFERS_TABLE',
    'NEEDS_TABLE',
  ],
  [
    { model: 'ExchangeProposals', access: 'read' },
    { model: 'Offers', access: 'read' },
    { model: 'Needs', access: 'read' },
    {
      model: 'ExchangeAgreements',
      access: 'write',
      indexes: [INDEX_BY_PARTICIPANT_A, INDEX_BY_PARTICIPANT_B, INDEX_BY_STATUS],
    },
    { model: 'ExchangeConfirmations', access: 'write', indexes: [INDEX_BY_AGREEMENT] },
    { model: 'Reviews', access: 'write', indexes: [INDEX_BY_REVIEWED_USER] },
    { model: 'Reports', access: 'write' },
    { model: 'Notifications', access: 'write' },
    { model: 'Users', access: 'write' },
  ],
);

wire(
  fns.notifications,
  ['NOTIFICATIONS_TABLE', 'USERS_TABLE'],
  [
    { model: 'Notifications', access: 'write', indexes: [INDEX_BY_RECIPIENT] },
    { model: 'Users', access: 'read' },
  ],
);

const userPool = backend.auth.resources.userPool;

wire(
  fns.moderation,
  [
    'USERS_TABLE',
    'OFFERS_TABLE',
    'NEEDS_TABLE',
    'REPORTS_TABLE',
    'CATEGORIES_TABLE',
    'SKILLS_TABLE',
    'AGREEMENTS_TABLE',
    'PROPOSALS_TABLE',
    'ADMIN_AUDIT_LOG_TABLE',
    'METRIC_SNAPSHOT_TABLE',
  ],
  [
    { model: 'Users', access: 'write', indexes: [INDEX_BY_STATUS] },
    { model: 'Offers', access: 'write', indexes: [INDEX_BY_STATUS] },
    { model: 'Needs', access: 'write', indexes: [INDEX_BY_STATUS] },
    { model: 'Reports', access: 'write', indexes: [INDEX_BY_STATUS] },
    { model: 'Categories', access: 'write', indexes: [INDEX_BY_SCOPE] },
    { model: 'Skills', access: 'write', indexes: [INDEX_BY_CATEGORY] },
    { model: 'ExchangeAgreements', access: 'read', indexes: [INDEX_BY_STATUS] },
    { model: 'ExchangeProposals', access: 'read' },
    { model: 'AdminAuditLog', access: 'write', indexes: [INDEX_BY_ADMIN, INDEX_BY_TARGET] },
    { model: 'MetricSnapshot', access: 'write' },
  ],
  { USER_POOL_ID: userPool.userPoolId },
);

// Métricas admin (§7.3): Scan solo en las tablas que el panel recorre en modo
// MVP (admin-only, fuera del camino de usuarios).
(fns.moderation.resources.lambda as IFunction).addToRolePolicy(
  new PolicyStatement({
    actions: ['dynamodb:Scan'],
    resources: [
      tables.Users.tableArn,
      tables.Offers.tableArn,
      tables.Needs.tableArn,
      tables.ExchangeProposals.tableArn,
      tables.ExchangeAgreements.tableArn,
      tables.Categories.tableArn,
    ],
  }),
);

(fns.moderation.resources.lambda as IFunction).addToRolePolicy(
  new PolicyStatement({
    actions: [
      'cognito-idp:AdminDisableUser',
      'cognito-idp:AdminEnableUser',
      'cognito-idp:AdminUserGlobalSignOut',
    ],
    resources: [userPool.userPoolArn],
  }),
);

// ---- Retención de logs: 14 días para todas las Lambdas (piloto/demo) ----
const allLambdas: IFunction[] = [
  ...Object.values(fns).map((f) => f.resources.lambda as IFunction),
];
for (const fn of allLambdas) {
  new LogRetention(fn.stack, `LogRetention${fn.node.id}`, {
    logGroupName: `/aws/lambda/${fn.functionName}`,
    retention: RetentionDays.TWO_WEEKS,
  });
}
// Triggers de Cognito (post-confirmation): su Lambda vive en el stack auth.
const authStack = backend.auth.stack;
for (const c of authStack.node.findAll()) {
  if (c instanceof CfnFunction) {
    new LogRetention(authStack, `LogRetention-${c.node.id}`, {
      logGroupName: `/aws/lambda/${c.ref}`,
      retention: RetentionDays.TWO_WEEKS,
    });
  }
}

// ---- DM-02: PITR en staging/producción (backend-type 'branch'), no en sandbox ----
const backendType = backend.stack.node.tryGetContext('amplify-backend-type');
if (backendType !== 'sandbox') {
  for (const table of Object.values(
    backend.data.resources.cfnResources.amplifyDynamoDbTables,
  )) {
    table.pointInTimeRecoveryEnabled = true;
  }
}
