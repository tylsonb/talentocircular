import Link from 'next/link';
import { getServerSession } from '@/lib/auth/server';
import { SignOutButton } from './sign-out-button';

export async function SiteHeader() {
  const session = await getServerSession();

  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-semibold">
          TalentoCircular
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          {session ? (
            <>
              <span className="text-muted-foreground">{session.email}</span>
              <Link href="/dashboard" className="hover:underline">
                Panel
              </Link>
              <SignOutButton />
            </>
          ) : (
            <>
              <Link href="/iniciar-sesion" className="hover:underline">
                Iniciar sesión
              </Link>
              <Link
                href="/registro"
                className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground hover:opacity-90"
              >
                Registrarse
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
