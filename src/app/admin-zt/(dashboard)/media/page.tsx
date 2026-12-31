'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { convertToWebP } from '@/lib/image-converter';
import { formatFileSize, type UploadFolder } from '@/lib/thumbnails';
import {
  FileText,
  Image as ImageIcon,
  User,
  Zap,
  UploadCloud,
  Clipboard,
  Link2,
  Trash2,
  FolderClosed,
  AlertCircle,
  CheckCircle,
  RefreshCw,
  Search,
  Sparkles,
  FolderDot,
  Trophy,
  X,
  ExternalLink,
} from 'lucide-react';

interface MediaFile {
  key: string;
  url: string;
  size: number;
  lastModified: string;
  hasOg?: boolean;
  ogUrl?: string | null;
}

type FilterTab =
  | 'all'
  | 'content'
  | 'covers'
  | 'portfolios'
  | 'certificates'
  | 'organizations'
  | 'avatars'
  | 'converter';

interface ConverterItem {
  id: string;
  file: File;
  originalSize: number;
  convertedFile: File | null;
  convertedSize: number | null;
  downloadUrl: string | null;
  status: 'pending' | 'converting' | 'done' | 'failed' | 'uploaded';
  r2Url?: string;
}

export default function MediaLibraryPage() {
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [uploadFolder, setUploadFolder] = useState<UploadFolder>('content');

  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');

  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [generatingOgKey, setGeneratingOgKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [lightboxFile, setLightboxFile] = useState<MediaFile | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  // WebP Converter Tool state
  const [converterFiles, setConverterFiles] = useState<ConverterItem[]>([]);
  const [converterQuality, setConverterQuality] = useState<number>(82);
  const [isConverterDragging, setIsConverterDragging] = useState(false);
  const converterInputRef = useRef<HTMLInputElement>(null);

  // Sync default upload folder when switching tabs
  useEffect(() => {
    if (
      activeFilter === 'content' ||
      activeFilter === 'covers' ||
      activeFilter === 'portfolios' ||
      activeFilter === 'certificates' ||
      activeFilter === 'organizations' ||
      activeFilter === 'avatars'
    ) {
      setUploadFolder(activeFilter);
    }
  }, [activeFilter]);

  // Revoke any remaining converter blob URLs on unmount
  useEffect(() => {
    return () => {
      converterFiles.forEach((item) => {
        if (item.downloadUrl) URL.revokeObjectURL(item.downloadUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchFiles = useCallback(async (filter: FilterTab = 'all') => {
    if (filter === 'converter') return;
    setLoading(true);
    setError('');
    try {
      const prefixMap: Record<Exclude<FilterTab, 'converter'>, string> = {
        all: '',
        content: 'content/',
        covers: 'covers/',
        portfolios: 'portfolios/',
        certificates: 'certificates/',
        organizations: 'organizations/',
        avatars: 'avatars/',
      };
      const prefix = prefixMap[filter];
      const url = prefix ? `/api/media?prefix=${encodeURIComponent(prefix)}` : '/api/media';

      const res = await fetch(url);
      if (!res.ok) throw new Error('Gagal mengambil daftar media');

      const data = await res.json();
      setFiles(data.files ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFiles(activeFilter);
  }, [activeFilter, fetchFiles]);

  const handleUpload = async (file: File) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/gif'];
    if (!allowed.includes(file.type)) {
      setUploadMsg('❌ Hanya JPG, PNG, WEBP, GIF, dan SVG yang diperbolehkan.');
      setTimeout(() => setUploadMsg(''), 3000);
      return;
    }

    setUploading(true);
    setUploadMsg('⏳ Mengonversi ke WebP...');

    try {
      const maxWidth =
        uploadFolder === 'avatars'
          ? 512
          : uploadFolder === 'covers' || uploadFolder === 'portfolios'
            ? 1280
            : uploadFolder === 'certificates'
              ? 1200
              : 1600;
      const optimizedFile = await convertToWebP(file, { maxWidth, maxHeight: 1600, quality: 0.82 });
      setUploadMsg(
        uploadFolder === 'covers'
          ? '⏳ Mengupload cover & membuat OG WhatsApp JPG...'
          : '⏳ Mengupload ke R2...'
      );
      const formData = new FormData();
      formData.append('file', optimizedFile);
      formData.append('folder', uploadFolder);

      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Upload gagal');
      }

      setUploadMsg('✅ Upload berhasil! Memuat ulang galeri...');
      await fetchFiles(activeFilter);
      setTimeout(() => setUploadMsg(''), 3000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload gagal';
      setUploadMsg(`❌ ${msg}`);
      setTimeout(() => setUploadMsg(''), 4000);
    } finally {
      setUploading(false);
    }
  };

  const handleEnsureOg = async (file: MediaFile) => {
    setGeneratingOgKey(file.key);
    try {
      const res = await fetch('/api/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ensure-og', key: file.key }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat OG JPG');
      setFiles((prev) =>
        prev.map((f) => (f.key === file.key ? { ...f, hasOg: true, ogUrl: data.ogUrl } : f))
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal membuat OG JPG');
    } finally {
      setGeneratingOgKey(null);
    }
  };

  // WebP Converter handlers
  const handleConverterFilesAdded = (addedFiles: File[]) => {
    const newItems: ConverterItem[] = addedFiles.map((file) => ({
      id: Math.random().toString(36).substring(2, 9),
      file,
      originalSize: file.size,
      convertedFile: null,
      convertedSize: null,
      downloadUrl: null,
      status: 'pending',
    }));
    setConverterFiles((prev) => [...prev, ...newItems]);
  };

  const handleStartConvertAll = async () => {
    const pendingItems = converterFiles.filter(
      (item) => item.status === 'pending' || item.status === 'failed'
    );
    for (const item of pendingItems) {
      setConverterFiles((prev) =>
        prev.map((f) => (f.id === item.id ? { ...f, status: 'converting' } : f))
      );
      try {
        const converted = await convertToWebP(item.file, {
          quality: converterQuality / 100,
          maxWidth: 1600,
          maxHeight: 1600,
        });
        const downloadUrl = URL.createObjectURL(converted);
        setConverterFiles((prev) =>
          prev.map((f) => {
            if (f.id !== item.id) return f;
            if (f.downloadUrl) URL.revokeObjectURL(f.downloadUrl);
            return {
              ...f,
              convertedFile: converted,
              convertedSize: converted.size,
              downloadUrl,
              status: 'done',
            };
          })
        );
      } catch (err) {
        console.error(err);
        setConverterFiles((prev) =>
          prev.map((f) => (f.id === item.id ? { ...f, status: 'failed' } : f))
        );
      }
    }
  };

  const handleUploadConverterFile = async (id: string, file: File) => {
    try {
      setConverterFiles((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status: 'converting' } : f))
      );
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', uploadFolder);

      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Upload gagal');
      }

      const data = await res.json();
      setConverterFiles((prev) =>
        prev.map((f) =>
          f.id === id ? { ...f, status: 'uploaded', r2Url: data.publicUrl } : f
        )
      );
      fetchFiles('all');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal upload ke R2');
      setConverterFiles((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status: 'done' } : f))
      );
    }
  };

  const handleRemoveConverterItem = (id: string) => {
    setConverterFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.downloadUrl) URL.revokeObjectURL(target.downloadUrl);
      return prev.filter((f) => f.id !== id);
    });
  };

  const handleClearConverter = () => {
    converterFiles.forEach((item) => {
      if (item.downloadUrl) URL.revokeObjectURL(item.downloadUrl);
    });
    setConverterFiles([]);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleUpload(file);
      e.target.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleUpload(file);
  };

  const handleDelete = async (key: string) => {
    setDeletingKey(key);
    try {
      const res = await fetch('/api/media', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Gagal menghapus');
      }

      setFiles((prev) => prev.filter((f) => f.key !== key));
      setDeleteConfirm(null);
      if (lightboxFile?.key === key) setLightboxFile(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menghapus file');
    } finally {
      setDeletingKey(null);
    }
  };

  const handleCopyMarkdown = (file: MediaFile) => {
    const filename = file.key.split('/').pop() ?? file.key;
    const altText = filename.replace(/^\d+-/, '').replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
    const markdown = `![${altText} oleh ZekkTech (Zakaria Mujur Prasetyo)](${file.url})`;

    navigator.clipboard.writeText(markdown).then(() => {
      setCopiedKey(file.key);
      setTimeout(() => setCopiedKey(null), 2000);
    });
  };

  const handleCopyHtml = (file: MediaFile) => {
    const filename = file.key.split('/').pop() ?? file.key;
    const altText = filename.replace(/^\d+-/, '').replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
    const html = `<img src="${file.url}" alt="${altText} oleh ZekkTech (Zakaria Mujur Prasetyo)" style="max-width:100%;border-radius:8px;margin:10px 0;" />`;

    navigator.clipboard.writeText(html).then(() => {
      setCopiedKey(file.key + '-html');
      setTimeout(() => setCopiedKey(null), 2000);
    });
  };

  const handleCopyUrl = (file: MediaFile) => {
    navigator.clipboard.writeText(file.url).then(() => {
      setCopiedKey(file.key + '-url');
      setTimeout(() => setCopiedKey(null), 2000);
    });
  };

  const getDisplayName = (key: string) =>
    (key.split('/').pop() ?? key).replace(/^\d+-/, '');

  const visibleFiles = files.filter((f) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      getDisplayName(f.key).toLowerCase().includes(q) ||
      f.key.toLowerCase().includes(q)
    );
  });

  const filterTabs: { id: FilterTab; label: string; icon?: typeof FileText }[] = [
    { id: 'all', label: 'Semua' },
    { id: 'covers', label: 'Cover Artikel', icon: ImageIcon },
    { id: 'portfolios', label: 'Portofolio', icon: FolderDot },
    { id: 'certificates', label: 'Sertifikat', icon: Trophy },
    { id: 'organizations', label: 'Organisasi', icon: Sparkles },
    { id: 'content', label: 'Konten Artikel', icon: FileText },
    { id: 'avatars', label: 'Avatar', icon: User },
    { id: 'converter', label: 'WebP Converter', icon: Zap },
  ];

  return (
    <div className="space-y-6">
      {/* Header halaman */}
      <div>
        <h1 className="admin-title text-2xl font-extrabold text-gray-900 inline-flex items-center gap-2">
          <FolderClosed className="w-7 h-7 text-blue-500" />
          <span>Media Library</span>
        </h1>
        <p className="admin-subtitle-text text-sm text-gray-500 mt-1">
          Kelola semua thumbnail & aset gambar di Cloudflare R2. Upload otomatis dikonversi ke WebP
          (plus OG JPEG 1200×630 khusus folder Cover).
        </p>
      </div>

      {/* Area Upload Gambar Baru */}
      {activeFilter !== 'converter' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="admin-label font-semibold text-gray-600">Folder tujuan upload:</span>
            <select
              value={uploadFolder}
              onChange={(e) => setUploadFolder(e.target.value as UploadFolder)}
              className="admin-input h-8 px-2.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold"
            >
              <option value="content">content/ (Gambar Konten)</option>
              <option value="covers">covers/ (Cover Artikel + Auto OG JPG)</option>
              <option value="portfolios">portfolios/ (Thumbnail Portofolio)</option>
              <option value="certificates">certificates/ (Thumbnail Sertifikat)</option>
              <option value="organizations">organizations/ (Logo Organisasi & Kampus)</option>
              <option value="avatars">avatars/ (Foto Profil)</option>
            </select>
          </div>

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`admin-upload-zone border-2 border-dashed rounded-2xl p-7 text-center transition-all cursor-pointer ${
              isDragging
                ? 'border-blue-400 bg-blue-50 scale-[1.005]'
                : 'border-gray-200 bg-gray-50 hover:border-blue-300 hover:bg-blue-50/30'
            }`}
            onClick={() => uploadInputRef.current?.click()}
          >
            <input
              ref={uploadInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.svg,.gif,image/jpeg,image/png,image/webp,image/svg+xml,image/gif"
              onChange={handleFileInputChange}
              className="hidden"
            />
            <div className="flex flex-col items-center gap-2 pointer-events-none">
              {uploading ? (
                <>
                  <RefreshCw className="w-7 h-7 text-blue-500 animate-spin" />
                  <p className="text-sm font-semibold text-blue-600">Mengupload gambar...</p>
                </>
              ) : (
                <>
                  <UploadCloud className="w-8 h-8 text-gray-400" />
                  <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                    Klik atau seret gambar ke sini untuk upload
                  </p>
                  <p className="text-xs text-gray-400">
                    JPG, PNG, WEBP, GIF, SVG • Maks 10MB • Masuk ke folder{' '}
                    <code className="bg-gray-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                      {uploadFolder}/
                    </code>
                  </p>
                </>
              )}
              {uploadMsg && (
                <span
                  className={`mt-1 text-xs font-medium px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 ${
                    uploadMsg.startsWith('✅')
                      ? 'bg-green-100 text-green-700'
                      : uploadMsg.startsWith('❌')
                        ? 'bg-red-100 text-red-700'
                        : 'bg-yellow-100 text-yellow-700'
                  }`}
                >
                  {uploadMsg.startsWith('✅') ? (
                    <CheckCircle className="w-3.5 h-3.5 text-green-600" />
                  ) : uploadMsg.startsWith('❌') ? (
                    <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 text-yellow-600 animate-spin" />
                  )}
                  <span>{uploadMsg.replace(/^[✅❌⏳]\s*/, '')}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Filter Tabs + Search */}
      <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between border-b border-gray-200 dark:border-slate-800 pb-3">
        <div className="flex gap-2 flex-wrap">
          {filterTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                  activeFilter === tab.id
                    ? 'bg-blue-500 text-white shadow-sm shadow-blue-200'
                    : 'admin-category-btn bg-white text-gray-600 border border-gray-200 hover:border-blue-300 hover:text-blue-600'
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeFilter !== 'converter' && (
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari file..."
                className="admin-input w-full h-8 pl-8 pr-3 text-xs bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400"
              />
            </div>
            <span className="text-xs text-gray-400 whitespace-nowrap">
              {visibleFiles.length} file
            </span>
          </div>
        )}
      </div>

      {activeFilter === 'converter' ? (
        <div className="admin-card bg-white dark:bg-[#1e1e36] border border-gray-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Zap className="w-5 h-5 text-yellow-500 fill-yellow-500" />
                <span>WebP Converter Tool</span>
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Konversi file PNG, JPG, JPEG, SVG lokal Anda ke format WebP teroptimasi secara
                offline di browser.
              </p>
            </div>

            <div className="flex items-center gap-3 bg-gray-50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-gray-100 dark:border-slate-800">
              <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                Kualitas: {converterQuality}%
              </span>
              <input
                type="range"
                min="10"
                max="100"
                value={converterQuality}
                onChange={(e) => setConverterQuality(Number(e.target.value))}
                className="w-24 accent-blue-500 cursor-pointer h-1 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none"
              />
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsConverterDragging(true);
            }}
            onDragLeave={() => setIsConverterDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsConverterDragging(false);
              if (e.dataTransfer.files) {
                const filesArray = Array.from(e.dataTransfer.files).filter((f) =>
                  f.type.startsWith('image/')
                );
                handleConverterFilesAdded(filesArray);
              }
            }}
            onClick={() => converterInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer mb-6 ${
              isConverterDragging
                ? 'border-blue-400 bg-blue-50/50 dark:bg-blue-900/10'
                : 'border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/30 hover:border-blue-300 hover:bg-blue-50/20'
            }`}
          >
            <input
              ref={converterInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={(e) => {
                if (e.target.files) {
                  handleConverterFilesAdded(Array.from(e.target.files));
                }
              }}
              className="hidden"
            />
            <div className="flex flex-col items-center gap-2 pointer-events-none">
              <UploadCloud className="w-7 h-7 text-blue-500" />
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                Pilih atau seret gambar (PNG, JPG, SVG, WEBP) ke sini
              </p>
              <p className="text-xs text-gray-400 dark:text-gray-500">
                Mendukung multi-file sekaligus (otomatis resize maks 1600px)
              </p>
            </div>
          </div>

          {converterFiles.length > 0 && (
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-gray-100 dark:border-slate-800 pb-2">
                <span className="text-xs font-bold text-gray-500">
                  {converterFiles.length} File dalam antrean
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={handleStartConvertAll}
                    disabled={converterFiles.every(
                      (f) => f.status === 'done' || f.status === 'uploaded'
                    )}
                    className="px-3 py-1 bg-blue-500 hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    Mulai Konversi Semua
                  </button>
                  <button
                    onClick={handleClearConverter}
                    className="px-3 py-1 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    Bersihkan Antrean
                  </button>
                </div>
              </div>

              <div className="max-h-[350px] overflow-y-auto pr-1 space-y-2.5">
                {converterFiles.map((item) => {
                  const savings =
                    item.convertedSize && item.originalSize
                      ? Math.round(
                          ((item.originalSize - item.convertedSize) / item.originalSize) * 100
                        )
                      : 0;

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 bg-gray-50 dark:bg-slate-800/40 border border-gray-100 dark:border-slate-800 rounded-xl gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/20 rounded-lg flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900/30">
                          <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                            {item.file.name.split('.').pop()?.toUpperCase()}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className="text-xs font-bold text-gray-800 dark:text-gray-200 truncate"
                            title={item.file.name}
                          >
                            {item.file.name}
                          </p>
                          <p className="text-[10px] text-gray-400">
                            Ukuran Asli: {formatFileSize(item.originalSize)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 w-full sm:w-auto justify-between sm:justify-end">
                        <div className="text-right">
                          {item.status === 'pending' && (
                            <span className="text-[10px] bg-gray-100 dark:bg-gray-800 text-gray-500 px-2 py-0.5 rounded-full font-semibold">
                              Menunggu
                            </span>
                          )}
                          {item.status === 'converting' && (
                            <span className="text-[10px] bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 dark:text-yellow-400 px-2 py-0.5 rounded-full font-semibold animate-pulse">
                              Mengonversi...
                            </span>
                          )}
                          {item.status === 'failed' && (
                            <span className="text-[10px] bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 px-2 py-0.5 rounded-full font-semibold">
                              Gagal
                            </span>
                          )}
                          {(item.status === 'done' || item.status === 'uploaded') && (
                            <div className="flex flex-col items-end">
                              <span className="text-[10px] text-gray-400">
                                WebP: {formatFileSize(item.convertedSize || 0)}
                              </span>
                              {savings > 0 ? (
                                <span className="text-[9px] font-bold text-green-500 bg-green-50 dark:bg-green-900/20 px-1.5 py-0.5 rounded-md mt-0.5">
                                  Hemat {savings}%
                                </span>
                              ) : (
                                <span className="text-[9px] font-bold text-gray-500 bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded-md mt-0.5">
                                  Sama/Lebih Besar
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex gap-2">
                          {item.convertedFile && item.downloadUrl && (
                            <a
                              href={item.downloadUrl}
                              download={item.convertedFile.name}
                              className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-200 dark:bg-blue-900/20 dark:hover:bg-blue-900/30 dark:text-blue-400 dark:border-blue-900/50 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              Unduh
                            </a>
                          )}

                          {item.convertedFile && item.status !== 'uploaded' && (
                            <button
                              onClick={() => handleUploadConverterFile(item.id, item.convertedFile!)}
                              className="px-2.5 py-1.5 bg-green-50 hover:bg-green-100 text-green-600 border border-green-200 dark:bg-green-900/20 dark:hover:bg-green-900/30 dark:text-green-400 dark:border-green-900/50 rounded-lg text-[10px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <UploadCloud className="w-3.5 h-3.5" />
                              <span>Upload ke R2</span>
                            </button>
                          )}

                          {item.status === 'uploaded' && (
                            <span className="px-2.5 py-1.5 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 rounded-lg text-[10px] font-bold flex items-center gap-1.5">
                              <CheckCircle className="w-3.5 h-3.5 text-green-600" />
                              <span>Uploaded</span>
                            </span>
                          )}

                          <button
                            onClick={() => handleRemoveConverterItem(item.id)}
                            className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                            title="Hapus dari antrean"
                          >
                            &times;
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              {error}
            </div>
          )}

          {loading && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="rounded-xl bg-gray-100 dark:bg-slate-800 animate-pulse aspect-video" />
              ))}
            </div>
          )}

          {!loading && visibleFiles.length === 0 && (
            <div className="py-20 text-center text-gray-400">
              <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-40" />
              <p className="font-semibold">Belum ada gambar yang sesuai.</p>
              <p className="text-sm mt-1">Upload gambar baru atau ubah kata kunci pencarian.</p>
            </div>
          )}

          {!loading && visibleFiles.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {visibleFiles.map((file) => {
                const isCover = file.key.startsWith('covers/');
                const isPdf = file.key.toLowerCase().endsWith('.pdf');

                return (
                  <div
                    key={file.key}
                    className="group relative bg-white dark:bg-[#1e1e36] border border-gray-100 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5 flex flex-col"
                  >
                    {/* Thumbnail gambar (klik untuk lightbox) */}
                    <button
                      type="button"
                      onClick={() => setLightboxFile(file)}
                      className="relative aspect-video bg-gray-50 dark:bg-[#16162a] overflow-hidden block w-full cursor-pointer"
                      title="Klik untuk perbesar pratinjau"
                    >
                      {isPdf ? (
                        <div className="w-full h-full flex flex-col items-center justify-center text-red-500">
                          <FileText className="w-7 h-7" />
                          <span className="text-[10px] font-bold mt-1">PDF</span>
                        </div>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={file.url}
                          alt={getDisplayName(file.key)}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/images/og/home.jpg';
                          }}
                        />
                      )}
                      <span className="absolute top-1.5 left-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-black/55 text-white backdrop-blur-sm">
                        {file.key.split('/')[0]}
                      </span>
                      {isCover && file.hasOg && (
                        <span className="absolute top-1.5 right-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/90 text-white">
                          OG ✓
                        </span>
                      )}
                    </button>

                    {/* Info dan tombol aksi */}
                    <div className="p-2 flex flex-col flex-1">
                      <p
                        className="text-[10px] font-medium text-gray-700 dark:text-gray-300 truncate"
                        title={getDisplayName(file.key)}
                      >
                        {getDisplayName(file.key)}
                      </p>
                      <p className="text-[9px] text-gray-400 dark:text-gray-500 mb-2">
                        {formatFileSize(file.size)}
                      </p>

                      {/* Tombol 1-klik buat OG WhatsApp JPG jika cover belum punya */}
                      {isCover && !file.hasOg && (
                        <button
                          onClick={() => handleEnsureOg(file)}
                          disabled={generatingOgKey === file.key}
                          className="w-full text-[10px] font-bold py-1.5 rounded-lg transition-all mb-1 cursor-pointer inline-flex items-center justify-center gap-1 bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300 hover:bg-amber-100 border border-amber-200 dark:border-amber-900/40 disabled:opacity-50"
                        >
                          {generatingOgKey === file.key ? (
                            <RefreshCw className="w-3 h-3 animate-spin" />
                          ) : (
                            <Sparkles className="w-3 h-3" />
                          )}
                          <span>
                            {generatingOgKey === file.key ? 'Membuat...' : 'Buat OG JPG'}
                          </span>
                        </button>
                      )}

                      <button
                        onClick={() => handleCopyMarkdown(file)}
                        className={`w-full text-[10px] font-bold py-1.5 rounded-lg transition-all mb-1 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                          copiedKey === file.key
                            ? 'bg-green-500 text-white'
                            : 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100 border border-blue-100 dark:border-blue-900/40'
                        }`}
                      >
                        {copiedKey === file.key ? (
                          <>
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Tersalin!</span>
                          </>
                        ) : (
                          <>
                            <Clipboard className="w-3.5 h-3.5" />
                            <span>Copy Markdown</span>
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => handleCopyHtml(file)}
                        className={`w-full text-[10px] font-bold py-1.5 rounded-lg transition-all mb-1 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                          copiedKey === file.key + '-html'
                            ? 'bg-green-500 text-white'
                            : 'bg-purple-50 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400 hover:bg-purple-100 border border-purple-100 dark:border-purple-900/40'
                        }`}
                        title="Pakai ini jika gambar ada di dalam tag HTML seperti <li>"
                      >
                        {copiedKey === file.key + '-html' ? (
                          <>
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Tersalin!</span>
                          </>
                        ) : (
                          <>
                            <ImageIcon className="w-3.5 h-3.5" />
                            <span>Copy HTML &lt;img&gt;</span>
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => handleCopyUrl(file)}
                        className={`w-full text-[10px] font-bold py-1.5 rounded-lg transition-all mb-1 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                          copiedKey === file.key + '-url'
                            ? 'bg-green-500 text-white'
                            : 'bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-300 hover:bg-gray-100 border border-gray-100 dark:border-gray-700'
                        }`}
                      >
                        {copiedKey === file.key + '-url' ? (
                          <>
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Tersalin!</span>
                          </>
                        ) : (
                          <>
                            <Link2 className="w-3.5 h-3.5" />
                            <span>Copy URL</span>
                          </>
                        )}
                      </button>

                      {deleteConfirm === file.key ? (
                        <div className="flex gap-1 mt-auto pt-1">
                          <button
                            onClick={() => handleDelete(file.key)}
                            disabled={deletingKey === file.key}
                            className="flex-1 text-[10px] font-bold py-1.5 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all disabled:opacity-50 cursor-pointer"
                          >
                            {deletingKey === file.key ? '...' : 'Ya, Hapus'}
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(null)}
                            className="flex-1 text-[10px] font-bold py-1.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded-lg hover:bg-gray-200 transition-all cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirm(file.key)}
                          className="mt-auto w-full text-[10px] font-bold py-1.5 bg-red-50 text-red-500 dark:bg-red-900/20 dark:text-red-400 rounded-lg hover:bg-red-100 border border-red-100 dark:border-red-900/40 transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Lightbox Preview Modal */}
      {lightboxFile && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxFile(null)}
        >
          <div
            className="bg-white dark:bg-[#1e1e36] rounded-2xl max-w-3xl w-full overflow-hidden border border-gray-200 dark:border-slate-700 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                  {getDisplayName(lightboxFile.key)}
                </p>
                <p className="text-xs text-gray-400">
                  {lightboxFile.key} · {formatFileSize(lightboxFile.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxFile(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-gray-100 dark:bg-slate-900 flex items-center justify-center max-h-[65vh] overflow-auto p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxFile.url}
                alt={getDisplayName(lightboxFile.key)}
                className="max-w-full max-h-[60vh] object-contain rounded-lg"
              />
            </div>
            <div className="px-4 py-3 border-t border-gray-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                {lightboxFile.ogUrl && (
                  <a
                    href={lightboxFile.ogUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 font-semibold hover:underline"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Lihat OG JPG
                  </a>
                )}
                <a
                  href={lightboxFile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 font-semibold hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Buka Asli
                </a>
              </div>
              <button
                type="button"
                onClick={() => handleCopyUrl(lightboxFile)}
                className="px-3 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 text-white font-semibold cursor-pointer"
              >
                {copiedKey === lightboxFile.key + '-url' ? 'URL Tersalin!' : 'Salin URL'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
