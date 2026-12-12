import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MapPin, MonitorSmartphone, Star, Link2, User } from 'lucide-react';
import { getPublicProfile } from '@/lib/api/public';

export const dynamic = 'force-dynamic';

const MODALITY_LABEL: Record<string, string> = {
  ONLINE: 'Online',
  IN_PERSON: 'Presencial',
  HYBRID: 'Híbrida',
};

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getPublicProfile(id).catch(() => null);
  if (!profile) notFound();

  const place = [profile.commune, profile.city].filter(Boolean).join(', ');
  const r = profile.rating;

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <article className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <User className="h-8 w-8" aria-hidden />
          </span>
          <div>
            <h1 className="text-2xl font-bold">
              {profile.displayName ?? 'Miembro'}
            </h1>
            <div className="mt-1 flex flex-wrap gap-3 text-sm text-muted-foreground">
              {place && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4" aria-hidden /> {place}
                </span>
              )}
              {profile.modality && (
                <span className="inline-flex items-center gap-1">
                  <MonitorSmartphone className="h-4 w-4" aria-hidden />
                  {MODALITY_LABEL[profile.modality] ?? profile.modality}
                </span>
              )}
            </div>
          </div>
        </div>
        {profile.bio && (
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed">
            {profile.bio}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
          <span className="inline-flex items-center gap-1">
            <Star className="h-4 w-4 text-primary" aria-hidden />
            {r?.total
              ? `${r.average?.toFixed(1)} (${r.total} reseñas)`
              : 'Sin reseñas aún'}
          </span>
          {r?.completedExchanges ? (
            <span>{r.completedExchanges} intercambios completados</span>
          ) : null}
          {profile.portfolioUrl && (
            <a
              href={profile.portfolioUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              <Link2 className="h-4 w-4" aria-hidden /> Portafolio
            </a>
          )}
        </div>
      </article>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        <Link href="/explorar" className="text-primary hover:underline">
          ← Explorar publicaciones
        </Link>
      </p>
    </main>
  );
}
