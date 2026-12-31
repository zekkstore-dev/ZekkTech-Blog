'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { generateSlug, estimateReadingTime, slugifyCategory } from '@/lib/utils';
import { convertToWebP } from '@/lib/image-converter';
import ThumbnailUploader from '@/components/ThumbnailUploader';
import MediaPickerModal, { type MediaLibraryItem } from '@/components/MediaPickerModal';
import type { Post } from '@/types/post';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import { Image as ImageIcon, CheckCircle, AlertCircle, RefreshCw, FolderOpen } from 'lucide-react';

interface PostFormProps {
  post?: Post;
  mode: 'create' | 'edit';
}

const CATEGORIES = [
  'Pilihan Editor',
  'Berita Teknologi',
  'Tutorial Teknologi',
  'FunFact',
  'Tips & Trik',
  'Template',
  'CSS Dasar',
  'Javascript Tingkat Dasar',
  'React JS',
];

export default function PostForm({ post, mode }: PostFormProps) {
  const router = useRouter();
  const supabase = createClient();

  const [title, setTitle] = useState(post?.title || '');
  const [slug, setSlug] = useState(post?.slug || '');
  const [content, setContent] = useState(post?.content || '');
  const [excerpt, setExcerpt] = useState(post?.excerpt || '');

  const initialCats = Array.from(
    new Set([...CATEGORIES, ...(post?.category ? post.category.split(',').map((c) => c.trim()).filter(Boolean) : [])])
  );
  const [availableCategories, setAvailableCategories] = useState<string[]>(initialCats);
  const [newCatInput, setNewCatInput] = useState('');

  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    post?.category
      ? post.category.split(',').map((c) => c.trim()).filter(Boolean)
      : ['Berita Teknologi']
  );
  const [authorName, setAuthorName] = useState(post?.author_name || 'Zakaria Mujur Prasetyo');
  const [featured, setFeatured] = useState(post?.featured || false);
  const [published, setPublished] = useState(post?.published || false);
  const [coverUrl, setCoverUrl] = useState(post?.cover_url || '');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  // === State khusus fitur insert gambar ke konten ===
  const [imageUploading, setImageUploading] = useState(false);
  const [imageMsg, setImageMsg] = useState('');
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [showContentMediaPicker, setShowContentMediaPicker] = useState(false);

  const contentRef = useRef<HTMLTextAreaElement>(null);
  const contentImageInputRef = useRef<HTMLInputElement>(null);

  // otomatis bikin slug dari judul biar ga perlu ketik manual
  useEffect(() => {
    if (mode === 'create' && title) {
      setSlug(generateSlug(title));
    }
  }, [title, mode]);

  const handleAddCategory = () => {
    const cat = newCatInput.trim();
    if (cat && !availableCategories.includes(cat)) {
      setAvailableCategories((prev) => [...prev, cat]);
      setSelectedCategories((prev) => [...prev, cat]);
    }
    setNewCatInput('');
  };

  const handleRemoveCategory = (catToRemove: string) => {
    setAvailableCategories((prev) => prev.filter((c) => c !== catToRemove));
    setSelectedCategories((prev) => prev.filter((c) => c !== catToRemove));
  };

  const insertMarkdownAtCursor = useCallback((markdownSnippet: string) => {
    const textarea = contentRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      setContent((prev) => prev.substring(0, start) + markdownSnippet + prev.substring(end));
      setTimeout(() => {
        textarea.selectionStart = start + markdownSnippet.length;
        textarea.selectionEnd = start + markdownSnippet.length;
        textarea.focus();
      }, 0);
    } else {
      setContent((prev) => prev + markdownSnippet);
    }
  }, []);

  /**
   * Upload file gambar ke R2 via /api/upload,
   * lalu sisipkan teks markdown `![nama-file](url)` di posisi kursor textarea
   */
  const uploadContentImage = useCallback(
    async (file: File) => {
      const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/gif'];
      if (!allowed.includes(file.type)) {
        setImageMsg('❌ Hanya JPG, PNG, WEBP, GIF, dan SVG yang diperbolehkan.');
        setTimeout(() => setImageMsg(''), 3000);
        return;
      }

      setImageUploading(true);
      setImageMsg('⏳ Mengonversi ke WebP...');

      try {
        const optimizedFile = await convertToWebP(file, { maxWidth: 1600, maxHeight: 1600, quality: 0.82 });
        setImageMsg('⏳ Mengupload gambar...');
        const formData = new FormData();
        formData.append('file', optimizedFile);
        formData.append('folder', 'content');

        const res = await fetch('/api/upload', { method: 'POST', body: formData });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Upload gagal');
        }

        const { publicUrl } = await res.json();
        const altText = file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
        insertMarkdownAtCursor(`\n![${altText}](${publicUrl})\n`);

        setImageMsg('✅ Gambar berhasil disisipkan!');
        setTimeout(() => setImageMsg(''), 3000);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Upload gagal';
        setImageMsg(`❌ ${msg}`);
        setTimeout(() => setImageMsg(''), 4000);
      } finally {
        setImageUploading(false);
      }
    },
    [insertMarkdownAtCursor]
  );

  const handleInsertMediaFromLibrary = (item: MediaLibraryItem) => {
    const filename = (item.key.split('/').pop() ?? item.key).replace(/^\d+-/, '');
    const altText = filename.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
    insertMarkdownAtCursor(`\n![${altText} oleh ZekkTech (Zakaria Mujur Prasetyo)](${item.url})\n`);
    setImageMsg('✅ Gambar dari Media Library disisipkan!');
    setTimeout(() => setImageMsg(''), 3000);
  };

  const handleContentImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadContentImage(file);
      e.target.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = () => {
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      uploadContentImage(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setStatusMsg('Menyimpan artikel...');

    try {
      if (!title.trim()) throw new Error('Judul wajib diisi');
      if (!slug.trim()) throw new Error('Slug wajib diisi');
      if (!content.trim()) throw new Error('Konten wajib diisi');
      if (selectedCategories.length === 0) throw new Error('Minimal pilih 1 Kategori');

      const trimmedSlug = slug.trim();
      const postData = {
        title: title.trim(),
        slug: trimmedSlug,
        content: content.trim(),
        excerpt: excerpt.trim() || title.trim().slice(0, 150),
        cover_url: coverUrl.trim(),
        category: selectedCategories.join(', '),
        author_name: authorName.trim() || 'Zakaria Mujur Prasetyo',
        reading_time: estimateReadingTime(content),
        featured,
        published,
      };

      if (mode === 'create') {
        const { error: insertError } = await supabase.from('posts').insert([postData]);
        if (insertError) throw new Error(insertError.message);
      } else {
        const { error: updateError } = await supabase
          .from('posts')
          .update(postData)
          .eq('id', post!.id);
        if (updateError) throw new Error(updateError.message);
      }

      // Segarkan cache ISR publik agar perubahan cover & artikel langsung live!
      setStatusMsg('Memperbarui cache halaman publik...');
      const categoryPaths = selectedCategories.map((c) => `/category/${slugifyCategory(c)}`);
      const pathsToRevalidate = Array.from(
        new Set([
          '/',
          '/blog',
          '/category/pilihan-editor',
          `/post/${trimmedSlug}`,
          ...(post?.slug && post.slug !== trimmedSlug ? [`/post/${post.slug}`] : []),
          ...categoryPaths,
        ])
      );
      await fetch('/api/revalidate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paths: pathsToRevalidate, tags: ['blog-posts'] }),
      }).catch(() => {});

      router.push('/admin-zt');
      router.refresh();
    } catch (err) {
      setStatusMsg('');
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 rounded-xl text-red-700 dark:text-red-400 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {statusMsg && !error && (
        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-900/40 rounded-xl text-blue-700 dark:text-blue-300 text-sm flex items-center gap-2">
          <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Title */}
      <div>
        <label htmlFor="title" className="admin-label block text-sm font-semibold text-gray-700 mb-2">
          Judul Artikel <span className="text-red-500">*</span>
        </label>
        <input
          id="title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Masukkan judul artikel..."
          className="admin-input w-full h-12 px-4 bg-white border-2 border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
          required
        />
      </div>

      {/* Slug */}
      <div>
        <label htmlFor="slug" className="admin-label block text-sm font-semibold text-gray-700 mb-2">
          Slug (URL) <span className="text-red-500">*</span>
        </label>
        <input
          id="slug"
          type="text"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="auto-generated-from-title"
          className="admin-input w-full h-12 px-4 bg-gray-50 border-2 border-gray-200 rounded-xl text-gray-700 font-mono text-sm placeholder:text-gray-400 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
          required
        />
      </div>

      {/* Cover Image — dipindahkan lebih jelas dengan drag-drop, Media Library, auto WebP + auto OG WhatsApp JPG */}
      <div className="admin-card bg-white rounded-2xl border border-gray-200 p-5">
        <ThumbnailUploader
          label="Cover / Thumbnail Artikel"
          value={coverUrl}
          onChange={(url) => setCoverUrl(url)}
          folder="covers"
          aspectRatio="16:9"
          defaultAutoCrop={false}
          defaultCropPosition="center"
          helperText="Saat upload, sistem otomatis membuat versi WebP ringan untuk web dan versi JPEG 1200×630 untuk preview WhatsApp/Sosmed."
          showSharePreview
          previewTitle={title}
          previewExcerpt={excerpt}
          previewCategory={selectedCategories.join(', ')}
          previewSlug={slug}
        />
      </div>

      {/* Category & Author Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div>
          <label className="admin-label block text-sm font-semibold text-gray-700 mb-2">
            Kategori (Bisa Pilih Banyak)
          </label>
          <div className="flex flex-wrap gap-2 mb-3">
            {availableCategories.map((cat) => (
              <div key={cat} className="group relative inline-flex">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategories((prev) =>
                      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
                    );
                  }}
                  className={`px-3 py-1.5 pr-8 text-xs font-semibold rounded-full border transition-all cursor-pointer ${
                    selectedCategories.includes(cat)
                      ? 'bg-blue-500 text-white border-blue-500'
                      : 'admin-category-btn bg-white text-gray-600 border-gray-200 hover:border-blue-400 hover:text-blue-500'
                  }`}
                >
                  {cat}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveCategory(cat);
                  }}
                  className={`absolute right-1 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded-full opacity-60 hover:opacity-100 transition-opacity cursor-pointer ${
                    selectedCategories.includes(cat)
                      ? 'text-white hover:bg-white/20'
                      : 'text-red-500 hover:bg-red-50'
                  }`}
                  title="Hapus kategori ini"
                >
                  &times;
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newCatInput}
              onChange={(e) => setNewCatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCategory();
                }
              }}
              placeholder="Tambah kategori baru..."
              className="admin-input flex-1 h-9 px-3 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 transition-all"
            />
            <button
              type="button"
              onClick={handleAddCategory}
              className="px-3 h-9 bg-gray-100 hover:bg-gray-200 admin-cancel-btn text-sm font-medium rounded-lg transition-colors border border-transparent cursor-pointer"
            >
              Tambah
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="author" className="admin-label block text-sm font-semibold text-gray-700 mb-2">
            Nama Penulis
          </label>
          <input
            id="author"
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            className="admin-input w-full h-12 px-4 bg-white border-2 border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
          />
        </div>
      </div>

      {/* Excerpt */}
      <div>
        <label htmlFor="excerpt" className="admin-label block text-sm font-semibold text-gray-700 mb-2">
          Ringkasan
        </label>
        <textarea
          id="excerpt"
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          placeholder="Ringkasan singkat artikel..."
          rows={2}
          className="admin-textarea w-full px-4 py-3 bg-white border-2 border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all resize-none"
        />
      </div>

      {/* ===== KONTEN ARTIKEL ===== */}
      <div className="space-y-4">
        <div>
          <div className="flex justify-between items-end mb-2">
            <label htmlFor="content" className="admin-label block text-sm font-semibold text-gray-700">
              Konten <span className="text-red-500">*</span>
            </label>
            <span className="text-xs font-semibold text-blue-600 bg-blue-50 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-1 rounded-md flex items-center gap-1">
              Markdown Supported <span className="hidden sm:inline">(Anti-XSS)</span>
            </span>
          </div>

          {/* Toolbar di atas textarea */}
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <input
              ref={contentImageInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.svg,.gif,image/jpeg,image/png,image/webp,image/svg+xml,image/gif"
              onChange={handleContentImageChange}
              className="hidden"
              aria-label="Pilih gambar untuk disisipkan ke konten"
            />
            <button
              type="button"
              onClick={() => contentImageInputRef.current?.click()}
              disabled={imageUploading}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-gray-700 dark:text-gray-200 hover:border-blue-400 hover:text-blue-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              title="Upload gambar dan sisipkan ke posisi kursor"
            >
              {imageUploading ? (
                <RefreshCw className="animate-spin w-3.5 h-3.5" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5" />
              )}
              <span>{imageUploading ? 'Mengupload...' : 'Sisipkan Gambar'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowContentMediaPicker(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-gray-700 dark:text-gray-200 hover:border-purple-400 hover:text-purple-600 transition-all cursor-pointer"
              title="Pilih gambar dari Media Library langsung ke editor"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Pilih dari Media Library</span>
            </button>

            {imageMsg && (
              <span
                className={`text-xs font-medium px-2.5 py-1.5 rounded-md inline-flex items-center gap-1.5 ${
                  imageMsg.startsWith('✅')
                    ? 'bg-green-50 text-green-700'
                    : imageMsg.startsWith('❌')
                      ? 'bg-red-50 text-red-700'
                      : 'bg-yellow-50 text-yellow-700'
                }`}
              >
                {imageMsg.startsWith('✅') ? (
                  <CheckCircle className="w-3.5 h-3.5 text-green-600" />
                ) : imageMsg.startsWith('❌') ? (
                  <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5 text-yellow-600 animate-spin" />
                )}
                <span>{imageMsg.replace(/^[✅❌⏳]\s*/, '')}</span>
              </span>
            )}
          </div>

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`relative rounded-xl transition-all ${
              isDraggingOver ? 'ring-2 ring-blue-400 ring-offset-1' : ''
            }`}
          >
            {isDraggingOver && (
              <div className="absolute inset-0 flex items-center justify-center bg-blue-50/90 dark:bg-blue-950/80 rounded-xl z-10 pointer-events-none border-2 border-dashed border-blue-400">
                <div className="text-center">
                  <ImageIcon className="w-8 h-8 text-blue-500 mx-auto mb-2" />
                  <p className="text-sm font-bold text-blue-600 dark:text-blue-300">
                    Lepaskan untuk upload gambar
                  </p>
                  <p className="text-xs text-blue-500 mt-1">JPG, PNG, WEBP, GIF, SVG</p>
                </div>
              </div>
            )}
            <textarea
              id="content"
              ref={contentRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tulis konten artikel bebas styling dengan aturan Markdown (contoh: # Judul Besar, **Tebal**, dll)...&#10;&#10;Tips: Seret & lepas gambar ke sini untuk langsung upload!"
              rows={12}
              className="admin-textarea w-full px-4 py-3 bg-white border-2 border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all resize-y font-mono text-sm leading-relaxed"
              required
            />
          </div>
          <p className="mt-2 text-xs text-gray-500 font-medium">
            Konten aman dari XSS. Seret gambar ke area editor untuk upload cepat.
          </p>
        </div>

        {/* Live Preview konten markdown */}
        <div>
          <h3 className="admin-preview-title text-sm font-semibold text-gray-700 mb-2">
            Live Preview (Konten)
          </h3>
          <div className="admin-preview bg-white rounded-xl border border-gray-200 p-6 min-h-[200px] shadow-sm transition-colors duration-300">
            {content ? (
              <div className="prose prose-sm max-w-none prose-headings:font-bold prose-a:text-blue-600 prose-strong:text-gray-900 prose-blockquote:border-blue-400 admin-preview-content">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeRaw]}
                  components={{
                    ol: ({ ...props }) => (
                      <ol
                        {...props}
                        style={{
                          listStyleType: 'decimal',
                          paddingLeft: '1.75rem',
                          margin: '0.75rem 0',
                          ...(props.style as React.CSSProperties),
                        }}
                      />
                    ),
                    ul: ({ ...props }) => (
                      <ul
                        {...props}
                        style={{
                          listStyleType: 'disc',
                          paddingLeft: '1.75rem',
                          margin: '0.75rem 0',
                          ...(props.style as React.CSSProperties),
                        }}
                      />
                    ),
                    li: ({ ...props }) => (
                      <li
                        {...props}
                        style={{
                          marginBottom: '0.3rem',
                          ...(props.style as React.CSSProperties),
                        }}
                      />
                    ),
                    hr: ({ ...props }) => (
                      <hr
                        {...props}
                        style={{
                          border: 'none',
                          borderTop: '1px solid #e5e7eb',
                          margin: '1.25rem 0',
                          ...(props.style as React.CSSProperties),
                        }}
                      />
                    ),
                  }}
                >
                  {content}
                </ReactMarkdown>
              </div>
            ) : (
              <p className="text-gray-400 italic text-sm">
                Preview konten otomatis muncul di sini...
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Toggles */}
      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
            className="w-5 h-5 text-blue-500 border-2 border-gray-300 rounded focus:ring-blue-400"
          />
          <span className="admin-label text-sm font-medium text-gray-700">Artikel Unggulan</span>
        </label>
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
            className="w-5 h-5 text-blue-500 border-2 border-gray-300 rounded focus:ring-blue-400"
          />
          <span className="admin-label text-sm font-medium text-gray-700">Publikasikan</span>
        </label>
      </div>

      {/* Submit */}
      <div className="flex gap-3 pt-4">
        <button
          type="submit"
          disabled={loading}
          className="px-8 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-xl text-sm font-semibold transition-all hover:shadow-lg hover:shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {loading ? 'Menyimpan...' : mode === 'create' ? 'Buat Artikel' : 'Simpan Perubahan'}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="admin-cancel-btn px-8 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-semibold transition-all cursor-pointer"
        >
          Batal
        </button>
      </div>

      {/* Media Picker untuk menyisipkan gambar ke konten */}
      <MediaPickerModal
        open={showContentMediaPicker}
        onClose={() => setShowContentMediaPicker(false)}
        onSelect={handleInsertMediaFromLibrary}
        defaultFolder="content"
      />
    </form>
  );
}
