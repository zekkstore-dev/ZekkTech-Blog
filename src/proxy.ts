import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isAdminUser } from '@/lib/auth/admin';

/**
 * Middleware utama untuk ZekkTech Blog.
 * 
 * Fungsi utama:
 * 1. Me-refresh access token Supabase Auth sebelum expired
 * 2. Memperbarui cookie sesi pada setiap request
 * 3. Memastikan halaman admin terlindungi (sudah di-handle juga oleh admin/layout.tsx)
 * 
 * PENTING: Tanpa middleware ini, cookie sesi Supabase TIDAK akan di-refresh otomatis,
 * sehingga user akan logout tiba-tiba setelah ~1 jam.
 */
export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Kalo supabase belum di-setup, skip middleware
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('your-project')) {
    return supabaseResponse;
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Set cookies di request supaya Server Component bisa baca
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          // Buat response baru dengan cookies yang sudah di-update
          supabaseResponse = NextResponse.next({
            request,
          });
          // Set cookies di response supaya browser bisa simpan
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // PENTING: Jangan pake getSession() — bisa aja dari cache lama.
  // getUser() selalu validasi ke Supabase Auth server + cek solo-admin allowlist.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isAllowedAdmin = isAdminUser(user);

  // Proteksi rute admin-zt (kecuali halaman login)
  if (
    request.nextUrl.pathname.startsWith('/admin-zt') &&
    !request.nextUrl.pathname.startsWith('/admin-zt/login')
  ) {
    if (!isAllowedAdmin) {
      const url = request.nextUrl.clone();
      url.pathname = '/admin-zt/login';
      if (user) {
        url.searchParams.set('error', 'forbidden');
      }
      return NextResponse.redirect(url);
    }
  }

  // Jika admin resmi sudah login dan mencoba mengakses halaman login admin, redirect ke dashboard
  if (request.nextUrl.pathname === '/admin-zt/login') {
    if (isAllowedAdmin) {
      const url = request.nextUrl.clone();
      url.pathname = '/admin-zt';
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}

export const config = {
  // Hanya rute admin yang butuh sesi/proteksi. Sebelumnya matcher mencakup
  // semua path, sehingga supabase.auth.getUser() (validasi jaringan ke
  // Supabase Auth) jalan di setiap request publik dan membakar Fluid
  // Active CPU + function invocations Vercel. Halaman publik tidak
  // memakai sesi login, jadi tidak perlu middleware ini.
  matcher: ['/admin-zt/:path*'],
};
