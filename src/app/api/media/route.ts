import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { listR2Files, deleteFromR2, getFromR2, uploadToR2 } from '@/lib/r2/storage';
import { getR2PublicUrl } from '@/lib/r2/client';
import { deriveCompanionOgKey } from '@/lib/thumbnails';
import { generateOgJpegBuffer } from '@/lib/thumbnails-server';

/**
 * Middleware cek autentikasi admin
 */
async function requireAdmin() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');
}

/**
 * GET /api/media
 * Ambil daftar file dari R2 bucket, sekaligus tandai apakah file covers/ punya companion OG JPEG.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    const prefix = searchParams.get('prefix') ?? undefined;
    const includeOg = searchParams.get('includeOg') === 'true';

    // Ambil daftar og/ juga saat melihat all atau covers/ untuk status badge OG
    const needsOgLookup = !prefix || prefix === 'covers/';
    const [rawFiles, ogFiles] = await Promise.all([
      listR2Files(prefix),
      needsOgLookup ? listR2Files('og/') : Promise.resolve([]),
    ]);

    const ogKeySet = new Set(ogFiles.map((f) => f.key));

    const visibleFiles = rawFiles
      .filter((f) => includeOg || !f.key.startsWith('og/'))
      .sort(
        (a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime()
      )
      .map((f) => {
        const companionOgKey = deriveCompanionOgKey(f.key);
        const hasOg = companionOgKey ? ogKeySet.has(companionOgKey) : false;
        return {
          ...f,
          hasOg,
          ogUrl: hasOg && companionOgKey ? getR2PublicUrl(companionOgKey) : null,
        };
      });

    return NextResponse.json({ files: visibleFiles });
  } catch (error: unknown) {
    const status = error instanceof Error && error.message === 'Unauthorized' ? 401 : 500;
    const message = error instanceof Error ? error.message : 'Gagal mengambil daftar media';
    return NextResponse.json({ error: message }, { status });
  }
}

/**
 * POST /api/media
 * Aksi tambahan admin — contoh: { "action": "ensure-og", "key": "covers/..." }
 * untuk membuat companion OG JPEG (1200x630) bagi cover lama tanpa perlu re-upload.
 */
export async function POST(request: NextRequest) {
  try {
    await requireAdmin();

    const body = await request.json();
    const action = body?.action as string | undefined;
    const key = body?.key as string | undefined;

    if (action !== 'ensure-og' || !key) {
      return NextResponse.json(
        { error: 'Parameter action="ensure-og" dan key wajib diisi' },
        { status: 400 }
      );
    }

    const ogKey = deriveCompanionOgKey(key);
    if (!ogKey) {
      return NextResponse.json(
        { error: 'Key harus berada di folder covers/' },
        { status: 400 }
      );
    }

    const sourceBuffer = await getFromR2(key);
    const ogBuffer = await generateOgJpegBuffer(sourceBuffer);
    const ogUrl = await uploadToR2(ogKey, ogBuffer, 'image/jpeg');

    return NextResponse.json({
      success: true,
      ogKey,
      ogUrl,
      size: ogBuffer.length,
    });
  } catch (error: unknown) {
    const status = error instanceof Error && error.message === 'Unauthorized' ? 401 : 500;
    const message = error instanceof Error ? error.message : 'Gagal memproses OG thumbnail';
    return NextResponse.json({ error: message }, { status });
  }
}

/**
 * DELETE /api/media
 * Hapus file dari R2 (dan companion OG JPEG-nya jika berada di folder covers/)
 */
export async function DELETE(request: NextRequest) {
  try {
    await requireAdmin();

    const body = await request.json();
    const key = body?.key as string | undefined;

    if (!key) {
      return NextResponse.json({ error: 'Key file wajib disertakan' }, { status: 400 });
    }

    await deleteFromR2(key);

    // Bersihkan companion OG JPEG agar tidak jadi file yatim di R2
    const companionOgKey = deriveCompanionOgKey(key);
    if (companionOgKey) {
      try {
        await deleteFromR2(companionOgKey);
      } catch {
        // Abaikan jika companion OG memang belum ada
      }
    }

    return NextResponse.json({ success: true, message: `File "${key}" berhasil dihapus` });
  } catch (error: unknown) {
    const status = error instanceof Error && error.message === 'Unauthorized' ? 401 : 500;
    const message = error instanceof Error ? error.message : 'Gagal menghapus file';
    return NextResponse.json({ error: message }, { status });
  }
}
