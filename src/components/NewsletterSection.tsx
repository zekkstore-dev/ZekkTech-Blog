'use client';

import { Check } from 'lucide-react';
import { openSubscribeModal, useIsSubscribed } from '@/lib/subscribe-client';

const WA_CHANNEL_URL = 'https://whatsapp.com/channel/0029Vb9PgkE96H4P0jv2fS2p';

/**
 * NewsletterSection — Band terbuka tanpa nested card untuk Saluran WhatsApp + QR.
 * Mengikuti Light & Dark Mode situs tanpa blok hitam mendadak.
 */
export default function NewsletterSection() {
  const isSubscribed = useIsSubscribed();

  return (
    <section
      aria-labelledby="wa-channel-heading"
      className="w-full bg-[#eef3f9] dark:bg-[#141626] py-12 sm:py-16 transition-colors duration-200"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-24">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8 md:gap-12">
          {/* Kiri: pesan langsung & aksi utama */}
          <div className="max-w-[540px]">
            <h2
              id="wa-channel-heading"
              className="text-2xl sm:text-[30px] font-extrabold tracking-tight leading-[1.18] text-gray-900 dark:text-slate-100"
            >
              Ikuti saluran WhatsApp ZekkTech
            </h2>

            <p className="mt-3 text-[15px] sm:text-base leading-relaxed text-gray-700 dark:text-slate-300">
              Setiap tulisan baru langsung aku kirim ke tab Pembaruan WhatsApp, jadi kamu gak perlu bolak-balik cek situs. Nomor telepon kamu juga tetap tersembunyi dari pengikut lain.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <a
                href={WA_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-semibold transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16a34a]"
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                </svg>
                Buka di WhatsApp
              </a>

              {isSubscribed ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  <Check className="w-4 h-4 shrink-0" />
                  Email kamu sudah terdaftar
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => openSubscribeModal()}
                  className="text-sm font-medium text-gray-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 underline underline-offset-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 rounded-sm cursor-pointer"
                >
                  Atau daftar lewat email
                </button>
              )}
            </div>
          </div>

          {/* Kanan: QR tunggal langsung tanpa lapisan div bertumpuk */}
          <figure className="shrink-0 flex flex-col items-start md:items-center">
            <a
              href={WA_CHANNEL_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Scan atau buka QR Code Saluran WhatsApp ZekkTech"
              className="block bg-white p-2.5 rounded-lg transition-transform duration-150 ease-out hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16a34a]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/wa-channel-qr.webp"
                alt="QR Code Saluran WhatsApp ZekkTech"
                width={144}
                height={144}
                loading="lazy"
                className="w-32 h-32 sm:w-36 sm:h-36 object-contain block"
              />
            </a>
            <figcaption className="mt-2.5 text-xs font-medium text-gray-600 dark:text-slate-400">
              Scan lewat kamera HP
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
