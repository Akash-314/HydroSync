import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyAdminSession } from '@/lib/supabase/auth-guard';
import { AdminShell } from '@/components/admin/admin-shell';

export const metadata: Metadata = {
  title: 'HydroSync Portal | Management Workspace',
  description: 'Restricted management workspace for HydroSync Innovations LLP.',
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = 'force-dynamic';

const PUBLIC_ADMIN_AUTH_ROUTES = ['/admin/login', '/admin/reset-password'];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headerList = await headers();
  const pathname = headerList.get('x-pathname') || '';
  const isPublicAuthRoute = PUBLIC_ADMIN_AUTH_ROUTES.includes(pathname);

  if (isPublicAuthRoute) {
    return <AdminShell adminUser={null}>{children}</AdminShell>;
  }

  const session = await verifyAdminSession();

  if (!session.authenticated || !session.adminUser) {
    if (session.user) {
      redirect('/access-denied');
    }
    redirect('/admin/login');
  }

  const adminUserData = {
    email: session.adminUser.email,
    fullName: session.adminUser.full_name,
    role: session.adminUser.role,
  };

  return <AdminShell adminUser={adminUserData}>{children}</AdminShell>;
}
