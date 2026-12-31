import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import {
  checkAndRecordRateLimit,
  extractClientIp,
  verifyTurnstileToken,
} from '@/lib/rate-limit';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COMMENT_LIMIT_PER_WINDOW = 5;
const COMMENT_WINDOW_MS = 10 * 60 * 1000; // 10 menit

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const postId = typeof body?.postId === 'string' ? body.postId.trim() : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const rawEmail = typeof body?.email === 'string' ? body.email : '';
    const content = typeof body?.content === 'string' ? body.content.trim() : '';
    const token = typeof body?.token === 'string' ? body.token : '';
    const normalizedEmail = rawEmail.trim().toLowerCase();

    if (!postId || !UUID_REGEX.test(postId) || !name || !normalizedEmail || !content) {
      return NextResponse.json(
        { error: 'Nama, email, dan komentar wajib diisi dengan benar.' },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return NextResponse.json(
        { error: 'Format email tidak valid.' },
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

    // 2. IP Rate Limiting server-side (maks 5 komentar / 10 menit per IP)
    const rate = await checkAndRecordRateLimit({
      scope: 'comments_ip',
      identifier: clientIp,
      limit: COMMENT_LIMIT_PER_WINDOW,
      windowMs: COMMENT_WINDOW_MS,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak pengiriman komentar. Silakan coba lagi dalam ${Math.max(1, Math.ceil(rate.retryAfterSeconds / 60))} menit.`,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.retryAfterSeconds) },
        }
      );
    }

    const admin = createAdminSupabaseClient();
    const supabase = admin ?? (await createServerSupabaseClient());

    // Pastikan artikel tujuan ada dan berstatus published
    const { data: post } = await supabase
      .from('posts')
      .select('id, published')
      .eq('id', postId)
      .maybeSingle();

    if (!post || !post.published) {
      return NextResponse.json(
        { error: 'Artikel tidak ditemukan.' },
        { status: 404 }
      );
    }

    // Pastikan email tercatat di daftar subscribers (case-insensitive via admin client).
    // Jika belum terdaftar, daftarkan otomatis saat berkomentar.
    let existingSubscriber: { id: string; status?: string | null } | null = null;
    if (admin) {
      const { data: subscriber } = await admin
        .from('subscribers')
        .select('id, status')
        .ilike('email', normalizedEmail)
        .limit(1)
        .maybeSingle();
      existingSubscriber = subscriber;
    }

    if (!existingSubscriber) {
      const { error: subscribeError } = await supabase
        .from('subscribers')
        .insert([{ email: normalizedEmail, status: 'active' }]);

      if (subscribeError && subscribeError.code !== '23505') {
        console.error('Auto-subscribe on comment error:', subscribeError);
        return NextResponse.json(
          {
            error: 'Anda harus berlangganan Newsletter terlebih dahulu sebelum bisa berkomentar.',
            code: 'NOT_SUBSCRIBED',
          },
          { status: 403 }
        );
      }
    }

    // Simpan komentar untuk dimoderasi admin (selalu is_approved: false dari publik)
    const { error: commentError } = await supabase
      .from('comments')
      .insert([
        {
          post_id: postId,
          user_name: name.slice(0, 80),
          user_email: normalizedEmail,
          content: content.slice(0, 2000),
          is_approved: false,
        },
      ]);

    if (commentError) {
      console.error('Insert Comment Error:', commentError);
      return NextResponse.json(
        { error: 'Gagal mengirim komentar. Coba lagi nanti.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      subscribed: true,
      email: normalizedEmail,
      message: 'Komentar terkirim! Akan ditampilkan setelah disetujui Admin.',
    });
  } catch (err) {
    console.error('Comments API Error:', err);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server.' },
      { status: 500 }
    );
  }
}
