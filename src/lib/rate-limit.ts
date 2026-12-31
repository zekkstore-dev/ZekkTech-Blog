import { createAdminSupabaseClient } from '@/lib/supabase/admin';

type HeaderReader = {
  get(name: string): string | null;
};

/**
 * Ambil IP pengunjung dari header Cloudflare / Vercel / Reverse Proxy.
 */
export function extractClientIp(headerStore: HeaderReader): string {
  const cfIp = headerStore.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim().slice(0, 64);

  const forwarded = headerStore.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }

  const realIp = headerStore.get('x-real-ip');
  if (realIp) return realIp.trim().slice(0, 64);

  return 'unknown';
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Rate limiter server-side berbasis Supabase (`api_rate_limits`) via service_role.
 * Aman untuk lingkungan serverless (Vercel), dan fail-open rapi bila tabel
 * migrasi belum sempat dijalankan oleh admin.
 */
export async function checkAndRecordRateLimit(opts: {
  scope: string;
  identifier: string;
  limit: number;
  windowMs: number;
  recordAttempt?: boolean;
}): Promise<RateLimitResult> {
  const { scope, identifier, limit, windowMs, recordAttempt = true } = opts;
  const admin = createAdminSupabaseClient();

  if (!admin) {
    return { allowed: true, remaining: limit, retryAfterSeconds: 0 };
  }

  const normalizedId = identifier.trim().toLowerCase().slice(0, 160) || 'unknown';
  const windowStartIso = new Date(Date.now() - windowMs).toISOString();

  try {
    const { data: recentRows, error: countError } = await admin
      .from('api_rate_limits')
      .select('created_at')
      .eq('scope', scope)
      .eq('identifier', normalizedId)
      .gte('created_at', windowStartIso)
      .order('created_at', { ascending: true });

    if (countError) {
      // Tabel api_rate_limits belum dibuat sebelum SQL migrasi dijalankan
      return { allowed: true, remaining: limit, retryAfterSeconds: 0 };
    }

    const used = recentRows?.length ?? 0;

    if (used >= limit) {
      const oldestMs = recentRows?.[0]?.created_at
        ? new Date(recentRows[0].created_at).getTime()
        : Date.now();
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldestMs + windowMs - Date.now()) / 1000)
      );
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    if (recordAttempt) {
      await admin.from('api_rate_limits').insert([
        {
          scope,
          identifier: normalizedId,
        },
      ]);

      // Bersihkan baris lama (> 24 jam) secara probabilistik (~5%) agar tabel tetap ramping
      if (Math.random() < 0.05) {
        const pruneBefore = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        void admin.from('api_rate_limits').delete().lt('created_at', pruneBefore);
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, limit - used - (recordAttempt ? 1 : 0)),
      retryAfterSeconds: 0,
    };
  } catch {
    return { allowed: true, remaining: limit, retryAfterSeconds: 0 };
  }
}

/**
 * Hapus catatan rate limit untuk scope+identifier tertentu (dipakai setelah login sukses).
 */
export async function clearRateLimit(scope: string, identifier: string): Promise<void> {
  const admin = createAdminSupabaseClient();
  if (!admin) return;
  try {
    await admin
      .from('api_rate_limits')
      .delete()
      .eq('scope', scope)
      .eq('identifier', identifier.trim().toLowerCase().slice(0, 160));
  } catch {
    // Abaikan jika tabel belum tersedia
  }
}

/**
 * Validasi terpusat Cloudflare Turnstile untuk seluruh endpoint publik & login admin.
 */
export async function verifyTurnstileToken(
  token: string,
  clientIp?: string
): Promise<{ ok: boolean; error?: string; status?: number }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    return { ok: true };
  }

  if (!token || !token.trim()) {
    return {
      ok: false,
      status: 400,
      error: 'Verifikasi keamanan (Turnstile) belum selesai. Silakan tunggu sebentar lalu coba lagi.',
    };
  }

  try {
    const body = new URLSearchParams();
    body.append('secret', secret);
    body.append('response', token.trim());
    if (clientIp && clientIp !== 'unknown') {
      body.append('remoteip', clientIp);
    }

    const res = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      }
    );

    const data = await res.json();
    if (!data?.success) {
      return {
        ok: false,
        status: 403,
        error: 'Verifikasi keamanan gagal atau kedaluwarsa. Silakan muat ulang captcha lalu coba lagi.',
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Gagal menghubungi layanan verifikasi keamanan. Coba lagi sesaat lagi.',
    };
  }
}
