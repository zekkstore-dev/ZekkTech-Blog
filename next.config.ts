import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Bypass Vercel Image Optimization sepenuhnya: sampul sudah WebP
    // teroptimasi dari R2, gambar lokal kecil (logo 2,5KB, ikon SVG).
    // Tanpa ini, ArticleCard (fill + sizes) menghasilkan banyak varian
    // transformasi per sampul dan menembus kuota Hobby
    // (34.931/5.000 transformasi per 13 Des 2026).
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.r2.dev',
      },
      {
        protocol: 'https',
        hostname: '*.workers.dev',
      },
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
    ],
  },

  // ─── Security Headers ────────────────────────────────────────────────────────
  async headers() {
    return [
      {
        // Terapkan ke semua route
        source: '/(.*)',
        headers: [
          // Mencegah clickjacking
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          // Mencegah MIME sniffing
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          // Kontrol referrer yang dikirim ke situs lain
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          // Batasi akses fitur browser yang tidak diperlukan
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          // Aktifkan DNS prefetch untuk performa
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          // Content Security Policy
          // - Cloudflare Turnstile: challenges.cloudflare.com
          // - Supabase: *.supabase.co + wss untuk realtime
          // - R2/Workers: *.r2.dev, *.workers.dev
          // - Google Analytics & AdSense: googletagmanager, googlesyndication, doubleclick, adtrafficquality
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              // Next.js butuh unsafe-inline untuk hydration & style injection
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com https://www.googletagmanager.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://ep2.adtrafficquality.google",
              "style-src 'self' 'unsafe-inline'",
              "font-src 'self' data:",
              // Gambar dari supabase, r2, workers, dan materi iklan Google AdSense
              "img-src 'self' data: blob: https://*.supabase.co https://*.r2.dev https://*.workers.dev https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://*.googlesyndication.com https://*.google.com https://*.gstatic.com",
              // Worker untuk pdf.js rendering thumbnail sertifikat PDF
              "worker-src 'self' blob:",
              // Fetch/XHR ke supabase, turnstile, analytics, dan adsense
              "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com https://*.r2.dev https://*.workers.dev https://www.google-analytics.com https://region1.google-analytics.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://ep1.adtrafficquality.google https://ep2.adtrafficquality.google",
              // Iframe untuk Turnstile widget & unit iklan AdSense
              "frame-src https://challenges.cloudflare.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://*.googlesyndication.com https://ep2.adtrafficquality.google https://www.google.com",
              // Situs lain tidak boleh embed halaman ini
              "frame-ancestors 'self'",
              // Form hanya boleh submit ke domain sendiri
              "form-action 'self'",
              // Base URI dibatasi ke domain sendiri
              "base-uri 'self'",
            ].join('; '),
          },
        ],
      },
    ];
  },

  // ─── Redirect URL lama ke not-found ──────────────────────────────────────────
  async redirects() {
    return [
      {
        // Satu alamat saja, supaya mesin pencari tidak melihat situs ganda.
        source: '/:path*',
        has: [{ type: 'host', value: 'www.zekktech.biz.id' }],
        destination: 'https://zekktech.biz.id/:path*',
        permanent: true,
      },
      {
        source: '/admin',
        destination: '/not-found',
        permanent: false,
      },
      {
        source: '/admin/:path*',
        destination: '/not-found',
        permanent: false,
      },
      {
        source: '/login',
        destination: '/not-found',
        permanent: false,
      },
      {
        source: '/resume',
        destination: '/not-found',
        permanent: false,
      },
      {
        source: '/resume/:path*',
        destination: '/not-found',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
