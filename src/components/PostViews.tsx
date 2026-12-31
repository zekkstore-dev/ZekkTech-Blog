'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

interface PostViewsProps {
  postId: string;
  initialViews?: number;
  variant?: 'hero' | 'light' | 'inline';
}

export default function PostViews({ postId, initialViews, variant = 'inline' }: PostViewsProps) {
  const [views, setViews] = useState<number | null>(initialViews ?? null);

  useEffect(() => {
    async function fetchViews() {
      try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        if (!supabaseUrl || supabaseUrl.includes('your-project')) return;

        const supabase = createClient();
        const { data } = await supabase
          .from('posts')
          .select('views')
          .eq('id', postId)
          .single();

        if (data?.views != null) setViews(data.views);
      } catch { /* abaikan error */ }
    }

    fetchViews();

    // subscribe realtime — update tampilan setiap ada perubahan views
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl || supabaseUrl.includes('your-project')) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`post-views-${postId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'posts', filter: `id=eq.${postId}` },
        (payload) => {
          if (payload.new?.views != null) setViews(payload.new.views);
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [postId]);

  if (views == null) return null;

  const formattedViews = views.toLocaleString('id-ID');

  if (variant === 'hero' || variant === 'light') {
    const pillClass =
      variant === 'hero'
        ? 'bg-white/15 text-white/95 border border-white/20 backdrop-blur-sm'
        : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-300 border border-gray-200/80 dark:border-slate-700';

    return (
      <span
        className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full px-1.5 py-0.5 text-[clamp(9.5px,2.5vw,11px)] font-medium leading-none tabular-nums ${pillClass}`}
        title={`${formattedViews} kali dilihat`}
      >
        <svg
          className="w-[11px] h-[11px] sm:w-3 sm:h-3 shrink-0 opacity-85"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        <span>{formattedViews}</span>
        <span className="opacity-80">views</span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 tabular-nums"
      title={`${formattedViews} kali dilihat`}
    >
      <span aria-hidden="true" className="opacity-60">•</span>
      <svg
        className="w-[11px] h-[11px] sm:w-3 sm:h-3 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
      <span>{formattedViews} views</span>
    </span>
  );
}
