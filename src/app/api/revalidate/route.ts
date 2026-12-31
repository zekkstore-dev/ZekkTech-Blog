import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { createServerSupabaseClient } from '@/lib/supabase/server';

/**
 * POST /api/revalidate
 * On-demand ISR revalidation khusus Admin setelah menyimpan artikel,
 * portofolio, sertifikat, atau profil — supaya perubahan thumbnail langsung
 * live tanpa menunggu jendela ISR (300–3600 detik) habis.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const paths: string[] = Array.isArray(body?.paths) ? body.paths : [];
    const tags: string[] = Array.isArray(body?.tags) ? body.tags : [];

    const revalidatedPaths: string[] = [];
    for (const rawPath of paths) {
      if (typeof rawPath === 'string' && rawPath.startsWith('/')) {
        revalidatePath(rawPath);
        revalidatedPaths.push(rawPath);
      }
    }

    const revalidatedTags: string[] = [];
    for (const tag of tags) {
      if (typeof tag === 'string' && tag.trim().length > 0) {
        revalidateTag(tag.trim(), { expire: 0 });
        revalidatedTags.push(tag.trim());
      }
    }

    return NextResponse.json({
      success: true,
      revalidatedPaths,
      revalidatedTags,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal merevalidasi cache';
    console.error('[Revalidate Error]', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
