import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { CATEGORIES, TOOLS, getCategoryById, type Lang } from '../data/catalog';
import { UI_COPY, tr } from '../data/i18n';
import { CategoryIcon, getCategoryTint } from './CategoryIcon';

interface SearchModalProps {
  open: boolean;
  lang: Lang;
  onClose: () => void;
  onSelectTool: (slug: string) => void;
}

export function SearchModal({ open, lang, onClose, onSelectTool }: SearchModalProps) {
  const copy = UI_COPY[lang];
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      triggerRef.current = document.activeElement as HTMLElement | null;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      setQuery('');
      setSelectedCategory('all');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);

      return () => {
        document.body.style.overflow = previousOverflow;
        triggerRef.current?.focus();
      };
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOLS.filter((tool) => {
      if (selectedCategory !== 'all' && tool.category !== selectedCategory) return false;
      if (!q) return true;
      const cat = getCategoryById(tool.category);
      return (
        tool.title.en.toLowerCase().includes(q) ||
        tool.title.zh.toLowerCase().includes(q) ||
        tool.desc.en.toLowerCase().includes(q) ||
        tool.desc.zh.toLowerCase().includes(q) ||
        tool.slug.toLowerCase().includes(q) ||
        tool.keywords.some((k) => k.includes(q)) ||
        (cat?.name[lang].toLowerCase().includes(q) ?? false)
      );
    });
  }, [query, selectedCategory, lang]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, selectedCategory]);

  useEffect(() => {
    if (!open) return;
    dialogRef.current
      ?.querySelector<HTMLElement>(`[data-search-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'Tab') {
      const container = dialogRef.current;
      if (!container) return;
      const focusable = Array.from(
        container.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => !element.hasAttribute('hidden'));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      onSelectTool(filtered[activeIndex].slug);
      onClose();
    }
  };

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label={tr(lang, 'Search tools', '搜索工具')}
      onKeyDown={handleKeyDown}
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-jk-surface border border-jk-subtle dark:border-jk-control shadow-2xl overflow-hidden">
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-jk-subtle">
          <Search className="w-5 h-5 text-jk-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.searchModalPlaceholder}
            aria-label={copy.searchModalPlaceholder}
            className="flex-1 rounded-md bg-transparent px-2 py-1.5 text-sm sm:text-base text-jk-primary placeholder:text-jk-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jk-focus dark:focus-visible:ring-jk-focus"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={tr(lang, 'Close search', '关闭搜索')}
            className="inline-flex items-center justify-center h-7 w-7 rounded-md text-jk-muted hover:text-jk-secondary dark:hover:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-jk-subtle dark:border-jk-subtle/80 overflow-x-auto bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle/40">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              selectedCategory === 'all'
                ? 'bg-jk-brand-subtle text-jk-brand'
                : 'text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle/70 dark:hover:bg-jk-surface-subtle'
            }`}
          >
            {copy.allCategoriesFilter} ({TOOLS.length})
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === cat.id
                  ? 'bg-jk-brand-subtle text-jk-brand'
                  : 'text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle/70 dark:hover:bg-jk-surface-subtle'
              }`}
            >
              {cat.name[lang]}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto divide-y divide-jk-subtle dark:divide-jk-subtle/80">
          {filtered.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-jk-muted">
              {copy.noSearchResults}
            </div>
          ) : (
            filtered.map((tool, idx) => {
              const cat = getCategoryById(tool.category);
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={tool.slug}
                  type="button"
                  data-search-index={idx}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelectTool(tool.slug);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-4 px-4 py-3 text-left transition-colors ${
                    isSelected
                      ? 'bg-jk-brand-subtle'
                      : 'hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${getCategoryTint(
                        tool.category
                      )}`}
                    >
                      <CategoryIcon category={tool.category} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-semibold text-jk-primary">
                        <span className="truncate">{tool.title[lang]}</span>
                        <span className="text-xs font-normal text-jk-muted shrink-0">
                          · {cat?.name[lang]}
                        </span>
                      </div>
                      <p className="text-xs text-jk-muted truncate mt-0.5">
                        {tool.desc[lang]}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-jk-muted shrink-0" />
                </button>
              );
            })
          )}
        </div>

        {/* Keyboard hint bar */}
        <div className="px-4 py-2 border-t border-jk-subtle bg-jk-surface-subtle dark:bg-jk-surface-subtle/50 flex items-center justify-between text-[11px] text-jk-muted" aria-live="polite">
          <span>{tr(lang, '↑↓ Navigate · Enter Open · Esc Close', '↑↓ 选择 · Enter 打开 · Esc 关闭')}</span>
          <span className="font-mono tabular-nums">
            {lang === 'zh' ? `${filtered.length} 个工具` : `${filtered.length} tools`}
          </span>
        </div>
      </div>
    </div>
  );
}
