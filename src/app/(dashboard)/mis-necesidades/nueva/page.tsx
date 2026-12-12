import { requireUser } from '@/lib/auth/server';
import { listCategories } from '@/lib/api/public';
import { PublicationForm } from '@/components/marketplace/publication-form';

export const dynamic = 'force-dynamic';

export default async function NuevaNecesidadPage() {
  await requireUser();
  const categories = (await listCategories().catch(() => [])).map((c) => ({
    id: c.id,
    name: c.name,
  }));

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <h1 className="text-2xl font-bold">Nueva necesidad</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Describe lo que necesitas que alguien haga por ti.
      </p>
      <div className="mt-6 rounded-xl border bg-card p-6 shadow-sm">
        <PublicationForm kind="need" categories={categories} />
      </div>
    </main>
  );
}
