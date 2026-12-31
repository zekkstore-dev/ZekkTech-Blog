import type { Metadata } from 'next';

export const DEFAULT_OG_IMAGE = '/images/og/home.jpg';
export const DEFAULT_OG_WIDTH = 1200;
export const DEFAULT_OG_HEIGHT = 630;

export type UploadFolder =
  | 'covers'
  | 'content'
  | 'avatars'
  | 'documents'
  | 'portfolios'
  | 'certificates'
  | 'organizations';

/**
 * Derive the R2 companion OG JPEG key from a cover storage key.
 * Example: "covers/1798677268486-sampul.webp" -> "og/1798677268486-sampul.jpg"
 */
export function deriveCompanionOgKey(key: string): string | null {
  if (!key || !key.startsWith('covers/')) return null;
  const filename = key.slice('covers/'.length);
  if (!filename) return null;
  const stem = filename.replace(/\.[^.]+$/, '');
  if (!stem) return null;
  return `og/${stem}.jpg`;
}

/**
 * Derive the public companion OG JPEG URL from an R2 cover URL.
 * Example: "https://.../covers/1798677268486-sampul.webp"
 *       -> "https://.../og/1798677268486-sampul.jpg"
 */
export function deriveCompanionOgUrl(coverUrl: string | null | undefined): string | null {
  if (!coverUrl) return null;
  try {
    const parsed = new URL(coverUrl);
    const match = parsed.pathname.match(/^\/covers\/(.+)$/);
    if (!match) return null;
    const stem = match[1].replace(/\.[^.]+$/, '');
    if (!stem) return null;
    parsed.pathname = `/og/${stem}.jpg`;
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Extract the R2 object key from a public URL (e.g. "covers/123-sampul.webp").
 */
export function extractR2KeyFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const cleanPath = parsed.pathname.replace(/^\/+/, '');
    return cleanPath || null;
  } catch {
    return null;
  }
}

/**
 * Check if a URL points to a WebP image (unsupported by WhatsApp OG preview).
 */
export function isWebpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /\.webp(?:[?#].*)?$/i.test(url);
}

/**
 * Check if a URL points to a PDF document.
 */
export function isPdfUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return lower.includes('.pdf') || lower.includes('/documents/');
}

/**
 * Build consistent OpenGraph & Twitter metadata with guaranteed thumbnail images,
 * preventing Next.js shallow metadata override from dropping layout.tsx og:image.
 */
export function buildPageSocialMetadata({
  title,
  description,
  url,
  type = 'website',
  image = DEFAULT_OG_IMAGE,
  imageAlt = 'ZekkTech Blog',
  imageWidth = DEFAULT_OG_WIDTH,
  imageHeight = DEFAULT_OG_HEIGHT,
}: {
  title: string;
  description: string;
  url: string;
  type?: 'website' | 'article' | 'profile';
  image?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
}): Pick<Metadata, 'openGraph' | 'twitter'> {
  return {
    openGraph: {
      title,
      description,
      url,
      type,
      siteName: 'ZekkTech Blog',
      locale: 'id_ID',
      images: [
        {
          url: image,
          width: imageWidth,
          height: imageHeight,
          alt: imageAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
      creator: '@zakariamp',
    },
  };
}

/**
 * Format bytes to human-readable KB/MB string.
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

/**
 * Evaluate whether natural dimensions match a target aspect ratio within tolerance.
 */
export function checkAspectRatio(
  width: number,
  height: number,
  targetRatio: number,
  tolerance = 0.14
): { ratio: number; matches: boolean; label: string } {
  if (!width || !height) {
    return { ratio: 0, matches: false, label: 'Tidak diketahui' };
  }
  const ratio = +(width / height).toFixed(2);
  const diff = Math.abs(ratio - targetRatio) / targetRatio;
  const matches = diff <= tolerance;

  let label = `${ratio}:1`;
  if (Math.abs(ratio - 16 / 9) < 0.08) label = '16:9';
  else if (Math.abs(ratio - 4 / 3) < 0.08) label = '4:3';
  else if (Math.abs(ratio - 1) < 0.08) label = '1:1';
  else if (Math.abs(ratio - 3 / 2) < 0.08) label = '3:2';

  return { ratio, matches, label };
}
