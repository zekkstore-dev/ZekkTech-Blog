'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { formatDate } from '@/lib/utils';
import type { Post } from '@/types/post';
import { Search, ImageOff, AlertTriangle, ExternalLink } from 'lucide-react';

interface AdminPostTableProps {
  posts: Post[];
}

type PostFilter = 'all' | 'published' | 'draft' | 'no-cover';

export default function AdminPostTable({ posts }: AdminPostTableProps) {
  const router = useRouter();
  const supabase = createClient();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<PostFilter>('all');
  const [brokenCoverIds, setBrokenCoverIds] = useState<Record<string, boolean>>({});

  const revalidatePublic = async (slug?: string) => {
    await fetch('/api/revalidate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paths: ['/', '/blog', ...(slug ? [`/post/${slug}`] : [])],
        tags: ['blog-posts'],
      }),
    }).catch(() => {});
  };

  const handleDelete = async (id: string, title: string, slug: string) => {
    if (!confirm(`Yakin ingin menghapus "${title}"?`)) return;
    setDeletingId(id);
    try {
      const { error } = await supabase.from('posts').delete().eq('id', id);
      if (error) throw error;
      await revalidatePublic(slug);
      router.refresh();
    } catch (err) {
      alert('Gagal menghapus: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleTogglePublish = async (id: string, currentPublished: boolean, slug: string) => {
    setTogglingId(id);
    try {
      const { error } = await supabase
        .from('posts')
        .update({ published: !currentPublished })
        .eq('id', id);
      if (error) throw error;
      await revalidatePublic(slug);
      router.refresh();
    } catch (err) {
      alert('Gagal mengubah status: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setTogglingId(null);
    }
  };

  const noCoverCount = useMemo(
    () => posts.filter((p) => !p.cover_url || p.cover_url.trim() === '').length,
    [posts]
  );

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      if (filter === 'published' && !post.published) return false;
      if (filter === 'draft' && post.published) return false;
      if (filter === 'no-cover' && post.cover_url && post.cover_url.trim() !== '') return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          post.title.toLowerCase().includes(q) ||
          post.slug.toLowerCase().includes(q) ||
          post.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [posts, filter, search]);

  if (posts.length === 0) {
    return (
      <div className="text-center py-20">
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-gray-400">
            <path d="M9 12H15M12 9V15M3 12C3 7.029 7.029 3 12 3C16.971 3 21 7.029 21 12C21 16.971 16.971 21 12 21C7.029 21 3 16.971 3 12Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
        <p className="text-gray-500 mb-4">Belum ada artikel</p>
        <Link
          href="/admin-zt/new"
          className="inline-flex items-center gap-2 px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-sm font-semibold transition-all"
        >
          Buat Artikel Pertama
        </Link>
      </div>
    );
  }

  return (
    <div className="admin-table bg-white rounded-2xl border border-gray-100 overflow-hidden transition-colors duration-300">
      {/* Toolbar: Search & Filter */}
      <div className="admin-card-toolbar px-5 py-3.5 bg-gray-50/70 border-b border-gray-100 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `Semua (${posts.length})` },
              { id: 'published', label: `Published (${posts.filter((p) => p.published).length})` },
              { id: 'draft', label: `Draft (${posts.filter((p) => !p.published).length})` },
              { id: 'no-cover', label: `Tanpa Cover (${noCoverCount})` },
            ] as { id: PostFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-blue-500 text-white'
                  : 'admin-category-btn bg-white text-gray-600 border border-gray-200 hover:border-blue-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul, slug, kategori..."
            className="admin-input w-full h-9 pl-8 pr-3 text-xs bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="admin-table-head bg-gray-50 border-b border-gray-100 transition-colors duration-300">
              <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider w-[112px]">
                Thumbnail
              </th>
              <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Artikel
              </th>
              <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden sm:table-cell">
                Kategori
              </th>
              <th className="text-left px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">
                Tanggal
              </th>
              <th className="text-center px-4 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="text-right px-6 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filteredPosts.map((post) => {
              const hasCover = Boolean(post.cover_url && post.cover_url.trim());
              const isBroken = Boolean(brokenCoverIds[post.id]);
              const isLegacyPng = hasCover && /\.png(?:[?#].*)?$/i.test(post.cover_url!);

              return (
                <tr key={post.id} className="admin-table-row hover:bg-gray-50/50 transition-colors">
                  {/* Thumbnail preview cell */}
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin-zt/edit/${post.id}`}
                      className="block relative w-24 aspect-video rounded-lg overflow-hidden border border-gray-200 dark:border-slate-700 bg-gray-100 dark:bg-slate-800 group"
                      title={hasCover ? 'Klik untuk ubah thumbnail' : 'Belum ada thumbnail — klik untuk upload'}
                    >
                      {hasCover && !isBroken ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={post.cover_url!}
                            alt={post.title}
                            loading="lazy"
                            onError={() =>
                              setBrokenCoverIds((prev) => ({ ...prev, [post.id]: true }))
                            }
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          {isLegacyPng && (
                            <span className="absolute bottom-0.5 right-0.5 px-1 py-0.5 rounded bg-amber-500/90 text-white text-[8px] font-bold leading-none">
                              PNG
                            </span>
                          )}
                        </>
                      ) : isBroken ? (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-red-50 dark:bg-red-900/20 text-red-500 p-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span className="text-[8px] font-bold mt-0.5">Rusak</span>
                        </div>
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-amber-50/80 dark:bg-amber-900/15 text-amber-600 dark:text-amber-400 p-1">
                          <ImageOff className="w-3.5 h-3.5" />
                          <span className="text-[8px] font-bold mt-0.5">Kosong</span>
                        </div>
                      )}
                    </Link>
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <p className="admin-table-title text-sm font-semibold text-gray-900 line-clamp-1">
                        {post.title}
                      </p>
                      {post.featured && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 text-[9px] font-bold">
                          Unggulan
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5 font-mono truncate max-w-[280px] sm:max-w-[360px]">
                      /{post.slug}
                    </p>
                  </td>

                  <td className="px-4 py-3 hidden sm:table-cell">
                    <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300">
                      {post.category}
                    </span>
                  </td>

                  <td className="px-4 py-3 hidden md:table-cell">
                    <span className="text-sm text-gray-500">{formatDate(post.created_at)}</span>
                  </td>

                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => handleTogglePublish(post.id, post.published, post.slug)}
                      disabled={togglingId === post.id}
                      className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                        post.published
                          ? 'bg-green-50 text-green-700 hover:bg-green-100 dark:bg-green-900/30 dark:text-green-300'
                          : 'bg-yellow-50 text-yellow-700 hover:bg-yellow-100 dark:bg-yellow-900/30 dark:text-yellow-300'
                      } ${togglingId === post.id ? 'opacity-50' : ''}`}
                    >
                      {post.published ? 'Published' : 'Draft'}
                    </button>
                  </td>

                  <td className="px-6 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {post.published && (
                        <a
                          href={`/post/${post.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-lg text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all"
                          title="Lihat halaman live"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                      <Link
                        href={`/admin-zt/edit/${post.id}`}
                        className="p-2 rounded-lg text-gray-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all"
                        title="Edit"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </Link>
                      <button
                        onClick={() => handleDelete(post.id, post.title, post.slug)}
                        disabled={deletingId === post.id}
                        className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all disabled:opacity-50 cursor-pointer"
                        title="Hapus"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredPosts.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-sm text-gray-400">
                  Tidak ada artikel yang cocok dengan filter saat ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
