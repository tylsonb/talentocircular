import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Helpers de operador SOLO para pruebas (AdminConfirmSignUp, etc.) vía AWS CLI
// con el perfil del desarrollador; nunca se usan desde la app.
const PROFILE = 'tbellodev';
const REGION = 'us-east-2';

function aws(args: string[]): string {
  return execFileSync(
    'aws',
    ['--profile', PROFILE, '--region', REGION, ...args],
    { encoding: 'utf8' },
  );
}

function awsJson<T>(args: string[]): T {
  return JSON.parse(aws([...args, '--output', 'json'])) as T;
}

export const outputs = JSON.parse(
  readFileSync(join(__dirname, '..', '..', 'amplify_outputs.json'), 'utf8'),
) as {
  auth: { user_pool_id: string; user_pool_client_id: string };
};

export const userPoolId = outputs.auth.user_pool_id;
export const userPoolClientId = outputs.auth.user_pool_client_id;

export function findUsernameByEmail(email: string): string {
  const res = awsJson<{ Users: { Username: string }[] }>([
    'cognito-idp',
    'list-users',
    '--user-pool-id',
    userPoolId,
    '--filter',
    `email = "${email}"`,
    '--limit',
    '1',
  ]);
  if (!res.Users?.length) throw new Error(`Usuario no encontrado: ${email}`);
  return res.Users[0].Username;
}

export function adminConfirmSignUp(username: string): void {
  aws([
    'cognito-idp',
    'admin-confirm-sign-up',
    '--user-pool-id',
    userPoolId,
    '--username',
    username,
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

export function adminListGroupsForUser(username: string): string[] {
  const res = awsJson<{ Groups: { GroupName: string }[] }>([
    'cognito-idp',
    'admin-list-groups-for-user',
    '--user-pool-id',
    userPoolId,
    '--username',
    username,
  ]);
  return (res.Groups ?? []).map((g) => g.GroupName);
}

// CS-04: UpdateUserAttributes con el access token del usuario debe fallar
// para un atributo tipo rol (custom:* no existe / no es escribible).
export function tryUpdateUserAttributes(
  accessToken: string,
  name: string,
  value: string,
): { ok: boolean; error: string } {
  try {
    aws([
      'cognito-idp',
      'update-user-attributes',
      '--access-token',
      accessToken,
      '--user-attributes',
      `Name=${name},Value=${value}`,
    ]);
    return { ok: true, error: '' };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

export function decodeJwtPayload(token: string): Record<string, unknown> {
  const payload = token.split('.')[1];
  return JSON.parse(
    Buffer.from(payload, 'base64url').toString('utf8'),
  ) as Record<string, unknown>;
}
