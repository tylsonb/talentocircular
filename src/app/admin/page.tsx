import { ShieldCheck } from 'lucide-react';
import { requireAdmin } from '@/lib/auth/server';
import { AdminPanel } from '@/components/admin/admin-panel';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  await requireAdmin();
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <ShieldCheck className="h-6 w-6 text-emerald-600" aria-hidden />
        Panel de administración
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Métricas de la comunidad y listado de usuarios, publicaciones e intercambios.
      </p>
      <div className="mt-8">
        <AdminPanel />
      </div>
    </main>
  );
}
