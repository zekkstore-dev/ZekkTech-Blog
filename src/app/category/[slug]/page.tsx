import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ArticleCard from '@/components/ArticleCard';
import AdSlot from '@/components/AdSlot';
import NewsletterSection from '@/components/NewsletterSection';
import { seedPosts } from '@/lib/seed-data';
import { slugifyCategory } from '@/lib/utils';
import { buildPageSocialMetadata } from '@/lib/thumbnails';
import type { Post } from '@/types/post';
import { Search } from 'lucide-react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

// ISR: render ulang paling cepat tiap 300 detik, bukan per request.
// Menghemat Fluid Active CPU Vercel; konten baru tampil maks 300 detik setelah terbit.
export const revalidate = 300;

const knownCategories: Record<string, string> = {
  'pilihan-editor': 'Pilihan Editor',
  'tutorial-teknologi': 'Tutorial Teknologi',
  'berita-teknologi': 'Berita Teknologi',
  template: 'Template',
  'tips-trik': 'Tips & Trik',
  funfact: 'FunFact',
  'css-dasar': 'CSS Dasar',
  'javascript-tingkat-dasar': 'Javascript Tingkat Dasar',
  'react-js': 'React JS',
};

const categoryAliases: Record<string, string> = {
  'fun-fact': 'funfact',
  'tips-dan-trik': 'tips-trik',
  'tips-and-trik': 'tips-trik',
};

function normalizeCategorySlug(rawSlug: string): string {
  const clean = slugifyCategory(decodeURIComponent(rawSlug || ''));
  return categoryAliases[clean] ?? clean;
}

export const dynamicParams = true;

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return Object.keys(knownCategories).map((slug) => ({ slug }));
}

function postCategories(post: Post): string[] {
  return (post.category || '')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);
}

function matchesCategorySlug(post: Post, slug: string): boolean {
  // Selaraskan dengan section "Pilihan Editor" di beranda (featured || tag Pilihan Editor)
  if (slug === 'pilihan-editor' && post.featured) {
    return true;
  }
  return postCategories(post).some((cat) => {
    const catSlug = slugifyCategory(cat);
    return catSlug === slug || categoryAliases[catSlug] === slug;
  });
}

async function getPosts(): Promise<Post[]> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl || supabaseUrl.includes('your-project')) {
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

export async function generateMetadata(
  props: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug: rawSlug } = await props.params;
  const slug = normalizeCategorySlug(rawSlug);
  const name = knownCategories[slug] ?? slug.replace(/-/g, ' ');
  // Akhiran "| ZekkTech" ditambahkan oleh template judul di layout.
  const title = `Kategori ${name}`;
  const description = `Kumpulan artikel ${name} di ZekkTech, blog teknologi Indonesia oleh Zakaria Mujur Prasetyo.`;

  // Kategori tanpa artikel tetap bisa dibuka, tapi jangan diindeks dulu.
  const hasPosts = (await getPosts()).some((post) => matchesCategorySlug(post, slug));

  return {
    title,
    description,
    ...(hasPosts ? {} : { robots: { index: false, follow: true } }),
    alternates: {
      canonical: `/category/${slug}`,
    },
    ...buildPageSocialMetadata({
      title: `${title} | ZekkTech`,
      description,
      url: `/category/${slug}`,
    }),
  };
}

export default async function CategoryPage(
  props: { params: Promise<{ slug: string }> }
) {
  const { slug: rawSlug } = await props.params;
  const slug = normalizeCategorySlug(rawSlug);
  const posts = await getPosts();

  const matched = posts.filter((post) => matchesCategorySlug(post, slug));

  const matchedName = matched.length > 0
    ? postCategories(matched[0]).find((cat) => {
        const catSlug = slugifyCategory(cat);
        return catSlug === slug || categoryAliases[catSlug] === slug;
      })
    : undefined;
  const categoryName = knownCategories[slug] ?? matchedName;

  if (!categoryName) {
    notFound();
  }

  return (
    <main className="blog-page min-h-screen bg-[var(--bg-primary)] transition-colors duration-300">
      <Navbar />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-24 py-10 sm:py-16">
        <div className="mb-8 sm:mb-12">
          <h1 className="text-[clamp(1.5rem,5vw,2.25rem)] font-extrabold text-gray-900 mb-3 sm:mb-4">
            Kategori: {categoryName}
          </h1>
          <p className="blog-description text-gray-500 dark:text-gray-400 text-sm sm:text-lg">
            {matched.length > 0
              ? `Ditemukan ${matched.length} artikel dalam kategori ${categoryName}.`
              : `Belum ada artikel dalam kategori ${categoryName}.`}
          </p>
        </div>

        {/* Ruang iklan atas kategori (otomatis collapse 0px jika belum aktif) */}
        <AdSlot placement="blog-top" />

        {matched.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
            {matched.map((post) => (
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
              />
            ))}
          </div>
        ) : (
          <div className="empty-state text-center py-20 bg-[var(--bg-tertiary)] rounded-2xl border border-gray-100">
            <Search className="w-12 h-12 mx-auto mb-4 text-gray-400 dark:text-gray-600" />
            <h3 className="text-xl font-bold text-gray-900 mb-2">Artikel Tidak Ditemukan</h3>
            <p className="text-gray-500 dark:text-gray-400">Belum ada artikel yang diterbitkan dalam kategori ini.</p>
          </div>
        )}
      </div>

      <NewsletterSection />
      <Footer />
    </main>
  );
}
