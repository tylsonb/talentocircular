'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  CheckCircle2,
  Circle,
  Clock,
  PartyPopper,
} from 'lucide-react';
import { client } from '@/lib/amplify/client';
import { Button } from '@/components/ui/button';
import { STATUS_CLASS, STATUS_LABEL, termsOf } from './agreements-list';

type Detail = {
  id: string;
  status: string | null;
  termsSnapshot: string | null;
  acceptedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  participantAId: string | null;
  participantBId: string | null;
  confirmedByA: boolean | null;
  confirmedByB: boolean | null;
  iAmA: boolean | null;
  counterpartId: string | null;
  counterpartDisplayName: string | null;
  confirmations: { participantId: string | null; notes: string | null; confirmedAt: string | null }[] | null;
};

const STEPS = ['ACCEPTED', 'IN_PROGRESS', 'COMPLETED'] as const;
const STEP_LABEL = { ACCEPTED: 'Aceptado', IN_PROGRESS: 'En curso', COMPLETED: 'Completado' } as const;

export function AgreementDetail({ id }: { id: string }) {
  const [a, setA] = useState<Detail | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    client.queries
      .getAgreementDetail({ id })
      .then((res) => setA(res.data as Detail | null))
      .catch(() => setError(true));
  }, [id]);

  async function call(op: 'start' | 'confirm') {
    setBusy(true);
    try {
      const res =
        op === 'start'
          ? await client.mutations.startAgreement({ id })
          : await client.mutations.confirmCommitment({ id });
      if (res.errors?.length) return;
      setA(res.data as Detail);
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return (
      <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        No pudimos cargar el intercambio.{' '}
        <Link href="/intercambios" className="text-primary hover:underline">
          Volver a intercambios
        </Link>
      </p>
    );
  }
  if (!a) return <div className="h-64 animate-pulse rounded-2xl border bg-muted/40" />;

  const t = termsOf(a.termsSnapshot);
  const stepIdx = STEPS.indexOf(a.status as (typeof STEPS)[number]);
  const myConfirmed = a.iAmA ? a.confirmedByA : a.confirmedByB;
  const theirConfirmed = a.iAmA ? a.confirmedByB : a.confirmedByA;

  return (
    <div className="space-y-6">
      {/* Stepper */}
      <div className="flex items-center gap-0 rounded-2xl border bg-card p-5">
        {STEPS.map((s, i) => (
          <div key={s} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center">
              {i < stepIdx || a.status === 'COMPLETED' ? (
                <CheckCircle2 className="h-7 w-7 text-emerald-500" aria-hidden />
              ) : i === stepIdx ? (
                <Circle className="h-7 w-7 fill-emerald-500 text-emerald-500" aria-hidden />
              ) : (
                <Circle className="h-7 w-7 text-muted-foreground/40" aria-hidden />
              )}
              <span
                className={`mt-1 text-xs font-medium ${i <= stepIdx ? 'text-emerald-700' : 'text-muted-foreground'}`}
              >
                {STEP_LABEL[s]}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={`mx-2 h-0.5 flex-1 rounded ${i < stepIdx ? 'bg-emerald-500' : 'bg-muted'}`}
              />
            )}
          </div>
        ))}
      </div>

      {a.status === 'COMPLETED' && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 p-5">
          <PartyPopper className="h-8 w-8 text-emerald-600" aria-hidden />
          <div>
            <p className="font-semibold text-emerald-800">¡Intercambio completado!</p>
            <p className="text-sm text-emerald-700">
              Ambas partes confirmaron el cumplimiento. +1 intercambio para cada uno.
            </p>
          </div>
        </div>
      )}

      {/* Términos */}
      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Términos del acuerdo</h2>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_CLASS[a.status ?? ''] ?? 'bg-muted'}`}
          >
            {STATUS_LABEL[a.status ?? ''] ?? a.status}
          </span>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-emerald-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Tú das
            </p>
            <p className="mt-1 font-medium">{t.offered?.title ?? '—'}</p>
            {t.offered?.hours && (
              <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-muted-foreground">
                <Clock className="h-3.5 w-3.5" aria-hidden /> ~{t.offered.hours} h
              </p>
            )}
          </div>
          <div className="rounded-xl bg-amber-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
              Tú recibes
            </p>
            <p className="mt-1 font-medium">{t.requested?.title ?? '—'}</p>
            {t.requested?.hours && (
              <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-muted-foreground">
                <Clock className="h-3.5 w-3.5" aria-hidden /> ~{t.requested.hours} h
              </p>
            )}
          </div>
        </div>
        {(t as { modality?: string; dueDate?: string; conditions?: string }).conditions && (
          <p className="mt-3 text-sm text-muted-foreground">
            <span className="font-medium">Condiciones: </span>
            {(t as { conditions?: string }).conditions}
          </p>
        )}
      </div>

      {/* Confirmaciones */}
      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <h2 className="font-semibold">Confirmación de cumplimiento</h2>
        <ul className="mt-3 space-y-2 text-sm">
          <li className="flex items-center gap-2">
            {myConfirmed ? (
              <Check className="h-4 w-4 text-emerald-600" aria-hidden />
            ) : (
              <Circle className="h-4 w-4 text-muted-foreground/40" aria-hidden />
            )}
            Tú {myConfirmed ? '— confirmado' : '— pendiente'}
          </li>
          <li className="flex items-center gap-2">
            {theirConfirmed ? (
              <Check className="h-4 w-4 text-emerald-600" aria-hidden />
            ) : (
              <Circle className="h-4 w-4 text-muted-foreground/40" aria-hidden />
            )}
            <Link href={`/perfiles/${a.counterpartId}`} className="text-primary hover:underline">
              {a.counterpartDisplayName}
            </Link>{' '}
            {theirConfirmed ? '— confirmado' : '— pendiente'}
          </li>
        </ul>
        <div className="mt-4 flex gap-2">
          {a.status === 'ACCEPTED' && (
            <Button disabled={busy} onClick={() => call('start')}>
              Iniciar intercambio
            </Button>
          )}
          {(a.status === 'IN_PROGRESS' || a.status === 'ACCEPTED') && !myConfirmed && (
            <Button
              variant={a.status === 'ACCEPTED' ? 'outline' : 'default'}
              disabled={busy}
              onClick={() => call('confirm')}
            >
              Confirmar cumplimiento
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

