import { NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { createPublicSupabaseClient } from '@/lib/supabase/public';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Pola bot/crawler/previewer umum agar kunjungan non-manusia tidak menggelembungkan views
const BOT_UA_REGEX =
  /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|discordbot|pinterest|bingpreview|headlesschrome|lighthouse|pagespeed|curl\/|wget\/|python-requests|axios|go-http-client|node-fetch|undici|prerender|uptime|monitor/i;

// Cooldown server-side per (post_id + ip + user_agent) untuk mencegah spam refresh
const SERVER_DEDUPE_WINDOW_MS = 10 * 60 * 1000; // 10 menit

function extractClientIp(req: Request): string | null {
  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim().slice(0, 64);

  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }

  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim().slice(0, 64);

  return null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const postId = searchParams.get('postId')?.trim() || '';

  if (!UUID_REGEX.test(postId)) {
    return NextResponse.json({ error: 'postId tidak valid' }, { status: 400 });
  }

  try {
    const supabase = createAdminSupabaseClient() ?? createPublicSupabaseClient();
    const { data, error } = await supabase
      .from('posts')
      .select('views')
      .eq('id', postId)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'Artikel tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json(
      { views: data.views ?? 0 },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json({ error: 'Gagal memuat views' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const postId = typeof body?.postId === 'string' ? body.postId.trim() : '';

    if (!UUID_REGEX.test(postId)) {
      return NextResponse.json({ error: 'postId tidak valid' }, { status: 400 });
    }

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return NextResponse.json(
        { error: 'Konfigurasi database belum lengkap' },
        { status: 503 }
      );
    }

    // Pastikan artikel ada dan berstatus published
    const { data: post, error: postErr } = await admin
      .from('posts')
      .select('id, views, published')
      .eq('id', postId)
      .maybeSingle();

    if (postErr || !post || !post.published) {
      return NextResponse.json({ error: 'Artikel tidak ditemukan' }, { status: 404 });
    }

    const userAgent = (req.headers.get('user-agent') || '').trim().slice(0, 500);
    const clientIp = extractClientIp(req);

    // Abaikan bot / crawler / link preview
    if (!userAgent || BOT_UA_REGEX.test(userAgent)) {
      return NextResponse.json(
        { views: post.views ?? 0, incremented: false, reason: 'bot' },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Cek cooldown server-side untuk (post_id + ip_address + user_agent)
    if (clientIp) {
      const cutoffIso = new Date(Date.now() - SERVER_DEDUPE_WINDOW_MS).toISOString();
      const { count: recentCount } = await admin
        .from('page_views')
        .select('id', { count: 'exact', head: true })
        .eq('post_id', postId)
        .eq('ip_address', clientIp)
        .eq('user_agent', userAgent)
        .gte('viewed_at', cutoffIso);

      if ((recentCount ?? 0) > 0) {
        return NextResponse.json(
          { views: post.views ?? 0, incremented: false, reason: 'cooldown' },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }
    }

    const beforeViews = post.views ?? 0;

    // Catat kunjungan di page_views menggunakan service_role.
    // Jika trigger on_page_view_insert aktif, posts.views ikut bertambah +1 otomatis.
    const { error: insertErr } = await admin.from('page_views').insert([
      {
        post_id: postId,
        ip_address: clientIp,
        user_agent: userAgent,
      },
    ]);

    if (insertErr) {
      console.error('Insert page_views error:', insertErr);
      return NextResponse.json({ error: 'Gagal mencatat views' }, { status: 500 });
    }

    // Baca ulang posts.views + jumlah baris page_views untuk menjamin akurasi:
    // - Tidak pernah double-increment bila trigger sudah jalan
    // - Tetap ter-update meski trigger belum terpasang
    const [{ data: updatedPost }, { count: pvCount }] = await Promise.all([
      admin.from('posts').select('views').eq('id', postId).single(),
      admin
        .from('page_views')
        .select('id', { count: 'exact', head: true })
        .eq('post_id', postId),
    ]);

    const afterTriggerViews = updatedPost?.views ?? beforeViews;
    const expectedMin = Math.max(beforeViews + 1, pvCount ?? 0);
    const finalViews = Math.max(afterTriggerViews, expectedMin);

    if (afterTriggerViews < finalViews) {
      await admin.from('posts').update({ views: finalViews }).eq('id', postId);
    }

    return NextResponse.json(
      { views: finalViews, incremented: true },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Views API error:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
