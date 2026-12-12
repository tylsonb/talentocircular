import { requireUser } from '@/lib/auth/server';
import { getMyProfile } from '@/lib/api/mine';
import { ProfileForm } from '@/components/profile/profile-form';

export const dynamic = 'force-dynamic';

export default async function MiPerfilPage() {
  const session = await requireUser();
  const profile = await getMyProfile(session).catch(() => null);

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <h1 className="text-2xl font-bold">Mi perfil</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Tu nombre visible, comuna y bio son públicos. Tu nombre, apellido,
        correo y teléfono son privados.
      </p>
      <div className="mt-6 rounded-xl border bg-card p-6 shadow-sm">
        <ProfileForm
          mode="edit"
          initial={{
            displayName: profile?.displayName ?? '',
            firstName: profile?.firstName ?? '',
            lastName: profile?.lastName ?? '',
            bio: profile?.bio ?? '',
            city: profile?.city ?? '',
            commune: profile?.commune ?? '',
            modality: (profile?.modality as 'ONLINE' | 'IN_PERSON' | 'HYBRID' | undefined) ?? undefined,
            portfolioUrl: profile?.portfolioUrl ?? '',
            phone: profile?.phone ?? '',
          }}
        />
      </div>
    </main>
  );
}
