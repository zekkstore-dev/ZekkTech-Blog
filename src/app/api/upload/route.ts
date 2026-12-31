import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { uploadToR2, createStorageKey } from '@/lib/r2/storage';
import { deriveCompanionOgKey, type UploadFolder } from '@/lib/thumbnails';
import { generateOgJpegBuffer } from '@/lib/thumbnails-server';

const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
];
const ALLOWED_PDF_TYPES = ['application/pdf'];
const ALLOWED_FOLDERS: UploadFolder[] = [
  'covers',
  'content',
  'avatars',
  'documents',
  'portfolios',
  'certificates',
  'organizations',
];
const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export async function POST(request: NextRequest) {
  try {
    // Validasi admin menggunakan getUser() (selalu cek ke server Supabase Auth)
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const rawFolder = (formData.get('folder') as string | null) ?? 'covers';
    const folder: UploadFolder = ALLOWED_FOLDERS.includes(rawFolder as UploadFolder)
      ? (rawFolder as UploadFolder)
      : 'covers';
    const autoCrop = formData.get('autoCrop') === 'true';
    const cropPosition = formData.get('cropPosition') === 'top' ? 'top' : 'centre';

    if (!file) {
      return NextResponse.json({ error: 'File wajib dikirim' }, { status: 400 });
    }

    const isPdf = ALLOWED_PDF_TYPES.includes(file.type);
    const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);

    if (!isPdf && !isImage) {
      return NextResponse.json(
        { error: 'Hanya JPG, PNG, WEBP, GIF, SVG, dan PDF yang diperbolehkan' },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        {
          error: `File terlalu besar. Maksimal 10MB (saat ini: ${(file.size / 1024 / 1024).toFixed(1)}MB)`,
        },
        { status: 400 }
      );
    }

    const originalBuffer = Buffer.from(await file.arrayBuffer());
    const originalSize = originalBuffer.length;
    let buffer: Buffer = originalBuffer;
    let contentType = file.type;
    let fileName = file.name;
    let width: number | undefined;
    let height: number | undefined;

    // Optimasi gambar di server (EXIF rotate + smart resize + WebP)
    // Skip GIF animasi & PDF
    const shouldOptimize =
      isImage && file.type !== 'image/gif' && folder !== 'documents';

    if (shouldOptimize) {
      try {
        const sharp = (await import('sharp')).default;
        let pipeline = sharp(originalBuffer).rotate();

        if (folder === 'covers') {
          pipeline = autoCrop
            ? pipeline.resize(1280, 720, {
                fit: 'cover',
                position: cropPosition,
                withoutEnlargement: true,
              })
            : pipeline.resize(1280, 1280, {
                fit: 'inside',
                withoutEnlargement: true,
              });
        } else if (folder === 'portfolios') {
          pipeline = autoCrop
            ? pipeline.resize(1280, 720, {
                fit: 'cover',
                position: cropPosition,
                withoutEnlargement: true,
              })
            : pipeline.resize(1280, 1280, {
                fit: 'inside',
                withoutEnlargement: true,
              });
        } else if (folder === 'certificates') {
          pipeline = pipeline.resize(1200, 1200, {
            fit: 'inside',
            withoutEnlargement: true,
          });
        } else if (folder === 'avatars') {
          pipeline = pipeline.resize(512, 512, {
            fit: 'cover',
            position: 'centre',
            withoutEnlargement: true,
          });
        } else if (folder === 'organizations') {
          pipeline = pipeline.resize(256, 256, {
            fit: 'inside',
            withoutEnlargement: true,
          });
        } else {
          // content images
          pipeline = pipeline.resize(1600, 1600, {
            fit: 'inside',
            withoutEnlargement: true,
          });
        }

        const { data, info } = await pipeline
          .webp({ quality: folder === 'avatars' ? 84 : 82, effort: 4 })
          .toBuffer({ resolveWithObject: true });

        buffer = Buffer.from(data);
        contentType = 'image/webp';
        fileName = file.name.replace(/\.[^.]+$/, '') + '.webp';
        width = info.width;
        height = info.height;
      } catch (sharpError) {
        console.error('[Server WebP Optimization Failed, uploading original]', sharpError);
      }
    }

    const key = createStorageKey(folder, fileName);
    const publicUrl = await uploadToR2(key, buffer, contentType);

    // Otomatis buat companion OG JPEG (1200x630 < 240KB) untuk folder covers
    // agar link preview WhatsApp / Telegram / Facebook / X selalu tampil tajam!
    let ogUrl: string | null = null;
    if (folder === 'covers' && isImage) {
      const ogKey = deriveCompanionOgKey(key);
      if (ogKey) {
        try {
          const ogBuffer = await generateOgJpegBuffer(originalBuffer);
          ogUrl = await uploadToR2(ogKey, ogBuffer, 'image/jpeg');
        } catch (ogErr) {
          console.error('[OG JPEG Companion Generation Failed]', ogErr);
        }
      }
    }

    return NextResponse.json({
      publicUrl,
      key,
      ogUrl,
      width,
      height,
      size: buffer.length,
      originalSize,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Upload gagal';
    console.error('[R2 Upload Error]', error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
