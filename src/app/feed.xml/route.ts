import { AUTHOR_NAME, isSiteAuthor } from '@/lib/author';
import { seedPosts } from '@/lib/seed-data';
import { getBaseUrl } from '@/lib/utils';
import type { Post } from '@/types/post';

// ISR: render ulang paling cepat tiap 3600 detik, sama dengan sitemap.
export const revalidate = 3600;

type FeedPost = Pick<Post, 'slug' | 'title' | 'excerpt' | 'category' | 'author_name' | 'created_at'>;

const MAX_ITEMS = 30;

function escapeXml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function getFeedPosts(): Promise<FeedPost[]> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl || supabaseUrl.includes('your-project')) return seedPosts;

    const { createPublicSupabaseClient } = await import('@/lib/supabase/public');
    const { data, error } = await createPublicSupabaseClient()
      .from('posts')
      .select('slug, title, excerpt, category, author_name, created_at')
      .eq('published', true)
      .order('created_at', { ascending: false })
      .limit(MAX_ITEMS);

    return error || !data ? seedPosts : data;
  } catch (error) {
    console.error('Error fetching posts for RSS feed:', error);
    return seedPosts;
  }
}

export async function GET() {
  const baseUrl = getBaseUrl();
  const posts = (await getFeedPosts()).slice(0, MAX_ITEMS);

  const items = posts
    .map((post) => {
      const url = `${baseUrl}/post/${post.slug}`;
      const author = isSiteAuthor(post.author_name) ? AUTHOR_NAME : post.author_name;
      const categories = post.category
        .split(',')
        .map((category) => category.trim())
        .filter(Boolean)
        .map((category) => `\n      <category>${escapeXml(category)}</category>`)
        .join('');

      return `
    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escapeXml(post.excerpt ?? '')}</description>
      <dc:creator>${escapeXml(author)}</dc:creator>
      <pubDate>${new Date(post.created_at).toUTCString()}</pubDate>${categories}
    </item>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>ZekkTech</title>
    <link>${baseUrl}</link>
    <description>Blog teknologi Indonesia oleh ${AUTHOR_NAME}.</description>
    <language>id-ID</language>
    <atom:link href="${baseUrl}/feed.xml" rel="self" type="application/rss+xml" />${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=600',
    },
  });
}
