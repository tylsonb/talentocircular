import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Helpers de operador SOLO para el harness de autorización (TC-006.4/006.5):
// usuarios Cognito y datos semilla vía AWS CLI con el perfil del desarrollador.
const PROFILE = 'tbellodev';
const REGION = 'us-east-2';

function aws(args: string[]): string {
  return execFileSync(
    'aws',
    ['--profile', PROFILE, '--region', REGION, ...args],
    { encoding: 'utf8' },
  );
}

export function awsJson<T>(args: string[]): T {
  return JSON.parse(aws([...args, '--output', 'json'])) as T;
}

export const outputs = JSON.parse(
  readFileSync(join(__dirname, '..', '..', '..', 'amplify_outputs.json'), 'utf8'),
) as {
  auth: { user_pool_id: string; user_pool_client_id: string };
  data: { url: string };
};

export const userPoolId = outputs.auth.user_pool_id;

// ---- Cognito ----

export function adminCreateUser(email: string, password: string): string {
  aws([
    'cognito-idp',
    'admin-create-user',
    '--user-pool-id',
    userPoolId,
    '--username',
    email,
    '--user-attributes',
    `Name=email,Value=${email}`,
    'Name=email_verified,Value=true',
    '--message-action',
    'SUPPRESS',
  ]);
  aws([
    'cognito-idp',
    'admin-set-user-password',
    '--user-pool-id',
    userPoolId,
    '--username',
    email,
    '--password',
    password,
    '--permanent',
  ]);
  return email;
}

export function adminGetSub(username: string): string {
  const res = awsJson<{
    UserAttributes: { Name: string; Value: string }[];
  }>([
    'cognito-idp',
    'admin-get-user',
    '--user-pool-id',
    userPoolId,
    '--username',
    username,
  ]);
  const sub = res.UserAttributes.find((a) => a.Name === 'sub');
  if (!sub) throw new Error(`sub no encontrado para ${username}`);
  return sub.Value;
}

export function adminAddToGroup(username: string, group: string): void {
  aws([
    'cognito-idp',
    'admin-add-user-to-group',
    '--user-pool-id',
    userPoolId,
    '--username',
    username,
    '--group-name',
    group,
  ]);
}

export function adminDeleteUser(username: string): void {
  aws([
    'cognito-idp',
    'admin-delete-user',
    '--user-pool-id',
    userPoolId,
    '--username',
    username,
  ]);
}

// ---- DynamoDB (descubrimiento + semilla) ----

// Los nombres de tabla de Amplify Gen 2 son "<Model>-<hash>-<stack>-NONE".
export function findTableName(model: string): string {
  const res = awsJson<{ TableNames: string[] }>(['dynamodb', 'list-tables']);
  const candidates = (res.TableNames ?? []).filter((t) =>
    t.startsWith(`${model}-`),
  );
  // Puede coexistir un deploy de branch: elegir la tabla etiquetada sandbox.
  const sandbox = candidates.filter((t) => {
    const arn = awsJson<{ Table: { TableArn: string } }>([
      'dynamodb',
      'describe-table',
      '--table-name',
      t,
    ]).Table.TableArn;
    const tags = awsJson<{ Tags: { Key: string; Value: string }[] }>([
      'dynamodb',
      'list-tags-of-resource',
      '--resource-arn',
      arn,
    ]).Tags;
    return tags.some(
      (tag) =>
        tag.Key === 'amplify:deployment-type' && tag.Value === 'sandbox',
    );
  });
  if (sandbox.length !== 1)
    throw new Error(`Tabla ${model}-* sandbox: ${sandbox.length} coincidencias`);
  return sandbox[0];
}

export function putItem(table: string, item: Record<string, unknown>): void {
  aws([
    'dynamodb',
    'put-item',
    '--table-name',
    table,
    '--item',
    JSON.stringify(item),
  ]);
}

export function deleteItem(table: string, key: Record<string, unknown>): void {
  aws([
    'dynamodb',
    'delete-item',
    '--table-name',
    table,
    '--key',
    JSON.stringify(key),
  ]);
}

// ---- Lambda (descubrimiento del rol para simulate-principal-policy) ----

export function findFunctionRoleArn(fragment: string): string {
  const res = awsJson<{ Functions: { FunctionName: string }[] }>([
    'lambda',
    'list-functions',
    '--max-items',
    '200',
  ]);
  const match = (res.Functions ?? []).filter(
    (f) =>
      f.FunctionName.includes(fragment) &&
      f.FunctionName.includes('talentocircular'),
  );
  if (match.length !== 1)
    throw new Error(`Lambda *${fragment}*: ${match.length} coincidencias`);
  const cfg = awsJson<{ Role: string }>([
    'lambda',
    'get-function-configuration',
    '--function-name',
    match[0].FunctionName,
  ]);
  return cfg.Role;
}

// ---- IAM ----

export function roleInlinePolicy(roleName: string): {
  Statement: {
    Action: string | string[];
    Resource: string | string[];
    Effect: string;
  }[];
} {
  const names = awsJson<{ PolicyNames: string[] }>([
    'iam',
    'list-role-policies',
    '--role-name',
    roleName,
  ]).PolicyNames;
  const statements: {
    Action: string | string[];
    Resource: string | string[];
    Effect: string;
  }[] = [];
  for (const name of names) {
    const doc = awsJson<{ PolicyDocument: { Statement: typeof statements } }>([
      'iam',
      'get-role-policy',
      '--role-name',
      roleName,
      '--policy-name',
      name,
    ]);
    statements.push(...doc.PolicyDocument.Statement);
  }
  return { Statement: statements };
}

export function roleNameFromArn(arn: string): string {
  return arn.split('/').pop() as string;
}

// ---- IAM simulate ----

export function simulate(
  roleArn: string,
  actions: string[],
  resourceArns: string[],
): string {
  const res = awsJson<{ EvaluationResults: { EvalDecision: string }[] }>([
    'iam',
    'simulate-principal-policy',
    '--policy-source-arn',
    roleArn,
    '--action-names',
    ...actions,
    '--resource-arns',
    ...resourceArns,
  ]);
  const decisions = (res.EvaluationResults ?? []).map((r) => r.EvalDecision);
  return decisions.length === 1 ? decisions[0] : decisions.join(',');
}

// ---- Constructores de items (DynamoDB JSON) ----

export const S = (v: string) => ({ S: v });
export const N = (v: number) => ({ N: String(v) });
export const BOOL = (v: boolean) => ({ BOOL: v });
export const LS = (v: string[]) => ({ L: v.map(S) });
