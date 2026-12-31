'use client';

import { useState } from 'react';
import Link from 'next/link';
import SafeImage from '@/components/SafeImage';

export interface ExperienceItem {
  id: string;
  title: string;
  company: string;
  location: string;
  start_date: string;
  end_date: string;
  description: string;
  type: string;
  logo_url?: string;
  program_logo_url?: string;
  org_url?: string;
}

export interface ExperienceLogoMeta {
  logo_url?: string;
  program_logo_url?: string;
  org_url?: string;
}

interface ExperienceTimelineProps {
  experiences: ExperienceItem[];
  logoMap?: Record<string, ExperienceLogoMeta>;
  title?: string;
  maxItems?: number;
  showViewAll?: boolean;
  viewAllHref?: string;
  expandOnClick?: boolean;
}

function normalizeType(type: string): 'Pendidikan' | 'Kerja' | 'Organisasi' {
  const lower = (type || '').toLowerCase();
  if (lower === 'pendidikan' || lower === 'education') return 'Pendidikan';
  if (lower === 'organisasi' || lower === 'organization' || lower === 'volunteers' || lower === 'volunteer') {
    return 'Organisasi';
  }
  return 'Kerja';
}

function resolveLogoMeta(
  exp: ExperienceItem,
  logoMap?: Record<string, ExperienceLogoMeta>
): ExperienceLogoMeta {
  const direct: ExperienceLogoMeta = {
    logo_url: exp.logo_url,
    program_logo_url: exp.program_logo_url,
    org_url: exp.org_url,
  };
  if (direct.logo_url) return direct;
  if (!logoMap) return direct;

  const byId = logoMap[exp.id];
  if (byId) return { ...byId, ...Object.fromEntries(Object.entries(direct).filter(([, v]) => Boolean(v))) };

  const companyKey = exp.company.trim().toLowerCase();
  const byCompany = logoMap[companyKey];
  if (byCompany) return byCompany;

  // Partial fuzzy match (e.g. "HIMATIF", "KOALISI", "GDGoC", "EECOM", "Triple-C", "Trunojoyo", "Jetis")
  for (const [k, meta] of Object.entries(logoMap)) {
    const kl = k.toLowerCase();
    if (kl.length >= 4 && (companyKey.includes(kl) || kl.includes(companyKey))) {
      return meta;
    }
  }

  return direct;
}

