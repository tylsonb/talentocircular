import { requireUser } from '@/lib/auth/server';

// §16.2: segunda barrera — el middleware no es la única.
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireUser();
  return <>{children}</>;
}
