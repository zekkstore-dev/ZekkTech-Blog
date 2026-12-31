'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { AlertTriangle, CheckCircle2, Mail } from 'lucide-react';
import { Turnstile, TurnstileInstance } from '@marsidev/react-turnstile';
import { usePathname } from 'next/navigation';
import {
  OPEN_SUBSCRIBE_EVENT,
  OpenSubscribeDetail,
  getLocalSubscribedState,
  isPopupDismissed,
  markPopupDismissed,
  markSubscribedLocally,
} from '@/lib/subscribe-client';

const DEFAULT_SUBTITLE =
  'Daftar gratis untuk mendapatkan notifikasi artikel teknologi terbaru dan ikut berdiskusi di kolom komentar.';

// Halaman tempat popup otomatis BOLEH muncul (bukan admin, bukan profil/portofolio)
function isEligibleAutoPopupPath(pathname: string | null): boolean {
  if (!pathname) return false;
  if (pathname.startsWith('/admin-zt')) return false;
  if (
    pathname.startsWith('/about') ||
    pathname.startsWith('/portofolio') ||
    pathname.startsWith('/sertifikat') ||
    pathname.startsWith('/experience')
  ) {
    return false;
  }
  return pathname === '/' || pathname.startsWith('/post/') || pathname.startsWith('/blog') || pathname.startsWith('/category/');
}

