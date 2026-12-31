import { createClient } from '@supabase/supabase-js';

/**
 * Klien Supabase server-only dengan Service Role Key.
 * Dipakai di Route Handler (API) untuk operasi yang perlu bypass RLS anon,
 * seperti pencatatan views (`page_views` + `posts.views`) dan pengecekan `subscribers`.
 * Jangan pernah import file ini di Client Component.
 */
export function createAdminSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey || url.includes('your-project')) {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
