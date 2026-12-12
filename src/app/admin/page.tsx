import { requireAdmin } from '@/lib/auth/server';

export default async function AdminPage() {
  const session = await requireAdmin();
  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="text-2xl font-bold">Administración</h1>
      <p className="mt-2 text-muted-foreground">
        Sesión de administrador: {session.email ?? session.userId}
      </p>
    </main>
  );
}
