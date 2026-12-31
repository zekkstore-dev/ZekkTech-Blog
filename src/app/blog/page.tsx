import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ArticleCard from '@/components/ArticleCard';
import AdSlot from '@/components/AdSlot';
import { seedPosts } from '@/lib/seed-data';
import type { Post } from '@/types/post';
import NewsletterSection from '@/components/NewsletterSection';
import { SearchEngine, ScoredPost } from '@/lib/models/SearchEngine';
import { buildPageSocialMetadata } from '@/lib/thumbnails';
import { Search } from 'lucide-react';
// Halaman dinamis hanya karena searchParams pencarian; data artikelnya
// di-cache 300 detik di bawah supaya tidak query Supabase per request.

export const metadata = {
  title: 'Semua Artikel',
  description: 'Jelajahi seluruh koleksi artikel teknologi, panduan, dan inspirasi kami.',
  alternates: {
    canonical: '/blog',
  },
  ...buildPageSocialMetadata({
    title: 'Semua Artikel | ZekkTech',
    description: 'Jelajahi seluruh koleksi artikel teknologi, panduan, dan inspirasi kami.',
    url: '/blog',
  }),
};

async function fetchPosts(): Promise<Post[]> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl || supabaseUrl.includes('your-project')) {
      return seedPosts;
    }

    const { createPublicSupabaseClient } = await import('@/lib/supabase/public');
    const supabase = createPublicSupabaseClient();

    // ambil semua post soalnya TF-IDF butuh semua data buat dikalkulasi di memori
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

// Cache daftar artikel 300 detik: pencarian tetap jalan per request di
// memori (TF-IDF), tapi query Supabase tidak lagi per kunjungan.
import { unstable_cache } from 'next/cache';
const getPosts = unstable_cache(fetchPosts, ['blog-posts'], { revalidate: 300 });

export default async function BlogPage(
  props: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
  }
) {
  const params = await props.searchParams;
  const rawSearchQuery = params?.search;
  const searchQuery = Array.isArray(rawSearchQuery) ? rawSearchQuery[0] : (rawSearchQuery || '');
  const rawPosts = await getPosts();

  // jalanin mesin pencari kalo ada query, kalo ga ya tampilin semua
  const displayPosts: ScoredPost[] = searchQuery
    ? SearchEngine.search(rawPosts, searchQuery)
    : rawPosts.map(p => ({ ...p, similarityScore: undefined, highlightWords: [] }));

  return (
    <main className="blog-page min-h-screen bg-[var(--bg-primary)] transition-colors duration-300">
      <Navbar />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-24 py-10 sm:py-16">
        <div className="mb-8 sm:mb-12">
          <h1 className="text-[clamp(1.5rem,5vw,2.25rem)] font-extrabold text-gray-900 mb-3 sm:mb-4">
            {searchQuery ? `Hasil Pencarian: "${searchQuery}"` : 'Semua Artikel'}
          </h1>
          <p className="blog-description text-gray-500 dark:text-gray-400 text-sm sm:text-lg">
            {searchQuery
              ? `Ditemukan ${displayPosts.length} artikel yang sesuai dengan pencarian Anda.`
              : 'Jelajahi seluruh koleksi artikel teknologi, kumpulan tutorial, dan konten inspiratif.'}
          </p>
        </div>

        {/* Ruang iklan atas daftar artikel (otomatis collapse 0px jika belum aktif) */}
        <AdSlot placement="blog-top" />

        {/* Grid Artikel — 2 kol mobile, 3 kol iPad/tablet, 4 kol desktop */}
        {displayPosts.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
            {displayPosts.map((post) => (
              <ArticleCard
                key={post.id}
                title={post.title}
                slug={post.slug}
                coverUrl={post.cover_url}
                excerpt={post.excerpt}
                category={post.category}
                authorName={post.author_name}
                createdAt={post.created_at}
                readingTime={post.reading_time}
                similarityScore={post.similarityScore}
                highlightWords={post.highlightWords}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state text-center py-20 bg-[var(--bg-tertiary)] rounded-2xl border border-gray-100 ">
            <Search className="w-12 h-12 mx-auto mb-4 text-gray-400 dark:text-gray-600" />
            <h3 className="text-xl font-bold text-gray-900  mb-2">Artikel Tidak Ditemukan</h3>
            <p className="text-gray-500 dark:text-gray-400">Coba gunakan kata kunci pencarian yang lain.</p>
          </div>
        )}
      </div>

      <NewsletterSection />
      <Footer />
    </main>
  );
}
