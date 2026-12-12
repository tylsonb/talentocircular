import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/server';
import { getMyProfile } from '@/lib/api/mine';
import { ProfileForm } from '@/components/profile/profile-form';

export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
  const session = await requireUser();
  const profile = await getMyProfile(session).catch(() => null);
  if (profile) redirect('/dashboard');

  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-2xl font-bold">¡Bienvenido/a a TalentoCircular!</h1>
      <p className="mt-2 text-muted-foreground">
        Crea tu perfil para empezar a publicar ofertas y necesidades.
      </p>
      <div className="mt-6 rounded-xl border bg-card p-6 shadow-sm">
        <ProfileForm mode="create" />
      </div>
    </main>
  );
}
