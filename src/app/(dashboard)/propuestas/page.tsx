import Link from 'next/link';
import { ProposalsList } from '@/components/proposals/proposals-list';

export const dynamic = 'force-dynamic';

export default function PropuestasPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Propuestas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Gestiona los intercambios que te proponen y los que envías.
          </p>
        </div>
        <Link
          href="/coincidencias"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Ver coincidencias
        </Link>
      </div>
      <div className="mt-6">
        <ProposalsList />
      </div>
    </main>
  );
}
