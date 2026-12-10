import { useCallback, useEffect, useRef, useState } from "react";
import {
  HomeDashboard,
  type DroppedFilePayload,
} from "./components/HomeDashboard";
import { SearchModal } from "./components/SearchModal";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { getToolBySlug, type Lang } from "./data/catalog";
import { ToolRouter } from "./tools/ToolRouter";
import { detectFileKind } from "./utils/fileDetect";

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

function getSlugFromLocation(): string | null {
  const path = window.location.pathname.replace(/\/+$/, "");
  if (path.startsWith("/tools/")) {
    const slug = path.slice("/tools/".length);
    return getToolBySlug(slug) ? slug : null;
  }
  return null;
}

function isTextKind(kind: string, ext?: string): boolean {
  return (
    ["json", "csv", "yaml", "text", "markdown", "svg"].includes(kind) ||
    ext === "svg"
  );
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

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [activeToolSlug, setActiveToolSlug] = useState<string | null>(() =>
    getSlugFromLocation(),
  );
  const [recentSlugs, setRecentSlugs] = useState<string[]>(() =>
    readStoredArray(STORAGE_RECENT, LEGACY_STORAGE_RECENT),
  );
  const [favoriteSlugs, setFavoriteSlugs] = useState<string[]>(() =>
    readStoredArray(STORAGE_FAVS, LEGACY_STORAGE_FAVS),
  );

  const [droppedPayload, setDroppedPayload] =
    useState<DroppedFilePayload | null>(null);
  const [activeInitialFile, setActiveInitialFile] = useState<File | null>(null);
  const [activeInitialText, setActiveInitialText] = useState<
    string | undefined
  >(undefined);
  const [toolMountNonce, setToolMountNonce] = useState(0);

  const globalFileInputRef = useRef<HTMLInputElement>(null);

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
      const slug = getSlugFromLocation();
      setActiveToolSlug(slug);
      setActiveInitialFile(null);
      setActiveInitialText(undefined);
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

  // Global keyboard shortcuts: Ctrl+K (Search), Ctrl+O (Open file)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o") {
        e.preventDefault();
        globalFileInputRef.current?.click();
      } else if (e.key === "Escape" && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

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
    setActiveToolSlug(null);
    setActiveInitialFile(null);
    setActiveInitialText(undefined);
    const targetUrl = sectionId ? `/#${sectionId}` : "/";
    if (
      window.location.pathname !== "/" ||
      window.location.hash !== (sectionId ? `#${sectionId}` : "")
    ) {
      window.history.pushState({}, "", targetUrl);
    }
    if (sectionId) {
      setTimeout(() => {
        document
          .getElementById(sectionId)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const selectTool = useCallback(
    async (slug: string, withDroppedFile = false) => {
      const tool = getToolBySlug(slug);
      if (!tool) return;

      let nextFile: File | null = null;
      let nextText: string | undefined = undefined;

      if (withDroppedFile && droppedPayload) {
        nextFile = droppedPayload.file;
        if (
          isTextKind(
            droppedPayload.detection.kind,
            droppedPayload.detection.extension,
          ) ||
          tool.category === "data" ||
          tool.category === "developer" ||
          tool.category === "text" ||
          tool.slug === "svg-tools"
        ) {
          try {
            nextText = await droppedPayload.file.text();
          } catch {
            nextText = undefined;
          }
        }
      }

      setActiveInitialFile(nextFile);
      setActiveInitialText(nextText);
      setToolMountNonce((n) => n + 1);
      setActiveToolSlug(slug);
      recordRecent(slug);

      const nextPath = `/tools/${slug}`;
      if (window.location.pathname !== nextPath) {
        window.history.pushState({}, "", nextPath);
      }
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    },
    [droppedPayload, recordRecent],
  );

  const handleIncomingFile = useCallback(
    async (file: File, fromGlobalPicker = false) => {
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

      if (
        fromGlobalPicker &&
        activeToolSlug &&
        detection.suggestedTools.includes(activeToolSlug)
      ) {
        const text = isTextKind(detection.kind, detection.extension)
          ? await file.text().catch(() => undefined)
          : undefined;
        setActiveInitialFile(file);
        setActiveInitialText(text);
        setToolMountNonce((n) => n + 1);
        return;
      }

      if (fromGlobalPicker && activeToolSlug) {
        navigateHome();
      }
    },
    [activeToolSlug, navigateHome],
  );

  const activeTool = activeToolSlug ? getToolBySlug(activeToolSlug) : undefined;

  return (
    <div className="min-h-screen flex bg-jk-canvas text-jk-primary">
      <a
        href="#main-content"
        className="fixed left-3 top-3 z-[100] -translate-y-20 rounded-lg bg-jk-brand px-4 py-2 text-sm font-semibold text-jk-on-brand shadow-lg transition-transform focus:translate-y-0"
      >
        Skip to main content
      </a>
      <input
        ref={globalFileInputRef}
        type="file"
        className="sr-only"
        aria-label="Open local file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleIncomingFile(f, true);
          e.target.value = "";
        }}
      />

      <Sidebar
        lang={lang}
        dark={dark}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        activeToolSlug={activeToolSlug}
        recentCount={recentSlugs.length}
        favoritesCount={favoriteSlugs.length}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onToggleTheme={() => setDark((d) => !d)}
        onOpenSearch={() => setSearchOpen(true)}
        onNavigateHome={navigateHome}
        onSelectTool={(slug) => selectTool(slug)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          lang={lang}
          dark={dark}
          activeToolSlug={activeToolSlug}
          isFavorite={
            activeToolSlug ? favoriteSlugs.includes(activeToolSlug) : false
          }
          onToggleLang={setLang}
          onToggleTheme={() => setDark((d) => !d)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenFilePicker={() => globalFileInputRef.current?.click()}
          onToggleFavorite={toggleFavorite}
          onNavigateHome={navigateHome}
          onSelectTool={(slug) => selectTool(slug)}
        />

        <main id="main-content" className="flex-1 min-w-0" tabIndex={-1}>
          {activeTool ? (
            <ToolRouter
              key={`${activeTool.slug}-${toolMountNonce}`}
              tool={activeTool}
              lang={lang}
              initialFile={activeInitialFile}
              initialText={activeInitialText}
            />
          ) : (
            <HomeDashboard
              lang={lang}
              recentSlugs={recentSlugs}
              favoriteSlugs={favoriteSlugs}
              droppedPayload={droppedPayload}
              onDroppedPayload={(f) => handleIncomingFile(f, false)}
              onClearDroppedPayload={() => setDroppedPayload(null)}
              onOpenSearch={() => setSearchOpen(true)}
              onSelectTool={selectTool}
              onToggleFavorite={toggleFavorite}
              onClearRecent={clearRecent}
            />
          )}
        </main>
      </div>

      <SearchModal
        open={searchOpen}
        lang={lang}
        onClose={() => setSearchOpen(false)}
        onSelectTool={(slug) => selectTool(slug)}
      />
    </div>
  );
}
