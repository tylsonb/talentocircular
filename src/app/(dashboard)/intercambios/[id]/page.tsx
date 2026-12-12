import Link from 'next/link';
import { AgreementDetail } from '@/components/agreements/agreement-detail';

export const dynamic = 'force-dynamic';

export default async function IntercambioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/intercambios" className="text-sm text-primary hover:underline">
        ← Volver a intercambios
      </Link>
      <div className="mt-4">
        <AgreementDetail id={id} />
      </div>
    </main>
  );
}
