import { useState, useRef, useEffect } from 'react';
import { FolderOpen, Layers, Menu, Moon, Star, Sun, WifiOff } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { getCategoryById, getToolBySlug, getToolsByCategory, type Lang } from '../data/catalog';
import { tr, UI_COPY } from '../data/i18n';

interface TopBarProps {
  lang: Lang;
  dark: boolean;
  online: boolean;
  activeToolSlug: string | null;
  activeCategoryId: string | null;
  isFavorite: boolean;
  onToggleLang: (lang: Lang) => void;
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onOpenFilePicker: () => void;
  onToggleFavorite: (slug: string) => void;
  onNavigateHome: (sectionId?: string) => void;
  onNavigateCategory: (categoryId: string) => void;
  onSelectTool: (slug: string) => void;
}

export function TopBar({
  lang,
  dark,
  online,
  activeToolSlug,
  activeCategoryId,
  isFavorite,
  onToggleLang,
  onToggleTheme,
  onOpenMobileMenu,
  onOpenFilePicker,
  onToggleFavorite,
  onNavigateHome,
  onNavigateCategory,
  onSelectTool,
}: TopBarProps) {
  const copy = UI_COPY[lang];
  const activeTool = activeToolSlug ? getToolBySlug(activeToolSlug) : undefined;
  const activeCat = activeTool ? getCategoryById(activeTool.category) : undefined;
  const activeCategory = activeCategoryId
    ? getCategoryById(activeCategoryId)
    : undefined;
  const reduceMotion = useReducedMotion();
  const routeKey = activeTool?.slug ?? (activeCategory ? `category-${activeCategory.id}` : 'home');
  const relatedTools = activeTool
    ? getToolsByCategory(activeTool.category).filter((t) => t.slug !== activeTool.slug)
    : [];

  const [relatedOpen, setRelatedOpen] = useState(false);
  const relatedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setRelatedOpen(false);
  }, [activeToolSlug]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (relatedRef.current && !relatedRef.current.contains(e.target as Node)) {
        setRelatedOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header className="no-print sticky top-0 z-30 h-14 bg-jk-surface/90 backdrop-blur-md border-b border-jk-subtle px-4 sm:px-6 flex items-center justify-between gap-4">
      {/* Left Zone: Mobile menu + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden inline-flex items-center justify-center h-11 w-11 rounded-lg border border-jk-subtle dark:border-jk-control text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle shrink-0"
          aria-label={tr(lang, 'Open menu', '打开菜单')}
        >
          <Menu className="w-4 h-4" />
        </button>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={routeKey}
            initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
            transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}
            className="flex min-w-0 items-center"
          >
        {activeTool && activeCat ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <nav aria-label={tr(lang, 'Breadcrumb', '面包屑导航')} className="hidden sm:flex items-center gap-1.5 text-sm text-jk-muted shrink-0">
              <button
                type="button"
                onClick={() => onNavigateHome()}
                aria-current={!activeToolSlug ? 'page' : undefined}
                className="hover:text-jk-primary dark:hover:text-jk-primary transition-colors whitespace-nowrap"
              >
                {copy.home}
              </button>
              <span aria-hidden="true">/</span>
              <button
                type="button"
                onClick={() => onNavigateCategory(activeCat.id)}
                className="hover:text-jk-primary dark:hover:text-jk-primary transition-colors whitespace-nowrap"
              >
                {activeCat.name[lang]}
              </button>
              <span aria-hidden="true">/</span>
            </nav>
            <h1 className="text-sm sm:text-base font-semibold text-jk-primary truncate">
              {activeTool.title[lang]}
            </h1>

            <button
              type="button"
              onClick={() => onToggleFavorite(activeTool.slug)}
              aria-label={isFavorite ? copy.favoriteRemove : copy.favoriteAdd}
              className={`inline-flex items-center justify-center h-8 w-8 rounded-lg border transition-colors shrink-0 ${
                isFavorite
                  ? 'border-jk-brand bg-jk-brand-subtle text-jk-brand'
                  : 'border-jk-subtle dark:border-jk-control text-jk-muted hover:text-jk-secondary dark:hover:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle'
              }`}
            >
              <Star className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>

            {relatedTools.length > 0 && (
              <div className="relative hidden md:block" ref={relatedRef}>
                <button
                  type="button"
                  onClick={() => setRelatedOpen((v) => !v)}
                  aria-expanded={relatedOpen}
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-jk-subtle dark:border-jk-control text-xs font-medium text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle transition-colors whitespace-nowrap shrink-0"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{copy.related}</span>
                </button>
                {relatedOpen && (
                  <div className="absolute left-0 mt-1.5 w-60 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface shadow-lg py-1.5 z-40">
                    {relatedTools.map((rt) => (
                      <button
                        key={rt.slug}
                        type="button"
                        onClick={() => {
                          setRelatedOpen(false);
                          onSelectTool(rt.slug);
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-medium text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle transition-colors truncate"
                      >
                        {rt.title[lang]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : activeCategory ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <nav aria-label={tr(lang, 'Breadcrumb', '面包屑导航')} className="hidden sm:flex items-center gap-1.5 text-sm text-jk-muted shrink-0">
              <button
                type="button"
                onClick={() => onNavigateHome()}
                className="hover:text-jk-primary dark:hover:text-jk-primary transition-colors whitespace-nowrap"
              >
                {copy.home}
              </button>
              <span aria-hidden="true">/</span>
            </nav>
            <h1 className="text-sm sm:text-base font-semibold text-jk-primary truncate">
              {activeCategory.name[lang]}
            </h1>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-jk-secondary dark:text-jk-muted min-w-0">
            <span className="font-medium text-jk-primary whitespace-nowrap">{copy.dashboard}</span>
            <span className="hidden sm:inline text-jk-muted dark:text-jk-secondary" aria-hidden="true">/</span>
            <span className="hidden sm:inline text-jk-muted truncate">{copy.brandTag}</span>
          </div>
        )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Right Zone: Offline status, Language, Open file action, Theme */}
      <div className="flex items-center gap-2.5 shrink-0">
        {!online && (
          <span
            role="status"
            aria-live="polite"
            className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-jk-brand/30 bg-jk-brand-subtle text-jk-brand text-xs font-medium whitespace-nowrap"
          >
            <WifiOff className="w-3.5 h-3.5" />
            <span>{tr(lang, 'Offline · Local ready', '已离线 · 本地可用')}</span>
          </span>
        )}
        <div
          role="group"
          aria-label={tr(lang, 'Language', '语言')}
          className="inline-flex items-center p-0.5 rounded-lg bg-jk-surface-subtle border border-jk-subtle/80 dark:border-jk-control/80"
        >
          <button
            type="button"
            onClick={() => onToggleLang('en')}
            className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              lang === 'en'
                ? 'bg-jk-surface text-jk-primary shadow-xs'
                : 'text-jk-muted hover:text-jk-secondary dark:hover:text-jk-muted'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onToggleLang('zh')}
            className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              lang === 'zh'
                ? 'bg-jk-surface text-jk-primary shadow-xs'
                : 'text-jk-muted hover:text-jk-secondary dark:hover:text-jk-muted'
            }`}
          >
            中文
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={tr(lang, 'Toggle color theme', '切换深浅主题')}
          className="inline-flex items-center justify-center h-9 w-9 sm:h-10 sm:w-10 rounded-lg border border-jk-subtle dark:border-jk-control text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle transition-colors shrink-0"
        >
          {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenFilePicker}
          className="inline-flex items-center gap-2 h-9 px-3 sm:h-10 rounded-lg border border-jk-control bg-jk-surface-subtle text-jk-primary text-xs font-medium hover:bg-jk-surface transition-colors whitespace-nowrap shrink-0"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{copy.openFile}</span>
        </button>
      </div>
    </header>
  );
}
