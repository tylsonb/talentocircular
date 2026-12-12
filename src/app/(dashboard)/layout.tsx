import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/server';
import { getMyProfile } from '@/lib/api/mine';

// §16.2: segunda barrera — el middleware no es la única. Además, sin perfil
// en Users el usuario se manda a /onboarding (que vive fuera de este grupo).
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireUser();
  const profile = await getMyProfile(session).catch(() => null);
  if (!profile) redirect('/onboarding');
  return <>{children}</>;
}
