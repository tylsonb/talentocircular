'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Handshake } from 'lucide-react';
import { client } from '@/lib/amplify/client';

type Agreement = {
  id: string;
  status: string | null;
  acceptedAt: string | null;
  counterpartId: string | null;
  counterpartDisplayName: string | null;
  termsSnapshot: string | null;
};

export const STATUS_LABEL: Record<string, string> = {
  ACCEPTED: 'Aceptado',
  IN_PROGRESS: 'En curso',
  COMPLETED: 'Completado',
  CANCELLED: 'Cancelado',
  DISPUTED: 'En disputa',
};

export const STATUS_CLASS: Record<string, string> = {
  ACCEPTED: 'bg-cyan-100 text-cyan-700',
  IN_PROGRESS: 'bg-amber-100 text-amber-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-muted text-muted-foreground',
};

export const termsOf = (json: unknown) => {
  try {
    // AWSJSON llega doble-encodado (string que contiene un string JSON).
    let parsed: unknown = json;
    for (let i = 0; i < 2 && typeof parsed === 'string'; i++) {
      parsed = JSON.parse(parsed);
    }
    if (parsed == null || typeof parsed !== 'object') return {};
    return parsed as {
      offered?: { title?: string; hours?: number };
      requested?: { title?: string; hours?: number };
    };
  } catch {
    return {};
  }
};

export function AgreementsList() {
  const [items, setItems] = useState<Agreement[] | null>(null);

  useEffect(() => {
    client.queries
      .listMyAgreements()
      .then((res) =>
        setItems((res.data ?? []).filter(Boolean) as unknown as Agreement[]),
      )
      .catch(() => setItems([]));
  }, []);

  if (!items) {
    return (
      <div className="space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl border bg-muted/40" />
        ))}
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border bg-card p-10 text-center">
        <Handshake className="h-10 w-10 text-emerald-500" aria-hidden />
        <p className="font-medium">Aún no tienes intercambios</p>
        <p className="max-w-md text-sm text-muted-foreground">
          Cuando aceptes una propuesta (o acepten la tuya) aparecerá aquí.
        </p>
        <Link href="/propuestas" className="text-sm text-primary hover:underline">
          Ver propuestas →
        </Link>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {items.map((a) => {
        const t = termsOf(a.termsSnapshot);
        return (
          <li key={a.id}>
            <Link
              href={`/intercambios/${a.id}`}
              className="block rounded-2xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_CLASS[a.status ?? ''] ?? 'bg-muted'}`}
                >
                  {STATUS_LABEL[a.status ?? ''] ?? a.status}
                </span>
                <span className="text-xs text-muted-foreground">
                  {a.acceptedAt?.slice(0, 10)}
                </span>
              </div>
              <p className="mt-2 text-sm font-medium">
                con {a.counterpartDisplayName ?? '—'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                <span className="text-emerald-700">{t.offered?.title ?? '—'}</span>
                {' ⇄ '}
                <span className="text-amber-700">{t.requested?.title ?? '—'}</span>
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
