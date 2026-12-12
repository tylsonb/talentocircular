import { requireUser } from '@/lib/auth/server';

export default async function DashboardPage() {
  const session = await requireUser();
  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="text-2xl font-bold">Panel</h1>
      <p className="mt-2 text-muted-foreground">
        Sesión activa: {session.email ?? session.userId}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        Tu perfil llega en TC-011.
      </p>
    </main>
  );
}
