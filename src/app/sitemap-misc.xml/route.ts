import { getBaseUrl, slugifyCategory } from '@/lib/utils';
import { seedPosts } from '@/lib/seed-data';

// ISR: render ulang paling cepat tiap 3600 detik, bukan per request.
// Menghemat Fluid Active CPU Vercel; konten baru tampil maks 3600 detik setelah terbit.
export const revalidate = 3600;

export async function GET() {
  const baseUrl = getBaseUrl();

  // Static routes configuration
  const staticRoutes = [
    { loc: `${baseUrl}`, priority: '1.0', changefreq: 'daily' },
    { loc: `${baseUrl}/blog`, priority: '0.9', changefreq: 'daily' },
    { loc: `${baseUrl}/about`, priority: '0.7', changefreq: 'monthly' },
    { loc: `${baseUrl}/portofolio`, priority: '0.7', changefreq: 'weekly' },
    { loc: `${baseUrl}/sertifikat`, priority: '0.5', changefreq: 'monthly' },
  ];

  const categorySet = new Set<string>();

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

    if (supabaseUrl && !supabaseUrl.includes('your-project')) {
      const { createPublicSupabaseClient } = await import('@/lib/supabase/public');
      const supabase = createPublicSupabaseClient();
      const { data: posts } = await supabase
        .from('posts')
        .select('category, featured')
        .eq('published', true);

      (posts ?? []).forEach((post) => {
        if (post.featured) categorySet.add('Pilihan Editor');
        post.category?.split(',').forEach((cat: string) => {
          const trimmed = cat.trim();
          if (trimmed) categorySet.add(trimmed);
        });
      });
    } else {
      // Fallback seed categories
      seedPosts.forEach((post) => {
        post.category?.split(',').forEach((cat: string) => {
          const trimmed = cat.trim();
          if (trimmed) categorySet.add(trimmed);
        });
      });
    }
  } catch (error) {
    console.error('Error fetching categories for sitemap:', error);
  }

  const categoryRoutes = Array.from(new Set(Array.from(categorySet, slugifyCategory))).filter(Boolean).map((cat) => ({
    loc: `${baseUrl}/category/${cat}`,
    priority: '0.6',
    changefreq: 'weekly',
  }));

  const allUrls = [...staticRoutes, ...categoryRoutes];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?xml-stylesheet type="text/xsl" href="/main-sitemap.xsl"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${allUrls
    .map(
      (item) => `
  <url>
    <loc>${item.loc}</loc>
    <priority>${item.priority}</priority>
    <changefreq>${item.changefreq}</changefreq>
  </url>`
    )
    .join('')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=600',
    },
  });
}
