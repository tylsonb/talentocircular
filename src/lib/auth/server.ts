import { fetchAuthSession } from 'aws-amplify/auth/server';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { runWithAmplifyServerContext } from '@/lib/amplify/server-runner';

export interface ServerSession {
  userId: string;
  email: string | null;
  groups: string[];
}

// Lee la sesión en servidor desde las cookies (§16.2). null ante cualquier
// error o si no hay tokens válidos.
export async function getServerSession(): Promise<ServerSession | null> {
  try {
    const session = await runWithAmplifyServerContext({
      nextServerContext: { cookies },
      operation: (contextSpec) => fetchAuthSession(contextSpec),
    });
    const accessToken = session.tokens?.accessToken;
    const idToken = session.tokens?.idToken;
    const sub = accessToken?.payload?.sub ?? idToken?.payload?.sub;
    if (typeof sub !== 'string' || sub.length === 0) return null;

    const groupsClaim = accessToken?.payload?.['cognito:groups'];
    const groups = Array.isArray(groupsClaim)
      ? groupsClaim.filter((g): g is string => typeof g === 'string')
      : [];
    const email =
      typeof idToken?.payload?.email === 'string'
        ? idToken.payload.email
        : null;

    return { userId: sub, email, groups };
  } catch {
    return null;
  }
}

export function hasRole(
  session: ServerSession | null,
  role: 'USER' | 'ADMIN',
): boolean {
  return session !== null && session.groups.includes(role);
}

export async function requireUser(): Promise<ServerSession> {
  const session = await getServerSession();
  if (!session) redirect('/iniciar-sesion');
  return session;
}

export async function requireAdmin(): Promise<ServerSession> {
  const session = await requireUser();
  if (!hasRole(session, 'ADMIN')) notFound();
  return session;
}
