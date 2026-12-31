import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { GoogleAnalytics } from '@next/third-parties/google';
import ThemeProvider from '@/components/ThemeProvider';
import CopyProtection from '@/components/CopyProtection';
import SubscribePopup from '@/components/SubscribePopup';
import AdSenseScript from '@/components/AdSenseScript';
import './globals.css';

const plusJakartaSans = localFont({
  src: './fonts/PlusJakartaSans-Variable.woff2',
  variable: '--font-plus-jakarta',
  display: 'swap',
});

import { getBaseUrl } from '@/lib/utils';
import { buildAuthorJsonLd } from '@/lib/author';

export const metadata: Metadata = {
  metadataBase: new URL(getBaseUrl()),
  alternates: {
    canonical: '/',
  },
  title: {
    default: 'ZekkTech | Blog Teknologi Indonesia - Zakaria Mujur Prasetyo',
    template: '%s | ZekkTech'
  },
  description: 'Blog teknologi Indonesia oleh Zakaria Mujur Prasetyo (Zekktech). Tips, trik, tutorial, dan berita teknologi terbaru.',
  keywords: ['blog', 'teknologi', 'indonesia', 'tutorial', 'tips', 'trik', 'ui/ux design', 'frontend', 'web development', 'Zakaria Mujur Prasetyo', 'Zekktech', 'ZekkTech Blog', 'Zakaria MP', 'Zakaria Mujur Prasetyo Zekk', 'ZekkCode'],
  authors: [{ name: 'Zakaria Mujur Prasetyo (Zekk)' }],
  creator: 'Zakaria Mujur Prasetyo (Zekktech)',
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    url: '/',
    siteName: 'ZekkTech Blog',
    title: 'ZekkTech | Blog Teknologi Indonesia - Zakaria Mujur Prasetyo',
    description: 'Blog teknologi Indonesia oleh Zakaria Mujur Prasetyo (Zekktech). Tips, trik, tutorial, dan berita teknologi terbaru.',
    images: [
      {
        url: '/images/og/home.jpg',
        width: 1200,
        height: 630,
        alt: 'ZekkTech Blog',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ZekkTech | Blog Teknologi Indonesia - Zakaria Mujur Prasetyo',
    description: 'Blog teknologi Indonesia oleh Zakaria Mujur Prasetyo (Zekktech). Tips, trik, tutorial, dan berita teknologi terbaru.',
    images: ['/images/og/home.jpg'],
    creator: '@zakariamp',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    yandex: '2e906701ce2cc0f4',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakartaSans.variable} suppressHydrationWarning>
      <head>
        <link rel="alternate" type="application/rss+xml" title="ZekkTech" href="/feed.xml" />
        <script
          id="theme-initializer"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('zekktech_theme');
                  if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                    document.documentElement.classList.add('dark');
                  }
                } catch(e) {}
              })();
            `,
          }}
        />
        {/* JSON-LD Structured Data — WebSite schema untuk Google rich results */}
        <script
          id="json-ld-website"
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              "name": "ZekkTech Blog",
              "url": "https://zekktech.biz.id",
              "description": "Blog teknologi Indonesia oleh Zakaria Mujur Prasetyo (Zekktech). Tips, trik, tutorial, dan berita teknologi terbaru.",
              "inLanguage": "id-ID",
              "author": buildAuthorJsonLd(),
              "potentialAction": {
                "@type": "SearchAction",
                "target": {
                  "@type": "EntryPoint",
                  "urlTemplate": "https://zekktech.biz.id/blog?search={search_term_string}"
                },
                "query-input": "required name=search_term_string"
              }
            })
          }}
        />
      </head>
      <body className={`${plusJakartaSans.className} antialiased`}>
        <ThemeProvider>
          <CopyProtection />
          <SubscribePopup />
          {children}
        </ThemeProvider>
        <AdSenseScript />
        {process.env.NEXT_PUBLIC_GA_ID && (
          <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />
        )}
      </body>
    </html>
  );
}
