import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

    // Validasi Cloudflare Turnstile jika secret key dikonfigurasi
    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
    if (turnstileSecret) {
      if (!token) {
        return NextResponse.json(
          { error: 'Tunggu verifikasi keamanan (Turnstile) selesai terlebih dahulu.' },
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
          { error: 'Verifikasi keamanan gagal. Silakan coba lagi.' },
          { status: 403 }
        );
      }
    }

    // Gunakan admin client supaya pengecekan email eksisting tidak terhalang RLS anon
    const admin = createAdminSupabaseClient();
    const supabase = admin ?? (await createServerSupabaseClient());

    if (admin) {
      const { data: existing } = await admin
        .from('subscribers')
        .select('id, email')
        .ilike('email', normalizedEmail)
        .limit(1)
        .maybeSingle();

      if (existing) {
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
      .insert([{ email: normalizedEmail }]);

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
