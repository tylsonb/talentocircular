import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MapPin, MonitorSmartphone, Clock, User, CalendarDays } from 'lucide-react';
import { getPublicNeed } from '@/lib/api/public';
import { getServerSession } from '@/lib/auth/server';

export const dynamic = 'force-dynamic';

const MODALITY_LABEL: Record<string, string> = {
  ONLINE: 'Online',
  IN_PERSON: 'Presencial',
  HYBRID: 'Híbrida',
};

export default async function NeedDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [need, session] = await Promise.all([
    getPublicNeed(id).catch(() => null),
    getServerSession(),
  ]);
  if (!need) notFound();

  const place = [need.commune, need.city].filter(Boolean).join(', ');
  const proposeHref = session
    ? `/propuestas/nueva?needId=${need.id}`
    : `/iniciar-sesion?next=${encodeURIComponent(`/explorar/necesidades/${need.id}`)}`;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/explorar?tipo=necesidades" className="text-sm text-primary hover:underline">
        ← Volver a explorar
      </Link>
      <article className="mt-4 rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {need.categoryName && (
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
              {need.categoryName}
            </span>
          )}
          {need.skillName && (
            <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
              {need.skillName}
            </span>
          )}
          <span className="rounded-full border px-2.5 py-0.5 text-xs">Necesidad</span>
        </div>
        <h1 className="mt-3 text-2xl font-bold">{need.title}</h1>
        <div className="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground">
          {need.modality && (
            <span className="inline-flex items-center gap-1">
              <MonitorSmartphone className="h-4 w-4" aria-hidden />
              {MODALITY_LABEL[need.modality] ?? need.modality}
            </span>
          )}
          {place && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4" aria-hidden /> {place}
            </span>
          )}
          {need.expectedHours != null && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-4 w-4" aria-hidden /> ~{need.expectedHours} h
            </span>
          )}
          {need.deadline && (
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-4 w-4" aria-hidden /> antes del {need.deadline}
            </span>
          )}
        </div>
        <p className="mt-4 whitespace-pre-line text-sm leading-relaxed">
          {need.description}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <Link
            href={`/perfiles/${need.ownerId}`}
            className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
          >
            <User className="h-4 w-4" aria-hidden />
            {need.ownerDisplayName ?? 'Ver perfil'}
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
