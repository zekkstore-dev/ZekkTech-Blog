import { AUTHOR_BUSINESSES, AUTHOR_NAME, AUTHOR_URL, buildAuthorJsonLd, isSiteAuthor } from '@/lib/author';
import { notFound } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CommentSection from '@/components/CommentSection';
import ShareBox from '@/components/ShareBox';
import SafeImage from '@/components/SafeImage';
import { seedPosts } from '@/lib/seed-data';
import { formatDate, slugifyCategory } from '@/lib/utils';
import { resolvePostOgImage } from '@/lib/thumbnails-server';
import { DEFAULT_OG_IMAGE } from '@/lib/thumbnails';
import Link from 'next/link';
import NewsletterSection from '@/components/NewsletterSection';
import ViewTracker from '@/components/ViewTracker';
import PostViews from '@/components/PostViews';
import LiveClock from '@/components/LiveClock';
import AdSlot from '@/components/AdSlot';
import type { Post, PublicComment } from '@/types/post';
import type { Metadata } from 'next';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';

// ISR: render ulang paling cepat tiap 300 detik, bukan per request.
// Menghemat Fluid Active CPU Vercel; konten baru tampil maks 300 detik setelah terbit.
export const revalidate = 300;

// Prerender artikel yang sudah ada saat build; slug baru (artikel terbit
// setelah deploy) tetap dilayani on-demand lalu ter-cache ISR.
export const dynamicParams = true;

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl || supabaseUrl.includes('your-project')) {
      return seedPosts.map((p) => ({ slug: p.slug }));
    }
    const { createPublicSupabaseClient } = await import('@/lib/supabase/public');
    const supabase = createPublicSupabaseClient();
    const { data } = await supabase
      .from('posts')
      .select('slug')
      .eq('published', true);
    if (!data || data.length === 0) {
      return seedPosts.map((p) => ({ slug: p.slug }));
    }
    return data.map((p: { slug: string }) => ({ slug: p.slug }));
  } catch {
    return seedPosts.map((p) => ({ slug: p.slug }));
  }
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

// tarik data post berdasarkan slug dari supabase, kalo gagal pake fallback seed
async function getPost(slug: string): Promise<Post | null> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    // kalo supabase belum diatur, pake data dummy
    if (!supabaseUrl || supabaseUrl.includes('your-project')) {
      return seedPosts.find((p) => p.slug === slug) || null;
    }
    const { createPublicSupabaseClient } = await import('@/lib/supabase/public');
    const supabase = createPublicSupabaseClient();
    const { data } = await supabase
      .from('posts')
      .select('*')
      .eq('slug', slug)
      .eq('published', true)
      .single();
    return data || seedPosts.find((p) => p.slug === slug) || null;
  } catch {
    return seedPosts.find((p) => p.slug === slug) || null;
  }
}

