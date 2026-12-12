import Link from 'next/link';
import { Recycle } from 'lucide-react';
import { getServerSession } from '@/lib/auth/server';
import { SignOutButton } from './sign-out-button';
import { MobileNav } from './mobile-nav';

const publicLinks = [
  { href: '/#como-funciona', label: 'Cómo funciona' },
  { href: '/explorar', label: 'Explorar' },
];

const memberLinks = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/mis-ofertas', label: 'Mis ofertas' },
  { href: '/mis-necesidades', label: 'Mis necesidades' },
  { href: '/coincidencias', label: 'Coincidencias' },
  { href: '/propuestas', label: 'Propuestas' },
  { href: '/intercambios', label: 'Intercambios' },
  { href: '/mi-perfil', label: 'Mi perfil' },
];

export async function SiteHeader() {
  const session = await getServerSession();
  const links = [
    ...(session ? memberLinks : publicLinks),
    ...(session?.groups.includes('ADMIN')
      ? [{ href: '/admin', label: 'Admin' }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-bold text-primary"
        >
          <Recycle className="h-6 w-6" aria-hidden />
          TalentoCircular
        </Link>
        <nav className="hidden items-center gap-4 text-sm md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {l.label}
            </Link>
          ))}
          {session ? (
            <SignOutButton />
          ) : (
            <>
              <Link href="/iniciar-sesion" className="hover:underline">
                Iniciar sesión
              </Link>
              <Link
                href="/registro"
                className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground hover:opacity-90"
              >
                Registrarme
              </Link>
            </>
          )}
        </nav>
        <MobileNav links={links} loggedIn={!!session} />
      </div>
    </header>
  );
}
