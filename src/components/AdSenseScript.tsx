'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';

/**
 * Memuat script Google AdSense secara otomatis ketika NEXT_PUBLIC_ADSENSE_CLIENT diatur.
 * Tidak dimuat di halaman /admin-zt agar dashboard admin selalu bersih dari iklan.
 */
export default function AdSenseScript() {
  const pathname = usePathname();
  const adClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();

  if (!adClient || pathname?.startsWith('/admin-zt')) {
    return null;
  }

  return (
    <Script
      id="adsense-loader"
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adClient)}`}
    />
  );
}
