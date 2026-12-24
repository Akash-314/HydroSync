import { getSupabaseBrowserClient, isSupabaseConfigured } from './client';

export interface BrowserUploadResult {
  success: boolean;
  path: string | null;
  error: string | null;
}

export async function uploadResumeFromBrowser(
  file: File,
  category: 'internship' | 'career' = 'internship'
): Promise<BrowserUploadResult> {
  if (!isSupabaseConfigured()) {
    return {
      success: false,
      path: null,
      error: 'Supabase storage is not configured yet. Attachment cannot be uploaded.',
    };
  }

  const client = getSupabaseBrowserClient();
  if (!client) {
    return { success: false, path: null, error: 'Could not initialize browser storage client.' };
  }

  const ext = file.name.split('.').pop()?.toLowerCase();
  const allowedExtensions = ['pdf', 'doc', 'docx', 'zip'];
  if (!ext || !allowedExtensions.includes(ext)) {
    return {
      success: false,
      path: null,
      error: 'Invalid file format. Allowed formats: PDF, DOC, DOCX, ZIP.',
    };
  }

  if (file.size > 10 * 1024 * 1024) {
    return {
      success: false,
      path: null,
      error: 'File size exceeds maximum allowed limit of 10 MB.',
    };
  }

  const timestamp = new Date().toISOString().slice(0, 10);
  const randomSuffix = Math.random().toString(36).substring(2, 10);
  const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
  const filePath = `${category}/${timestamp}/${Date.now()}_${randomSuffix}_${cleanName}`;

  try {
    const { data, error } = await client.storage
      .from('application-attachments')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      return { success: false, path: null, error: error.message };
    }
    return { success: true, path: data.path, error: null };
  } catch (err: unknown) {
    return {
      success: false,
      path: null,
      error: err instanceof Error ? err.message : 'Unknown upload error',
    };
  }
}