export default function SubscribePopup() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [subtitle, setSubtitle] = useState(DEFAULT_SUBTITLE);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [token, setToken] = useState('');
  const [showCaptcha, setShowCaptcha] = useState(false);
  const turnstileRef = useRef<TurnstileInstance>(null);

  const hasTurnstile = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  const openModal = useCallback((detail?: OpenSubscribeDetail) => {
    setStatus('idle');
    setMessage('');
    setToken('');
    if (detail?.email) {
      setEmail(detail.email);
    }
    setSubtitle(detail?.reason || DEFAULT_SUBTITLE);
    setIsOpen(true);
    setShowCaptcha(true);
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    // Catat penutupan agar popup tidak mengganggu lagi selama sesi ini & 7 hari ke depan
    markPopupDismissed();
  }, []);

  // Dengarkan pemicu manual dari tombol "Subscribe" di CommentSection / NewsletterSection
  useEffect(() => {
    const onManualOpen = (event: Event) => {
      const detail = (event as CustomEvent<OpenSubscribeDetail>).detail;
      openModal(detail);
    };

    window.addEventListener(OPEN_SUBSCRIBE_EVENT, onManualOpen);
    return () => window.removeEventListener(OPEN_SUBSCRIBE_EVENT, onManualOpen);
  }, [openModal]);

  // Tutup modal dengan tombol Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

  // Pemicu otomatis yang sopan (tidak langsung muncul 3 detik atau mengulang tiap pindah artikel)
  useEffect(() => {
    if (!isEligibleAutoPopupPath(pathname)) return;
    if (getLocalSubscribedState().isSubscribed) return;
    if (isPopupDismissed()) return;

    const isPostPage = Boolean(pathname?.startsWith('/post/'));
    let triggered = false;

    const triggerOnce = () => {
      if (triggered) return;
      if (getLocalSubscribedState().isSubscribed || isPopupDismissed()) return;
      triggered = true;
      openModal();
    };

    // Di halaman artikel: muncul setelah baca >= 15 detik atau scroll >= 40%
    // Di beranda/blog: muncul setelah 18 detik menjelajah
    const timer = setTimeout(triggerOnce, isPostPage ? 15000 : 18000);

    const onScroll = () => {
      if (!isPostPage || triggered) return;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 300) return;
      const ratio = window.scrollY / docHeight;
      if (ratio >= 0.4) {
        triggerOnce();
      }
    };

    if (isPostPage) {
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    return () => {
      clearTimeout(timer);
      if (isPostPage) {
        window.removeEventListener('scroll', onScroll);
      }
    };
  }, [pathname, openModal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) return;

    if (hasTurnstile && !token) {
      setStatus('error');
      setMessage('Tunggu verifikasi keamanan selesai terlebih dahulu...');
      return;
    }

    setLoading(true);
    setStatus('idle');
    setMessage('');

    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed, token }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Gagal berlangganan.');

      setStatus('success');
      setMessage(
        data.message ||
          'Terima kasih sudah berlangganan! Kamu sekarang bisa berkomentar di semua artikel.'
      );
      markSubscribedLocally(data.email || trimmed);

      setTimeout(() => {
        setIsOpen(false);
      }, 2200);
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Terjadi kesalahan.');
      turnstileRef.current?.reset();
      setToken('');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscribe-popup-title"
    >
      {/* Backdrop overlay blur */}
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity duration-300"
        onClick={handleClose}
      />

      {/* Modal Box — responsif mulai layar 320px */}
      <div className="relative w-full max-w-[440px] max-h-[90dvh] overflow-y-auto bg-white dark:bg-[#1a1d24] rounded-2xl p-5 sm:p-7 shadow-2xl border border-gray-100 dark:border-slate-800 transform transition-all duration-300">
        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800"
          aria-label="Tutup popup berlangganan"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {/* Content */}
        <div className="text-center">
          {/* Mail Icon */}
          <div className="w-12 h-12 sm:w-14 sm:h-14 bg-blue-50 dark:bg-blue-900/30 border border-blue-100 dark:border-blue-800/50 flex items-center justify-center mx-auto mb-4 rounded-xl text-blue-500">
            <Mail className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>

          <h3
            id="subscribe-popup-title"
            className="text-[clamp(1.1rem,4.6vw,1.375rem)] font-extrabold text-gray-900 dark:text-white mb-2 leading-snug"
          >
            Gabung Newsletter ZekkTech
          </h3>
          <p className="text-[clamp(12px,3.2vw,14px)] text-gray-500 dark:text-gray-400 mb-5 leading-relaxed">
            {subtitle}
          </p>

          {status === 'success' ? (
            <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 text-xs sm:text-sm font-medium rounded-xl flex flex-col items-center gap-1.5">
              <CheckCircle2 className="w-6 h-6 text-green-500" />
              <p className="font-bold">Berhasil Terdaftar!</p>
              <p className="leading-relaxed">{message}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                autoComplete="email"
                required
                disabled={loading}
                className="w-full h-11 sm:h-12 px-4 bg-gray-50 dark:bg-slate-800/60 border border-gray-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/35 transition-all disabled:opacity-50"
              />

              {/* Turnstile Captcha — aman di layar sempit */}
              {showCaptcha && hasTurnstile && (
                <div className="flex justify-center max-w-full overflow-x-auto py-0.5">
                  <Turnstile
                    ref={turnstileRef}
                    siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                    options={{ size: 'flexible' }}
                    onSuccess={(t) => setToken(t)}
                    onExpire={() => setToken('')}
                    onError={() => setToken('')}
                  />
                </div>
              )}

              {status === 'error' && (
                <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-xs rounded-xl text-left flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{message}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !email.trim() || (hasTurnstile && !token)}
                className="w-full h-11 sm:h-12 bg-blue-500 hover:bg-blue-600 text-white text-xs sm:text-sm font-bold rounded-xl transition-all hover:shadow-lg hover:shadow-blue-500/20 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {loading ? 'Mendaftarkan...' : 'Subscribe Gratis'}
              </button>
            </form>
          )}

          <div className="mt-4 flex items-center justify-between gap-2 text-[11px] text-gray-400">
            <span>Gratis · Tanpa spam</span>
            <button
              type="button"
              onClick={handleClose}
              className="hover:text-gray-600 dark:hover:text-gray-300 transition-colors focus:outline-none underline"
            >
              Nanti Saja
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
