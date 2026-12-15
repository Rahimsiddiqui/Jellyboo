import { useEffect, useRef, useState } from "react";
import {
  getDocument,
  type PDFDocumentLoadingTask,
  type RenderTask,
} from "pdfjs-dist";
import { FileText } from "lucide-react";
import type { Lang } from "../../data/catalog";
import { tr } from "../../data/i18n";
import "./configurePdfJsWorker";

export function PdfFirstPageThumbnail({
  file,
  lang,
}: {
  file: File;
  lang: Lang;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );

  useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;
    let renderTask: RenderTask | null = null;

    const renderFirstPage = async () => {
      setStatus("loading");
      try {
        const data = new Uint8Array(await file.arrayBuffer());
        if (cancelled) return;
        loadingTask = getDocument({ data });
        const document = await loadingTask.promise;
        if (cancelled) return;
        const page = await document.getPage(1);
        if (cancelled || !canvasRef.current) return;
        const initialViewport = page.getViewport({ scale: 1 });
        const scale = Math.min(
          64 / initialViewport.width,
          80 / initialViewport.height,
        );
        const viewport = page.getViewport({ scale });
        const outputScale = window.devicePixelRatio || 1;
        const canvas = canvasRef.current;
        canvas.width = Math.ceil(viewport.width * outputScale);
        canvas.height = Math.ceil(viewport.height * outputScale);
        canvas.style.width = `${Math.ceil(viewport.width)}px`;
        canvas.style.height = `${Math.ceil(viewport.height)}px`;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas rendering is unavailable.");
        renderTask = page.render({
          canvas,
          canvasContext: context,
          viewport,
          transform: [outputScale, 0, 0, outputScale, 0, 0],
        });
        await renderTask.promise;
        if (!cancelled) setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    };

    void renderFirstPage();
    return () => {
      cancelled = true;
      renderTask?.cancel();
      if (loadingTask) void loadingTask.destroy();
    };
  }, [file]);

  return (
    <div
      className="relative flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-jk-subtle bg-white shadow-xs dark:border-jk-control dark:bg-jk-surface-subtle"
      role="img"
      aria-label={
        lang === "zh"
          ? `${file.name} 首页预览${status === "error" ? "不可用" : ""}`
          : `First-page preview of ${file.name}${status === "error" ? " unavailable" : ""}`
      }
      title={
        status === "error"
          ? tr(lang, "First-page preview unavailable", "首页预览不可用")
          : tr(lang, "First-page preview", "首页预览")
      }
    >
      <canvas
        ref={canvasRef}
        className={
          status === "ready" ? "block max-h-full max-w-full" : "hidden"
        }
      />
      {status === "loading" && (
        <div className="h-full w-full animate-pulse bg-jk-surface-subtle" />
      )}
      {status === "error" && <FileText className="h-7 w-7 text-jk-muted" />}
      <span className="absolute left-1 top-1 rounded bg-black/70 px-1 text-[9px] font-medium text-white">
        1
      </span>
    </div>
  );
}
