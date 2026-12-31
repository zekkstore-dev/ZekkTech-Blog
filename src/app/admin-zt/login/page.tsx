'use client';

import { useActionState, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Turnstile } from '@marsidev/react-turnstile';
import { loginAction, type LoginState } from './actions';

function subscribeNoop() {
  return () => {};
}

function getIsForbiddenQuery(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('error') === 'forbidden';
}

export default function LoginPage() {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState<LoginState, FormData>(loginAction, {});
  const currentAttempt = state?.attemptId ?? 0;

  // Bind token ke attemptId saat ini supaya otomatis kosong setelah percobaan login gagal
  const [tokenState, setTokenState] = useState<{ token: string; attempt: number }>({
    token: '',
    attempt: 0,
  });
  const activeToken = tokenState.attempt === currentAttempt ? tokenState.token : '';

  const forbiddenNotice = useSyncExternalStore(
    subscribeNoop,
    getIsForbiddenQuery,
    () => false
  );

  const hasTurnstile = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  useEffect(() => {
    if (state?.success) {
      router.push('/admin-zt');
      router.refresh();
    }
  }, [state?.success, router]);

  return (
    <main className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center px-4 sm:px-6">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-0 mb-2">
            <span className="text-[32px] font-extrabold text-gray-900 dark:text-white tracking-tight">Zekk</span>
            <span className="text-[28px] font-semibold text-blue-500 tracking-tight">tech</span>
          </div>
          <p className="text-gray-500 dark:text-gray-400 text-sm">Masuk ke panel kontrol admin</p>
        </div>

        {/* Form card */}
        <div className="bg-white dark:bg-[#1e1e36] rounded-2xl shadow-sm border border-gray-100 dark:border-slate-800 p-6 sm:p-8">
          {(state?.error || forbiddenNotice) && (
            <div className="mb-6 p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl text-red-700 dark:text-red-300 text-sm">
              {state?.error || 'Akun tersebut tidak memiliki hak akses admin.'}
            </div>
          )}

          <form action={formAction} className="space-y-5">
            <input type="hidden" name="turnstileToken" value={activeToken} />

            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="admin@zekktech.biz.id"
                className="w-full h-12 px-4 bg-gray-50 dark:bg-slate-800/70 border-2 border-gray-200 dark:border-slate-700 rounded-xl text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/30 transition-all"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full h-12 px-4 bg-gray-50 dark:bg-slate-800/70 border-2 border-gray-200 dark:border-slate-700 rounded-xl text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/30 transition-all"
                required
              />
            </div>

            {hasTurnstile && (
              <div className="flex justify-center max-w-full overflow-x-auto py-0.5">
                <Turnstile
                  key={currentAttempt}
                  siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
                  options={{ size: 'flexible' }}
                  onSuccess={(token) => setTokenState({ token, attempt: currentAttempt })}
                  onExpire={() => setTokenState({ token: '', attempt: currentAttempt })}
                  onError={() => setTokenState({ token: '', attempt: currentAttempt })}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isPending || state?.success || (hasTurnstile && !activeToken)}
              className="w-full h-12 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-sm font-semibold transition-all hover:shadow-lg hover:shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isPending ? 'Memverifikasi...' : 'Masuk'}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-gray-400 mt-6">
          &larr;{' '}
          <Link href="/" className="text-blue-500 hover:underline">
            Kembali ke beranda
          </Link>
        </p>
      </div>
    </main>
  );
}
