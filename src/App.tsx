import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, FileCheck2, Upload, X } from "lucide-react";
import {
  HomeDashboard,
  type DroppedFilePayload,
} from "./components/HomeDashboard";
import { CategoryToolsPage } from "./components/CategoryToolsPage";
import { SearchModal } from "./components/SearchModal";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import {
  getCategoryById,
  getToolBySlug,
  type Lang,
  type ToolMeta,
} from "./data/catalog";
import { tr, UI_COPY } from "./data/i18n";
import { ToolRouter } from "./tools/ToolRouter";
import {
  detectFileKind,
  formatBytes,
  getDetectedFileLabel,
  type FileDetectionResult,
} from "./utils/fileDetect";

const STORAGE_RECENT = "jellyboo_recent_v1";
const STORAGE_FAVS = "jellyboo_favorites_v1";
const STORAGE_LANG = "jellyboo_lang_v1";
const STORAGE_THEME = "jellyboo_theme_v1";
const STORAGE_SIDEBAR = "jellyboo_sidebar_collapsed_v1";

const LEGACY_STORAGE_RECENT = "jellykit_recent_v1";
const LEGACY_STORAGE_FAVS = "jellykit_favorites_v1";
const LEGACY_STORAGE_LANG = "jellykit_lang_v1";
const LEGACY_STORAGE_THEME = "jellykit_theme_v1";
const LEGACY_STORAGE_SIDEBAR = "jellykit_sidebar_collapsed_v1";

function readStoredValue(key: string, legacyKey: string): string | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) return raw;

    const legacyValue = localStorage.getItem(legacyKey);
    if (legacyValue !== null) localStorage.setItem(key, legacyValue);
    return legacyValue;
  } catch {
    return null;
  }
}

