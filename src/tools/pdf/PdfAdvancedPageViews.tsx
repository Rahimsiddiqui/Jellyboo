import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { getDocument, type PDFDocumentLoadingTask, type RenderTask } from 'pdfjs-dist';
import { FileText } from 'lucide-react';
import type { Lang } from '../../data/catalog';
import { tr } from '../../data/i18n';
import type { PdfAnnotation } from '../../utils/pdfAdvanced';
import './configurePdfJsWorker';

function localize(lang: Lang, en: string, zh: string): string {
  return tr(lang, en, zh);
}
export function PageThumbnail({ file, pageIndex }: { file: File; pageIndex: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const elementRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const target = elementRef.current;
    if (!target || !("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !canvasRef.current) return;
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;
    let renderTask: RenderTask | null = null;
    const render = async () => {
      try {
        loadingTask = getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
        });
        const document = await loadingTask.promise;
        const page = await document.getPage(pageIndex + 1);
        if (cancelled || !canvasRef.current) return;
        const initial = page.getViewport({ scale: 1 });
        const scale = Math.min(0.28, 82 / initial.width, 100 / initial.height);
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.ceil(viewport.width * ratio);
        canvas.height = Math.ceil(viewport.height * ratio);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas is unavailable.");
        renderTask = page.render({
          canvas,
          canvasContext: context,
          viewport,
          transform: [ratio, 0, 0, ratio, 0, 0],
        });
        await renderTask.promise;
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        if (loadingTask) void loadingTask.destroy();
      }
    };
    void render();
    return () => {
      cancelled = true;
      renderTask?.cancel();
      if (loadingTask) void loadingTask.destroy();
    };
  }, [file, pageIndex, visible]);

  return (
    <div
      ref={elementRef}
      className="flex h-[108px] w-[90px] items-center justify-center rounded-md border border-jk-subtle bg-white p-1 dark:border-jk-control"
    >
      {failed ? (
        <FileText className="h-6 w-6 text-jk-muted" />
      ) : (
        <canvas ref={canvasRef} className="max-h-full max-w-full" />
      )}
    </div>
  );
}

