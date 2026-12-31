'use client';

import { useEffect, useRef, useState } from 'react';
import { loadPdfJs } from '@/lib/image-converter';

interface PdfThumbnailProps {
  pdfUrl: string;
  alt: string;
}

export default function PdfThumbnail({ pdfUrl, alt }: PdfThumbnailProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [inView, setInView] = useState(
    () => typeof window !== 'undefined' && typeof IntersectionObserver === 'undefined'
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Lazy-load PDF hanya saat mendekati viewport agar tidak boros bandwidth
  useEffect(() => {
    if (inView) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [inView]);

  useEffect(() => {
    if (!inView) return;
    let isMounted = true;

    async function loadPdf() {
      try {
        const pdfjsLib = await loadPdfJs();
        const loadingTask = pdfjsLib.getDocument(pdfUrl);
        const pdf = await loadingTask.promise;

        if (!isMounted) {
          pdf.destroy?.();
          return;
        }

        const page = await pdf.getPage(1);
        if (!isMounted) {
          pdf.destroy?.();
          return;
        }

        const canvas = canvasRef.current;
        if (!canvas) {
          pdf.destroy?.();
          return;
        }

        const context = canvas.getContext('2d');
        if (!context) {
          pdf.destroy?.();
          return;
        }

        const viewport = page.getViewport({ scale: 1.0 });
        const containerWidth = 480;
        const scale = containerWidth / viewport.width;
        const scaledViewport = page.getViewport({ scale });

        canvas.width = Math.round(scaledViewport.width);
        canvas.height = Math.round(scaledViewport.height);

        // Background putih agar PDF transparan tidak terlihat gelap
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({
          canvasContext: context,
          viewport: scaledViewport,
        }).promise;

        pdf.destroy?.();

        if (isMounted) {
          setLoading(false);
        }
      } catch (err) {
        console.error('Error rendering PDF thumbnail:', err);
        if (isMounted) {
          setError(true);
          setLoading(false);
        }
      }
    }

    loadPdf();

    return () => {
      isMounted = false;
    };
  }, [pdfUrl, inView]);

  if (error) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-50 dark:bg-slate-800">
        <svg
          className="w-10 h-10 opacity-35 text-slate-400 dark:text-slate-500"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
          <path d="M4 22h16" />
          <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
        </svg>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label={alt}
      className="w-full h-full relative overflow-hidden bg-slate-50 dark:bg-slate-800 flex items-center justify-center"
    >
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-50 dark:bg-slate-800 z-10 animate-pulse">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      <canvas
        ref={canvasRef}
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
      />
    </div>
  );
}
