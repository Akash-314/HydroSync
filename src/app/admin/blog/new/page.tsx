import * as React from 'react';
import { BlogEditor } from '@/components/admin/blog-editor';
import { requireAdminOrRedirect } from '@/lib/supabase/auth-guard';

export const dynamic = 'force-dynamic';

export default async function NewBlogPostPage() {
  await requireAdminOrRedirect('/admin/blog/new');
  return <BlogEditor isNew={true} />;
}

