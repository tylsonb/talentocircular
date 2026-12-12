'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Inbox } from 'lucide-react';
import { client } from '@/lib/amplify/client';
import { Button } from '@/components/ui/button';

type Proposal = {
  id: string;
  status: string | null;
  message: string | null;
  direction: string | null;
  proposedTerms: string | null;
  counterpartId: string | null;
  counterpartDisplayName: string | null;
  counterpartCity: string | null;
  senderOfferTitle: string | null;
  receiverOfferTitle: string | null;
  requestedNeedTitle: string | null;
  createdAt: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pendiente',
  ACCEPTED: 'Aceptada',
  REJECTED: 'Rechazada',
  CANCELLED: 'Cancelada',
  NEGOTIATING: 'En negociación',
};

const STATUS_CLASS: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-700',
  ACCEPTED: 'bg-emerald-100 text-emerald-700',
  REJECTED: 'bg-rose-100 text-rose-700',
  CANCELLED: 'bg-muted text-muted-foreground',
};

const termsOf = (p: Proposal) => {
  try {
    // AWSJSON llega doble-encodado.
    let parsed: unknown = p.proposedTerms;
    for (let i = 0; i < 2 && typeof parsed === 'string'; i++) {
      parsed = JSON.parse(parsed);
    }
    if (parsed == null || typeof parsed !== 'object') return {};
    return parsed as {
      offered?: { title?: string };
      requested?: { title?: string };
    };
  } catch {
    return {};
  }
};

export function ProposalsList() {
  const router = useRouter();
  const [items, setItems] = useState<Proposal[] | null>(null);
  const [tab, setTab] = useState<'RECEIVED' | 'SENT'>('RECEIVED');
  const [busy, setBusy] = useState<string | null>(null);

  const load = () =>
    client.queries.listMyProposals().then((res) => {
      if (res.errors?.length) {
        setItems([]);
        return;
      }
      setItems((res.data ?? []).filter(Boolean) as unknown as Proposal[]);
    });

  useEffect(() => {
    load().catch(() => setItems([]));
  }, []);

  async function act(kind: 'accept' | 'reject' | 'cancel', id: string) {
    setBusy(id);
    try {
      const res =
        kind === 'accept'
          ? await client.mutations.acceptProposal({ id })
          : kind === 'reject'
            ? await client.mutations.rejectProposal({ id })
            : await client.mutations.cancelProposal({ id });
      if (res.errors?.length) return;
      if (kind === 'accept') {
        const raw = res.data as unknown;
        const agr = (typeof raw === 'string' ? JSON.parse(raw) : raw) as {
          id?: string;
        };
        if (agr?.id) {
          router.push(`/intercambios/${agr.id}`);
          return;
        }
      }
      await load();
    } finally {
      setBusy(null);
    }
  }

  if (!items) {
    return (
      <div className="space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl border bg-muted/40" />
        ))}
      </div>
    );
  }

  const shown = items.filter((p) => p.direction === tab);
  return (
    <div>
      <div className="flex gap-2">
        {(['RECEIVED', 'SENT'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              tab === t
                ? 'bg-emerald-600 text-white'
                : 'bg-secondary text-secondary-foreground hover:bg-secondary/70'
            }`}
          >
            {t === 'RECEIVED' ? 'Recibidas' : 'Enviadas'}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border bg-card p-10 text-center">
          <Inbox className="h-10 w-10 text-emerald-500" aria-hidden />
          <p className="font-medium">
            {tab === 'RECEIVED'
              ? 'No tienes propuestas recibidas'
              : 'No has enviado propuestas'}
          </p>
          <Link href="/coincidencias" className="text-sm text-primary hover:underline">
            Ver coincidencias →
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {shown.map((p) => {
            const t = termsOf(p);
            const pending = p.status === 'PENDING';
            return (
              <li
                key={p.id}
                className="rounded-2xl border bg-card p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_CLASS[p.status ?? ''] ?? 'bg-muted'}`}
                    >
                      {STATUS_LABEL[p.status ?? ''] ?? p.status}
                    </span>
                    <span className="text-sm font-medium">
                      {p.direction === 'RECEIVED' ? 'de' : 'para'}{' '}
                      <Link
                        href={`/perfiles/${p.counterpartId}`}
                        className="text-primary hover:underline"
                      >
                        {p.counterpartDisplayName}
                      </Link>
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {p.createdAt?.slice(0, 10)}
                  </span>
                </div>
                <p className="mt-2 text-sm">
                  <span className="text-emerald-700">{t.offered?.title ?? p.senderOfferTitle ?? '—'}</span>
                  {' ⇄ '}
                  <span className="text-amber-700">
                    {t.requested?.title ?? p.receiverOfferTitle ?? p.requestedNeedTitle ?? '—'}
                  </span>
                </p>
                {p.message && (
                  <p className="mt-1 text-sm text-muted-foreground">“{p.message}”</p>
                )}
                <div className="mt-3 flex gap-2">
                  {pending && p.direction === 'RECEIVED' && (
                    <>
                      <Button
                        size="sm"
                        disabled={busy === p.id}
                        onClick={() => act('accept', p.id)}
                      >
                        Aceptar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy === p.id}
                        onClick={() => act('reject', p.id)}
                      >
                        Rechazar
                      </Button>
                    </>
                  )}
                  {pending && p.direction === 'SENT' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy === p.id}
                      onClick={() => act('cancel', p.id)}
                    >
                      Cancelar propuesta
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

