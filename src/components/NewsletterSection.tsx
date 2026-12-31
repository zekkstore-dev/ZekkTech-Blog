'use client';

import Link from 'next/link';
import { CheckCircle2, Mail } from 'lucide-react';
import { openSubscribeModal, useIsSubscribed } from '@/lib/subscribe-client';

const WA_CHANNEL_URL = 'https://whatsapp.com/channel/0029Vb9PgkE96H4P0jv2fS2p';

/**
 * NewsletterSection — Ajakan interaksi artikel, subscribe newsletter, dan Saluran WhatsApp + QR
 * Mengikuti tema Light Mode & Dark Mode situs secara halus (tidak tiba-tiba blok hitam).
 */
export default function NewsletterSection() {
  const isSubscribed = useIsSubscribed();

  return (
    <section className="w-full bg-[var(--bg-primary)] dark:bg-[#131426] border-t border-gray-200/80 dark:border-[#2e2e4a] py-10 sm:py-16 lg:py-20 relative overflow-hidden transition-colors duration-300">
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 relative z-10">
        {/* ============================
            BAGIAN 1: Interaksi Artikel & Newsletter
            ============================ */}
        <div className="mb-8 pb-8 md:mb-12 md:pb-12 border-b border-gray-200/80 dark:border-white/10">
          <h2 className="text-[clamp(1.125rem,4.6vw,1.875rem)] font-extrabold text-gray-900 dark:text-white mb-2 sm:mb-3 text-center">
            Ikuti, Komentari &amp; Diskusikan Setiap Artikel
          </h2>
          <p className="text-[clamp(12px,3.2vw,15px)] text-gray-600 dark:text-gray-400 mb-6 sm:mb-8 max-w-[520px] mx-auto text-center leading-relaxed">
            Setiap postingan punya kolom komentar terbuka. Tanya, diskusi, atau bagikan
            pengalamanmu.
          </p>

          {/* Grid fitur interaksi */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6 sm:mb-8">
            <div className="bg-white dark:bg-[#1e1e36] border border-gray-200/80 dark:border-[#2e2e4a] rounded-2xl p-4 sm:p-5 shadow-sm transition-colors">
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-100 dark:border-blue-500/20 flex items-center justify-center mb-3">
                <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white mb-1">Kolom Komentar</p>
              <p className="text-[11px] sm:text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                Setiap artikel punya kolom diskusi. Langsung tulis komentarmu.
              </p>
            </div>
            <div className="bg-white dark:bg-[#1e1e36] border border-gray-200/80 dark:border-[#2e2e4a] rounded-2xl p-4 sm:p-5 shadow-sm transition-colors">
              <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-500/15 border border-violet-100 dark:border-violet-500/20 flex items-center justify-center mb-3">
                <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                  <polyline points="16 6 12 2 8 6" />
                  <line x1="12" y1="2" x2="12" y2="15" />
                </svg>
              </div>
              <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white mb-1">Bagikan Artikel</p>
              <p className="text-[11px] sm:text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                Ada tombol share di setiap postingan untuk disebarkan ke teman.
              </p>
            </div>
            <div className="bg-white dark:bg-[#1e1e36] border border-gray-200/80 dark:border-[#2e2e4a] rounded-2xl p-4 sm:p-5 shadow-sm transition-colors">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-100 dark:border-emerald-500/20 flex items-center justify-center mb-3">
                <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
              </div>
              <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white mb-1">Update Berkala</p>
              <p className="text-[11px] sm:text-xs text-gray-600 dark:text-gray-400 leading-relaxed">
                Artikel baru diterbitkan rutin. Daftar newsletter agar tidak ketinggalan.
              </p>
            </div>
          </div>

          {/* Tombol aksi: jelajahi blog + subscribe newsletter langsung di tempat */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            <Link
              href="/blog"
              className="inline-flex items-center justify-center gap-2 h-[42px] sm:h-[46px] px-5 sm:px-7 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-xs sm:text-[14px] font-semibold transition-all hover:shadow-lg hover:shadow-blue-500/20 active:scale-[0.98]"
            >
              <svg width="14" height="14" className="sm:w-[15px] sm:h-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 6h16M4 12h16M4 18h7" />
              </svg>
              Mulai Baca &amp; Komentar
            </Link>

            {isSubscribed ? (
              <span className="inline-flex items-center justify-center gap-1.5 h-[42px] sm:h-[46px] px-4 sm:px-6 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs sm:text-[13px] font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Sudah Berlangganan
              </span>
            ) : (
              <button
                type="button"
                onClick={() => openSubscribeModal()}
                className="inline-flex items-center justify-center gap-2 h-[42px] sm:h-[46px] px-5 sm:px-7 rounded-xl bg-white dark:bg-[#1e1e36] hover:bg-gray-50 dark:hover:bg-[#272745] border border-gray-200 dark:border-[#3b3b5c] text-gray-800 dark:text-white text-xs sm:text-[14px] font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer"
              >
                <Mail className="w-4 h-4 shrink-0 text-blue-500 dark:text-blue-400" />
                Subscribe Newsletter
              </button>
            )}
          </div>
        </div>

        {/* ============================
            BAGIAN 2: Ikuti Saluran WhatsApp + QR Code
            ============================ */}
        <div className="bg-white dark:bg-[#1e1e36] border border-emerald-200/80 dark:border-emerald-500/25 rounded-2xl p-5 sm:p-8 shadow-sm transition-colors">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 sm:gap-8">
            {/* Kiri — teks & tombol CTA */}
            <div className="flex-1 text-center md:text-left">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-3">
                <span className="w-1.5 h-1.5 rounded-full bg-[#25D366]" />
                Saluran WhatsApp ZekkTech
              </span>
              <h3 className="text-[clamp(1.05rem,4.2vw,1.5rem)] font-extrabold text-gray-900 dark:text-white mb-2.5 leading-tight">
                Ikuti Saluran WhatsApp<br />
                <span className="text-emerald-600 dark:text-emerald-400">
                  agar Tahu Update Artikel &amp; Info Seru Setiap Hari
                </span>
              </h3>
              <p className="text-[clamp(12px,3.1vw,14px)] text-gray-600 dark:text-gray-400 leading-relaxed max-w-[460px] mx-auto md:mx-0 mb-5">
                Ikuti saluran resmi WhatsApp kami untuk notifikasi artikel terbaru, tips teknologi, promo, dan informasi menarik langsung di tab Pembaruan WhatsApp kamu.
              </p>

              <div className="flex flex-col items-center md:items-start gap-2">
                <a
                  href={WA_CHANNEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2.5 h-[44px] sm:h-[52px] px-6 sm:px-7 rounded-xl bg-[#25D366] hover:bg-[#1fb858] text-white text-xs sm:text-[15px] font-bold transition-all hover:shadow-lg hover:shadow-emerald-500/25 active:scale-[0.98]"
                >
                  <svg width="18" height="18" className="sm:w-[20px] sm:h-[20px]" viewBox="0 0 24 24" fill="white" aria-hidden="true">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                  Ikuti Saluran Sekarang
                </a>

                <p className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400">
                  Gratis · Privasi nomor terjaga · Berhenti mengikuti kapan saja
                </p>
              </div>
            </div>

            {/* Kanan — QR Code Saluran WhatsApp (selalu latar putih agar mudah discan di Light & Dark Mode) */}
            <a
              href={WA_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex-shrink-0 flex flex-col items-center p-3 sm:p-3.5 rounded-2xl bg-gray-50 dark:bg-[#16162a] border border-gray-200/80 dark:border-[#2e2e4a] hover:border-emerald-400 dark:hover:border-emerald-500/60 transition-all"
              title="Scan QR atau klik untuk membuka Saluran WhatsApp"
            >
              <div className="bg-white p-2 rounded-xl border border-gray-100 shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/wa-channel-qr.webp"
                  alt="QR Code Saluran WhatsApp ZekkTech"
                  width={156}
                  height={156}
                  loading="lazy"
                  className="w-32 h-32 sm:w-36 sm:h-36 object-contain block group-hover:scale-[1.03] transition-transform duration-200"
                />
              </div>
              <span className="mt-2 text-[11px] font-semibold text-gray-700 dark:text-gray-200">
                Scan QR Saluran WA
              </span>
              <span className="text-[10px] text-gray-500 dark:text-gray-400">
                atau klik untuk langsung buka
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
