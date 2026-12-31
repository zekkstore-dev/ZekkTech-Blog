'use client';

import { useState, useRef } from 'react';
import { Check } from 'lucide-react';
import { Turnstile, TurnstileInstance } from '@marsidev/react-turnstile';
import {
  markSubscribedLocally,
  useIsSubscribed,
  useSubscribedEmail,
} from '@/lib/subscribe-client';

/**
 * SubscribeSection — Form langganan email yang ringkas di halaman beranda.
 */
export default function SubscribeSection() {
  const alreadySubscribedLocally = useIsSubscribed();
  const savedEmail = useSubscribedEmail();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [token, setToken] = useState('');
  const [showCaptcha, setShowCaptcha] = useState(false);
  const turnstileRef = useRef<TurnstileInstance>(null);

  const hasTurnstile = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const isDone = status === 'success' || alreadySubscribedLocally;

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
          'Email kamu sudah tercatat, sekarang bisa langsung berkomentar di semua artikel.'
      );
      markSubscribedLocally(data.email || trimmed);
      setEmail('');
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Terjadi kesalahan.');
      turnstileRef.current?.reset();
      setToken('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="subscribe"
      aria-labelledby="subscribe-section-heading"
      className="w-full bg-[var(--bg-secondary)] py-12 sm:py-16 scroll-mt-20 transition-colors duration-200"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-24">
        <div className="max-w-[600px]">
          <h2
            id="subscribe-section-heading"
            className="text-2xl sm:text-[30px] font-extrabold tracking-tight leading-[1.18] text-[var(--text-primary)]"
          >
            Dapat kabar tiap ada tulisan baru
          </h2>
          <p className="mt-3 text-[15px] sm:text-base text-[var(--text-secondary)] leading-relaxed">
            Masukkan emailmu kalau mau ikut berkomentar di artikel dan terima info saat tulisan baru tayang; bebas spam dan bisa berhenti kapan saja.
          </p>

          {isDone ? (
            <div className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="w-4 h-4 shrink-0" />
              <span>
                {message ||
                  (savedEmail
                    ? `${savedEmail} sudah terdaftar dan siap dipakai berkomentar.`
                    : 'Email kamu sudah terdaftar dan siap dipakai berkomentar.')}
              </span>
            </div>
          ) : (
            <>
              <form
                onSubmit={handleSubmit}
                className="mt-6 flex flex-col sm:flex-row gap-2.5 max-w-[520px]"
              >
                <label htmlFor="home-subscribe-email" className="sr-only">
                  Alamat email
                </label>
                <input
                  id="home-subscribe-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => setShowCaptcha(true)}
                  placeholder="nama@email.com"
                  autoComplete="email"
                  required
                  disabled={loading}
                  className="flex-1 h-11 px-4 bg-[var(--bg-input)] border border-[var(--border-secondary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500/25 transition-colors disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={loading || !email.trim() || (hasTurnstile && !token)}
                  className="h-11 px-6 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition-[background-color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shrink-0"
                >
                  {loading ? 'Mendaftar...' : 'Daftar'}
                </button>
              </form>

              {showCaptcha && hasTurnstile && (
                <div className="mt-3 max-w-full overflow-x-auto">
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
                <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
                  {message}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
