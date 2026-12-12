import { requireUser } from '@/lib/auth/server';

export default async function OnboardingPage() {
  const session = await requireUser();
  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="text-2xl font-bold">Bienvenido/a</h1>
      <p className="mt-2 text-muted-foreground">
        Cuenta confirmada: {session.email ?? session.userId}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        La creación de perfil llega en TC-011.
      </p>
    </main>
  );
}
