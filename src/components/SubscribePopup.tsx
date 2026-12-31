'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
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
  'Daftarkan emailmu sekali saja supaya bisa menulis komentar di artikel dan dapat kabar saat tulisan baru tayang.';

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
  return (
    pathname === '/' ||
    pathname.startsWith('/post/') ||
    pathname.startsWith('/blog') ||
    pathname.startsWith('/category/')
  );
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
    markPopupDismissed();
  }, []);

  useEffect(() => {
    const onManualOpen = (event: Event) => {
      const detail = (event as CustomEvent<OpenSubscribeDetail>).detail;
      openModal(detail);
    };

    window.addEventListener(OPEN_SUBSCRIBE_EVENT, onManualOpen);
    return () => window.removeEventListener(OPEN_SUBSCRIBE_EVENT, onManualOpen);
  }, [openModal]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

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

    const timer = setTimeout(triggerOnce, isPostPage ? 15000 : 18000);

    const onScroll = () => {
      if (!isPostPage || triggered) return;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 300) return;
      if (window.scrollY / docHeight >= 0.4) {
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
      setMessage('Tunggu verifikasi keamanan selesai dulu ya.');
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

      if (!res.ok) throw new Error(data.error || 'Gagal mendaftar.');

      setStatus('success');
      setMessage(
        data.message ||
          'Email kamu sudah tercatat, sekarang bisa langsung berkomentar di artikel.'
      );
      markSubscribedLocally(data.email || trimmed);

      setTimeout(() => {
        setIsOpen(false);
      }, 2000);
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
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscribe-popup-title"
    >
      <div
        className="absolute inset-0 bg-black/55 transition-opacity duration-200"
        onClick={handleClose}
      />

      <div className="relative w-full max-w-[420px] max-h-[90dvh] overflow-y-auto bg-white dark:bg-[#1a1d24] rounded-xl p-6 sm:p-7 shadow-2xl border border-gray-200/80 dark:border-slate-800">
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 p-1.5 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 cursor-pointer"
          aria-label="Tutup dialog pendaftaran"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <h3
          id="subscribe-popup-title"
          className="text-xl font-extrabold tracking-tight text-gray-900 dark:text-white pr-8"
        >
          Ikut diskusi lewat email
        </h3>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          {subtitle}
        </p>

        {status === 'success' ? (
          <div className="mt-5 flex items-start gap-2.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
            <Check className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div>
              <label htmlFor="popup-subscribe-email" className="sr-only">
                Alamat email
              </label>
              <input
                id="popup-subscribe-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                autoComplete="email"
                required
                disabled={loading}
                className="w-full h-11 px-3.5 bg-gray-50 dark:bg-slate-800/70 border border-gray-300 dark:border-slate-700 rounded-lg text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/25 transition-colors disabled:opacity-50"
              />
            </div>

            {showCaptcha && hasTurnstile && (
              <div className="max-w-full overflow-x-auto">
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
              <div
                role="alert"
                className="text-red-600 dark:text-red-400 text-xs flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !email.trim() || (hasTurnstile && !token)}
              className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? 'Mendaftar...' : 'Daftar'}
            </button>
          </form>
        )}

        <div className="mt-4 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
          <span>Gratis, tanpa spam</span>
          <button
            type="button"
            onClick={handleClose}
            className="hover:text-gray-800 dark:hover:text-gray-200 underline underline-offset-4 transition-colors cursor-pointer"
          >
            Nanti saja
          </button>
        </div>
      </div>
    </div>
  );
}
