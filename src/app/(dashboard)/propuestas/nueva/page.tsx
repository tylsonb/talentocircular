import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/server';
import { getPublicNeed, getPublicOffer } from '@/lib/api/public';
import { listMyOffers } from '@/lib/api/mine';
import { ProposalForm } from '@/components/proposals/proposal-form';

export const dynamic = 'force-dynamic';

export default async function NuevaPropuestaPage({
  searchParams,
}: {
  searchParams: Promise<{
    offerId?: string;
    needId?: string;
    myOfferId?: string;
  }>;
}) {
  const { offerId, needId, myOfferId } = await searchParams;
  const session = await requireUser();

  const their = offerId
    ? await getPublicOffer(offerId).catch(() => null)
    : needId
      ? await getPublicNeed(needId).catch(() => null)
      : null;
  if (!their || !their.id || !their.ownerId) notFound();
  if (their.ownerId === session.userId) redirect('/explorar');

  const myOffers = (await listMyOffers(session).catch(() => []))
    .filter((o) => o.status === 'ACTIVE')
    .map((o) => ({ id: o.id, title: o.title, estimatedHours: o.estimatedHours ?? null }));

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <h1 className="text-2xl font-bold">Proponer intercambio</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Define qué ofreces y qué recibes a cambio. La otra persona podrá aceptar
        o rechazar tu propuesta.
      </p>
      <div className="mt-6 rounded-xl border bg-card p-6 shadow-sm">
        <ProposalForm
          their={{
            id: their.id,
            kind: offerId ? 'offer' : 'need',
            title: their.title ?? '',
            hours:
              ('estimatedHours' in their ? their.estimatedHours : null) ??
              ('expectedHours' in their ? their.expectedHours : null) ??
              null,
            ownerId: their.ownerId,
            ownerDisplayName: their.ownerDisplayName ?? null,
          }}
          myOffers={myOffers}
          preselectMyOfferId={myOfferId}
        />
      </div>
    </main>
  );
}
