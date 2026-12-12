import { AgreementsList } from '@/components/agreements/agreements-list';

export const dynamic = 'force-dynamic';

export default function IntercambiosPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Intercambios</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Tus acuerdos de intercambio y su estado.
      </p>
      <div className="mt-6">
        <AgreementsList />
      </div>
    </main>
  );
}
