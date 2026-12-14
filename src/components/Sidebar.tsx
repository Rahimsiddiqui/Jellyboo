import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Home,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Shield,
  Star,
  Sun,
  X,
} from "lucide-react";
import { CATEGORIES, getToolsByCategory, type Lang } from "../data/catalog";
import { UI_COPY, tr } from "../data/i18n";
import { CategoryIcon } from "./CategoryIcon";

interface SidebarProps {
  lang: Lang;
  dark: boolean;
  collapsed: boolean;
  mobileOpen: boolean;
  activeToolSlug: string | null;
  activeCategoryId: string | null;
  recentCount: number;
  favoritesCount: number;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onNavigateHome: (sectionId?: string) => void;
  onNavigateCategory: (categoryId: string) => void;
  onSelectTool: (slug: string) => void;
}

export function Sidebar({
  lang,
  dark,
  collapsed,
  mobileOpen,
  activeToolSlug,
  activeCategoryId,
  recentCount,
  favoritesCount,
  onToggleCollapse,
  onCloseMobile,
  onToggleTheme,
  onOpenSearch,
  onNavigateHome,
  onNavigateCategory,
  onSelectTool,
}: SidebarProps) {
  const copy = UI_COPY[lang];
  const reduceMotion = useReducedMotion();
  const drawerRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerTriggerRef = useRef<HTMLElement | null>(null);
  const closeMobileRef = useRef(onCloseMobile);

  useEffect(() => {
    closeMobileRef.current = onCloseMobile;
  }, [onCloseMobile]);

  useEffect(() => {
    if (!mobileOpen) return;
    drawerTriggerRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setTimeout(() => closeButtonRef.current?.focus(), 20);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMobileRef.current();
        return;
      }
      if (event.key !== "Tab" || !drawerRef.current) return;
      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute("hidden"));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      drawerTriggerRef.current?.focus();
    };
  }, [mobileOpen]);

  const [expandedCat, setExpandedCat] = useState<string | null>(() => {
    if (!activeToolSlug) return null;
    const match = CATEGORIES.find((c) =>
      getToolsByCategory(c.id).some((t) => t.slug === activeToolSlug),
    );
    return match?.id ?? null;
  });

  useEffect(() => {
    if (!activeToolSlug) return;
    const match = CATEGORIES.find((c) =>
      getToolsByCategory(c.id).some((t) => t.slug === activeToolSlug),
    );
    if (match) setExpandedCat(match.id);
  }, [activeToolSlug]);

  const handleNavClick = (fn: () => void) => {
    fn();
    onCloseMobile();
  };

  const content = (
    <div className="flex h-full flex-col bg-jk-surface border-r border-jk-subtle select-none">
      {/* Brand + Collapse */}
      <div
        className={`flex h-14 items-center justify-between ${
          collapsed ? 'lg:justify-center' : ''
        } px-3.5 border-b border-jk-subtle/80 shrink-0`}
      >
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick(() => onNavigateHome());
          }}
          className={`flex items-center gap-2.5 text-jk-primary font-display font-bold text-lg tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jk-focus rounded-md px-1 ${
            collapsed ? 'lg:hidden' : ''
          }`}
          aria-label={tr(lang, "Jellyboo home", "Jellyboo 首页")}
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-jk-accent text-jk-on-accent shadow-xs shrink-0">
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <rect x="3" y="3" width="8" height="8" rx="2" />
              <rect x="13" y="3" width="8" height="8" rx="2" />
              <rect x="3" y="13" width="8" height="8" rx="2" />
              <path d="M13 17h8M17 13v8" strokeLinecap="round" />
            </svg>
          </span>
          {!collapsed && <span>{copy.brand}</span>}
        </a>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:inline-flex items-center justify-center h-8 w-8 rounded-md text-jk-muted hover:text-jk-primary hover:bg-jk-surface-subtle dark:text-jk-muted dark:hover:text-jk-primary dark:hover:bg-jk-surface-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jk-focus"
          aria-label={collapsed ? tr(lang, "Expand sidebar", "展开侧边栏") : tr(lang, "Collapse sidebar", "收起侧边栏")}
          aria-expanded={!collapsed}
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>

        <button
          ref={closeButtonRef}
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden inline-flex items-center justify-center h-11 w-11 rounded-md text-jk-muted hover:text-jk-primary dark:text-jk-muted dark:hover:text-jk-primary"
          aria-label={tr(lang, "Close navigation", "关闭导航")}
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Search Trigger */}
      <div className="p-3 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick(onOpenSearch)}
          className={`w-full flex items-center ${collapsed ? "justify-center px-2" : "justify-between px-3"} h-9 rounded-lg border border-jk-subtle dark:border-jk-control/80 bg-jk-surface-subtle dark:bg-jk-surface-subtle/60 text-sm text-jk-muted hover:border-jk-strong dark:hover:border-jk-control hover:text-jk-secondary dark:hover:text-jk-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jk-focus`}
          aria-label={copy.searchPlaceholder}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search className="w-4 h-4 shrink-0" />
            {!collapsed && (
              <span className="truncate">{copy.searchPlaceholder}</span>
            )}
          </span>
          {!collapsed && (
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-mono text-jk-muted bg-jk-surface border border-jk-subtle dark:border-jk-control rounded">
              Ctrl+K
            </kbd>
          )}
        </button>
      </div>

      {/* Primary Links & Categories */}
      <nav
        aria-label={tr(lang, "Tool categories", "工具分类")}
        className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-5"
      >
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => handleNavClick(() => onNavigateHome())}
            className={`w-full flex items-center ${collapsed ? "justify-center" : "justify-between"} px-2.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              !activeToolSlug
                ? "bg-jk-brand-subtle text-jk-brand shadow-xs"
                : "text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle/70"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Home className="w-4 h-4 shrink-0" />
              {!collapsed && <span>{copy.home}</span>}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick(() => onNavigateHome("workspace"))}
            className={`w-full flex items-center ${collapsed ? "justify-center" : "justify-between"} px-2.5 py-2 rounded-lg text-sm font-medium text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle/70 transition-colors whitespace-nowrap`}
          >
            <span className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 shrink-0 text-jk-muted" />
              {!collapsed && <span>{copy.recent}</span>}
            </span>
            {!collapsed && recentCount > 0 && (
              <span className="text-xs font-mono tabular-nums text-jk-muted">
                {recentCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick(() => onNavigateHome("favorites"))}
            className={`w-full flex items-center ${collapsed ? "justify-center" : "justify-between"} px-2.5 py-2 rounded-lg text-sm font-medium text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle/70 transition-colors whitespace-nowrap`}
          >
            <span className="flex items-center gap-2.5">
              <Star className="w-4 h-4 shrink-0 text-jk-muted" />
              {!collapsed && <span>{copy.favorites}</span>}
            </span>
            {!collapsed && favoritesCount > 0 && (
              <span className="text-xs font-mono tabular-nums text-jk-muted">
                {favoritesCount}
              </span>
            )}
          </button>
        </div>

        <div>
          {!collapsed && (
            <p className="px-2.5 mb-1.5 text-xs font-medium text-jk-muted">
              {copy.toolsHeading}
            </p>
          )}
          <ul className="space-y-0.5">
            {CATEGORIES.map((cat) => {
              const catTools = getToolsByCategory(cat.id);
              const isExpanded = expandedCat === cat.id && !collapsed;
              const hasActiveTool = catTools.some(
                (t) => t.slug === activeToolSlug,
              );
              const isActiveCategory = activeCategoryId === cat.id;

              return (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (collapsed) {
                        handleNavClick(() => onNavigateCategory(cat.id));
                      } else {
                        setExpandedCat(isExpanded ? null : cat.id);
                      }
                    }}
                    title={collapsed ? cat.name[lang] : undefined}
                    aria-expanded={!collapsed ? isExpanded : undefined}
                    className={`w-full flex items-center ${collapsed ? "justify-center" : "justify-between"} px-2.5 py-2 rounded-lg text-sm transition-colors whitespace-nowrap ${
                      hasActiveTool || isActiveCategory
                        ? "bg-jk-brand-subtle text-jk-brand dark:bg-jk-brand-subtle dark:text-jk-brand font-medium"
                        : "text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle/70"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <CategoryIcon
                        category={cat.id}
                        className="w-4 h-4 shrink-0 opacity-80"
                      />
                      {!collapsed && (
                        <span className="truncate">{cat.name[lang]}</span>
                      )}
                    </span>
                    {!collapsed && (
                      <span className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs font-mono tabular-nums text-jk-muted">
                          {catTools.length}
                        </span>
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5 text-jk-muted" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-jk-muted" />
                        )}
                      </span>
                    )}
                  </button>

                  <motion.ul
                    initial={false}
                    animate={{
                      height: isExpanded ? "auto" : 0,
                      marginTop: isExpanded ? 2 : 0,
                      opacity: isExpanded ? 1 : 0,
                    }}
                    transition={{
                      duration: reduceMotion ? 0 : 0.2,
                      ease: "easeOut",
                    }}
                    aria-hidden={!isExpanded}
                    inert={!isExpanded}
                    className="ml-4 overflow-hidden border-l border-jk-subtle pl-3 space-y-0.5 dark:border-jk-subtle"
                  >
                    {catTools.map((tool) => {
                      const isActive = tool.slug === activeToolSlug;
                      return (
                        <li key={tool.slug}>
                          <button
                            type="button"
                            onClick={() =>
                              handleNavClick(() => onSelectTool(tool.slug))
                            }
                            aria-current={isActive ? "page" : undefined}
                            className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors truncate ${
                              isActive
                                ? "bg-jk-brand-subtle text-jk-brand font-medium"
                                : "text-jk-secondary dark:text-jk-muted hover:text-jk-primary dark:hover:text-jk-primary hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle/60"
                            }`}
                          >
                            {tool.title[lang]}
                          </button>
                        </li>
                      );
                    })}
                  </motion.ul>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {/* Footer Actions */}
      <div className="p-2.5 border-t border-jk-subtle/80 space-y-0.5 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick(() => onNavigateHome("privacy"))}
          className={`w-full flex items-center ${collapsed ? "justify-center" : "gap-2.5"} px-2.5 py-2 rounded-lg text-sm text-jk-secondary dark:text-jk-muted hover:text-jk-primary dark:hover:text-jk-primary hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle/70 transition-colors whitespace-nowrap`}
        >
          <Shield className="w-4 h-4 shrink-0" />
          {!collapsed && <span>{copy.privacy}</span>}
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          className={`w-full flex items-center ${collapsed ? "justify-center" : "gap-2.5"} px-2.5 py-2 rounded-lg text-sm text-jk-secondary dark:text-jk-muted hover:text-jk-primary dark:hover:text-jk-primary hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle/70 transition-colors whitespace-nowrap`}
        >
          {dark ? (
            <Sun className="w-4 h-4 shrink-0" />
          ) : (
            <Moon className="w-4 h-4 shrink-0" />
          )}
          {!collapsed && <span>{copy.switchTheme}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside
        aria-label={tr(lang, "Main navigation", "主导航")}
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out ${
          collapsed ? "w-[68px]" : "w-[260px]"
        } sticky top-0 h-screen`}
      >
        {content}
      </aside>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div
            key="mobile-drawer"
            className="fixed inset-0 z-50 lg:hidden flex"
          >
            <motion.div
              className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.aside
              ref={drawerRef}
              className="relative h-full z-10 shrink-0 overflow-hidden shadow-xl max-w-[85vw]"
              initial={{ width: 0 }}
              animate={{ width: 288 }}
              exit={{ width: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              role="dialog"
              aria-modal="true"
              aria-label={tr(lang, "Mobile navigation", "移动端导航")}
            >
              <div className="absolute inset-y-0 left-0 h-full w-72 max-w-[85vw]">
                {content}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