// generate metadata SEO dari data post
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  
  if (!post) {
    return { title: 'Artikel tidak ditemukan | ZekkTech' };
  }

  // Prioritas OG image:
  // 1) Companion JPEG di R2 (og/<stem>.jpg) yang otomatis dibuat saat upload cover
  // 2) Legacy static JPEG di public/images/og/<slug>.jpg
  // 3) cover_url langsung
  // 4) Default banner /images/og/home.jpg (1200x630 JPEG)
  const resolvedOg = await resolvePostOgImage(post.cover_url, post.slug);
  const description = post.excerpt || post.title;
  const { getBaseUrl } = await import('@/lib/utils');
  const url = `${getBaseUrl()}/post/${post.slug}`;

  return {
    title: post.title,
    description: description,
    alternates: {
      canonical: `/post/${post.slug}`,
    },
    openGraph: {
      title: post.title,
      description: description,
      url: url,
      type: 'article',
      siteName: 'ZekkTech Blog',
      locale: 'id_ID',
      images: [
        {
          url: resolvedOg.url,
          width: resolvedOg.width,
          height: resolvedOg.height,
          alt: post.title,
          ...(resolvedOg.type ? { type: resolvedOg.type } : {}),
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: description,
      images: [resolvedOg.url],
      creator: '@zakariamp',
    },
  };
}

export default async function PostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = await getPost(slug);

  // kalo artikelnya ga ketemu, lempar ke 404
  if (!post) notFound();

  const { getBaseUrl } = await import('@/lib/utils');
  const baseUrl = getBaseUrl();

  const blogPostJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": post.title,
    "description": post.excerpt || post.title,
    "image": post.cover_url || `${baseUrl}${DEFAULT_OG_IMAGE}`,
    "datePublished": new Date(post.created_at).toISOString(),
    "dateModified": new Date(post.updated_at || post.created_at).toISOString(),
    "author": isSiteAuthor(post.author_name)
      ? buildAuthorJsonLd()
      : { "@type": "Person", "name": post.author_name },
    "publisher": {
      "@type": "Organization",
      "name": "ZekkTech Blog",
      "logo": {
        "@type": "ImageObject",
        "url": `${baseUrl}/images/LogoZekkTech.png`
      }
    },
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": `${baseUrl}/post/${post.slug}`
    }
  };

  // pecah kategori biar bisa ditampilin satu-satu (filter string kosong agar tidak bikin href /category/)
  const categories = (post.category || '')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);

  // ambil foto profil, job, bio dari site_settings + komentar disetujui (TANPA user_email!) di server
  let authorAvatar: string | null = null;
  let authorJob = 'Web Developer';
  let authorBio = 'Penulis aktif di ZekkTech Blog, berbagi tips dan trik dunia pemrograman.';
  let approvedComments: PublicComment[] = [];
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (supabaseUrl && !supabaseUrl.includes('your-project')) {
      const [{ createPublicSupabaseClient }, { createAdminSupabaseClient }] = await Promise.all([
        import('@/lib/supabase/public'),
        import('@/lib/supabase/admin'),
      ]);
      const publicClient = createPublicSupabaseClient();
      const commentsClient = createAdminSupabaseClient() ?? publicClient;

      const [{ data: settings }, { data: commentRows }] = await Promise.all([
        publicClient
          .from('site_settings')
          .select('key, value')
          .in('key', ['profile_avatar', 'profile_job', 'profile_bio']),
        commentsClient
          .from('comments')
          .select('id, post_id, user_name, content, created_at')
          .eq('post_id', post.id)
          .eq('is_approved', true)
          .order('created_at', { ascending: false }),
      ]);

      if (settings) {
        settings.forEach(s => {
          if (s.key === 'profile_avatar' && s.value) authorAvatar = s.value;
          if (s.key === 'profile_job' && s.value) authorJob = s.value;
          if (s.key === 'profile_bio' && s.value) authorBio = s.value;
        });
      }

      if (commentRows) {
        approvedComments = commentRows as PublicComment[];
      }
    }
  } catch { /* pakai fallback default */ }

  return (
    <main className="post-page min-h-screen bg-[var(--bg-primary)] transition-colors duration-300">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogPostJsonLd) }}
      />
      <Navbar />

      {/* hero area: cover image sebagai background dengan overlay */}
      {post.cover_url ? (
        <div className="post-hero relative w-full overflow-hidden border-b border-gray-100 bg-slate-900">
          {/* gambar cover sebagai background */}
          <SafeImage
            src={post.cover_url}
            alt={post.title}
            loading="eager"
            fetchPriority="high"
            className="absolute inset-0 w-full h-full object-cover"
            fallback={<div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-blue-950 to-slate-900" />}
          />
          {/* overlay gradasi hitam transparan dari bawah ke atas — cukup kontras di mobile & desktop */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/20" />

          {/* konten teks di atas gambar */}
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 md:px-8 pt-10 pb-6 sm:py-16 lg:py-20 flex flex-col justify-end min-h-[240px] min-[380px]:min-h-[280px] sm:min-h-[360px] lg:min-h-[420px]">
            {/* pill kategori — biru */}
            <div className="mb-2.5 sm:mb-4 flex flex-wrap gap-1.5 sm:gap-2">
              {categories.map(cat => (
                <Link
                  key={cat}
                  href={`/category/${slugifyCategory(cat)}`}
                  className="inline-flex px-2 py-0.5 sm:px-3 sm:py-1 rounded-full text-[clamp(10px,2.6vw,12px)] font-semibold bg-blue-500/85 backdrop-blur-sm text-white border border-blue-400/60 hover:bg-blue-600/90 transition-colors whitespace-nowrap"
                >
                  #{cat}
                </Link>
              ))}
            </div>

            {/* judul artikel — fluid scale mengikuti lebar layar */}
            <h1 className="text-[clamp(1.125rem,5.2vw,1.625rem)] sm:text-3xl lg:text-[38px] font-extrabold text-white leading-[1.28] sm:leading-tight mb-3 sm:mb-5 drop-shadow-md break-words">
              {post.title}
            </h1>

            {/* info penulis + views */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              {/* foto profil atau inisial */}
              {authorAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={authorAvatar} alt={post.author_name} className="w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-white/50 shrink-0" />
              ) : (
                <div className="w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white text-xs sm:text-sm font-bold shrink-0">
                  {post.author_name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[clamp(12px,3.3vw,14px)] font-semibold text-white leading-snug truncate">{post.author_name}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[clamp(10px,2.7vw,12px)] text-white/80 leading-tight">
                  <span className="whitespace-nowrap">{formatDate(post.created_at)}</span>
                  <span aria-hidden="true" className="text-white/45">•</span>
                  <span className="whitespace-nowrap">
                    {post.reading_time} menit<span className="hidden min-[380px]:inline"> baca</span>
                  </span>
                  <PostViews postId={post.id} initialViews={post.views} variant="hero" />
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* fallback tanpa cover — tampilan biasa */
        <div className="post-hero bg-white border-b border-gray-100 transition-colors duration-300">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-8 py-7 sm:py-14">
            <div className="mb-2.5 sm:mb-4 flex flex-wrap gap-1.5 sm:gap-2">
              {categories.map(cat => (
                <Link
                  key={cat}
                  href={`/category/${slugifyCategory(cat)}`}
                  className="inline-flex px-2 py-0.5 sm:px-3 sm:py-1 rounded-full text-[clamp(10px,2.6vw,12px)] font-semibold bg-blue-50 text-blue-600 border border-blue-100 hover:bg-blue-100 transition-colors whitespace-nowrap"
                >
                  #{cat}
                </Link>
              ))}
            </div>
            <h1 className="text-[clamp(1.125rem,5.2vw,1.625rem)] sm:text-3xl lg:text-[38px] font-extrabold text-gray-900 leading-[1.28] sm:leading-tight mb-4 sm:mb-6 break-words">
              {post.title}
            </h1>
            <div className="flex items-center gap-2.5 sm:gap-4">
              {/* foto profil atau inisial */}
              {authorAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={authorAvatar} alt={post.author_name} className="w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 sm:w-11 sm:h-11 rounded-full object-cover border-2 border-blue-100 shrink-0" />
              ) : (
                <div className="w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 sm:w-11 sm:h-11 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white text-xs sm:text-sm font-bold shrink-0">
                  {post.author_name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="author-name text-[clamp(12px,3.3vw,14px)] font-semibold text-gray-800 leading-snug truncate">{post.author_name}</p>
                <div className="author-meta mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[clamp(10px,2.7vw,12px)] text-gray-500 leading-tight">
                  <span className="whitespace-nowrap">{formatDate(post.created_at)}</span>
                  <span aria-hidden="true" className="opacity-50">•</span>
                  <span className="whitespace-nowrap">
                    {post.reading_time} menit<span className="hidden min-[380px]:inline"> baca</span>
                  </span>
                  <PostViews postId={post.id} initialViews={post.views} variant="light" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* layout utama: konten kiri + sidebar kanan sticky (mobile 1 kol, iPad 2 kol sidebar, desktop sidebar 300px muat iklan 300x250) */}
      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 md:px-8 py-5 sm:py-10 lg:py-12">
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">

          {/* konten utama artikel — di kiri */}
          <article className="w-full flex-1 min-w-0 order-1">
            {/* ruang iklan atas artikel (otomatis collapse 0px jika slot iklan belum aktif) */}
            <AdSlot placement="post-top" />

            {/* isi artikel dari markdown */}
            <div className="post-content-card bg-white rounded-2xl border border-gray-100 p-4 min-[380px]:p-5 sm:p-8 lg:p-10 shadow-sm mb-6 sm:mb-8 transition-colors duration-300">
              <div className="prose prose-sm min-[380px]:prose-base lg:prose-lg prose-gray max-w-none prose-headings:font-bold prose-a:text-blue-600 hover:prose-a:text-blue-500 prose-img:rounded-xl prose-blockquote:border-blue-400 prose-blockquote:bg-blue-50/50 prose-blockquote:rounded-r-xl prose-blockquote:py-1 overflow-x-hidden break-words">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeRaw]}
                  components={{
                    // Demote headings to ensure single h1 on page and correct hierarchical flow
                    h1: ({ node, ...props }) => (
                      <h2 {...props} className="text-lg sm:text-2xl font-bold mt-5 sm:mt-6 mb-2.5 sm:mb-3 text-gray-900 dark:text-white leading-snug" />
                    ),
                    h2: ({ node, ...props }) => (
                      <h3 {...props} className="text-base sm:text-xl font-bold mt-4 sm:mt-5 mb-2 sm:mb-2.5 text-gray-800 dark:text-gray-100 leading-snug" />
                    ),
                    h3: ({ node, ...props }) => (
                      <h4 {...props} className="text-[15px] sm:text-lg font-bold mt-3.5 sm:mt-4 mb-1.5 sm:mb-2 text-gray-800 dark:text-gray-200 leading-snug" />
                    ),
                    h4: ({ node, ...props }) => (
                      <h5 {...props} className="text-sm sm:text-base font-bold mt-3 mb-1.5 text-gray-700 dark:text-gray-300" />
                    ),
                    h5: ({ node, ...props }) => (
                      <h6 {...props} className="text-xs sm:text-sm font-bold mt-3 mb-1.5 text-gray-600 dark:text-gray-400" />
                    ),
                    h6: ({ node, ...props }) => (
                      <h6 {...props} className="text-[11px] sm:text-xs font-bold mt-3 mb-1.5 text-gray-500 dark:text-gray-500 uppercase tracking-wider" />
                    ),
                    ol: ({ node, ...props }) => (
                      <ol {...props} style={{ listStyleType: 'decimal', paddingLeft: '1.75rem', margin: '0.75rem 0', ...(props.style as React.CSSProperties) }} />
                    ),
                    ul: ({ node, ...props }) => (
                      <ul {...props} style={{ listStyleType: 'disc', paddingLeft: '1.75rem', margin: '0.75rem 0', ...(props.style as React.CSSProperties) }} />
                    ),
                    li: ({ node, ...props }) => (
                      <li {...props} style={{ marginBottom: '0.3rem', ...(props.style as React.CSSProperties) }} />
                    ),
                    hr: ({ node, ...props }) => (
                      <hr {...props} style={{ border: 'none', borderTop: '1px solid #e5e7eb', margin: '1.25rem 0', ...(props.style as React.CSSProperties) }} />
                    ),
                    // eslint-disable-next-line @next/next/no-img-element
                    img: ({ node, src, alt, ...props }) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={src}
                        alt={alt || ''}
                        {...props}
                        style={{ maxWidth: '100%', borderRadius: '10px', margin: '12px 0', display: 'block', ...(props.style as React.CSSProperties) }}
                        loading="lazy"
                      />
                    ),
                  }}
                >
                  {post.content}
                </ReactMarkdown>
              </div>
            </div>

            {/* ruang iklan bawah artikel sebelum komentar (otomatis collapse 0px jika slot belum aktif) */}
            <AdSlot placement="post-bottom" />

            {/* seksi komentar — komentar disetujui dimuat di server ISR tanpa user_email */}
            <div className="comment-section-wrapper bg-white rounded-2xl border border-gray-100 p-4 sm:p-8 shadow-sm transition-colors duration-300">
              <CommentSection postId={post.id} initialComments={approvedComments} />
            </div>
          </article>

          {/* sidebar kanan — 1 kol mobile, 2 kol iPad/tablet, sticky 300px desktop (muat iklan 300x250 tanpa terpotong) */}
          <aside className="w-full lg:w-[300px] shrink-0 order-2">
            <div className="lg:sticky lg:top-24 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-5">
              {/* box profil penulis */}
              <div className="sidebar-card bg-white rounded-2xl border border-gray-100 p-5 shadow-sm text-center transition-colors duration-300">
                {/* foto profil atau inisial */}
                {authorAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={authorAvatar}
                    alt={post.author_name}
                    className="w-16 h-16 rounded-full object-cover border-2 border-blue-100 mx-auto mb-3"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white text-xl font-bold mx-auto mb-3">
                    {post.author_name.charAt(0).toUpperCase()}
                  </div>
                )}
                <h4 className="text-sm font-bold text-gray-900">
                  {isSiteAuthor(post.author_name) ? (
                    <a href={AUTHOR_URL} rel="author" className="hover:text-blue-600 transition-colors">
                      {AUTHOR_NAME}
                    </a>
                  ) : (
                    post.author_name
                  )}
                </h4>
                <p className="text-xs text-gray-400 mb-3">{authorJob}</p>
                <p className="text-xs text-gray-500 leading-relaxed">
                  {authorBio}
                </p>
                {isSiteAuthor(post.author_name) && (
                  <p className="text-xs text-gray-500 leading-relaxed mt-3">
                    Mengelola{' '}
                    {AUTHOR_BUSINESSES.map((business, index) => (
                      <span key={business.id}>
                        {index > 0 && ' dan '}
                        <a href={business.url} className="font-semibold text-blue-600 hover:underline">
                          {business.name}
                        </a>
                      </span>
                    ))}
                  </p>
                )}
              </div>

              {/* box tags / kategori */}
              <div className="sidebar-card bg-white rounded-2xl border border-gray-100 p-5 shadow-sm transition-colors duration-300">
                <h4 className="text-sm font-bold text-gray-900 mb-3">Tags</h4>
                <div className="flex flex-wrap gap-2">
                  {categories.map(cat => (
                    <Link
                      key={cat}
                      href={`/category/${slugifyCategory(cat)}`}
                      className="tag-pill inline-flex px-2.5 py-1 rounded-lg text-[11px] font-medium bg-gray-50 text-gray-600 border border-gray-100 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-100 transition-colors"
                    >
                      #{cat}
                    </Link>
                  ))}
                </div>
              </div>

              {/* box jam realtime buat user */}
              <div className="sidebar-card bg-white rounded-2xl border border-gray-100 p-5 shadow-sm transition-colors duration-300">
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Waktu Sekarang</h4>
                <div className="flex flex-col items-center py-3">
                  <div className="text-2xl font-bold text-gray-900 tracking-tight">
                    <LiveClock variant="full" />
                  </div>
                  <p className="text-[11px] text-gray-400 mt-2">Waktu Lokal Anda</p>
                </div>
              </div>

              {/* box bagikan artikel */}
              <ShareBox title={post.title} slug={post.slug} />

              {/* ruang iklan sidebar 300x250 (otomatis collapse 0px jika slot belum aktif) */}
              <AdSlot placement="post-sidebar" className="md:col-span-2 lg:col-span-1" />
            </div>
          </aside>
        </div>
      </div>

      {/* tracker view tersembunyi buat analitik */}
      <ViewTracker postId={post.id} />

      {/* newsletter CTA */}
      <NewsletterSection />

      <Footer />
    </main>
  );
}