function readStoredArray(key: string, legacyKey: string): string[] {
  try {
    const raw = readStoredValue(key, legacyKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x) => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function getLocationFromPath(): {
  slug: string | null;
  categoryId: string | null;
  invalidPath: string | null;
} {
  const path = window.location.pathname.replace(/\/+$/, "");
  const categoryMatch = path.match(/^\/tools\/category\/([^/]+)$/);
  if (categoryMatch) {
    const categoryId = categoryMatch[1];
    if (getCategoryById(categoryId)) {
      return { slug: null, categoryId, invalidPath: null };
    }
    return { slug: null, categoryId: null, invalidPath: path };
  }

  if (path.startsWith("/tools/")) {
    const slug = path.slice("/tools/".length);
    if (getToolBySlug(slug)) return { slug, categoryId: null, invalidPath: null };
    return { slug: null, categoryId: null, invalidPath: path };
  }
  return { slug: null, categoryId: null, invalidPath: null };
}

function isTextKind(kind: string, ext?: string): boolean {
  return (
    ["json", "csv", "yaml", "text", "markdown", "svg"].includes(kind) ||
    ext === "svg"
  );
}

function doesToolAcceptFile(
  tool: ToolMeta,
  detection: FileDetectionResult,
  file: File,
): boolean {
  if (detection.suggestedTools.includes(tool.slug)) return true;
  if (
    ["file-info", "sha256", "zip-create", "file-size-analyzer"].includes(
      tool.slug,
    )
  ) {
    return true;
  }

  const extDot = detection.extension ? `.${detection.extension.toLowerCase()}` : "";
  const fileMime = (file.type || detection.mime || "").toLowerCase();

  if (tool.accepts && tool.accepts.length > 0) {
    for (const pattern of tool.accepts) {
      const p = pattern.toLowerCase();
      if (p === "image/*" && detection.kind === "image") return true;
      if (p === "audio/*" && detection.kind === "audio") return true;
      if (p === "video/*" && detection.kind === "video") return true;
      if (p === "application/pdf" && detection.kind === "pdf") return true;
      if (p === "application/zip" && detection.kind === "zip") return true;
      if (p === "application/json" && detection.kind === "json") return true;
      if (p === "text/csv" && detection.kind === "csv") return true;
      if (p === "text/plain" && isTextKind(detection.kind, detection.extension)) return true;
      if (p === "image/svg+xml" && detection.extension === "svg") return true;
      if (p.startsWith(".") && extDot && p === extDot) return true;
      if (fileMime && p === fileMime) return true;
    }
  }

  if (
    isTextKind(detection.kind, detection.extension) &&
    [
      "word-count",
      "sort-lines",
      "unique-lines",
      "case-converter",
      "text-cleaner",
      "markdown-preview",
      "text-diff",
      "regex-tester",
      "base64",
      "url-codec",
    ].includes(tool.slug)
  ) {
    return true;
  }

  return false;
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    return readStoredValue(STORAGE_LANG, LEGACY_STORAGE_LANG) === "zh"
      ? "zh"
      : "en";
  });

  const [dark, setDark] = useState<boolean>(() => {
    const saved = readStoredValue(STORAGE_THEME, LEGACY_STORAGE_THEME);
    if (saved === "dark") return true;
    if (saved === "light") return false;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return readStoredValue(STORAGE_SIDEBAR, LEGACY_STORAGE_SIDEBAR) === "1";
  });

  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [globalDragging, setGlobalDragging] = useState(false);

  const initialLocation = getLocationFromPath();
  const [activeToolSlug, setActiveToolSlug] = useState<string | null>(
    () => initialLocation.slug,
  );
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(
    () => initialLocation.categoryId,
  );
  const [invalidPath, setInvalidPath] = useState<string | null>(
    () => initialLocation.invalidPath,
  );
  const [routeTransitionMinHeight, setRouteTransitionMinHeight] = useState<number | null>(null);
  const [recentSlugs, setRecentSlugs] = useState<string[]>(() =>
    readStoredArray(STORAGE_RECENT, LEGACY_STORAGE_RECENT),
  );
  const [favoriteSlugs, setFavoriteSlugs] = useState<string[]>(() =>
    readStoredArray(STORAGE_FAVS, LEGACY_STORAGE_FAVS),
  );

  const [droppedPayload, setDroppedPayload] =
    useState<DroppedFilePayload | null>(null);
  const [incomingBanner, setIncomingBanner] = useState<{
    payload: DroppedFilePayload;
    mode: "loaded" | "suggest";
  } | null>(null);
  const [activeInitialFile, setActiveInitialFile] = useState<File | null>(null);
  const [activeInitialText, setActiveInitialText] = useState<
    string | undefined
  >(undefined);
  const [toolMountNonce, setToolMountNonce] = useState(0);

  const globalFileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const pendingRouteScrollRef = useRef<{ targetId: string | null; smooth: boolean } | null>(null);
  const reduceMotion = useReducedMotion();
  const copy = UI_COPY[lang];

  // Track online / offline status
  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Sync theme class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    const themeColor = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    themeColor?.setAttribute("content", dark ? "#151a16" : "#f1f2ec");
    try {
      localStorage.setItem(STORAGE_THEME, dark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  // Persist language
  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    try {
      localStorage.setItem(STORAGE_LANG, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Persist sidebar collapsed state
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SIDEBAR, sidebarCollapsed ? "1" : "0");
    } catch {
      // ignore
    }
  }, [sidebarCollapsed]);

  // Sync browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const loc = getLocationFromPath();
      setActiveToolSlug(loc.slug);
      setActiveCategoryId(loc.categoryId);
      setInvalidPath(loc.invalidPath);
      setActiveInitialFile(null);
      setActiveInitialText(undefined);
      setIncomingBanner(null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Cleanup preview object URL on unmount or payload swap
  useEffect(() => {
    const url = droppedPayload?.previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [droppedPayload]);

  // Auto-dismiss "loaded" confirmation banner
  useEffect(() => {
    if (incomingBanner?.mode !== "loaded") return;
    const id = setTimeout(() => setIncomingBanner(null), 4000);
    return () => clearTimeout(id);
  }, [incomingBanner]);

  // Global keyboard shortcuts: Ctrl+K (Search), Ctrl+O (Open file)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o") {
        e.preventDefault();
        globalFileInputRef.current?.click();
      } else if (e.key === "Escape") {
        if (mobileMenuOpen) setMobileMenuOpen(false);
        else if (incomingBanner) setIncomingBanner(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen, incomingBanner]);

  const recordRecent = useCallback((slug: string) => {
    setRecentSlugs((prev) => {
      const next = [slug, ...prev.filter((s) => s !== slug)].slice(0, 12);
      try {
        localStorage.setItem(STORAGE_RECENT, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearRecent = useCallback(() => {
    setRecentSlugs([]);
    try {
      localStorage.removeItem(STORAGE_RECENT);
    } catch {
      // ignore
    }
  }, []);

  const toggleFavorite = useCallback((slug: string) => {
    setFavoriteSlugs((prev) => {
      const next = prev.includes(slug)
        ? prev.filter((s) => s !== slug)
        : [slug, ...prev];
      try {
        localStorage.setItem(STORAGE_FAVS, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const navigateHome = useCallback((sectionId?: string) => {
    const routeChanges = Boolean(activeToolSlug || activeCategoryId);
    setRouteTransitionMinHeight(
      routeChanges && window.scrollY > 0 ? document.documentElement.scrollHeight : null,
    );
    pendingRouteScrollRef.current = routeChanges
      ? { targetId: sectionId ?? null, smooth: Boolean(sectionId) }
      : null;
    setActiveToolSlug(null);
    setActiveCategoryId(null);
    setInvalidPath(null);
    setActiveInitialFile(null);
    setActiveInitialText(undefined);
    setIncomingBanner(null);
    const targetUrl = sectionId ? `/#${sectionId}` : "/";
    if (
      window.location.pathname !== "/" ||
      window.location.hash !== (sectionId ? `#${sectionId}` : "")
    ) {
      window.history.pushState({}, "", targetUrl);
      if (sectionId) {
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      }
    }

    if (!routeChanges) {
      if (sectionId) {
        setTimeout(() => {
          document
            .getElementById(sectionId)
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 40);
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }, [activeToolSlug, activeCategoryId]);

  const navigateCategory = useCallback((categoryId: string) => {
    if (!getCategoryById(categoryId)) return;
    const routeChanges = activeToolSlug !== null || activeCategoryId !== categoryId;
    setRouteTransitionMinHeight(
      routeChanges && window.scrollY > 0 ? document.documentElement.scrollHeight : null,
    );
    pendingRouteScrollRef.current = routeChanges
      ? { targetId: null, smooth: false }
      : null;
    setActiveToolSlug(null);
    setActiveCategoryId(categoryId);
    setInvalidPath(null);
    setActiveInitialFile(null);
    setActiveInitialText(undefined);
    setIncomingBanner(null);
    const nextPath = `/tools/category/${categoryId}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, "", nextPath);
    }
    if (!routeChanges) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [activeToolSlug, activeCategoryId]);

  const selectTool = useCallback(
    async (slug: string, withDroppedFile = false, explicitPayload?: DroppedFilePayload) => {
      const tool = getToolBySlug(slug);
      if (!tool) return;
      const routeChanges = activeToolSlug !== slug;
      setRouteTransitionMinHeight(
        routeChanges && window.scrollY > 0 ? document.documentElement.scrollHeight : null,
      );

      const sourcePayload = explicitPayload ?? droppedPayload;
      let nextFile: File | null = null;
      let nextText: string | undefined = undefined;

      if (withDroppedFile && sourcePayload) {
        nextFile = sourcePayload.file;
        if (
          isTextKind(
            sourcePayload.detection.kind,
            sourcePayload.detection.extension,
          ) ||
          tool.category === "data" ||
          tool.category === "developer" ||
          tool.category === "text" ||
          tool.slug === "svg-tools"
        ) {
          try {
            nextText = await sourcePayload.file.text();
          } catch {
            nextText = undefined;
          }
        }
      }

      setInvalidPath(null);
      setActiveCategoryId(null);
      setIncomingBanner(null);
      setActiveInitialFile(nextFile);
      setActiveInitialText(nextText);
      setToolMountNonce((n) => n + 1);
      setActiveToolSlug(slug);
      recordRecent(slug);

      const nextPath = `/tools/${slug}`;
      if (window.location.pathname !== nextPath) {
        window.history.pushState({}, "", nextPath);
      }
      pendingRouteScrollRef.current = routeChanges
        ? { targetId: null, smooth: false }
        : null;
      if (!routeChanges) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [activeToolSlug, droppedPayload, recordRecent],
  );

  const handleIncomingFile = useCallback(
    async (file: File, fromActiveContext = false) => {
      let headerBytes: Uint8Array | undefined;
      try {
        headerBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      } catch {
        headerBytes = undefined;
      }
      const detection = detectFileKind(file.name, file.type, headerBytes);
      const previewUrl = file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : undefined;
      const payload: DroppedFilePayload = { file, detection, previewUrl };
      setDroppedPayload(payload);

      const currentTool = activeToolSlug ? getToolBySlug(activeToolSlug) : undefined;

      if (currentTool) {
        if (doesToolAcceptFile(currentTool, detection, file)) {
          const shouldReadText =
            isTextKind(detection.kind, detection.extension) ||
            currentTool.category === "data" ||
            currentTool.category === "developer" ||
            currentTool.category === "text" ||
            currentTool.slug === "svg-tools";
          const text = shouldReadText
            ? await file.text().catch(() => undefined)
            : undefined;
          setActiveInitialFile(file);
          setActiveInitialText(text);
          setToolMountNonce((n) => n + 1);
          setIncomingBanner({ payload, mode: "loaded" });
          return;
        }

        if (fromActiveContext) {
          // Non-destructive routing: stay on the current tool and offer matching tools
          setIncomingBanner({ payload, mode: "suggest" });
          return;
        }
      }
    },
    [activeToolSlug],
  );

  // Global drag-and-drop & paste across the entire app
  useEffect(() => {
    const hasFiles = (dt: DataTransfer | null) =>
      Boolean(dt?.types && Array.from(dt.types).includes("Files"));

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setGlobalDragging(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setGlobalDragging(false);
      }
    };

    const onDropCapture = () => {
      dragDepthRef.current = 0;
      setGlobalDragging(false);
    };

    const onDropBubble = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (file) {
        void handleIncomingFile(file, Boolean(activeToolSlug));
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === "file") {
          const f = item.getAsFile();
          if (f) {
            e.preventDefault();
            void handleIncomingFile(f, Boolean(activeToolSlug));
            return;
          }
        }
      }

      const text = e.clipboardData?.getData("text/plain");
      if (text && text.trim().length > 0) {
        const trimmed = text.trim();
        const looksJson =
          (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
          (trimmed.startsWith("[") && trimmed.endsWith("]"));
        const fileName = looksJson ? "pasted.json" : "pasted.txt";
        const mime = looksJson ? "application/json" : "text/plain";
        const file = new File([text], fileName, { type: mime });
        e.preventDefault();
        void handleIncomingFile(file, Boolean(activeToolSlug));
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDropCapture, true);
    window.addEventListener("drop", onDropBubble);
    window.addEventListener("paste", onPaste);

    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDropCapture, true);
      window.removeEventListener("drop", onDropBubble);
      window.removeEventListener("paste", onPaste);
    };
  }, [activeToolSlug, handleIncomingFile]);

  const activeTool = activeToolSlug ? getToolBySlug(activeToolSlug) : undefined;
  const activeCategory = activeCategoryId
    ? getCategoryById(activeCategoryId)
    : undefined;

  // Dynamic browser tab title
  useEffect(() => {
    if (activeTool) {
      document.title = `${activeTool.title[lang]} — Jellyboo`;
    } else if (activeCategory) {
      document.title = `${activeCategory.name[lang]} — Jellyboo`;
    } else {
      document.title =
        lang === "zh"
          ? "Jellyboo — 本地浏览器工具台，零上传"
          : "Jellyboo — Local Browser Tools, Zero Upload";
    }
  }, [activeTool, activeCategory, lang]);

  return (
    <div className="min-h-screen flex bg-jk-canvas text-jk-primary">
      <a
        href="#main-content"
        className="fixed left-3 top-3 z-[100] -translate-y-20 rounded-lg bg-jk-brand px-4 py-2 text-sm font-semibold text-jk-on-brand shadow-lg transition-transform focus:translate-y-0"
      >
        {tr(lang, "Skip to main content", "跳到主要内容")}
      </a>
      <input
        ref={globalFileInputRef}
        type="file"
        className="sr-only"
        aria-label={tr(lang, "Open local file", "打开本地文件")}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleIncomingFile(f, true);
          e.target.value = "";
        }}
      />

      {globalDragging && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 bg-jk-canvas/80 backdrop-blur-xs flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full rounded-2xl border-2 border-dashed border-jk-brand bg-jk-surface p-8 text-center shadow-2xl space-y-3">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-jk-brand-subtle text-jk-brand mx-auto">
              <Upload className="w-6 h-6" />
            </span>
            <p className="font-display text-xl font-bold text-jk-primary">
              {tr(lang, "Drop file anywhere", "拖放文件到任意位置")}
            </p>
            <p className="text-sm text-jk-secondary dark:text-jk-muted">
              {activeTool
                ? tr(
                    lang,
                    `Loads directly into ${activeTool.title.en} or suggests matching tools.`,
                    `将直接加载到「${activeTool.title.zh}」，或为您推荐匹配工具。`,
                  )
                : tr(
                    lang,
                    "Automatically detects format locally with zero uploads.",
                    "将在本地自动识别格式，绝不上传。",
                  )}
            </p>
          </div>
        </div>
      )}

      <Sidebar
        lang={lang}
        dark={dark}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        activeToolSlug={activeToolSlug}
        activeCategoryId={activeCategoryId}
        recentCount={recentSlugs.length}
        favoritesCount={favoriteSlugs.length}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onToggleTheme={() => setDark((d) => !d)}
        onOpenSearch={() => setSearchOpen(true)}
        onNavigateHome={navigateHome}
        onNavigateCategory={navigateCategory}
        onSelectTool={(slug) => selectTool(slug)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          lang={lang}
          dark={dark}
          online={online}
          activeToolSlug={activeToolSlug}
          activeCategoryId={activeCategoryId}
          isFavorite={
            activeToolSlug ? favoriteSlugs.includes(activeToolSlug) : false
          }
          onToggleLang={setLang}
          onToggleTheme={() => setDark((d) => !d)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenFilePicker={() => globalFileInputRef.current?.click()}
          onToggleFavorite={toggleFavorite}
          onNavigateHome={navigateHome}
          onNavigateCategory={navigateCategory}
          onSelectTool={(slug) => selectTool(slug)}
        />

        {invalidPath && !activeTool && !activeCategory && (
          <div className="no-print max-w-[1240px] w-full mx-auto px-4 sm:px-8 pt-4">
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-xl border border-jk-warning/40 bg-jk-warning-subtle px-4 py-2.5 text-xs text-jk-primary"
            >
              <span>
                {lang === "zh"
                  ? `未找到页面 “${invalidPath}”，已为您显示工作台首页。`
                  : `Page "${invalidPath}" was not found. Showing the workspace home.`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setInvalidPath(null);
                  if (window.location.pathname !== "/") {
                    window.history.replaceState({}, "", "/");
                  }
                }}
                aria-label={tr(lang, "Dismiss notice", "关闭提示")}
                className="p-1 rounded hover:bg-jk-surface/60"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {incomingBanner && (
          <div className="no-print max-w-[1380px] w-full mx-auto px-4 sm:px-6 pt-4">
            <div
              role="status"
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-jk-brand/40 bg-jk-surface px-4 py-3 shadow-sm"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-jk-brand-subtle text-jk-brand shrink-0">
                  <FileCheck2 className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-jk-primary truncate">
                    {incomingBanner.mode === "loaded"
                      ? lang === "zh"
                        ? `已加载「${incomingBanner.payload.file.name}」`
                        : `Loaded "${incomingBanner.payload.file.name}"`
                      : lang === "zh"
                        ? `已识别${getDetectedFileLabel(incomingBanner.payload.detection, lang)}：${incomingBanner.payload.file.name}`
                        : `Detected ${getDetectedFileLabel(incomingBanner.payload.detection, lang)}: ${incomingBanner.payload.file.name}`}
                  </p>
                  <p className="text-[11px] font-mono text-jk-muted">
                    {formatBytes(incomingBanner.payload.file.size)} ·{" "}
                    {incomingBanner.mode === "loaded"
                      ? tr(lang, "Ready in current tool", "已在当前工具中就绪")
                      : tr(
                          lang,
                          "Current tool doesn't accept this format — open in:",
                          "当前工具不支持此格式，可改用以下工具打开：",
                        )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {incomingBanner.mode === "suggest" &&
                  incomingBanner.payload.detection.suggestedTools
                    .slice(0, 4)
                    .map((slug) => {
                      const t = getToolBySlug(slug);
                      if (!t) return null;
                      return (
                        <button
                          key={slug}
                          type="button"
                          onClick={() =>
                            void selectTool(slug, true, incomingBanner.payload)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle hover:border-jk-brand hover:bg-jk-brand-subtle text-xs font-semibold text-jk-primary transition-colors"
                        >
                          <span>{t.title[lang]}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-jk-brand" />
                        </button>
                      );
                    })}
                <button
                  type="button"
                  onClick={() => setIncomingBanner(null)}
                  aria-label={copy.clearFile}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-jk-muted hover:bg-jk-surface-subtle hover:text-jk-primary"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        <main id="main-content" className="flex-1 min-w-0" tabIndex={-1}>
          <AnimatePresence
            mode="wait"
            initial={false}
            onExitComplete={() => {
              const pendingScroll = pendingRouteScrollRef.current;
              if (!pendingScroll) return;
              pendingRouteScrollRef.current = null;
              requestAnimationFrame(() => {
                if (pendingScroll.targetId) {
                  document.getElementById(pendingScroll.targetId)?.scrollIntoView({
                    behavior: pendingScroll.smooth && !reduceMotion ? "smooth" : "auto",
                    block: "start",
                  });
                } else {
                  window.scrollTo(0, 0);
                }
                setRouteTransitionMinHeight(null);
              });
            }}
          >
            <motion.div
              key={activeTool?.slug ?? (activeCategory ? `category-${activeCategory.id}` : "home")}
              initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduceMotion ? 0 : -6 }}
              transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
              style={{
                minHeight: routeTransitionMinHeight
                  ? `${routeTransitionMinHeight}px`
                  : undefined,
              }}
              className="min-h-full"
            >
              {activeTool ? (
                <ToolRouter
                  key={`${activeTool.slug}-${toolMountNonce}`}
                  tool={activeTool}
                  lang={lang}
                  initialFile={activeInitialFile}
                  initialText={activeInitialText}
                />
              ) : activeCategory ? (
                <CategoryToolsPage
                  categoryId={activeCategory.id}
                  lang={lang}
                  favoriteSlugs={favoriteSlugs}
                  onNavigateHome={() => navigateHome()}
                  onSelectTool={(slug) => void selectTool(slug)}
                  onToggleFavorite={toggleFavorite}
                />
              ) : (
                <HomeDashboard
                  lang={lang}
                  recentSlugs={recentSlugs}
                  favoriteSlugs={favoriteSlugs}
                  droppedPayload={droppedPayload}
                  onDroppedPayload={(f) => void handleIncomingFile(f, false)}
                  onClearDroppedPayload={() => setDroppedPayload(null)}
                  onOpenSearch={() => setSearchOpen(true)}
                  onSelectCategory={navigateCategory}
                  onSelectTool={selectTool}
                  onToggleFavorite={toggleFavorite}
                  onClearRecent={clearRecent}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <SearchModal
        open={searchOpen}
        lang={lang}
        onClose={() => setSearchOpen(false)}
        onSelectTool={(slug) => void selectTool(slug)}
      />
    </div>
  );
}
