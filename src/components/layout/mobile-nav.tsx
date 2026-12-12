'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';

export function MobileNav({
  links,
  loggedIn,
}: {
  links: { href: string; label: string }[];
  loggedIn: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="rounded-md p-2 hover:bg-accent"
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {open && (
        <nav className="absolute left-0 right-0 top-full border-b bg-background px-4 py-3 shadow-sm">
          <ul className="flex flex-col gap-2 text-sm">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-md px-2 py-1.5 hover:bg-accent"
                >
                  {l.label}
                </Link>
              </li>
            ))}
            {!loggedIn && (
              <>
                <li>
                  <Link
                    href="/iniciar-sesion"
                    onClick={() => setOpen(false)}
                    className="block rounded-md px-2 py-1.5 hover:bg-accent"
                  >
                    Iniciar sesión
                  </Link>
                </li>
                <li>
                  <Link
                    href="/registro"
                    onClick={() => setOpen(false)}
                    className="block rounded-md bg-primary px-2 py-1.5 text-primary-foreground"
                  >
                    Registrarme
                  </Link>
                </li>
              </>
            )}
          </ul>
        </nav>
      )}
    </div>
  );
}
