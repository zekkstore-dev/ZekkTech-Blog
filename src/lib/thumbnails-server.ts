import fs from 'fs';
import path from 'path';
import {
  DEFAULT_OG_HEIGHT,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_WIDTH,
  deriveCompanionOgUrl,
} from './thumbnails';

const MAX_OG_BYTES = 240 * 1024; // Keep well under WhatsApp's 300KB OG image limit

/**
 * Generate a WhatsApp / social-media safe 1200x630 progressive JPEG under 240KB.
 */
export async function generateOgJpegBuffer(sourceBuffer: Buffer): Promise<Buffer> {
  const sharp = (await import('sharp')).default;
  let jpegBuffer = await sharp(sourceBuffer)
    .rotate()
    .resize(1200, 630, { fit: 'cover', position: 'centre' })
    .flatten({ background: '#0f172a' })
    .jpeg({ quality: 82, progressive: true, mozjpeg: true })
    .toBuffer();

  if (jpegBuffer.length > MAX_OG_BYTES) {
    jpegBuffer = await sharp(sourceBuffer)
      .rotate()
      .resize(1200, 630, { fit: 'cover', position: 'centre' })
      .flatten({ background: '#0f172a' })
      .jpeg({ quality: 70, progressive: true, mozjpeg: true })
      .toBuffer();
  }

  return Buffer.from(jpegBuffer);
}

export interface ResolvedOgImage {
  url: string;
  width: number;
  height: number;
  type?: string;
}

async function urlExists(url: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      signal: controller.signal,
      next: { revalidate: 3600 },
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resolve the best social-sharing / WhatsApp-compatible OG image for an article.
 *
 * Priority:
 * 1. Auto-generated companion JPEG in Cloudflare R2 (`og/<cover-stem>.jpg`) —
 *    always stays in sync when cover is updated from Admin Dashboard, 1200x630 JPEG.
 * 2. Legacy static JPEG committed in `public/images/og/<slug>.jpg` (if present).
 * 3. Article `cover_url` directly (fallback if external or non-R2).
 * 4. Default site banner `/images/og/home.jpg` (1200x630 JPEG).
 */
export async function resolvePostOgImage(
  coverUrl: string | null | undefined,
  slug: string
): Promise<ResolvedOgImage> {
  // 1. Companion R2 OG JPEG (matches the current cover_url dynamically!)
  const companionOgUrl = deriveCompanionOgUrl(coverUrl);
  if (companionOgUrl && (await urlExists(companionOgUrl))) {
    return {
      url: companionOgUrl,
      width: DEFAULT_OG_WIDTH,
      height: DEFAULT_OG_HEIGHT,
      type: 'image/jpeg',
    };
  }

  // 2. Legacy static JPEG in public/images/og/<slug>.jpg
  const staticOgPath = path.join(process.cwd(), 'public', 'images', 'og', `${slug}.jpg`);
  if (fs.existsSync(staticOgPath)) {
    return {
      url: `/images/og/${slug}.jpg`,
      width: DEFAULT_OG_WIDTH,
      height: DEFAULT_OG_HEIGHT,
      type: 'image/jpeg',
    };
  }

  // 3. Direct cover_url if present
  if (coverUrl && coverUrl.trim().length > 0) {
    return {
      url: coverUrl.trim(),
      width: DEFAULT_OG_WIDTH,
      height: DEFAULT_OG_HEIGHT,
    };
  }

  // 4. Site-wide 1200x630 JPEG banner fallback (never tiny transparent logo)
  return {
    url: DEFAULT_OG_IMAGE,
    width: DEFAULT_OG_WIDTH,
    height: DEFAULT_OG_HEIGHT,
    type: 'image/jpeg',
  };
}
