import Link from 'next/link';
import { Megaphone, Search, User } from 'lucide-react';
import { requireUser } from '@/lib/auth/server';
import { getMyProfile, listMyNeeds, listMyOffers } from '@/lib/api/mine';
import { DashboardCounts } from '@/components/agreements/dashboard-counts';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const session = await requireUser();
  const [profile, offers, needs] = await Promise.all([
    getMyProfile(session).catch(() => null),
    listMyOffers(session).catch(() => []),
    listMyNeeds(session).catch(() => []),
  ]);
  const active = (s: string | null | undefined) =>
    ['ACTIVE', 'PAUSED'].includes(s ?? '');

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-500 to-cyan-500 p-6 text-white shadow-md md:p-8">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" aria-hidden />
        <h1 className="relative text-2xl font-bold md:text-3xl">
          Hola, {profile?.displayName ?? session.email ?? 'colega'}
        </h1>
        <p className="relative mt-1 max-w-lg text-emerald-50">
          Este es tu panel de intercambio: publica, encuentra coincidencias y
          cierra tratos sin dinero de por medio.
        </p>
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link
          href="/mis-ofertas"
          className="rounded-xl border bg-card p-5 shadow-sm hover:shadow-md"
        >
          <Megaphone className="h-6 w-6 text-primary" aria-hidden />
          <p className="mt-2 text-2xl font-bold">
            {offers.filter((o) => active(o.status)).length}
          </p>
          <p className="text-sm text-muted-foreground">ofertas activas</p>
        </Link>
        <Link
          href="/mis-necesidades"
          className="rounded-xl border bg-card p-5 shadow-sm hover:shadow-md"
        >
          <Search className="h-6 w-6 text-primary" aria-hidden />
          <p className="mt-2 text-2xl font-bold">
            {needs.filter((n) => active(n.status)).length}
          </p>
          <p className="text-sm text-muted-foreground">necesidades activas</p>
        </Link>
        <Link
          href="/mi-perfil"
          className="rounded-xl border bg-card p-5 shadow-sm hover:shadow-md"
        >
          <User className="h-6 w-6 text-primary" aria-hidden />
          <p className="mt-2 font-semibold">Mi perfil</p>
          <p className="text-sm text-muted-foreground">
            {profile?.profileCompleted ? 'Completo ✓' : 'Incompleto — complétalo'}
          </p>
        </Link>
      </div>

      <DashboardCounts />

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/mis-ofertas/nueva"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Publicar una oferta
        </Link>
        <Link
          href="/mis-necesidades/nueva"
          className="rounded-md border bg-card px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          Publicar una necesidad
        </Link>
        <Link
          href="/explorar"
          className="rounded-md border bg-card px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          Explorar el mercado
        </Link>
      </div>
    </main>
  );
}
