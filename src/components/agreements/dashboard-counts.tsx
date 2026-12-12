'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Handshake, Inbox, Sparkles } from 'lucide-react';
import { client } from '@/lib/amplify/client';

export function DashboardCounts() {
  const [counts, setCounts] = useState<{
    matches?: number;
    pendingProposals?: number;
    agreements?: number;
  } | null>(null);

  useEffect(() => {
    Promise.all([
      client.queries.getMyMatches(),
      client.queries.listMyProposals(),
      client.queries.listMyAgreements(),
    ])
      .then(([m, p, a]) =>
        setCounts({
          matches: m.data?.length ?? 0,
          pendingProposals:
            p.data?.filter(
              (x) => x?.status === 'PENDING' && x?.direction === 'RECEIVED',
            ).length ?? 0,
          agreements:
            a.data?.filter((x) => x?.status !== 'CANCELLED').length ?? 0,
        }),
      )
      .catch(() => setCounts({}));
  }, []);

  const cards = [
    {
      href: '/coincidencias',
      icon: Sparkles,
      value: counts?.matches,
      label: 'coincidencias',
    },
    {
      href: '/propuestas',
      icon: Inbox,
      value: counts?.pendingProposals,
      label: 'propuestas por responder',
    },
    {
      href: '/intercambios',
      icon: Handshake,
      value: counts?.agreements,
      label: 'intercambios',
    },
  ];

  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-3">
      {cards.map((c) => (
        <Link
          key={c.href}
          href={c.href}
          className="rounded-xl border bg-card p-5 shadow-sm hover:shadow-md"
        >
          <c.icon className="h-6 w-6 text-primary" aria-hidden />
          <p className="mt-2 text-2xl font-bold">
            {counts == null || c.value == null ? '…' : c.value}
          </p>
          <p className="text-sm text-muted-foreground">{c.label}</p>
        </Link>
      ))}
    </div>
  );
}
