import Link from 'next/link';
import { TextEffect } from '@/components/motion-primitives/text-effect';

export default function HeroSection() {
  return (
    <section className="hero-section relative w-full bg-white overflow-hidden transition-colors duration-300">
      {/* Dot pattern background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: 'url(/images/Dot.svg)',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'top center',
          backgroundSize: 'auto',
        }}
      />

      <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-24 pt-4 sm:pt-8 lg:pt-16 pb-8 lg:pb-10 lg:min-h-[calc(100vh-86px)] flex flex-col">
        <div className="flex flex-col lg:flex-row items-center lg:items-center gap-3 sm:gap-5 lg:gap-10 flex-1">
          {/* Ilustrasi karakter di atas (Mobile & Tablet — sudah di-trim tanpa whitespace berlebih) */}
          <div className="block lg:hidden w-full max-w-[210px] min-[380px]:max-w-[250px] sm:max-w-[340px] mx-auto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/person-learn-coding.webp"
              alt="Zakaria Mujur Prasetyo coding illustration"
              width={976}
              height={737}
              fetchPriority="high"
              className="w-full h-auto block mx-auto"
            />
          </div>

          {/* Konten kiri (Desktop) / bawah gambar (Mobile) */}
          <div className="relative flex-1 w-full max-w-[742px] pt-0 lg:py-8">
            <div className="mb-4 sm:mb-6">
              <h1 className="text-[clamp(1.25rem,5.8vw,1.75rem)] sm:text-4xl lg:text-5xl font-extrabold text-gray-900 dark:text-white leading-[1.22] sm:leading-[1.15] tracking-tight mb-3 sm:mb-5">
                Hello World!,{' '}
                <br />
                <span className="lg:text-[40px]">I&apos;m Zakaria Mujur Prasetyo </span>
                <span className="aka-text text-gray-900 dark:text-gray-300 lg:text-[35px]">a.k.a</span>{' '}
                <span className="text-blue-500 underline lg:text-[40px]">
                  <a href="https://github.com/ZekkCode">Zekk</a>
                </span>
              </h1>

              <div className="flex items-stretch gap-3">
                <div className="w-[3px] bg-blue-500 rounded-full shrink-0" />
                <TextEffect
                  preset="fade-in-blur"
                  speedReveal={1.1}
                  speedSegment={0.3}
                  className="text-[clamp(12px,3.4vw,14px)] sm:text-[16px] text-gray-600 dark:text-gray-300 leading-relaxed max-w-[580px] font-bold"
                >
                  Di sini aku bakal share tentang teknologi, tips, trik, proyek,
                  dan tutorial seru lainnya! Yuk mulai baca dan jangan ketinggalan artikel terbaru!
                </TextEffect>
              </div>
            </div>

            {/* Dua tombol CTA */}
            <div className="relative z-10 flex flex-col sm:flex-row gap-2.5 sm:gap-3 max-w-[560px]">
              <Link
                href="/blog"
                className="flex items-center justify-center gap-2 h-[46px] sm:h-[56px] px-6 sm:px-8 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-xs sm:text-[15px] font-semibold transition-all hover:shadow-lg hover:shadow-blue-500/25 active:scale-[0.98] whitespace-nowrap"
              >
                <svg
                  width="16"
                  height="16"
                  className="sm:w-[18px] sm:h-[18px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 6h16M4 12h16M4 18h7" />
                </svg>
                Baca Semua Artikel
              </Link>
              <Link
                href="/portofolio"
                className="flex items-center justify-center gap-2 h-[46px] sm:h-[56px] px-6 sm:px-8 bg-white dark:bg-slate-800 border-2 border-gray-200 dark:border-slate-700 hover:border-blue-400 text-gray-700 dark:text-gray-300 hover:text-blue-600 rounded-xl text-xs sm:text-[15px] font-semibold transition-all active:scale-[0.98] whitespace-nowrap"
              >
                <svg
                  width="16"
                  height="16"
                  className="sm:w-[18px] sm:h-[18px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                  <line x1="8" y1="21" x2="16" y2="21" />
                  <line x1="12" y1="17" x2="12" y2="21" />
                </svg>
                Lihat Proyek
              </Link>
            </div>

            {/* Label fitur kecil di bawah tombol */}
            <div className="relative z-10 flex flex-wrap items-center gap-2 sm:gap-4 mt-3 sm:mt-5 text-[10px] sm:text-xs text-gray-500 dark:text-gray-400 font-medium">
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block"></span>
                Artikel dikupas tuntas
              </span>
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 inline-block"></span>
                Komentar & diskusi terbuka
              </span>
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 inline-block"></span>
                Update berkala
              </span>
            </div>
          </div>

          {/* Ilustrasi kanan (Desktop-only) */}
          <div className="hidden lg:block flex-shrink-0 lg:w-[400px] xl:w-[540px] self-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/person-learn-coding.webp"
              alt="Zakaria Mujur Prasetyo coding illustration"
              width={976}
              height={737}
              fetchPriority="high"
              className="w-full h-auto"
            />
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="flex justify-center mt-6 lg:mt-8 pb-2 lg:pb-4">
          <a href="#kategori" className="scroll-indicator hover:translate-y-1 transition-transform duration-300">
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none" className="text-gray-400">
              <circle cx="20" cy="20" r="19" stroke="currentColor" strokeWidth="2" />
              <path
                d="M14 17L20 23L26 17"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
        </div>
      </div>
    </section>
  );
}
