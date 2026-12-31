'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isAdminUser } from '@/lib/auth/admin';
import {
  checkAndRecordRateLimit,
  clearRateLimit,
  extractClientIp,
  verifyTurnstileToken,
} from '@/lib/rate-limit';

const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 menit
const MAX_ATTEMPTS_PER_PAIR = 5; // Maks 5 gagal per (IP + email) dalam 15 menit
const MAX_ATTEMPTS_PER_IP = 12; // Maks 12 percobaan per IP dalam 15 menit

async function checkLegacyLoginAttempts(email: string, ip: string): Promise<boolean> {
  const admin = createAdminSupabaseClient();
  if (!admin) return true;

  const windowStart = new Date(Date.now() - LOGIN_WINDOW_MS).toISOString();
  const normalizedEmail = email.toLowerCase();

  // Coba cek berdasarkan (email + ip) jika kolom ip_address sudah dimigrasi
  const { count, error } = await admin
    .from('login_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('email', normalizedEmail)
    .eq('ip_address', ip)
    .gte('attempted_at', windowStart);

  if (!error) {
    return (count ?? 0) < MAX_ATTEMPTS_PER_PAIR;
  }

  // Fallback sementara sebelum SQL migrasi menambah kolom ip_address
  const { count: fallbackCount, error: fallbackError } = await admin
    .from('login_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('email', normalizedEmail)
    .gte('attempted_at', windowStart);

  if (fallbackError) return true;
  return (fallbackCount ?? 0) < MAX_ATTEMPTS_PER_PAIR;
}

async function recordLegacyLoginAttempt(email: string, ip: string): Promise<void> {
  const admin = createAdminSupabaseClient();
  if (!admin) return;
  const normalizedEmail = email.toLowerCase();

  const { error } = await admin
    .from('login_attempts')
    .insert([{ email: normalizedEmail, ip_address: ip }]);

  if (error) {
    // Fallback bila kolom ip_address belum dimigrasi
    await admin.from('login_attempts').insert([{ email: normalizedEmail }]);
  }
}

async function clearLegacyLoginAttempts(email: string, ip: string): Promise<void> {
  const admin = createAdminSupabaseClient();
  if (!admin) return;
  const normalizedEmail = email.toLowerCase();

  const { error } = await admin
    .from('login_attempts')
    .delete()
    .eq('email', normalizedEmail)
    .eq('ip_address', ip);

  if (error) {
    await admin.from('login_attempts').delete().eq('email', normalizedEmail);
  }
}

export type LoginState = {
  error?: string;
  success?: boolean;
  attemptId?: number;
};

export async function loginAction(
  prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const attemptId = (prevState.attemptId ?? 0) + 1;
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');
  const turnstileToken = String(formData.get('turnstileToken') || '');

  if (!email || !password) {
    return { error: 'Email dan password wajib diisi.', attemptId };
  }

  const reqHeaders = await headers();
  const clientIp = extractClientIp(reqHeaders);

  // 1. Validasi Cloudflare Turnstile
  const turnstile = await verifyTurnstileToken(turnstileToken, clientIp);
  if (!turnstile.ok) {
    return { error: turnstile.error || 'Verifikasi keamanan gagal.', attemptId };
  }

  // 2. Dual rate limiting server-side via service_role (IP global + pasangan IP:email)
  // Mencegah brute force sekaligus mencegah attacker mengunci email admin dari IP lain
  const ipRate = await checkAndRecordRateLimit({
    scope: 'admin_login_ip',
    identifier: clientIp,
    limit: MAX_ATTEMPTS_PER_IP,
    windowMs: LOGIN_WINDOW_MS,
  });
  if (!ipRate.allowed) {
    const mins = Math.max(1, Math.ceil(ipRate.retryAfterSeconds / 60));
    return {
      error: `Terlalu banyak percobaan login dari jaringan ini. Coba lagi dalam ${mins} menit.`,
      attemptId,
    };
  }

  const pairKey = `${clientIp}:${email}`;
  const pairRate = await checkAndRecordRateLimit({
    scope: 'admin_login_pair',
    identifier: pairKey,
    limit: MAX_ATTEMPTS_PER_PAIR,
    windowMs: LOGIN_WINDOW_MS,
  });
  const legacyAllowed = await checkLegacyLoginAttempts(email, clientIp);

  if (!pairRate.allowed || !legacyAllowed) {
    return {
      error: 'Terlalu banyak percobaan gagal untuk akun ini. Silakan coba lagi dalam 15 menit.',
      attemptId,
    };
  }

  await recordLegacyLoginAttempt(email, clientIp);

  // 3. Autentikasi Supabase Auth + verifikasi ketat solo-admin allowlist
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data?.user) {
    return { error: 'Email atau password salah.', attemptId };
  }

  if (!isAdminUser(data.user)) {
    await supabase.auth.signOut();
    return {
      error: 'Akun ini tidak terdaftar sebagai admin ZekkTech.',
      attemptId,
    };
  }

  // 4. Bersihkan counter percobaan gagal untuk pasangan IP:email ini
  await Promise.allSettled([
    clearRateLimit('admin_login_pair', pairKey),
    clearLegacyLoginAttempts(email, clientIp),
  ]);

  return { success: true, attemptId };
}

export async function logoutAction(): Promise<void> {
  try {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
  } catch {
    // Tetap redirect ke halaman login meski sesi sudah habis
  }
  redirect('/admin-zt/login');
}
