'use client';

import { useEffect } from 'react';
import { POST_VIEWS_UPDATED_EVENT } from '@/lib/subscribe-client';

// Cooldown sisi browser 30 menit agar refresh berulang tidak spam,
// tapi pembaca yang kembali nanti atau membuka di perangkat/browser lain tetap terhitung.
const CLIENT_VIEW_COOLDOWN_MS = 30 * 60 * 1000;

export default function ViewTracker({ postId }: { postId: string }) {
  useEffect(() => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl || supabaseUrl.includes('your-project')) return;

    const storageKey = `zekktech_viewed_at_${postId}`;
    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const isInClientCooldown = () => {
      try {
        const lastViewedAt = Number(localStorage.getItem(storageKey) || '0');
        return Number.isFinite(lastViewedAt) && Date.now() - lastViewedAt < CLIENT_VIEW_COOLDOWN_MS;
      } catch {
        return false;
      }
    };

    const trackView = async () => {
      if (cancelled || isInClientCooldown()) return;

      try {
        const res = await fetch('/api/views', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postId }),
          keepalive: true,
        });

        if (!res.ok) return;
        const data = await res.json();

        try {
          localStorage.setItem(storageKey, String(Date.now()));
        } catch {
          // Abaikan bila localStorage diblokir
        }

        if (!cancelled && typeof data?.views === 'number') {
          window.dispatchEvent(
            new CustomEvent(POST_VIEWS_UPDATED_EVENT, {
              detail: { postId, views: data.views },
            })
          );
        }
      } catch {
        // Abaikan error jaringan agar tidak mengganggu baca artikel
      }
    };

    const scheduleTrack = () => {
      if (cancelled || timerId || isInClientCooldown()) return;
      // Delay 1.5 detik supaya bounce/prefetch instan tidak ikut terhitung
      timerId = setTimeout(() => {
        timerId = null;
        void trackView();
      }, 1500);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        scheduleTrack();
      }
    };

    if (document.visibilityState === 'visible') {
      scheduleTrack();
    } else {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [postId]);

  return null;
}
