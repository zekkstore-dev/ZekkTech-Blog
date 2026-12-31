'use client';

import { useState, useRef, useEffect } from 'react';
import {
  UploadCloud,
  FolderOpen,
  Link2,
  Trash2,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Crop,
  Eye,
  Sparkles,
} from 'lucide-react';
import { convertToWebP, readImageDimensions } from '@/lib/image-converter';
import {
  checkAspectRatio,
  deriveCompanionOgUrl,
  extractR2KeyFromUrl,
  formatFileSize,
  type UploadFolder,
} from '@/lib/thumbnails';
import MediaPickerModal, { type MediaLibraryItem } from '@/components/MediaPickerModal';

export interface ThumbnailUploadMeta {
  ogUrl?: string | null;
  width?: number;
  height?: number;
  size?: number;
}

interface ThumbnailUploaderProps {
  label: string;
  value: string;
  onChange: (url: string, meta?: ThumbnailUploadMeta) => void;
  folder: UploadFolder;
  aspectRatio?: '16:9' | '4:3' | '1:1';
  defaultAutoCrop?: boolean;
  defaultCropPosition?: 'center' | 'top';
  helperText?: string;
  showSharePreview?: boolean;
  previewTitle?: string;
  previewExcerpt?: string;
  previewCategory?: string;
  previewSlug?: string;
}

const ASPECT_CONFIG = {
  '16:9': { ratio: 16 / 9, className: 'aspect-video', maxW: 1280, maxH: 720, label: '16:9 (1280×720)' },
  '4:3': { ratio: 4 / 3, className: 'aspect-[4/3]', maxW: 1200, maxH: 900, label: '4:3 (1200×900)' },
  '1:1': { ratio: 1, className: 'aspect-square', maxW: 512, maxH: 512, label: '1:1 (512×512)' },
};

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/gif'];

