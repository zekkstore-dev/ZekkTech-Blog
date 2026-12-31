'use client';

import { useState, useEffect, useRef } from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDate } from '@/lib/utils';
import { Turnstile, TurnstileInstance } from '@marsidev/react-turnstile';
import {
  markSubscribedLocally,
  openSubscribeModal,
  useIsSubscribed,
  useSubscribedEmail,
} from '@/lib/subscribe-client';
import type { Comment } from '@/types/post';

interface CommentSectionProps {
  postId: string;
}

export default function CommentSection({ postId }: CommentSectionProps) {
  const isSubscribed = useIsSubscribed();
  const savedSubscribedEmail = useSubscribedEmail();

  const [comments, setComments] = useState<Comment[]>([]);
  const [name, setName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubscribeError, setIsSubscribeError] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [token, setToken] = useState<string>('');

  const turnstileRef = useRef<TurnstileInstance>(null);
  const supabase = createClient();

  const hasTurnstile = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  // Gunakan email tersimpan dari status subscribe selama user belum mengetik manual
  const effectiveEmail = emailTouched ? emailInput : (emailInput || savedSubscribedEmail);

  useEffect(() => {
    async function fetchComments() {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (!supabaseUrl || supabaseUrl.includes('your-project')) {
        setFetching(false);
        return;
      }

      const { data, error: fetchError } = await supabase
        .from('comments')
        .select('*')
        .eq('post_id', postId)
        .eq('is_approved', true)
        .order('created_at', { ascending: false });

      if (!fetchError && data) {
        setComments(data as Comment[]);
      }
      setFetching(false);
    }
    void fetchComments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]); // intentionally exclude supabase — object reference changes every render

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = effectiveEmail.trim();
    const trimmedContent = content.trim();
    if (!trimmedName || !trimmedEmail || !trimmedContent) return;

    if (hasTurnstile && !token) {
      setError('Tunggu verifikasi keamanan (mendeteksi bot) selesai...');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');
    setIsSubscribeError(false);

    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postId,
          name: trimmedName,
          email: trimmedEmail,
          content: trimmedContent,
          token,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        const errMsg = data.error || 'Gagal mengirim komentar.';
        if (
          res.status === 403 &&
          (data.code === 'NOT_SUBSCRIBED' || errMsg.toLowerCase().includes('berlangganan'))
        ) {
          setIsSubscribeError(true);
        }
        throw new Error(errMsg);
      }

      // Sinkronkan status subscribe lokal agar popup tidak muncul lagi setelah berkomentar
      markSubscribedLocally(data.email || trimmedEmail);

      setSuccessMsg(
        data.message ||
          'Komentar berhasil dikirim! Akan ditampilkan setelah disetujui Admin.'
      );
      setName('');
      setContent('');
      turnstileRef.current?.reset();
      setToken('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim komentar';
      setError(msg);
      if (msg.toLowerCase().includes('berlangganan')) {
        setIsSubscribeError(true);
      }
      turnstileRef.current?.reset();
      setToken('');
    } finally {
      setLoading(false);
    }
  };

  const visibleComments = showAll ? comments : comments.slice(0, 5);

  return (
    <div className="comment-section mt-4 sm:mt-8 pt-4 sm:pt-6 border-t border-gray-100">
      <h3 className="text-lg sm:text-2xl font-bold text-gray-900 mb-5 sm:mb-8">
        Komentar ({comments.length})
      </h3>

      {/* Pesan Error */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs sm:text-sm">
          <p className="font-semibold mb-1">Gagal mengirim komentar</p>
          <p>{error}</p>
          {isSubscribeError && (
            <button
              type="button"
              onClick={() =>
                openSubscribeModal({
                  email: effectiveEmail.trim(),
                  reason: 'Daftarkan email kamu terlebih dahulu agar langsung bisa mengirim komentar di artikel ini.',
                })
              }
              className="inline-flex items-center gap-1.5 mt-3 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white text-xs font-bold rounded-lg transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              Subscribe di Sini &rarr;
            </button>
          )}
        </div>
      )}

      {/* Pesan Sukses */}
      {successMsg && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-xl text-green-700 text-xs sm:text-sm font-medium flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Daftar Komentar */}
      {fetching ? (
        <div className="text-center text-gray-500 text-sm py-8">Memuat komentar...</div>
      ) : comments.length === 0 ? (
        <div className="text-center text-gray-500 text-sm py-6 mb-6">
          Belum ada komentar. Jadilah yang pertama berdiskusi!
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-6 mb-8 sm:mb-10">
          {visibleComments.map((comment) => (
            <div
              key={comment.id}
              className="comment-item bg-white border border-gray-100 shadow-sm rounded-2xl p-4 sm:p-6 transition-all hover:shadow-md"
            >
              <div className="flex items-center gap-3 mb-2.5 sm:mb-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 text-xs sm:text-sm font-bold shrink-0">
                  {comment.user_name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <h5 className="font-bold text-sm sm:text-base text-gray-900 truncate">
                    {comment.user_name}
                  </h5>
                  <span className="text-[11px] sm:text-xs text-gray-400 font-medium">
                    {formatDate(comment.created_at)}
                  </span>
                </div>
              </div>
              <p className="text-gray-700 text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap pl-0 sm:pl-13 break-words">
                {comment.content}
              </p>
            </div>
          ))}

          {!showAll && comments.length > 5 && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="w-full mt-3 py-2.5 text-xs sm:text-sm font-medium text-blue-600 bg-blue-50/50 hover:bg-blue-50 border border-blue-100 rounded-xl transition-colors"
            >
              Lihat semua {comments.length} komentar
            </button>
          )}
        </div>
      )}

      {/* Arahan Subscribe yang rapi — muncul langsung di atas form bila belum terdaftar */}
      {!isSubscribed && (
        <div className="mb-4 p-3.5 sm:p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/25 border border-blue-100 dark:border-blue-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <Mail className="w-4 h-4 text-blue-500 shrink-0 mt-0.5 sm:mt-0" />
            <p className="text-[11.5px] sm:text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
              Belum berlangganan? Daftar gratis untuk update artikel, atau langsung tulis komentar di bawah (email otomatis ikut terdaftar).
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              openSubscribeModal({
                email: effectiveEmail.trim(),
                reason: 'Daftar newsletter ZekkTech agar mendapat update artikel terbaru dan mudah berdiskusi di kolom komentar.',
              })
            }
            className="self-start sm:self-auto shrink-0 px-3 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Subscribe Cepat
          </button>
        </div>
      )}

      {/* Form Komentar */}
      <form
        onSubmit={handleSubmit}
        className="comment-form mb-2 sm:mb-4 bg-gray-50 p-4 sm:p-8 rounded-2xl transition-colors duration-300"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h4 className="text-base sm:text-lg font-semibold text-gray-800">
            Tinggalkan Komentar
          </h4>
          {isSubscribed && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-medium whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              Email Terdaftar
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label htmlFor="name" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5">
              Nama <span className="text-red-500">*</span>
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama kamu"
              className="w-full h-11 px-4 bg-white border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition-all"
              required
              maxLength={50}
            />
          </div>

          <div>
            <label htmlFor="comment-email" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5">
              Email <span className="text-red-500">*</span>
            </label>
            <input
              id="comment-email"
              type="email"
              value={effectiveEmail}
              onChange={(e) => {
                setEmailTouched(true);
                setEmailInput(e.target.value);
              }}
              placeholder="nama@email.com"
              autoComplete="email"
              className="w-full h-11 px-4 bg-white border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition-all"
              required
            />
          </div>
        </div>

        <div className="mb-4">
          <label htmlFor="content" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1.5">
            Komentar <span className="text-red-500">*</span>
          </label>
          <textarea
            id="content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Tuliskan pendapatmu tentang artikel ini..."
            rows={4}
            className="w-full p-3.5 sm:p-4 bg-white border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition-all resize-y"
            required
            maxLength={1000}
          />
        </div>

        {/* Turnstile Captcha */}
        <div className="mb-5 max-w-full overflow-x-auto">
          {hasTurnstile ? (
            <Turnstile
              ref={turnstileRef}
              siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
              options={{ size: 'flexible' }}
              onSuccess={(t) => setToken(t)}
              onExpire={() => setToken('')}
              onError={() => setToken('')}
            />
          ) : (
            <p className="text-xs text-gray-400 italic">Captcha belum dikonfigurasi.</p>
          )}
        </div>

        <button
          type="submit"
          disabled={
            loading ||
            !name.trim() ||
            !effectiveEmail.trim() ||
            !content.trim() ||
            (hasTurnstile && !token)
          }
          className="w-full sm:w-auto px-8 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-sm font-semibold transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Mengirim...' : 'Kirim Komentar'}
        </button>
      </form>
    </div>
  );
}