export default function ExperienceTimeline({
  experiences,
  logoMap,
  title = 'Pengalaman, Organisasi & Pendidikan',
  maxItems = 5,
  showViewAll = true,
  viewAllHref = '/experience',
  expandOnClick = true,
}: ExperienceTimelineProps) {
  const [activeTab, setActiveTab] = useState<'Semua' | 'Organisasi' | 'Pendidikan' | 'Kerja'>('Semua');
  const [isExpanded, setIsExpanded] = useState(false);

  const filteredExperiences = experiences.filter((exp) => {
    if (activeTab === 'Semua') return true;
    return normalizeType(exp.type) === activeTab;
  });

  const displayExperiences = isExpanded ? filteredExperiences : filteredExperiences.slice(0, maxItems);
  const hasMore = filteredExperiences.length > maxItems;

  const handleTabChange = (tab: typeof activeTab) => {
    setActiveTab(tab);
    setIsExpanded(false);
  };

  const tabs: ('Semua' | 'Organisasi' | 'Pendidikan' | 'Kerja')[] = [
    'Semua',
    'Organisasi',
    'Pendidikan',
    'Kerja',
  ];

  const getIcon = (normalized: 'Pendidikan' | 'Kerja' | 'Organisasi') => {
    if (normalized === 'Pendidikan') {
      return (
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
        </svg>
      );
    }
    if (normalized === 'Organisasi') {
      return (
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      );
    }
    return (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    );
  };

  return (
    <div className="bg-[var(--bg-secondary)] rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 gap-4">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-[#0ea5e9]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <polyline points="12 6 12 12 16 14"></polyline>
          </svg>
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">{title}</h3>
        </div>

        {/* Tab Controls */}
        <div className="flex flex-wrap gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => handleTabChange(tab)}
              className={`px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
                activeTab === tab
                  ? 'bg-white dark:bg-slate-700 text-[#0ea5e9] shadow-sm'
                  : 'text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-gray-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Timeline List */}
      <div className="p-4 md:p-6 pb-3 md:pb-4">
        {filteredExperiences.length === 0 ? (
          <div className="text-center py-8 text-slate-500 dark:text-gray-400 text-xs">
            Tidak ada data untuk kategori &quot;{activeTab}&quot;.
          </div>
        ) : (
          <div className="relative border-l-2 border-slate-100 dark:border-slate-800 ml-2.5 md:ml-3 pl-5 md:pl-6 space-y-4 py-1">
            {displayExperiences.map((exp) => {
              const normalized = normalizeType(exp.type);
              const meta = resolveLogoMeta(exp, logoMap);

              let dotBg = 'bg-blue-500 text-white';
              let badgeStyle =
                'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-800/50';

              if (normalized === 'Pendidikan') {
                dotBg = 'bg-teal-500 text-white';
                badgeStyle =
                  'bg-teal-50 dark:bg-teal-900/20 text-teal-600 dark:text-teal-400 border-teal-100 dark:border-teal-800/50';
              } else if (normalized === 'Organisasi') {
                dotBg = 'bg-indigo-500 text-white';
                badgeStyle =
                  'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 border-indigo-100 dark:border-indigo-800/50';
              }

              return (
                <div key={exp.id} className="relative group">
                  {/* Timeline dot with icon */}
                  <div
                    className={`absolute -left-[31px] md:-left-[36px] top-3 w-5 h-5 md:w-6 md:h-6 rounded-full flex items-center justify-center border-4 border-[var(--bg-secondary)] shadow-sm transition-transform duration-300 group-hover:scale-110 ${dotBg}`}
                  >
                    <span className="scale-75 md:scale-100 flex items-center justify-center">
                      {getIcon(normalized)}
                    </span>
                  </div>

                  {/* Card Content */}
                  <div className="bg-[var(--bg-primary)] rounded-xl border border-slate-100 dark:border-slate-800/60 p-3.5 md:p-4 shadow-sm hover:shadow-md transition-all duration-300">
                    <div className="flex items-start gap-3.5">
                      {/* Logo Organisasi / Institusi */}
                      {meta.logo_url && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="w-11 h-11 md:w-12 md:h-12 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 p-1.5 flex items-center justify-center shadow-sm overflow-hidden">
                            <SafeImage
                              src={meta.logo_url}
                              alt={exp.company}
                              loading="lazy"
                              className="w-full h-full object-contain"
                              fallback={
                                <span className="text-xs font-extrabold text-blue-500">
                                  {exp.company.slice(0, 2).toUpperCase()}
                                </span>
                              }
                            />
                          </div>
                          {meta.program_logo_url && (
                            <div className="hidden sm:flex w-10 h-10 rounded-xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 p-1.5 items-center justify-center shadow-sm overflow-hidden">
                              <SafeImage
                                src={meta.program_logo_url}
                                alt={exp.title}
                                loading="lazy"
                                className="w-full h-full object-contain"
                              />
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between flex-wrap gap-1.5 mb-1">
                          <div className="min-w-0">
                            <h4 className="font-bold text-slate-800 dark:text-white text-xs md:text-sm leading-snug">
                              {exp.title}
                            </h4>
                            <p className="text-[11px] md:text-xs font-semibold text-slate-600 dark:text-gray-300 mt-0.5 flex flex-wrap items-center gap-x-1.5">
                              {meta.org_url ? (
                                <a
                                  href={meta.org_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="hover:text-[#0ea5e9] transition-colors inline-flex items-center gap-1"
                                >
                                  <span>{exp.company}</span>
                                  <svg className="w-3 h-3 opacity-60" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                  </svg>
                                </a>
                              ) : (
                                <span>{exp.company}</span>
                              )}
                              {exp.location && (
                                <span className="text-slate-400 dark:text-gray-500 font-normal">
                                  · {exp.location}
                                </span>
                              )}
                            </p>
                          </div>

                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${badgeStyle}`}>
                            {normalized}
                          </span>
                        </div>

                        <p className="text-[10px] md:text-[11px] text-slate-400 dark:text-gray-500 mb-2 font-medium">
                          {exp.start_date} — {exp.end_date === 'Present' ? 'Sekarang' : exp.end_date}
                        </p>

                        {exp.description && (
                          <div className="text-[11px] md:text-xs text-slate-600 dark:text-gray-300 leading-relaxed whitespace-pre-line border-t border-slate-100 dark:border-slate-800/50 pt-2">
                            {exp.description}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* View All Button */}
      {hasMore && showViewAll && (
        <div className="flex justify-center p-4 pt-0 pb-6">
          <Link
            href={isExpanded ? '#' : viewAllHref}
            onClick={(e) => {
              if (expandOnClick) {
                e.preventDefault();
                setIsExpanded(!isExpanded);
              }
            }}
            className="group flex items-center justify-center gap-2 bg-slate-50 dark:bg-slate-800/30 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 hover:border-[#0ea5e9] dark:hover:border-[#0ea5e9] hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-all duration-300 py-2.5 px-6 w-full max-w-xs cursor-pointer"
          >
            <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg
                className={`w-3.5 h-3.5 text-[#0ea5e9] transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
              </svg>
            </div>
            <span className="text-xs font-bold text-slate-600 dark:text-gray-300 group-hover:text-[#0ea5e9] transition-colors">
              {isExpanded ? 'Sembunyikan' : `Lihat Semua (${filteredExperiences.length - maxItems} Lainnya)`}
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}