export default function ThumbnailUploader({
  label,
  value,
  onChange,
  folder,
  aspectRatio = '16:9',
  defaultAutoCrop = false,
  defaultCropPosition = 'center',
  helperText,
  showSharePreview = false,
  previewTitle = 'Judul Artikel Anda Akan Tampil Di Sini',
  previewExcerpt = 'Ringkasan singkat artikel yang tampil di kartu blog & preview WhatsApp...',
  previewCategory = 'Berita Teknologi',
  previewSlug = 'slug-artikel',
}: ThumbnailUploaderProps) {
  const cfg = ASPECT_CONFIG[aspectRatio];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [errorText, setErrorText] = useState('');
  const [imgBroken, setImgBroken] = useState(false);
  const [naturalDims, setNaturalDims] = useState<{ w: number; h: number } | null>(null);
  const [lastSize, setLastSize] = useState<number | null>(null);
  const [savedPercent, setSavedPercent] = useState<number | null>(null);

  const [autoCrop, setAutoCrop] = useState(defaultAutoCrop);
  const [cropPosition, setCropPosition] = useState<'center' | 'top'>(defaultCropPosition);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [showPreviewCard, setShowPreviewCard] = useState(false);

  // OG JPEG companion status (specifically for covers)
  const [ogStatus, setOgStatus] = useState<'idle' | 'ready' | 'missing' | 'generating'>('idle');

  // Reset image error & inspect OG status when URL changes
  useEffect(() => {
    setImgBroken(false);
    setNaturalDims(null);

    if (!value || folder !== 'covers') {
      setOgStatus('idle');
      return;
    }

    const companionUrl = deriveCompanionOgUrl(value);
    if (!companionUrl) {
      setOgStatus('idle');
      return;
    }

    let cancelled = false;
    fetch(companionUrl, { method: 'HEAD' })
      .then((res) => {
        if (!cancelled) {
          setOgStatus(res.ok ? 'ready' : 'missing');
        }
      })
      .catch(() => {
        if (!cancelled) setOgStatus('missing');
      });

    return () => {
      cancelled = true;
    };
  }, [value, folder]);

  const handleUploadFile = async (file: File) => {
    setErrorText('');
    setSavedPercent(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setErrorText('Format tidak didukung. Gunakan JPG, PNG, WEBP, GIF, atau SVG.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorText(`Ukuran file terlalu besar (${formatFileSize(file.size)}). Maksimal 10 MB.`);
      return;
    }

    setUploading(true);
    setStatusText('Mengoptimasi gambar ke WebP...');

    try {
      const originalSize = file.size;
      const dims = await readImageDimensions(file);

      // Client-side resize + WebP conversion (and optional aspect-ratio crop)
      const optimized = await convertToWebP(file, {
        quality: folder === 'avatars' ? 0.85 : 0.82,
        maxWidth: cfg.maxW,
        maxHeight: autoCrop ? cfg.maxH : 1440,
        cropAspectRatio: autoCrop ? cfg.ratio : undefined,
        cropPosition,
      });

      setStatusText(
        folder === 'covers'
          ? 'Mengupload ke R2 & membuat OG WhatsApp JPG...'
          : 'Mengupload ke Cloudflare R2...'
      );

      const formData = new FormData();
      formData.append('file', optimized);
      formData.append('folder', folder);
      if (autoCrop) {
        formData.append('autoCrop', 'true');
        formData.append('cropPosition', cropPosition === 'top' ? 'top' : 'centre');
      }

      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Upload gagal');
      }

      const finalSize = typeof data.size === 'number' ? data.size : optimized.size;
      setLastSize(finalSize);
      if (originalSize > 0 && finalSize < originalSize) {
        setSavedPercent(Math.round(((originalSize - finalSize) / originalSize) * 100));
      }
      if (data.width && data.height) {
        setNaturalDims({ w: data.width, h: data.height });
      } else if (dims) {
        setNaturalDims({ w: dims.width, h: dims.height });
      }

      if (folder === 'covers' && data.ogUrl) {
        setOgStatus('ready');
      }

      onChange(data.publicUrl, {
        ogUrl: data.ogUrl,
        width: data.width,
        height: data.height,
        size: finalSize,
      });

      setStatusText('Thumbnail berhasil diupload & dioptimasi!');
      setTimeout(() => setStatusText(''), 3500);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Gagal mengupload gambar');
      setStatusText('');
    } finally {
      setUploading(false);
    }
  };

  const handleGenerateOg = async () => {
    const key = extractR2KeyFromUrl(value);
    if (!key) return;
    setOgStatus('generating');
    setErrorText('');
    try {
      const res = await fetch('/api/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ensure-og', key }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat OG JPG');
      setOgStatus('ready');
      setStatusText(`OG WhatsApp JPG dibuat (${formatFileSize(data.size)})!`);
      setTimeout(() => setStatusText(''), 3500);
    } catch (err) {
      setOgStatus('missing');
      setErrorText(err instanceof Error ? err.message : 'Gagal membuat OG JPG');
    }
  };

  const handlePickFromLibrary = (item: MediaLibraryItem) => {
    setErrorText('');
    setLastSize(item.size);
    setSavedPercent(null);
    onChange(item.url, { ogUrl: item.ogUrl, size: item.size });
  };

  const handleApplyUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') && !trimmed.startsWith('/')) {
      setErrorText('URL harus diawali https:// atau /');
      return;
    }
    setErrorText('');
    setLastSize(null);
    setSavedPercent(null);
    onChange(trimmed);
    setShowUrlInput(false);
    setUrlDraft('');
  };

  const ratioCheck = naturalDims
    ? checkAspectRatio(naturalDims.w, naturalDims.h, cfg.ratio)
    : null;

  const pickerDefaultFolder =
    folder === 'covers' ||
    folder === 'portfolios' ||
    folder === 'certificates' ||
    folder === 'organizations' ||
    folder === 'avatars' ||
    folder === 'content'
      ? folder
      : 'all';

  return (
    <div className="space-y-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="admin-label block text-sm font-semibold text-gray-700">
          {label}{' '}
          <span className="text-xs font-normal text-gray-400">
            (Rekomendasi {cfg.label})
          </span>
        </label>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowMediaPicker(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-gray-200 hover:border-blue-400 hover:text-blue-600 transition-colors cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            Media Library
          </button>

          <button
            type="button"
            onClick={() => {
              setUrlDraft(value || '');
              setShowUrlInput((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-gray-200 hover:border-blue-400 hover:text-blue-600 transition-colors cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            URL Manual
          </button>

          {showSharePreview && (
            <button
              type="button"
              onClick={() => setShowPreviewCard((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                showPreviewCard
                  ? 'bg-blue-500 text-white border-blue-500'
                  : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-700 dark:text-gray-200 hover:border-blue-400 hover:text-blue-600'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Preview Tampilan
            </button>
          )}

          {value && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setNaturalDims(null);
                setLastSize(null);
                setSavedPercent(null);
                setErrorText('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border border-red-200/70 dark:border-red-900/40 hover:bg-red-100 transition-colors cursor-pointer"
              title="Hapus thumbnail"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
          )}
        </div>
      </div>

      {/* Optional Manual URL Input */}
      {showUrlInput && (
        <div className="flex gap-2">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApplyUrl();
              }
            }}
            placeholder="https://tiny-bread-e53d.zekkstore-zekkblog.workers.dev/..."
            className="admin-input flex-1 h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-blue-400 font-mono"
          />
          <button
            type="button"
            onClick={handleApplyUrl}
            className="px-3 h-9 bg-blue-500 hover:bg-blue-600 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Terapkan
          </button>
        </div>
      )}

      {/* Main Upload + Preview Box */}
      <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-4 items-start">
        {/* Preview Frame */}
        <div className="space-y-2">
          <div
            className={`relative w-full ${cfg.className} rounded-xl overflow-hidden border border-gray-200 dark:border-slate-700 bg-gray-100 dark:bg-slate-900 flex items-center justify-center`}
          >
            {value && !imgBroken ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={value}
                alt="Preview thumbnail"
                onLoad={(e) => {
                  const target = e.currentTarget;
                  if (target.naturalWidth && target.naturalHeight) {
                    setNaturalDims({ w: target.naturalWidth, h: target.naturalHeight });
                  }
                }}
                onError={() => setImgBroken(true)}
                className={`w-full h-full object-cover ${cropPosition === 'top' ? 'object-top' : 'object-center'}`}
              />
            ) : imgBroken ? (
              <div className="p-3 text-center">
                <AlertTriangle className="w-6 h-6 text-red-500 mx-auto mb-1" />
                <p className="text-[11px] font-bold text-red-600 dark:text-red-400">
                  Gambar rusak / 404
                </p>
              </div>
            ) : (
              <div className="p-3 text-center text-gray-400">
                <UploadCloud className="w-6 h-6 mx-auto mb-1 opacity-60" />
                <p className="text-[11px] font-medium">Belum ada thumbnail</p>
              </div>
            )}

            {uploading && (
              <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px] flex flex-col items-center justify-center text-white p-2 text-center">
                <RefreshCw className="w-5 h-5 animate-spin mb-1" />
                <span className="text-[10px] font-semibold">Memproses...</span>
              </div>
            )}
          </div>

          {/* Quality / Ratio / OG Status Badges */}
          {value && !imgBroken && (
            <div className="flex flex-wrap gap-1">
              {naturalDims && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    ratioCheck?.matches
                      ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400'
                      : 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {ratioCheck?.matches ? (
                    <CheckCircle className="w-3 h-3" />
                  ) : (
                    <AlertTriangle className="w-3 h-3" />
                  )}
                  {naturalDims.w}×{naturalDims.h} ({ratioCheck?.label})
                </span>
              )}

              {lastSize !== null && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400">
                  {formatFileSize(lastSize)}
                  {savedPercent && savedPercent > 0 ? ` (-${savedPercent}%)` : ''}
                </span>
              )}

              {folder === 'covers' && ogStatus === 'ready' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400">
                  <Sparkles className="w-3 h-3" />
                  OG WhatsApp Siap
                </span>
              )}

              {folder === 'covers' && ogStatus === 'missing' && (
                <button
                  type="button"
                  onClick={handleGenerateOg}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 hover:bg-amber-200 transition-colors cursor-pointer"
                  title="Buat versi JPEG 1200x630 agar preview link WhatsApp muncul"
                >
                  <Sparkles className="w-3 h-3" />
                  Buat OG WhatsApp JPG
                </button>
              )}

              {folder === 'covers' && ogStatus === 'generating' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-600">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  Membuat OG JPG...
                </span>
              )}
            </div>
          )}
        </div>

        {/* Drag & Drop Upload Zone + Smart Options */}
        <div className="space-y-2.5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleUploadFile(file);
            }}
            onClick={() => !uploading && fileInputRef.current?.click()}
            className={`admin-upload-zone flex flex-col items-center justify-center p-5 border-2 border-dashed rounded-xl transition-all cursor-pointer ${
              isDragging
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 scale-[1.01]'
                : 'border-gray-300 dark:border-slate-700 bg-gray-50 dark:bg-slate-900/40 hover:border-blue-400 hover:bg-blue-50/40'
            } ${uploading ? 'opacity-60 pointer-events-none' : ''}`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.svg,.gif,image/jpeg,image/png,image/webp,image/svg+xml,image/gif"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadFile(file);
                e.target.value = '';
              }}
              className="hidden"
            />
            <UploadCloud className="w-6 h-6 text-blue-500 mb-1.5" />
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-200 text-center">
              Klik atau seret gambar ke sini
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 text-center mt-0.5">
              Otomatis dikompres ke <span className="font-mono text-blue-500">WebP</span> (maks{' '}
              {cfg.maxW}px)
              {folder === 'covers' && ' + OG JPEG 1200×630 untuk WhatsApp'}
            </p>
          </div>

          {/* Auto-crop options (for 16:9 / 1:1) */}
          {aspectRatio !== '4:3' && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 dark:text-gray-400">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoCrop}
                  onChange={(e) => setAutoCrop(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-blue-500"
                />
                <Crop className="w-3.5 h-3.5 text-gray-400" />
                <span>Auto-crop rapi ke {aspectRatio}</span>
              </label>

              {autoCrop && (
                <div className="inline-flex items-center gap-1 bg-gray-100 dark:bg-slate-800 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCropPosition('center')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                      cropPosition === 'center'
                        ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-sm'
                        : 'text-gray-500'
                    }`}
                  >
                    Tengah
                  </button>
                  <button
                    type="button"
                    onClick={() => setCropPosition('top')}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                      cropPosition === 'top'
                        ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-white shadow-sm'
                        : 'text-gray-500'
                    }`}
                    title="Cocok untuk screenshot website yang tinggi agar bagian hero atas tetap terlihat"
                  >
                    Bagian Atas
                  </button>
                </div>
              )}
            </div>
          )}

          {helperText && (
            <p className="text-[11px] text-gray-400">{helperText}</p>
          )}

          {statusText && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-3 py-1.5 rounded-lg">
              {uploading ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <CheckCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{statusText}</span>
            </div>
          )}

          {errorText && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 px-3 py-1.5 rounded-lg">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{errorText}</span>
            </div>
          )}
        </div>
      </div>

      {/* Optional Live Card + WhatsApp Share Preview */}
      {showSharePreview && showPreviewCard && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-gray-50 dark:bg-slate-900/50 border border-gray-200 dark:border-slate-800">
          {/* Blog Card Preview */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
              Preview Kartu Artikel
            </p>
            <div className="max-w-[260px] bg-white dark:bg-[#1e1e36] rounded-xl border border-gray-100 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="aspect-video bg-gray-100 dark:bg-slate-800 overflow-hidden">
                {value && !imgBroken ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={value} alt={previewTitle} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-blue-50 to-sky-100 dark:from-slate-800 dark:to-slate-900 flex items-center justify-center text-xs text-blue-400 font-semibold">
                    Tanpa Cover
                  </div>
                )}
              </div>
              <div className="p-3">
                <span className="inline-block px-2 py-0.5 rounded-full text-[9px] font-semibold bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 mb-1.5">
                  {previewCategory.split(',')[0].trim() || 'Artikel'}
                </span>
                <p className="text-xs font-bold text-gray-900 dark:text-white line-clamp-2">
                  {previewTitle || 'Judul Artikel'}
                </p>
              </div>
            </div>
          </div>

          {/* WhatsApp / Social Share Preview */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
              Preview Share WhatsApp / Sosmed (OG 1200×630)
            </p>
            <div className="max-w-[300px] rounded-xl overflow-hidden border border-emerald-200 dark:border-emerald-900/50 bg-[#e7ffdb] dark:bg-[#162b22] p-2 shadow-sm">
              <div className="rounded-lg overflow-hidden bg-white dark:bg-[#1e1e36] border border-black/5">
                <div className="aspect-[1200/630] bg-gray-100 dark:bg-slate-800 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={
                      value && !imgBroken
                        ? value
                        : '/images/og/home.jpg'
                    }
                    alt="WhatsApp OG preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-2.5">
                  <p className="text-[10px] text-gray-400 truncate">
                    zekktech.biz.id/post/{previewSlug || 'slug-artikel'}
                  </p>
                  <p className="text-xs font-bold text-gray-900 dark:text-white line-clamp-1 mt-0.5">
                    {previewTitle || 'Judul Artikel'}
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 line-clamp-2 mt-0.5">
                    {previewExcerpt || 'Ringkasan artikel...'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Media Picker Modal */}
      <MediaPickerModal
        open={showMediaPicker}
        onClose={() => setShowMediaPicker(false)}
        onSelect={handlePickFromLibrary}
        defaultFolder={pickerDefaultFolder}
        selectedUrl={value}
      />
    </div>
  );
}