export function AnnotationCanvas({
  file,
  pageIndex,
  annotations,
  mode,
  color,
  note,
  onAdd,
}: {
  file: File;
  pageIndex: number;
  annotations: PdfAnnotation[];
  mode: "highlight" | "note" | "draw" | "signature";
  color: string;
  note: string;
  onAdd: (annotation: PdfAnnotation) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [draft, setDraft] = useState<Array<{ x: number; y: number }> | null>(
    null,
  );
  const startRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;
    let renderTask: RenderTask | null = null;
    const renderPage = async () => {
      try {
        loadingTask = getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
        });
        const document = await loadingTask.promise;
        const page = await document.getPage(pageIndex + 1);
        if (cancelled || !canvasRef.current) return;
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.min(1, 620 / baseViewport.width);
        const viewport = page.getViewport({ scale });
        const ratio = window.devicePixelRatio || 1;
        const canvas = canvasRef.current;
        canvas.width = Math.ceil(viewport.width * ratio);
        canvas.height = Math.ceil(viewport.height * ratio);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas is unavailable.");
        setViewportSize({ width: viewport.width, height: viewport.height });
        renderTask = page.render({
          canvas,
          canvasContext: context,
          viewport,
          transform: [ratio, 0, 0, ratio, 0, 0],
        });
        await renderTask.promise;
      } catch {
        if (!cancelled) setViewportSize({ width: 0, height: 0 });
      } finally {
        if (loadingTask) void loadingTask.destroy();
      }
    };
    void renderPage();
    return () => {
      cancelled = true;
      renderTask?.cancel();
      if (loadingTask) void loadingTask.destroy();
    };
  }, [file, pageIndex]);

  const getPoint = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    };
  };
  const begin = (event: PointerEvent<SVGSVGElement>) => {
    if (viewportSize.width === 0) return;
    const point = getPoint(event);
    if (mode === "note") {
      if (note.trim())
        onAdd({
          page: pageIndex,
          kind: "note",
          x: point.x,
          y: point.y,
          width: 0,
          height: 0,
          text: note.trim(),
          color,
        });
      return;
    }
    startRef.current = point;
    setDraft([point]);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (!startRef.current) return;
    const point = getPoint(event);
    setDraft((current) => current && [...current, point]);
  };
  const end = () => {
    if (!startRef.current || !draft?.length) return;
    const start = startRef.current;
    const last = draft[draft.length - 1];
    if (mode === "highlight") {
      onAdd({
        page: pageIndex,
        kind: "highlight",
        x: Math.min(start.x, last.x),
        y: Math.min(start.y, last.y),
        width: Math.abs(last.x - start.x),
        height: Math.abs(last.y - start.y),
        color,
      });
    } else {
      onAdd({
        page: pageIndex,
        kind: "path",
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        points: draft,
        text: mode === "signature" ? "signature" : undefined,
        color,
      });
    }
    startRef.current = null;
    setDraft(null);
  };

  const drawPath = (points: Array<{ x: number; y: number }>) =>
    points
      .map(
        (point) =>
          `${point.x * viewportSize.width},${point.y * viewportSize.height}`,
      )
      .join(" ");

  return (
    <div className="max-w-full overflow-auto rounded-lg border border-jk-subtle bg-jk-surface-subtle p-2">
      <div className="relative mx-auto w-fit max-w-full">
        <canvas ref={canvasRef} className="block max-w-full" />
        {viewportSize.width > 0 && (
          <svg
            ref={svgRef}
            viewBox={`0 0 ${viewportSize.width} ${viewportSize.height}`}
            className="absolute inset-0 h-full w-full touch-none"
            style={{ cursor: mode === "note" ? "text" : "crosshair" }}
            onPointerDown={begin}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
            aria-label="PDF annotation canvas"
          >
            {annotations
              .filter((item) => item.page === pageIndex)
              .map((item, index) => {
                if (item.kind === "highlight") {
                  return (
                    <rect
                      key={index}
                      x={item.x * viewportSize.width}
                      y={item.y * viewportSize.height}
                      width={item.width * viewportSize.width}
                      height={item.height * viewportSize.height}
                      fill={item.color}
                      fillOpacity="0.34"
                    />
                  );
                }
                if (item.kind === "note") {
                  return (
                    <g key={index}>
                      <rect
                        x={item.x * viewportSize.width}
                        y={item.y * viewportSize.height - 18}
                        width={Math.min(220, viewportSize.width * (1 - item.x))}
                        height="24"
                        rx="3"
                        fill="#fff6bf"
                        stroke="#d3bd5a"
                      />
                      <text
                        x={item.x * viewportSize.width + 5}
                        y={item.y * viewportSize.height - 2}
                        fill={item.color}
                        fontSize="12"
                      >
                        {item.text}
                      </text>
                    </g>
                  );
                }
                return (
                  <polyline
                    key={index}
                    points={drawPath(item.points ?? [])}
                    fill="none"
                    stroke={item.color}
                    strokeWidth={item.text === "signature" ? 3 : 2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              })}
            {draft && mode === "highlight" && draft.length > 0 && (
              <rect
                x={
                  Math.min(draft[0].x, draft[draft.length - 1].x) *
                  viewportSize.width
                }
                y={
                  Math.min(draft[0].y, draft[draft.length - 1].y) *
                  viewportSize.height
                }
                width={
                  Math.abs(draft[draft.length - 1].x - draft[0].x) *
                  viewportSize.width
                }
                height={
                  Math.abs(draft[draft.length - 1].y - draft[0].y) *
                  viewportSize.height
                }
                fill={color}
                fillOpacity="0.25"
              />
            )}
            {draft && mode !== "highlight" && (
              <polyline
                points={drawPath(draft)}
                fill="none"
                stroke={color}
                strokeWidth={mode === "signature" ? 3 : 2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
        )}
      </div>
    </div>
  );
}

export function ComparisonPreview({
  left,
  right,
  pageNumber,
  mode,
  lang,
}: {
  left: File;
  right: File;
  pageNumber: number;
  mode: "side-by-side" | "difference";
  lang: Lang;
}) {
  const [previews, setPreviews] = useState<{
    left: string;
    right: string;
    diff: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];
    const render = async () => {
      setError(null);
      setPreviews(null);
      const tasks: PDFDocumentLoadingTask[] = [];
      try {
        const docs = await Promise.all(
          [left, right].map(async (file) => {
            const task = getDocument({
              data: new Uint8Array(await file.arrayBuffer()),
            });
            tasks.push(task);
            return task.promise;
          }),
        );
        const rendered = await Promise.all(
          docs.map(async (pdfDocument) => {
            if (pageNumber > pdfDocument.numPages) return null;
            const page = await pdfDocument.getPage(pageNumber);
            const initial = page.getViewport({ scale: 1 });
            const scale = Math.min(1, 560 / initial.width);
            const viewport = page.getViewport({ scale });
            const canvas = globalThis.document.createElement("canvas");
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            const context = canvas.getContext("2d");
            if (!context) throw new Error("Canvas rendering is unavailable.");
            await page.render({ canvas, canvasContext: context, viewport })
              .promise;
            return canvas;
          }),
        );
        if (cancelled) return;
        const toUrl = async (canvas: HTMLCanvasElement | null) => {
          if (!canvas) return "";
          const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
              (result) =>
                result
                  ? resolve(result)
                  : reject(
                      new Error("Could not render the comparison preview."),
                    ),
              "image/png",
            );
          });
          const url = URL.createObjectURL(blob);
          urls.push(url);
          return url;
        };
        const leftCanvas = rendered[0];
        const rightCanvas = rendered[1];
        if (!leftCanvas || !rightCanvas) {
          setError(
            localize(
              lang,
              `Page ${pageNumber} is not present in both PDFs.`,
              `两个 PDF 中都没有第 ${pageNumber} 页。`,
            ),
          );
          return;
        }
        const width = Math.max(leftCanvas.width, rightCanvas.width);
        const height = Math.max(leftCanvas.height, rightCanvas.height);
        const a = document.createElement("canvas");
        const b = document.createElement("canvas");
        a.width = b.width = width;
        a.height = b.height = height;
        const aContext = a.getContext("2d");
        const bContext = b.getContext("2d");
        if (!aContext || !bContext)
          throw new Error("Canvas comparison is unavailable.");
        aContext.fillStyle = bContext.fillStyle = "#fff";
        aContext.fillRect(0, 0, width, height);
        bContext.fillRect(0, 0, width, height);
        aContext.drawImage(leftCanvas, 0, 0);
        bContext.drawImage(rightCanvas, 0, 0);
        const leftImage = aContext.getImageData(0, 0, width, height);
        const rightImage = bContext.getImageData(0, 0, width, height);
        const diff = document.createElement("canvas");
        diff.width = width;
        diff.height = height;
        const diffContext = diff.getContext("2d");
        if (!diffContext) throw new Error("Canvas comparison is unavailable.");
        const result = diffContext.createImageData(width, height);
        for (let i = 0; i < result.data.length; i += 4) {
          const delta = Math.max(
            Math.abs(leftImage.data[i] - rightImage.data[i]),
            Math.abs(leftImage.data[i + 1] - rightImage.data[i + 1]),
            Math.abs(leftImage.data[i + 2] - rightImage.data[i + 2]),
          );
          const different = delta > 32;
          result.data[i] = different ? 230 : 255;
          result.data[i + 1] = different ? 54 : 255;
          result.data[i + 2] = different ? 48 : 255;
          result.data[i + 3] = 255;
        }
        diffContext.putImageData(result, 0, 0);
        if (!cancelled) {
          const [leftUrl, rightUrl, diffUrl] = await Promise.all([
            toUrl(leftCanvas),
            toUrl(rightCanvas),
            toUrl(diff),
          ]);
          if (cancelled) {
            urls.forEach((url) => URL.revokeObjectURL(url));
            return;
          }
          setPreviews({ left: leftUrl, right: rightUrl, diff: diffUrl });
        }
      } catch (cause) {
        if (!cancelled)
          setError(
            cause instanceof Error
              ? cause.message
              : localize(
                  lang,
                  "Could not compare these PDFs.",
                  "无法比较这些 PDF。",
                ),
          );
      } finally {
        await Promise.all(
          tasks.map((task) => task.destroy().catch(() => undefined)),
        );
      }
    };
    void render();
    return () => {
      cancelled = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [left, right, pageNumber, lang]);

  if (error)
    return (
      <p
        role="alert"
        className="rounded-lg bg-jk-danger-subtle px-3 py-2 text-sm text-jk-danger"
      >
        {error}
      </p>
    );
  if (!previews)
    return (
      <p role="status" className="text-sm text-jk-muted">
        {localize(lang, "Rendering comparison locally…", "正在本地渲染对比…")}
      </p>
    );
  if (mode === "difference") {
    return (
      <div className="space-y-2">
        <p className="text-xs text-jk-muted">
          {localize(
            lang,
            "Red pixels indicate differences; white areas match.",
            "红色区域表示差异，白色区域表示相同。",
          )}
        </p>
        <img
          src={previews.diff}
          alt={localize(
            lang,
            `Difference view for page ${pageNumber}`,
            `第 ${pageNumber} 页差异视图`,
          )}
          className="mx-auto max-h-[600px] max-w-full border border-jk-subtle bg-white object-contain"
        />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
      {[previews.left, previews.right].map((src, index) => (
        <figure key={`${index}-${src}`} className="min-w-0 space-y-1">
          <figcaption className="truncate text-xs font-medium text-jk-secondary dark:text-jk-muted">
            {index === 0 ? left.name : right.name}
          </figcaption>
          <img
            src={src}
            alt={localize(
              lang,
              `${index === 0 ? "First" : "Second"} PDF, page ${pageNumber}`,
              `${index === 0 ? "第一个" : "第二个"} PDF，第 ${pageNumber} 页`,
            )}
            className="mx-auto max-h-[600px] max-w-full border border-jk-subtle bg-white object-contain"
          />
        </figure>
      ))}
    </div>
  );
}



