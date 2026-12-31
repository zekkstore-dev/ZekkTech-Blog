import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const postId = typeof body?.postId === 'string' ? body.postId.trim() : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const rawEmail = typeof body?.email === 'string' ? body.email : '';
    const content = typeof body?.content === 'string' ? body.content.trim() : '';
    const token = typeof body?.token === 'string' ? body.token : '';
    const normalizedEmail = rawEmail.trim().toLowerCase();

    if (!postId || !name || !normalizedEmail || !content) {
      return NextResponse.json(
        { error: 'Nama, email, dan komentar wajib diisi.' },
        { status: 400 }
      );
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return NextResponse.json(
        { error: 'Format email tidak valid.' },
        { status: 400 }
      );
    }

    // Validasi Cloudflare Turnstile jika secret key dikonfigurasi
    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
    if (turnstileSecret) {
      if (!token) {
        return NextResponse.json(
          { error: 'Verifikasi keamanan (Turnstile) belum selesai.' },
          { status: 400 }
        );
      }

      const verifyFormData = new URLSearchParams();
      verifyFormData.append('secret', turnstileSecret);
      verifyFormData.append('response', token);

      const verifyRes = await fetch(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: verifyFormData.toString(),
        }
      );

      const verifyData = await verifyRes.json();

      if (!verifyData.success) {
        return NextResponse.json(
          { error: 'Verifikasi keamanan gagal. Silakan muat ulang captcha lalu coba lagi.' },
          { status: 403 }
        );
      }
    }

    const admin = createAdminSupabaseClient();
    const supabase = admin ?? (await createServerSupabaseClient());

    // Pastikan email tercatat di daftar subscribers (case-insensitive via admin client
    // agar tidak terhalang RLS anon). Jika belum terdaftar, daftarkan otomatis saat berkomentar.
    let existingSubscriber = false;
    if (admin) {
      const { data: subscriber } = await admin
        .from('subscribers')
        .select('id')
        .ilike('email', normalizedEmail)
        .limit(1)
        .maybeSingle();
      existingSubscriber = Boolean(subscriber);
    }

    if (!existingSubscriber) {
      const { error: subscribeError } = await supabase
        .from('subscribers')
        .insert([{ email: normalizedEmail }]);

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

    // Simpan komentar untuk dimoderasi admin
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
