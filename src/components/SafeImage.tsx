'use client';

import { useState, type ReactNode } from 'react';

interface SafeImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  fallback?: ReactNode;
}

/**
 * Lightweight image component with automatic broken-URL fallback.
 * Uses native <img> because next.config.ts sets images.unoptimized=true
 * (assets are pre-optimized WebP served directly from Cloudflare R2).
 */
export default function SafeImage({
  src,
  alt,
  className = '',
  loading = 'lazy',
  fetchPriority,
  fallback = null,
}: SafeImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cleanSrc = src?.trim() || '';

  if (!cleanSrc || failedSrc === cleanSrc) {
    return <>{fallback}</>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cleanSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      onError={() => setFailedSrc(cleanSrc)}
      className={className}
    />
  );
}
