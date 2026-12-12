import { GetCommand } from '@aws-sdk/lib-dynamodb';
import { docClient } from './dynamo';
import { env } from './env';
import { AppError } from './errors';

// §8.1: todo handler mutador rechaza usuarios SUSPENDED aunque el token siga
// vigente. Sin perfil en Users → FORBIDDEN (el perfil es requisito).
export async function assertActiveUser(sub: string): Promise<void> {
  const { Item } = await docClient.send(
    new GetCommand({
      TableName: env.usersTable(),
      Key: { id: sub },
      ProjectionExpression: '#s',
      ExpressionAttributeNames: { '#s': 'status' },
    }),
  );
  if (!Item) throw new AppError('FORBIDDEN');
  if (Item.status === 'SUSPENDED') throw new AppError('USER_SUSPENDED');
}
