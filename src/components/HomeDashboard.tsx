import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Clock,
  FileCheck2,
  Info,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  QUICK_ACTION_SLUGS,
  TOOLS,
  getToolBySlug,
  getToolsByCategory,
  type Lang,
} from '../data/catalog';
import { UI_COPY } from '../data/i18n';
import { detectFileKind, formatBytes, type FileDetectionResult } from '../utils/fileDetect';
import { CategoryIcon, getCategoryTint } from './CategoryIcon';

export interface DroppedFilePayload {
  file: File;
  detection: FileDetectionResult;
  previewUrl?: string;
}

interface HomeDashboardProps {
  lang: Lang;
  recentSlugs: string[];
  favoriteSlugs: string[];
  droppedPayload: DroppedFilePayload | null;
  onDroppedPayload: (file: File) => void;
  onClearDroppedPayload: () => void;
  onOpenSearch: () => void;
  onSelectTool: (slug: string, withDroppedFile?: boolean) => void;
  onToggleFavorite: (slug: string) => void;
  onClearRecent: () => void;
}

export function HomeDashboard({
  lang,
  recentSlugs,
  favoriteSlugs,
  droppedPayload,
  onDroppedPayload,
  onClearDroppedPayload,
  onOpenSearch,
  onSelectTool,
  onToggleFavorite,
  onClearRecent,
}: HomeDashboardProps) {
  const copy = UI_COPY[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showStudentProjectNotice, setShowStudentProjectNotice] = useState(() => {
    try {
      return localStorage.getItem('jellyboo_student_project_notice_dismissed_v1') !== '1';
    } catch {
      return true;
    }
  });

  // Global Ctrl+V paste handler when on Home Dashboard
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f) {
            e.preventDefault();
            onDroppedPayload(f);
            return;
          }
        }
      }
      const text = e.clipboardData?.getData('text/plain');
      if (text && text.trim().length > 0) {
        const trimmed = text.trim();
        const looksJson =
          (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
          (trimmed.startsWith('[') && trimmed.endsWith(']'));
        const fileName = looksJson ? 'pasted.json' : 'pasted.txt';
        const mime = looksJson ? 'application/json' : 'text/plain';
        const file = new File([text], fileName, { type: mime });
        onDroppedPayload(file);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [onDroppedPayload]);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onDroppedPayload(files[0]);
  };

  const quickTools = QUICK_ACTION_SLUGS.map((s) => getToolBySlug(s)).filter(Boolean) as typeof TOOLS;
  const recentTools = recentSlugs.map((s) => getToolBySlug(s)).filter(Boolean) as typeof TOOLS;
  const favoriteTools = favoriteSlugs.map((s) => getToolBySlug(s)).filter(Boolean) as typeof TOOLS;

  const detectedInfo = droppedPayload
    ? droppedPayload.detection
    : null;

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-16">
      {showStudentProjectNotice && (
        <aside
          aria-label={lang === 'zh' ? '学生项目声明' : 'Student project notice'}
          className="flex items-center gap-3 rounded-xl border border-jk-brand/30 bg-jk-brand-subtle px-4 py-3 text-jk-primary"
        >
          <Info className="h-4 w-4 shrink-0 text-jk-brand" aria-hidden="true" />
          <p className="flex-1 text-sm leading-5">{copy.studentProjectNotice}</p>
          <button
            type="button"
            aria-label={copy.dismissStudentProjectNotice}
            onClick={() => {
              setShowStudentProjectNotice(false);
              try {
                localStorage.setItem('jellyboo_student_project_notice_dismissed_v1', '1');
              } catch {
                // The notice remains dismissed for the current page view.
              }
            }}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-jk-muted transition-colors hover:bg-jk-surface/70 hover:text-jk-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jk-focus"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </aside>
      )}
      {/* Hero + Universal Dropzone */}
      <section aria-label="Jellyboo Workspace" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between py-2 space-y-8">
          <div className="space-y-5">
            <p className="text-xs sm:text-sm font-medium text-jk-muted">
              {copy.heroKicker}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl xl:text-[3.4rem] font-bold tracking-tight text-jk-primary leading-[1.08] text-balance">
              {copy.heroTitleLead}{' '}
              {copy.heroTitleAccent}
            </h1>
            <p className="text-base sm:text-lg text-jk-secondary dark:text-jk-muted leading-relaxed max-w-2xl">
              {copy.heroSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-3 h-11 px-5 rounded-xl bg-jk-brand hover:bg-jk-brand-hover text-jk-on-brand text-sm font-semibold shadow-xs transition-colors whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              <span>{copy.findTool}</span>
              <kbd className="hidden sm:inline-flex px-1.5 py-0.5 text-[11px] font-mono bg-jk-brand-hover text-jk-on-brand rounded">
                Ctrl+K
              </kbd>
            </button>

            <a
              href="#about"
              className="inline-flex items-center gap-1.5 h-11 px-5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle text-jk-secondary dark:text-jk-muted text-sm font-medium transition-colors whitespace-nowrap"
            >
              <span>{copy.readOverview}</span>
              <ArrowRight className="w-4 h-4 text-jk-muted" />
            </a>
          </div>
        </div>

        {/* Universal File Dropzone */}
        <div
          aria-label="Universal file dropzone"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`lg:col-span-5 flex flex-col justify-between rounded-2xl border transition-colors bg-jk-surface overflow-hidden ${
            isDragging
              ? 'border-jk-brand bg-jk-brand-subtle ring-2 ring-jk-focus/20'
              : 'border-jk-subtle shadow-xs'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="sr-only"
            aria-label={copy.chooseFile}
            onChange={(e) => handleFiles(e.target.files)}
          />

          <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-5">
            {!droppedPayload || !detectedInfo ? (
              <>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-medium text-jk-muted">
                    <span>{copy.dropKicker}</span>
                    <span className="font-mono text-jk-brand">{copy.dropZero}</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-jk-primary tracking-tight">
                    {copy.dropTitle}
                  </h2>
                  <p className="text-sm text-jk-secondary dark:text-jk-muted leading-relaxed">
                    {copy.dropDesc}
                  </p>
                </div>

                <p className="text-xs font-mono text-jk-muted border-y border-jk-subtle py-2.5">
                  {copy.dropTypes}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-jk-brand text-jk-on-brand text-sm font-semibold hover:bg-jk-brand-hover transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{copy.chooseFile}</span>
                  </button>
                  <span className="text-xs text-jk-muted">{copy.dropHint}</span>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {droppedPayload.previewUrl ? (
                      <img
                        src={droppedPayload.previewUrl}
                        alt={droppedPayload.file.name}
                        width={48}
                        height={48}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-lg object-cover border border-jk-subtle dark:border-jk-control shrink-0"
                      />
                    ) : (
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-jk-brand-subtle text-jk-brand shrink-0">
                        <FileCheck2 className="w-5 h-5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-jk-brand">
                        {copy.detectedFile} · {detectedInfo.label}
                      </p>
                      <p className="text-sm font-semibold text-jk-primary truncate">
                        {droppedPayload.file.name}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-jk-muted">
                        {formatBytes(droppedPayload.file.size)} · {detectedInfo.mime}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClearDroppedPayload}
                    aria-label={copy.clearFile}
                    className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-jk-muted hover:text-jk-secondary dark:hover:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2 pt-1">
                  <p className="text-xs font-medium text-jk-muted">{copy.openWith}:</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {detectedInfo.suggestedTools.slice(0, 4).map((slug) => {
                      const t = getToolBySlug(slug);
                      if (!t) return null;
                      return (
                        <button
                          key={slug}
                          type="button"
                          onClick={() => onSelectTool(slug, true)}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle dark:bg-jk-surface-subtle/60 hover:border-jk-brand hover:bg-jk-brand-subtle dark:hover:bg-jk-brand-subtle text-left text-xs font-semibold text-jk-secondary dark:text-jk-primary transition-colors"
                        >
                          <span className="truncate">{t.title[lang]}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-jk-brand shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 3-Column Metrics Strip */}
          <div className="grid grid-cols-3 divide-x divide-jk-subtle border-t border-jk-subtle bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle/50">
            <div className="px-4 py-3.5">
              <div className="text-[11px] font-medium text-jk-muted">{copy.statTools}</div>
              <div className="text-lg font-display font-bold tabular-nums text-jk-primary mt-0.5">
                {TOOLS.length}
              </div>
            </div>
            <div className="px-4 py-3.5">
              <div className="text-[11px] font-medium text-jk-muted">{copy.statCategories}</div>
              <div className="text-lg font-display font-bold tabular-nums text-jk-primary mt-0.5">
                {CATEGORIES.length}
              </div>
            </div>
            <div className="px-4 py-3.5">
              <div className="text-[11px] font-medium text-jk-muted">{copy.statUploads}</div>
              <div className="text-lg font-display font-bold tabular-nums text-jk-primary mt-0.5">
                0
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section aria-labelledby="quick-actions-heading" className="space-y-5">
        <div>
          <p className="text-xs font-medium text-jk-muted">{copy.popular}</p>
          <h2 id="quick-actions-heading" className="font-display text-2xl font-bold text-jk-primary tracking-tight mt-0.5">
            {copy.quickActions}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {quickTools.map((tool) => (
            <button
              key={tool.slug}
              type="button"
              onClick={() => onSelectTool(tool.slug)}
              className="group flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-jk-subtle bg-jk-surface hover:border-jk-brand/70 dark:hover:border-jk-brand/60 hover:shadow-xs text-left transition-all"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={`inline-flex h-9 w-9 items-center justify-center rounded-lg shrink-0 ${getCategoryTint(tool.category)}`}>
                  <CategoryIcon category={tool.category} className="w-4 h-4" />
                </span>
                <span className="text-sm font-semibold text-jk-primary group-hover:text-jk-brand dark:group-hover:text-jk-brand transition-colors">
                  {tool.title[lang]}
                </span>
              </div>
              <ArrowUpRight className="w-4 h-4 text-jk-muted dark:text-jk-secondary group-hover:text-jk-brand dark:group-hover:text-jk-brand shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          ))}
        </div>
      </section>

      {/* Workspace: Recent Tools & Favorites */}
      <section id="workspace" aria-label="Your workspace" className="grid grid-cols-1 md:grid-cols-2 gap-6 scroll-mt-20">
        {/* Recent */}
        <div className="rounded-2xl border border-jk-subtle bg-jk-surface p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-jk-muted">{copy.localHistory}</p>
              <h2 className="font-display text-xl font-bold text-jk-primary mt-0.5">
                {copy.recentTools}
              </h2>
            </div>
            {recentTools.length > 0 && (
              <button
                type="button"
                onClick={onClearRecent}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-jk-muted hover:text-jk-danger dark:text-jk-muted dark:hover:text-jk-danger transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{copy.clearRecent}</span>
              </button>
            )}
          </div>

          {recentTools.length === 0 ? (
            <p className="text-sm text-jk-muted leading-relaxed py-2">
              {copy.recentEmpty}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {recentTools.slice(0, 6).map((tool) => (
                <button
                  key={tool.slug}
                  type="button"
                  onClick={() => onSelectTool(tool.slug)}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-jk-subtle bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle/40 hover:border-jk-brand/60 text-left transition-colors"
                >
                  <Clock className="w-3.5 h-3.5 text-jk-muted shrink-0" />
                  <span className="text-xs font-semibold text-jk-secondary dark:text-jk-primary truncate">
                    {tool.title[lang]}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Favorites */}
        <div id="favorites" className="rounded-2xl border border-jk-subtle bg-jk-surface p-6 space-y-4 scroll-mt-20">
          <div>
            <p className="text-xs font-medium text-jk-muted">{copy.pinned}</p>
            <h2 className="font-display text-xl font-bold text-jk-primary mt-0.5">
              {copy.favoritesTitle}
            </h2>
          </div>

          {favoriteTools.length === 0 ? (
            <p className="text-sm text-jk-muted leading-relaxed py-2">
              {copy.favoritesEmpty}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {favoriteTools.map((tool) => (
                <div
                  key={tool.slug}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-jk-subtle bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle/40 hover:border-jk-brand/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectTool(tool.slug)}
                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                  >
                    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-md shrink-0 ${getCategoryTint(tool.category)}`}>
                      <CategoryIcon category={tool.category} className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs font-semibold text-jk-secondary dark:text-jk-primary truncate">
                      {tool.title[lang]}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(tool.slug)}
                    aria-label={`${copy.favoriteRemove}: ${tool.title[lang]}`}
                    className="text-jk-brand hover:text-jk-brand-hover p-1 shrink-0"
                  >
                    <Star className="w-3.5 h-3.5 fill-current" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Browse by Category */}
      <section aria-labelledby="browse-categories-heading" className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-jk-muted">{copy.browse}</p>
            <h2 id="browse-categories-heading" className="font-display text-2xl font-bold text-jk-primary tracking-tight mt-0.5">
              {copy.browseByCategory}
            </h2>
          </div>
          <span className="text-xs font-mono tabular-nums text-jk-muted">
            {copy.categoriesCount}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {CATEGORIES.map((cat) => {
            const count = getToolsByCategory(cat.id).length;
            return (
              <a
                key={cat.id}
                href={`#sec-${cat.id}`}
                className="group rounded-2xl border border-jk-subtle bg-jk-surface p-5 hover:border-jk-brand/70 transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${getCategoryTint(cat.id)}`}>
                    <CategoryIcon category={cat.id} className="w-5 h-5" />
                  </span>
                  <span className="text-sm font-mono font-semibold tabular-nums text-jk-muted group-hover:text-jk-brand dark:group-hover:text-jk-brand transition-colors">
                    {count}
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-jk-primary group-hover:text-jk-brand dark:group-hover:text-jk-brand transition-colors">
                    {cat.name[lang]}
                  </h3>
                  <p className="text-xs text-jk-muted mt-1 leading-relaxed">
                    {cat.desc[lang]}
                  </p>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* All 13 Category Sections */}
      <div className="space-y-14">
        {CATEGORIES.map((cat) => {
          const catTools = getToolsByCategory(cat.id);
          const isExpanded = Boolean(expandedSections[cat.id]);
          const visibleTools = isExpanded ? catTools : catTools.slice(0, 6);

          return (
            <section
              key={cat.id}
              id={`sec-${cat.id}`}
              aria-labelledby={`heading-${cat.id}`}
              className="scroll-mt-20 pt-8 border-t border-jk-subtle/80 space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div>
                    <h2 id={`heading-${cat.id}`} className="font-display text-2xl font-bold text-jk-primary tracking-tight">
                      {cat.name[lang]}
                    </h2>
                    <p className="text-sm text-jk-secondary dark:text-jk-muted mt-0.5">
                      {cat.desc[lang]}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono tabular-nums text-jk-muted shrink-0">
                  {catTools.length} {copy.statTools.toLowerCase()}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {visibleTools.map((tool) => {
                  const isFav = favoriteSlugs.includes(tool.slug);
                  return (
                    <div
                      key={tool.slug}
                      className="group relative cursor-pointer rounded-2xl border border-jk-subtle bg-jk-surface p-5 hover:border-jk-brand/70 focus-within:border-jk-brand/70 transition-colors flex flex-col justify-between gap-4"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectTool(tool.slug)}
                        aria-label={`${copy.openTool}: ${tool.title[lang]}`}
                        className="absolute inset-0 z-0 rounded-2xl"
                      />
                      <div className="relative z-10 space-y-2 pointer-events-none">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-display text-base font-bold text-jk-primary group-hover:text-jk-brand dark:group-hover:text-jk-brand transition-colors">
                            {tool.title[lang]}
                          </h3>
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(tool.slug)}
                            aria-label={`${isFav ? copy.favoriteRemove : copy.favoriteAdd}: ${tool.title[lang]}`}
                            className={`relative z-20 pointer-events-auto p-2 -m-1 rounded-md transition-colors shrink-0 ${
                              isFav
                                ? 'text-jk-brand'
                                : 'text-jk-muted dark:text-jk-secondary hover:text-jk-muted dark:hover:text-jk-muted'
                            }`}
                          >
                            <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                        <p className="text-sm text-jk-secondary dark:text-jk-muted leading-relaxed">
                          {tool.desc[lang]}
                        </p>
                      </div>

                      <div className="relative z-10 pointer-events-none pt-2 border-t border-jk-subtle dark:border-jk-subtle/80 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-jk-brand">
                          <span>{copy.openTool}</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {catTools.length > 6 && (
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedSections((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface text-xs font-semibold text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle transition-colors"
                  >
                    <span>
                      {isExpanded
                        ? copy.showLess
                        : `${copy.showAllPrefix} ${catTools.length} ${cat.name[lang]}`}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Overview */}
      <section id="about" aria-labelledby="about-heading" className="scroll-mt-20 pt-10 border-t border-jk-subtle space-y-6">
        <div>
          <p className="text-xs font-medium text-jk-muted">{copy.overviewKicker}</p>
          <h2 id="about-heading" className="font-display text-2xl sm:text-3xl font-bold text-jk-primary tracking-tight mt-0.5">
            {copy.overviewTitle}
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4 text-base text-jk-secondary dark:text-jk-muted leading-relaxed">
            <p>{copy.overviewP1}</p>
            <p>{copy.overviewP2}</p>
          </div>
          <div className="lg:col-span-5 rounded-2xl border border-jk-subtle bg-jk-surface p-6 space-y-4">
            <h3 className="text-sm font-semibold text-jk-primary">
              {copy.highlightsTitle}
            </h3>
            <ul className="space-y-3 text-sm text-jk-secondary dark:text-jk-muted">
              {copy.highlights.map((item) => (
                <li key={item.title} className="leading-relaxed">
                  <strong className="text-jk-primary font-semibold">{item.title}: </strong>
                  {item.desc}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section id="how-it-works" aria-labelledby="workflow-heading" className="space-y-6">
        <div>
          <p className="text-xs font-medium text-jk-muted">{copy.workflowKicker}</p>
          <h2 id="workflow-heading" className="font-display text-2xl sm:text-3xl font-bold text-jk-primary tracking-tight mt-0.5">
            {copy.workflowTitle}
          </h2>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {copy.steps.map((step) => (
            <li
              key={step.num}
              className="rounded-2xl border border-jk-subtle bg-jk-surface p-6 space-y-3"
            >
              <div className="text-xs font-mono font-semibold tabular-nums text-jk-muted">
                {step.num}
              </div>
              <h3 className="font-display text-lg font-bold text-jk-primary">
                {step.title}
              </h3>
              <p className="text-sm text-jk-secondary dark:text-jk-muted leading-relaxed">
                {step.desc}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Popular Workflows */}
      <section id="use-cases" aria-labelledby="use-cases-heading" className="space-y-6">
        <div>
          <p className="text-xs font-medium text-jk-muted">{copy.useCasesKicker}</p>
          <h2 id="use-cases-heading" className="font-display text-2xl sm:text-3xl font-bold text-jk-primary tracking-tight mt-0.5">
            {copy.useCasesTitle}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {copy.useCases.map((uc) => (
            <article
              key={uc.title}
              className="rounded-2xl border border-jk-subtle bg-jk-surface p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <h3 className="font-display text-lg font-bold text-jk-primary">
                  {uc.title}
                </h3>
                <p className="text-sm text-jk-secondary dark:text-jk-muted leading-relaxed">
                  {uc.desc}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-jk-subtle">
                {uc.tools.map((slug) => {
                  const t = getToolBySlug(slug);
                  if (!t) return null;
                  return (
                    <button
                      key={slug}
                      type="button"
                      onClick={() => onSelectTool(slug)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-jk-brand hover:underline"
                    >
                      <span>{t.title[lang]}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section id="faq" aria-labelledby="faq-heading" className="space-y-6">
        <div>
          <p className="text-xs font-medium text-jk-muted">{copy.faqKicker}</p>
          <h2 id="faq-heading" className="font-display text-2xl sm:text-3xl font-bold text-jk-primary tracking-tight mt-0.5">
            {copy.faqTitle}
          </h2>
        </div>

        <div className="rounded-2xl border border-jk-subtle bg-jk-surface divide-y divide-jk-subtle">
          {copy.faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 px-6 py-4 text-left text-sm sm:text-base font-semibold text-jk-primary hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle/50 transition-colors"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-jk-muted shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-jk-secondary dark:text-jk-muted leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Privacy Guarantees */}
      <section id="privacy" aria-labelledby="privacy-heading" className="scroll-mt-20 space-y-6">
        <div>
          <p className="text-xs font-medium text-jk-muted">{copy.privacyKicker}</p>
          <h2 id="privacy-heading" className="font-display text-2xl sm:text-3xl font-bold text-jk-primary tracking-tight mt-0.5">
            {copy.privacyTitle}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {copy.privacyCards.map((card) => (
            <article
              key={card.title}
              className="rounded-2xl border border-jk-subtle bg-jk-surface p-5 space-y-2"
            >
              <h3 className="font-display text-base font-bold text-jk-primary">
                {card.title}
              </h3>
              <p className="text-sm text-jk-secondary dark:text-jk-muted leading-relaxed">
                {card.desc}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="pt-8 border-t border-jk-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <p className="font-display text-base font-bold text-jk-primary">Jellyboo.</p>
          <p className="text-xs text-jk-muted mt-0.5">{copy.footerTagline}</p>
        </div>
        <nav aria-label="Footer categories" className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-jk-muted">
          {CATEGORIES.map((cat) => (
            <a
              key={cat.id}
              href={`#sec-${cat.id}`}
              className="hover:text-jk-primary dark:hover:text-jk-primary transition-colors whitespace-nowrap"
            >
              {cat.name[lang]}
            </a>
          ))}
        </nav>
      </footer>
    </div>
  );
}
