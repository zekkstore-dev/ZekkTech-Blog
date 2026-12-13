import { createClient } from '@supabase/supabase-js';

// Klien Supabase anonim untuk halaman publik (beranda, artikel, kategori,
// sitemap). Sengaja TANPA cookies/sesi: createServerSupabaseClient membaca
// cookies() sehingga setiap halaman yang memakainya dipaksa render dinamis
// per request dan membakar Fluid Active CPU di Vercel. Data publik yang
// dibaca di sini memang terbuka untuk anon (RLS published=true), jadi sesi
// login tidak dibutuhkan. Dengan klien ini halaman bisa ISR/statis.
export function createPublicSupabaseClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}
