'use client';

import { useSyncExternalStore } from 'react';

export const SUBSCRIBED_KEY = 'zekktech_subscribed';
export const SUBSCRIBED_EMAIL_KEY = 'zekktech_subscribed_email';
export const POPUP_DISMISSED_UNTIL_KEY = 'zekktech_popup_dismissed_until';
export const POPUP_SESSION_CLOSED_KEY = 'zekktech_popup_closed';

export const OPEN_SUBSCRIBE_EVENT = 'zekktech:open-subscribe';
export const SUBSCRIBED_EVENT = 'zekktech:subscribed';
export const POST_VIEWS_UPDATED_EVENT = 'zekktech:post-views-updated';

// Cooldown 7 hari setelah pengunjung menutup popup subscribe
export const POPUP_DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export interface OpenSubscribeDetail {
  email?: string;
  reason?: string;
}

export function getLocalSubscribedState(): { isSubscribed: boolean; email: string } {
  if (typeof window === 'undefined') {
    return { isSubscribed: false, email: '' };
  }
  try {
    const isSubscribed = localStorage.getItem(SUBSCRIBED_KEY) === 'true';
    const email = localStorage.getItem(SUBSCRIBED_EMAIL_KEY) || '';
    return { isSubscribed, email };
  } catch {
    return { isSubscribed: false, email: '' };
  }
}

export function markSubscribedLocally(email?: string) {
  if (typeof window === 'undefined') return;
  const normalized = (email || '').trim().toLowerCase();
  try {
    localStorage.setItem(SUBSCRIBED_KEY, 'true');
    if (normalized) {
      localStorage.setItem(SUBSCRIBED_EMAIL_KEY, normalized);
    }
    localStorage.removeItem(POPUP_DISMISSED_UNTIL_KEY);
    sessionStorage.setItem(POPUP_SESSION_CLOSED_KEY, 'true');
  } catch {
    // Abaikan error storage (misal mode private ketat)
  }

  window.dispatchEvent(
    new CustomEvent(SUBSCRIBED_EVENT, {
      detail: { email: normalized },
    })
  );
}

export function markPopupDismissed() {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(POPUP_SESSION_CLOSED_KEY, 'true');
    localStorage.setItem(
      POPUP_DISMISSED_UNTIL_KEY,
      String(Date.now() + POPUP_DISMISS_COOLDOWN_MS)
    );
  } catch {
    // Abaikan error storage
  }
}

export function isPopupDismissed(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    if (sessionStorage.getItem(POPUP_SESSION_CLOSED_KEY) === 'true') {
      return true;
    }
    const until = Number(localStorage.getItem(POPUP_DISMISSED_UNTIL_KEY) || '0');
    if (Number.isFinite(until) && until > Date.now()) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function openSubscribeModal(detail?: OpenSubscribeDetail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<OpenSubscribeDetail>(OPEN_SUBSCRIBE_EVENT, {
      detail: detail || {},
    })
  );
}

function subscribeToStore(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  window.addEventListener(SUBSCRIBED_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(SUBSCRIBED_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function useIsSubscribed(): boolean {
  return useSyncExternalStore(
    subscribeToStore,
    () => getLocalSubscribedState().isSubscribed,
    () => false
  );
}

export function useSubscribedEmail(): string {
  return useSyncExternalStore(
    subscribeToStore,
    () => getLocalSubscribedState().email,
    () => ''
  );
}
