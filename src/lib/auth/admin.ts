import { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { createServerSupabaseClient } from '@/lib/supabase/server';

/**
 * Validasi solo-admin (atau allowlist email di env ADMIN_EMAIL).
 * - Jika `ADMIN_EMAIL` diset (bisa dipisah koma), email user wajib cocok persis.
 * - Jika `ADMIN_EMAIL` belum diset di environment, hanya akun dengan
 *   `app_metadata.role === 'admin'` (hanya bisa diset oleh service_role) yang diizinkan.
 */
export function isAdminUser(user: User | null | undefined): boolean {
  if (!user || !user.email) return false;

  const allowlist = (process.env.ADMIN_EMAIL || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (allowlist.length > 0) {
    return allowlist.includes(user.email.trim().toLowerCase());
  }

  return user.app_metadata?.role === 'admin';
}

/**
 * Ambil user admin yang terautentikasi di Server Component / Server Action / Route Handler.
 * Mengembalikan `null` bila belum login atau bukan akun admin yang diizinkan.
 */
export async function getAdminUser(): Promise<User | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || supabaseUrl.includes('your-project')) {
    return null;
  }

  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!isAdminUser(user)) {
      return null;
    }

    return user;
  } catch {
    return null;
  }
}

/**
 * Guard standar untuk seluruh Route Handler admin (`/api/upload`, `/api/media`,
 * `/api/revalidate`, `/api/health`, `/api/admin/*`).
 */
export async function requireAdminApi(): Promise<
  { user: User; errorResponse?: undefined } | { user?: undefined; errorResponse: NextResponse }
> {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        errorResponse: NextResponse.json(
          { error: 'Unauthorized — silakan login sebagai admin.' },
          { status: 401 }
        ),
      };
    }

    if (!isAdminUser(user)) {
      return {
        errorResponse: NextResponse.json(
          { error: 'Forbidden — akun ini tidak memiliki hak akses admin.' },
          { status: 403 }
        ),
      };
    }

    return { user };
  } catch {
    return {
      errorResponse: NextResponse.json(
        { error: 'Unauthorized — gagal memvalidasi sesi.' },
        { status: 401 }
      ),
    };
  }
}
