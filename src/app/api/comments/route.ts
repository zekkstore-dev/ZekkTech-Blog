import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function POST(req: Request) {
  try {
    const { postId, name, email, content, token } = await req.json();

    if (!postId || !name || !email || !content || !token) {
      return NextResponse.json(
        { error: 'Semua kolom dan token Cloudflare wajib diisi' },
        { status: 400 }
      );
    }

    // panggil satpam turnstile buat ngecek
    const verifyFormData = new URLSearchParams();
    verifyFormData.append('secret', process.env.TURNSTILE_SECRET_KEY!);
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
        { error: 'Gagal verifikasi captcha ghaib (Turnstile).' },
        { status: 403 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const normalizedEmail = String(email).trim().toLowerCase();

    // cek dia beneran udah subscribe apa numpang lewat doang
    // email dinormalisasi dan dicari tanpa peduli huruf besar kecil,
    // biar yang sudah daftar tidak ditolak gara gara beda kapitalisasi
    const { data: subscriber } = await supabase
      .from('subscribers')
      .select('id')
      .ilike('email', normalizedEmail)
      .limit(1)
      .maybeSingle();

    if (!subscriber) {
      // Pencarian bisa kosong walau email sudah terdaftar, misalnya
      // karena baris lama beda kapitalisasi. Coba daftarkan emailnya:
      // berhasil berarti baru terdaftar, bentrok unik berarti sudah ada.
      const { error: subscribeError } = await supabase
        .from('subscribers')
        .insert([{ email: normalizedEmail }]);

      if (subscribeError && subscribeError.code !== '23505') {
        return NextResponse.json(
          { error: 'Anda harus berlangganan Newsletter terlebih dahulu sebelum bisa berkomentar.' },
          { status: 403 }
        );
      }
    }

    // lempar ke db buat di review admin nanti
    const { error: commentError } = await supabase
      .from('comments')
      .insert([
        {
          post_id: postId,
          user_name: name,
          user_email: normalizedEmail,
          content: content,
          is_approved: false, // Menunggu persetujuan admin
        },
      ]);

    if (commentError) {
      console.error('Insert Comment Error:', commentError);
      return NextResponse.json(
        { error: 'Gagal mengirim komentar. Coba lagi nanti.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, message: 'Komentar terkirim! Menunggu persetujuan Admin.' });
  } catch (err: any) {
    console.error('Comments API Error:', err);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
