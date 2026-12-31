'use client';

import { useState, useEffect, useCallback } from 'react';
import { X, Search, CheckCircle, RefreshCw, Image as ImageIcon, FolderOpen } from 'lucide-react';
import { formatFileSize } from '@/lib/thumbnails';

export interface MediaLibraryItem {
  key: string;
  url: string;
  size: number;
  lastModified: string;
  hasOg?: boolean;
  ogUrl?: string | null;
}

type PickerFolder =
  | 'all'
  | 'covers'
  | 'portfolios'
  | 'certificates'
  | 'organizations'
  | 'content'
  | 'avatars';

interface MediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (item: MediaLibraryItem) => void;
  defaultFolder?: PickerFolder;
  selectedUrl?: string;
}

const FOLDER_TABS: { id: PickerFolder; label: string; prefix: string }[] = [
  { id: 'all', label: 'Semua', prefix: '' },
  { id: 'covers', label: 'Cover', prefix: 'covers/' },
  { id: 'portfolios', label: 'Portofolio', prefix: 'portfolios/' },
  { id: 'certificates', label: 'Sertifikat', prefix: 'certificates/' },
  { id: 'organizations', label: 'Organisasi', prefix: 'organizations/' },
  { id: 'content', label: 'Konten', prefix: 'content/' },
  { id: 'avatars', label: 'Avatar', prefix: 'avatars/' },
];

const IMAGE_EXT_REGEX = /\.(webp|png|jpe?g|gif|svg)$/i;

export default function MediaPickerModal({
  open,
  onClose,
  onSelect,
  defaultFolder = 'all',
  selectedUrl,
}: MediaPickerModalProps) {
  const [activeFolder, setActiveFolder] = useState<PickerFolder>(defaultFolder);
  const [files, setFiles] = useState<MediaLibraryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (open) {
      setActiveFolder(defaultFolder);
    }
  }, [open, defaultFolder]);

  const fetchMedia = useCallback(async (folder: PickerFolder) => {
    setLoading(true);
    setError('');
    try {
      const tab = FOLDER_TABS.find((t) => t.id === folder);
      const prefix = tab?.prefix || '';
      const endpoint = prefix ? `/api/media?prefix=${encodeURIComponent(prefix)}` : '/api/media';
      const res = await fetch(endpoint);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Gagal memuat Media Library');
      }
      const data = await res.json();
      const onlyImages = (data.files ?? []).filter((f: MediaLibraryItem) =>
        IMAGE_EXT_REGEX.test(f.key)
      );
      setFiles(onlyImages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat Media Library');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      fetchMedia(activeFolder);
    }
  }, [open, activeFolder, fetchMedia]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const getDisplayName = (key: string) =>
    (key.split('/').pop() ?? key).replace(/^\d+-/, '');

  const filteredFiles = files.filter((file) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      getDisplayName(file.key).toLowerCase().includes(q) ||
      file.key.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="admin-card bg-white dark:bg-[#1e1e36] border border-gray-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                Pilih dari Media Library
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Gunakan kembali gambar yang sudah ada di Cloudflare R2 tanpa upload ulang.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="px-5 py-3 border-b border-gray-100 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-gray-50/70 dark:bg-slate-900/40">
          <div className="flex gap-1.5 flex-wrap">
            {FOLDER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFolder(tab.id)}
                className={`px-3 py-1 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                  activeFolder === tab.id
                    ? 'bg-blue-500 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-slate-700 hover:border-blue-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama file..."
              className="admin-input w-full h-8 pl-8 pr-3 text-xs bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-blue-400"
            />
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 rounded-xl text-xs text-red-600 dark:text-red-400 mb-4">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-video rounded-xl bg-gray-100 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <ImageIcon className="w-10 h-10 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-semibold">Tidak ada gambar ditemukan</p>
              <p className="text-xs mt-1">
                Coba pindah ke tab &quot;Semua&quot; atau upload gambar baru.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {filteredFiles.map((file) => {
                const isSelected = selectedUrl === file.url;
                const folderName = file.key.split('/')[0];
                return (
                  <button
                    key={file.key}
                    type="button"
                    onClick={() => {
                      onSelect(file);
                      onClose();
                    }}
                    className={`group text-left rounded-xl overflow-hidden border-2 transition-all cursor-pointer bg-white dark:bg-[#16162a] ${
                      isSelected
                        ? 'border-blue-500 ring-2 ring-blue-500/25'
                        : 'border-gray-100 dark:border-slate-800 hover:border-blue-400'
                    }`}
                  >
                    <div className="relative aspect-video bg-gray-50 dark:bg-slate-900 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={file.url}
                        alt={getDisplayName(file.key)}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/60 text-white text-[9px] font-bold backdrop-blur-sm">
                        {folderName}
                      </span>
                      {file.hasOg && (
                        <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-emerald-500/90 text-white text-[9px] font-bold">
                          OG ✓
                        </span>
                      )}
                      {isSelected && (
                        <div className="absolute inset-0 bg-blue-500/20 flex items-center justify-center">
                          <CheckCircle className="w-7 h-7 text-white drop-shadow" />
                        </div>
                      )}
                    </div>
                    <div className="p-2">
                      <p
                        className="text-[11px] font-semibold text-gray-800 dark:text-gray-200 truncate"
                        title={getDisplayName(file.key)}
                      >
                        {getDisplayName(file.key)}
                      </p>
                      <p className="text-[10px] text-gray-400">{formatFileSize(file.size)}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between text-xs text-gray-500">
          <span>{filteredFiles.length} gambar tersedia</span>
          <button
            type="button"
            onClick={() => fetchMedia(activeFolder)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-700 dark:text-gray-300 font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        </div>
      </div>
    </div>
  );
}
