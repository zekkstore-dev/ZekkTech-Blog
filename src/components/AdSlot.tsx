'use client';

import { useEffect, useRef } from 'react';

export type AdPlacement =
  | 'home-banner'
  | 'blog-top'
  | 'post-top'
  | 'post-bottom'
  | 'post-sidebar';

interface AdSlotConfig {
  envSlot?: string;
  format: 'auto' | 'fluid' | 'rectangle' | 'horizontal';
  layout?: string;
  wrapperClass: string;
  boxClass: string;
}

const AD_PLACEMENTS: Record<AdPlacement, AdSlotConfig> = {
  // Banner horizontal di beranda (mobile 320x100, iPad 728x90, desktop 970x90)
  'home-banner': {
    envSlot: process.env.NEXT_PUBLIC_AD_SLOT_HOME_BANNER,
    format: 'horizontal',
    wrapperClass: 'my-4 md:my-6 lg:my-8 px-4 sm:px-6 lg:px-24 max-w-[1440px] mx-auto',
    boxClass: 'w-full max-w-[360px] sm:max-w-[540px] md:max-w-[728px] lg:max-w-[970px] min-h-[100px] md:min-h-[90px] mx-auto',
  },
  // Banner atas daftar artikel / kategori
  'blog-top': {
    envSlot: process.env.NEXT_PUBLIC_AD_SLOT_BLOG_TOP,
    format: 'horizontal',
    wrapperClass: 'mb-6 md:mb-8',
    boxClass: 'w-full max-w-[360px] sm:max-w-[540px] md:max-w-[728px] lg:max-w-[970px] min-h-[100px] md:min-h-[90px] mx-auto',
  },
  // Banner atas konten artikel (di bawah hero, sebelum isi artikel)
  'post-top': {
    envSlot: process.env.NEXT_PUBLIC_AD_SLOT_POST_TOP,
    format: 'fluid',
    layout: 'in-article',
    wrapperClass: 'mb-5 sm:mb-6',
    boxClass: 'w-full min-h-[100px] md:min-h-[120px] mx-auto',
  },
  // Banner bawah konten artikel (antara isi artikel & kolom komentar)
  'post-bottom': {
    envSlot: process.env.NEXT_PUBLIC_AD_SLOT_POST_BOTTOM,
    format: 'fluid',
    layout: 'in-article',
    wrapperClass: 'mb-6 sm:mb-8',
    boxClass: 'w-full min-h-[120px] md:min-h-[250px] mx-auto',
  },
  // Slot kotak sidebar (muat penuh 300x250 di desktop lg:w-[300px], center di mobile/iPad)
  'post-sidebar': {
    envSlot: process.env.NEXT_PUBLIC_AD_SLOT_POST_SIDEBAR,
    format: 'rectangle',
    wrapperClass: 'w-full',
    boxClass: 'w-full max-w-[300px] min-h-[250px] mx-auto',
  },
};

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

interface AdSlotProps {
  placement: AdPlacement;
  /** Opsional: override slot ID secara langsung jika ingin pasang unit khusus */
  slotId?: string;
  className?: string;
  /** Opsional: konten iklan custom/sponsor (banner gambar/HTML sendiri) */
  children?: React.ReactNode;
}

/**
 * AdSlot — Wadah iklan responsif (Mobile, iPad/Tablet, Desktop) anti-overflow & minim CLS.
 * - Jika belum ada konfigurasi NEXT_PUBLIC_ADSENSE_CLIENT + slot ID (dan tanpa children),
 *   komponen tidak merender apa pun (0px) supaya tidak meninggalkan ruang kosong.
 * - Saat slot terisi, jarak, batas lebar, dan tinggi minimum otomatis menyesuaikan tiap layar.
 */
export default function AdSlot({ placement, slotId, className = '', children }: AdSlotProps) {
  const adClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim();
  const config = AD_PLACEMENTS[placement];
  const resolvedSlot = (slotId || config.envSlot || '').trim();
  const pushedRef = useRef(false);

  const isAdSenseActive = Boolean(adClient && resolvedSlot);

  useEffect(() => {
    if (!isAdSenseActive || pushedRef.current) return;
    pushedRef.current = true;

    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Abaikan jika adblocker memblokir script adsbygoogle
    }
  }, [isAdSenseActive]);

  // Tanpa iklan custom dan tanpa konfigurasi AdSense -> jangan makan space sama sekali
  if (!children && !isAdSenseActive) {
    return null;
  }

  return (
    <aside
      aria-label="Ruang Iklan"
      className={`ad-slot-wrapper ${config.wrapperClass} ${className}`.trim()}
    >
      <div
        className={`ad-slot-frame ${config.boxClass} rounded-2xl border border-gray-200/70 dark:border-slate-800/80 bg-gray-50/70 dark:bg-slate-900/40 p-2 sm:p-2.5 flex flex-col items-center justify-center overflow-hidden`}
      >
        <span className="ad-slot-label text-[9px] sm:text-[10px] font-medium uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-1.5 select-none">
          Iklan
        </span>

        {children ? (
          <div className="w-full flex items-center justify-center overflow-hidden">{children}</div>
        ) : (
          <ins
            className="adsbygoogle block w-full max-w-full overflow-hidden text-center"
            style={{ display: 'block' }}
            data-ad-client={adClient}
            data-ad-slot={resolvedSlot}
            data-ad-format={config.format}
            {...(config.layout ? { 'data-ad-layout': config.layout } : {})}
            data-full-width-responsive="true"
          />
        )}
      </div>
    </aside>
  );
}
