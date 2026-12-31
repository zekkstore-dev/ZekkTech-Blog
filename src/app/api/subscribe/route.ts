import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import {
  checkAndRecordRateLimit,
  extractClientIp,
  verifyTurnstileToken,
} from '@/lib/rate-limit';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUBSCRIBE_LIMIT_PER_WINDOW = 5;
const SUBSCRIBE_WINDOW_MS = 10 * 60 * 1000; // 10 menit

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const rawEmail = typeof body?.email === 'string' ? body.email : '';
    const token = typeof body?.token === 'string' ? body.token : '';
    const normalizedEmail = rawEmail.trim().toLowerCase();

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      return NextResponse.json(
        { error: 'Masukkan alamat email yang valid.' },
        { status: 400 }
      );
    }

    const clientIp = extractClientIp(req.headers);

    // 1. Validasi Cloudflare Turnstile
    const turnstile = await verifyTurnstileToken(token, clientIp);
    if (!turnstile.ok) {
      return NextResponse.json(
        { error: turnstile.error || 'Verifikasi keamanan gagal.' },
        { status: turnstile.status || 403 }
      );
    }

    // 2. IP Rate Limiting server-side (maks 5 request / 10 menit per IP)
    const rate = await checkAndRecordRateLimit({
      scope: 'subscribe_ip',
      identifier: clientIp,
      limit: SUBSCRIBE_LIMIT_PER_WINDOW,
      windowMs: SUBSCRIBE_WINDOW_MS,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan pendaftaran. Silakan coba lagi dalam ${Math.max(1, Math.ceil(rate.retryAfterSeconds / 60))} menit.`,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSeconds) },
        }
      );
    }

    // Gunakan admin client supaya pengecekan email eksisting tidak terhalang RLS anon
    const admin = createAdminSupabaseClient();
    const supabase = admin ?? (await createServerSupabaseClient());

    if (admin) {
      const { data: existing } = await admin
        .from('subscribers')
        .select('id, email, status')
        .ilike('email', normalizedEmail)
        .limit(1)
        .maybeSingle();

      if (existing) {
        // Jika sebelumnya sempat unsubscribe, aktifkan kembali dengan mulus
        if (existing.status && existing.status !== 'active') {
          await admin
            .from('subscribers')
            .update({ status: 'active' })
            .eq('id', existing.id);

          return NextResponse.json({
            success: true,
            alreadySubscribed: false,
            reactivated: true,
            email: normalizedEmail,
            message: 'Selamat datang kembali! Langganan email kamu telah diaktifkan lagi.',
          });
        }

        return NextResponse.json({
          success: true,
          alreadySubscribed: true,
          email: normalizedEmail,
          message: 'Email kamu sudah terdaftar! Kamu langsung bisa berkomentar di semua artikel.',
        });
      }
    }

    const { error } = await supabase
      .from('subscribers')
      .insert([{ email: normalizedEmail, status: 'active' }]);

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({
          success: true,
          alreadySubscribed: true,
          email: normalizedEmail,
          message: 'Email kamu sudah terdaftar! Kamu langsung bisa berkomentar di semua artikel.',
        });
      }
      console.error('Supabase Subscribe Error:', error);
      return NextResponse.json(
        { error: 'Gagal berlangganan. Silakan coba lagi.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      alreadySubscribed: false,
      email: normalizedEmail,
      message: 'Berhasil berlangganan! Kamu sekarang bisa berkomentar dan menerima update artikel terbaru.',
    });
  } catch (err) {
    console.error('Subscribe API Error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server.' },
      { status: 500 }
    );
  }
}
