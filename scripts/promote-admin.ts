// TC-003.6: herramienta de operador para asignar el grupo ADMIN fuera de la
// aplicación. No se importa desde la app ni se despliega con ella.
// Uso:
//   node --experimental-strip-types scripts/promote-admin.ts \
//     --user-pool-id <id> --email <correo>
// Requiere credenciales AWS de operador en el entorno (AWS_PROFILE o por defecto).
import {
  AdminAddUserToGroupCommand,
  CognitoIdentityProviderClient,
  ListUsersCommand,
} from '@aws-sdk/client-cognito-identity-provider';

function parseArgs(argv: string[]): { userPoolId: string; email: string } {
  const args = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 2) {
    if (argv[i]?.startsWith('--')) args.set(argv[i].slice(2), argv[i + 1] ?? '');
  }
  const userPoolId = args.get('user-pool-id');
  const email = args.get('email');
  if (!userPoolId || !email) {
    console.error(
      'Uso: promote-admin --user-pool-id <id> --email <correo>',
    );
    process.exit(2);
  }
  return { userPoolId, email };
}

async function main() {
  const { userPoolId, email } = parseArgs(process.argv.slice(2));
  const cognito = new CognitoIdentityProviderClient({});

  const { Users } = await cognito.send(
    new ListUsersCommand({
      UserPoolId: userPoolId,
      Filter: `email = "${email}"`,
      Limit: 2,
    }),
  );

  if (!Users || Users.length === 0) {
    console.error(`No existe un usuario con ese correo en el pool ${userPoolId}.`);
    process.exit(1);
  }
  if (Users.length > 1) {
    console.error('El filtro devolvió más de un usuario; abortando.');
    process.exit(1);
  }

  const user = Users[0];
  const username = user.Username;
  const sub = user.Attributes?.find((a) => a.Name === 'sub')?.Value;
  if (!username) {
    console.error('El usuario encontrado no tiene Username; abortando.');
    process.exit(1);
  }

  await cognito.send(
    new AdminAddUserToGroupCommand({
      GroupName: 'ADMIN',
      UserPoolId: userPoolId,
      Username: username,
    }),
  );

  console.log(
    JSON.stringify({
      at: new Date().toISOString(),
      action: 'AdminAddUserToGroup',
      group: 'ADMIN',
      userPoolId,
      username,
      sub: sub ?? null,
      awsProfile: process.env.AWS_PROFILE ?? 'default',
    }),
  );
  console.log(
    'Listo. El usuario debe cerrar sesión y volver a entrar para que su token incluya el grupo ADMIN.',
  );
}

main().catch((err) => {
  console.error('Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
