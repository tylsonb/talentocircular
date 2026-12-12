import { requireAdmin } from '@/lib/auth/server';

// §16.2: solo grupo ADMIN; los demás reciben 404.
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();
  return <>{children}</>;
}
