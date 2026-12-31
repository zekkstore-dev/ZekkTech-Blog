import Navbar from '@/components/Navbar';
import HeroSection from '@/components/HeroSection';
import CategorySection from '@/components/CategorySection';
import ArticleSection from '@/components/ArticleSection';
import NewsletterSection from '@/components/NewsletterSection';
import SubscribeSection from '@/components/SubscribeSection';
import AdSlot from '@/components/AdSlot';
import Footer from '@/components/Footer';
import MotionFAQ from '@/components/MotionFAQ';
import Link from 'next/link';
import { seedPosts } from '@/lib/seed-data';
import type { Post } from '@/types/post';
// ISR: render ulang paling cepat tiap 300 detik, bukan per request.
// Menghemat Fluid Active CPU Vercel; konten baru tampil maks 300 detik setelah terbit.
export const revalidate = 300;

async function getPosts(): Promise<Post[]> {
  // coba ambil dari supabase, kalo gagal pake data dummy aja
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

    if (!supabaseUrl || supabaseUrl.includes('your-project')) {
      // supabase belom di-setup, pake data contoh dulu
      return seedPosts;
    }

    const { createPublicSupabaseClient } = await import('@/lib/supabase/public');
    const supabase = createPublicSupabaseClient();
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('published', true)
      .order('created_at', { ascending: false });

    if (error || !data || data.length === 0) {
      return seedPosts;
    }
    return data;
  } catch {
    return seedPosts;
  }
}

export default async function HomePage() {
  const posts = await getPosts();

  const hasCategory = (post: Post, target: string) =>
    post.category
      .split(',')
      .map((c) => c.trim().toLowerCase())
      .includes(target.toLowerCase());

  const featuredPosts = posts.filter((p) => p.featured || hasCategory(p, 'Pilihan Editor')).slice(0, 4);
  const tutorialPosts = posts.filter((p) => hasCategory(p, 'Tutorial Teknologi')).slice(0, 4);
  const beritaPosts = posts.filter((p) => hasCategory(p, 'Berita Teknologi')).slice(0, 4);
  const templatePosts = posts.filter((p) => hasCategory(p, 'Template')).slice(0, 4);

  return (
    <main 
      className="min-h-screen bg-[var(--bg-primary)] transition-colors duration-300"
      style={{
        backgroundImage: 'url(/images/Dot.svg)',
        backgroundRepeat: 'repeat',
        backgroundPosition: 'top center',
      }}
    >
      <Navbar />
      <HeroSection />
      <CategorySection />

      {/* Ruang iklan beranda (otomatis collapse 0px jika belum diaktifkan) */}
      <AdSlot placement="home-banner" />

      <div className="articles-bg bg-[var(--bg-secondary)] pt-6 pb-4 transition-colors duration-300">
        <ArticleSection title="Pilihan Editor" posts={featuredPosts} linkHref="/category/pilihan-editor" />
        <ArticleSection title="Tutorial Teknologi" posts={tutorialPosts} linkHref="/category/tutorial-teknologi" />
        <ArticleSection title="Berita Teknologi" posts={beritaPosts} linkHref="/category/berita-teknologi" />
        <ArticleSection title="Template" posts={templatePosts} linkHref="/category/template" />

        {/* Lihat Semua button */}
        <div className="flex justify-center py-10">
          <Link
            href="/blog"
            className="inline-flex items-center justify-center px-10 py-3.5 bg-blue-500 hover:bg-blue-600 text-white rounded-full text-[15px] font-semibold transition-all hover:shadow-lg hover:shadow-blue-500/25 active:scale-[0.98]"
          >
            Lihat Semua
          </Link>
        </div>
      </div>

      <MotionFAQ />
      <SubscribeSection />
      <NewsletterSection />
      <Footer />
    </main>
  );
}
