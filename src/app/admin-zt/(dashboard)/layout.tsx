import { redirect } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import AdminThemeToggle from './AdminThemeToggle';
import AdminLogoutButton from './AdminLogoutButton';
import AdminNav from './AdminNav';
import { getAdminUser } from '@/lib/auth/admin';

async function checkAuth() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || supabaseUrl.includes('your-project')) {
    // Supabase not configured — allow access for local demo
    return true;
  }
  const user = await getAdminUser();
  return Boolean(user);
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isAuthenticated = await checkAuth();

  if (!isAuthenticated) {
    redirect('/admin-zt/login');
  }

  return (
    <div className="admin-wrapper min-h-screen bg-gray-50 transition-colors duration-300">
      {/* Admin Header */}
      <header className="admin-header bg-white border-b border-gray-100 sticky top-0 z-50 transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <Image src="/images/ZekkTech.png" alt="ZekkTech" width={110} height={28} className="admin-logo h-[28px] w-auto relative top-0.5" />
            </Link>
            <span className="admin-subtitle text-sm font-medium text-gray-400 hidden sm:inline relative top-0.5">/ Admin Dashboard</span>
          </div>
          <div className="flex items-center gap-3">
            <AdminThemeToggle />
            {/* Fix: arahkan ke /blog bukan / agar tidak trigger redirect loop dari middleware */}
            <Link href="/blog" className="admin-back-link text-sm text-gray-500 hover:text-blue-500 transition-colors hidden sm:inline">
              ← Lihat Blog
            </Link>
            <AdminLogoutButton />
          </div>
        </div>
      </header>

      {/* Admin Nav Tabs */}
      <div className="admin-nav max-w-7xl mx-auto px-6 py-6 border-b border-gray-200 transition-colors duration-300">
        <AdminNav />
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {children}
      </div>
    </div>
  );
}
