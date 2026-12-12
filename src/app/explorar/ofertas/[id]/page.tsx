import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MapPin, MonitorSmartphone, Clock, User } from 'lucide-react';
import { getPublicOffer } from '@/lib/api/public';
import { getServerSession } from '@/lib/auth/server';

export const dynamic = 'force-dynamic';

const MODALITY_LABEL: Record<string, string> = {
  ONLINE: 'Online',
  IN_PERSON: 'Presencial',
  HYBRID: 'Híbrida',
};

export default async function OfferDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [offer, session] = await Promise.all([
    getPublicOffer(id).catch(() => null),
    getServerSession(),
  ]);
  if (!offer) notFound();

  const place = [offer.commune, offer.city].filter(Boolean).join(', ');
  const proposeHref = session
    ? `/propuestas/nueva?offerId=${offer.id}`
    : `/iniciar-sesion?next=${encodeURIComponent(`/explorar/ofertas/${offer.id}`)}`;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/explorar" className="text-sm text-primary hover:underline">
        ← Volver a explorar
      </Link>
      <article className="mt-4 rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {offer.categoryName && (
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
              {offer.categoryName}
            </span>
          )}
          {offer.skillName && (
            <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
              {offer.skillName}
            </span>
          )}
          <span className="rounded-full border px-2.5 py-0.5 text-xs">Oferta</span>
        </div>
        <h1 className="mt-3 text-2xl font-bold">{offer.title}</h1>
        <div className="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground">
          {offer.modality && (
            <span className="inline-flex items-center gap-1">
              <MonitorSmartphone className="h-4 w-4" aria-hidden />
              {MODALITY_LABEL[offer.modality] ?? offer.modality}
            </span>
          )}
          {place && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4" aria-hidden /> {place}
            </span>
          )}
          {offer.estimatedHours != null && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-4 w-4" aria-hidden /> ~{offer.estimatedHours} h
            </span>
          )}
        </div>
        <p className="mt-4 whitespace-pre-line text-sm leading-relaxed">
          {offer.description}
        </p>
        {offer.availability && (
          <p className="mt-3 text-sm">
            <span className="font-medium">Disponibilidad: </span>
            {offer.availability}
          </p>
        )}
        {offer.requirements && (
          <p className="mt-1 text-sm">
            <span className="font-medium">Requisitos: </span>
            {offer.requirements}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <Link
            href={`/perfiles/${offer.ownerId}`}
            className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
          >
            <User className="h-4 w-4" aria-hidden />
            {offer.ownerDisplayName ?? 'Ver perfil'}
          </Link>
          <Link
            href={proposeHref}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            {session ? 'Proponer intercambio' : 'Inicia sesión para proponer'}
          </Link>
        </div>
      </article>
    </main>
  );
}
