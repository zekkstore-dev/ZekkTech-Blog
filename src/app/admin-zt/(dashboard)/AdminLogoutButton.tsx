'use client';

import { useTransition } from 'react';
import { LogOut } from 'lucide-react';
import { logoutAction } from '../login/actions';

export default function AdminLogoutButton() {
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      await logoutAction();
    });
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isPending}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 border border-red-200/70 dark:border-red-900/40 transition-colors disabled:opacity-50 cursor-pointer"
      title="Keluar dari sesi admin"
    >
      <LogOut className="w-3.5 h-3.5" />
      <span>{isPending ? 'Keluar...' : 'Keluar'}</span>
    </button>
  );
}
