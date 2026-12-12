import Link from 'next/link';
import { requireUser } from '@/lib/auth/server';
import { listMyOffers } from '@/lib/api/mine';
import { ClosePublicationButton } from '@/components/marketplace/close-publication-button';

export const dynamic = 'force-dynamic';

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Activa',
  PAUSED: 'Pausada',
  CLOSED: 'Cerrada',
  DRAFT: 'Borrador',
  MODERATED: 'Moderada',
};

export default async function MisOfertasPage() {
  const session = await requireUser();
  const offers = await listMyOffers(session).catch(() => []);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Mis ofertas</h1>
        <Link
          href="/mis-ofertas/nueva"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Nueva oferta
        </Link>
      </div>
      {offers.length === 0 ? (
        <p className="mt-8 rounded-md border bg-muted p-8 text-center text-muted-foreground">
          Aún no publicas ofertas.{' '}
          <Link href="/mis-ofertas/nueva" className="text-primary hover:underline">
            Publica la primera
          </Link>
        </p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {offers.map((o) => (
            <li
              key={o.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-sm"
            >
              <div>
                <Link
                  href={`/explorar/ofertas/${o.id}`}
                  className="font-semibold hover:underline"
                >
                  {o.title}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {[o.commune, o.city].filter(Boolean).join(', ') || 'Sin ubicación'} ·{' '}
                  {o.estimatedHours} h
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    o.status === 'ACTIVE'
                      ? 'bg-secondary text-secondary-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {STATUS_LABEL[o.status ?? ''] ?? o.status}
                </span>
                {(o.status === 'ACTIVE' || o.status === 'PAUSED') && (
                  <ClosePublicationButton kind="offer" id={o.id} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
