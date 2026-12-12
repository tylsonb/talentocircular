import { fetchAuthSession } from 'aws-amplify/auth/server';
import { NextRequest, NextResponse } from 'next/server';
import { runWithAmplifyServerContext } from '@/lib/amplify/server-runner';

// §16.2: primera barrera (edge). Los layouts/acciones revalidan en servidor
// con requireUser()/requireAdmin().
export async function middleware(request: NextRequest) {
  const response = NextResponse.next();

  let authenticated = false;
  try {
    const session = await runWithAmplifyServerContext({
      nextServerContext: { request, response },
      operation: (contextSpec) => fetchAuthSession(contextSpec),
    });
    authenticated = Boolean(
      session.tokens?.accessToken && session.tokens?.idToken,
    );
  } catch {
    authenticated = false;
  }

  if (!authenticated) {
    const next = request.nextUrl.pathname + request.nextUrl.search;
    const loginUrl = new URL('/iniciar-sesion', request.url);
    loginUrl.searchParams.set('next', next);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/onboarding/:path*',
    '/mis-ofertas/:path*',
    '/mis-necesidades/:path*',
    '/coincidencias/:path*',
    '/propuestas/:path*',
    '/intercambios/:path*',
    '/notificaciones/:path*',
    '/mi-perfil/:path*',
    '/admin/:path*',
  ],
};
