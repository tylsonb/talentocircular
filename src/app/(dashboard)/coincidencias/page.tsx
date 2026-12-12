import { MatchesList } from '@/components/matching/matches-list';

export const dynamic = 'force-dynamic';

export default function CoincidenciasPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold">Coincidencias</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Personas cuyas ofertas y necesidades se complementan con las tuyas.
      </p>
      <div className="mt-6">
        <MatchesList />
      </div>
    </main>
  );
}
