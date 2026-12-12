'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, Check, MapPin, Sparkles } from 'lucide-react';
import { client } from '@/lib/amplify/client';
import { appErrorCode } from '@/lib/api/errors';

type Match = {
  id: string;
  kind: 'OFFER_FOR_MY_NEED' | 'NEED_FOR_MY_OFFER';
  score: number | null;
  reciprocal: boolean | null;
  reasons: (string | null)[] | null;
  myPublicationId: string | null;
  myPublicationTitle: string | null;
  theirOffer: {
    id: string;
    title?: string | null;
    estimatedHours?: number | null;
    modality?: string | null;
    city?: string | null;
    ownerDisplayName?: string | null;
  } | null;
  theirNeed: {
    id: string;
    title?: string | null;
    expectedHours?: number | null;
    modality?: string | null;
    city?: string | null;
    ownerDisplayName?: string | null;
  } | null;
  counterpart: { id: string; displayName?: string | null; city?: string | null } | null;
};

const initials = (name?: string | null) =>
  (name ?? '?')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

export function MatchesList() {
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    client.queries
      .getMyMatches()
      .then((res) => {
        if (res.errors?.length) {
          setError(appErrorCode(res) ?? 'ERROR');
          return;
        }
        setMatches((res.data ?? []).filter(Boolean) as unknown as Match[]);
      })
      .catch(() => setError('ERROR'));
  }, []);

  if (error) {
    return (
      <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        No pudimos cargar tus coincidencias. Intenta nuevamente.
      </p>
    );
  }
  if (!matches) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-48 animate-pulse rounded-2xl border bg-muted/40" />
        ))}
      </div>
    );
  }
  if (matches.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border bg-card p-10 text-center">
        <Sparkles className="h-10 w-10 text-emerald-500" aria-hidden />
        <p className="font-medium">Aún no hay coincidencias</p>
        <p className="max-w-md text-sm text-muted-foreground">
          Publica una oferta y una necesidad para que el mercado encuentre
          intercambios recíprocos para ti.
        </p>
        <Link
          href="/mis-ofertas/nueva"
          className="mt-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Publicar una oferta
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {matches.map((m) => {
        const theirs = m.theirOffer ?? m.theirNeed;
        if (!theirs) return null;
        const isOffer = m.kind === 'OFFER_FOR_MY_NEED';
        const proposeHref = isOffer
          ? `/propuestas/nueva?offerId=${theirs.id}`
          : `/propuestas/nueva?needId=${theirs.id}&myOfferId=${m.myPublicationId}`;
        const detailHref = isOffer
          ? `/explorar/ofertas/${theirs.id}`
          : `/explorar/necesidades/${theirs.id}`;
        const score = Math.min(100, Math.round(m.score ?? 0));
        return (
          <article
            key={m.id}
            className="overflow-hidden rounded-2xl border bg-card shadow-sm transition-shadow hover:shadow-md"
          >
            <div
              className={`h-1.5 ${m.reciprocal ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : 'bg-muted'}`}
            />
            <div className="p-5">
              <div className="flex items-center justify-between gap-2">
                {m.reciprocal ? (
                  <span className="rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 px-3 py-1 text-xs font-semibold text-white">
                    Recíproca
                  </span>
                ) : (
                  <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                    Coincidencia
                  </span>
                )}
                <span className="text-xs font-medium text-muted-foreground">
                  {score} pts
                </span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                  style={{ width: `${score}%` }}
                />
              </div>

              <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">
                    {isOffer ? 'Tu necesidad' : 'Tu oferta'}
                  </p>
                  <p className="truncate text-sm font-semibold">
                    {m.myPublicationTitle}
                  </p>
                </div>
                <ArrowLeftRight
                  className="h-5 w-5 shrink-0 text-emerald-500"
                  aria-hidden
                />
                <div className="min-w-0 text-right">
                  <p className="text-xs text-muted-foreground">
                    {isOffer ? 'Su oferta' : 'Su necesidad'}
                  </p>
                  <Link
                    href={detailHref}
                    className="truncate text-sm font-semibold text-primary hover:underline"
                  >
                    {theirs.title}
                  </Link>
                </div>
              </div>

              <ul className="mt-4 space-y-1.5">
                {(m.reasons ?? []).filter(Boolean).map((r) => (
                  <li key={r} className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden />
                    {r}
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex items-center justify-between border-t pt-3">
                <Link
                  href={`/perfiles/${m.counterpart?.id}`}
                  className="inline-flex items-center gap-2 text-sm"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
                    {initials(m.counterpart?.displayName)}
                  </span>
                  <span>
                    <span className="block font-medium">
                      {m.counterpart?.displayName}
                    </span>
                    {m.counterpart?.city && (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3" aria-hidden />
                        {m.counterpart.city}
                      </span>
                    )}
                  </span>
                </Link>
                <Link
                  href={proposeHref}
                  className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
                >
                  Proponer intercambio
                </Link>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
