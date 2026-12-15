import { useEffect, useRef, useState, type PointerEvent } from "react";
import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentLoadingTask,
  type RenderTask,
} from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileText,
  GripVertical,
  Trash2,
} from "lucide-react";
import type { Lang } from "../data/catalog";
import { tr } from "../data/i18n";
import { createSamplePdfFile, downloadBlob } from "../utils/browserHelpers";
import { formatBytes } from "../utils/fileDetect";
import {
  applyPdfAnnotations as applyAnnotations,
  flattenPdfStructureTree,
  formatPdfPageText,
  numberPdfPages as addPageNumbers,
  reorderPdfPages as reorderPages,
  type PdfAnnotation,
  type PdfStructureEntry,
} from "../utils/pdfAdvanced";
import { CopyButton, FileDropBox, ToolFrame } from "./ToolFrame";

GlobalWorkerOptions.workerSrc = pdfjsWorker;

type PdfFeatureSlug =
  | "pdf-organizer"
  | "pdf-annotate"
  | "pdf-page-numbers"
  | "pdf-compare"
  | "pdf-to-text"
  | "pdf-inspector"
  | "pdf-attachments"
  | "pdf-structure";

interface PdfFeatureProps {
  slug: string;
  lang: Lang;
  initialFile?: File | null;
}

interface PdfInfo {
  pageCount: number;
  title: string;
  author: string;
  subject: string;
  creator: string;
  producer: string;
  created: string;
  modified: string;
  version: string;
  pages: Array<{ width: number; height: number; rotation: number }>;
}

interface PdfAttachment {
  id: string;
  filename: string;
  safeName: string;
  description: string;
  content: Uint8Array;
}

interface StructurePage {
  pageNumber: number;
  entries: PdfStructureEntry[];
}

interface StructureReport {
  pageCount: number;
  scannedPageCount: number;
  taggedPageCount: number;
  elementCount: number;
  roleCounts: Array<{ role: string; count: number }>;
  pages: StructurePage[];
  truncated: boolean;
}

function safeAttachmentName(filename: string): string {
  const safeName = filename
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .replace(/[. ]+$/g, "")
    .trim();
  return safeName && safeName !== "." && safeName !== ".."
    ? safeName
    : "attachment.bin";
}

const isPdfFeature = (slug: string): slug is PdfFeatureSlug =>
  [
    "pdf-organizer",
    "pdf-annotate",
    "pdf-page-numbers",
    "pdf-compare",
    "pdf-to-text",
    "pdf-inspector",
    "pdf-attachments",
    "pdf-structure",
  ].includes(slug);

const MAX_PDF_ATTACHMENTS = 250;
const MAX_PDF_ATTACHMENT_BYTES = 100 * 1024 * 1024;
const MAX_STRUCTURE_PAGES = 500;
const MAX_STRUCTURE_ENTRIES = 2500;

function localize(lang: Lang, en: string, zh: string): string {
  return tr(lang, en, zh);
}

function savePdfBytes(
  bytes: Uint8Array,
  name: string,
): { blob: Blob; name: string; pages: number } {
  const copy = bytes.slice();
  return {
    blob: new Blob([copy.buffer], { type: "application/pdf" }),
    name,
    pages: 0,
  };
}

function PageThumbnail({ file, pageIndex }: { file: File; pageIndex: number }) {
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

function AnnotationCanvas({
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

function ComparisonPreview({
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

function summarizePdf(bytes: Uint8Array): Promise<PdfInfo> {
  return PDFDocument.load(bytes).then((document) => {
    const pageInfo = document.getPages().map((page) => {
      const { width, height } = page.getSize();
      return { width, height, rotation: page.getRotation().angle };
    });
    const date = (value: Date | undefined) =>
      value ? value.toLocaleString() : "";
    const version =
      new TextDecoder()
        .decode(bytes.slice(0, 12))
        .match(/%PDF-(\d\.\d)/)?.[1] ?? "";
    return {
      pageCount: document.getPageCount(),
      title: document.getTitle() ?? "",
      author: document.getAuthor() ?? "",
      subject: document.getSubject() ?? "",
      creator: document.getCreator() ?? "",
      producer: document.getProducer() ?? "",
      created: date(document.getCreationDate()),
      modified: date(document.getModificationDate()),
      version,
      pages: pageInfo,
    };
  });
}

export function PdfAdvancedTools({ slug, lang, initialFile }: PdfFeatureProps) {
  const t = (en: string, zh: string) => localize(lang, en, zh);
  const [files, setFiles] = useState<File[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [order, setOrder] = useState<number[]>([]);
  const [annotations, setAnnotations] = useState<PdfAnnotation[]>([]);
  const [annotationMode, setAnnotationMode] = useState<
    "highlight" | "note" | "draw" | "signature"
  >("highlight");
  const [annotationColor, setAnnotationColor] = useState("#eab308");
  const [noteText, setNoteText] = useState("");
  const [currentPage, setCurrentPage] = useState(0);
  const [pageNumberStart, setPageNumberStart] = useState(1);
  const [pageNumberFormat, setPageNumberFormat] = useState<
    "page-of-total" | "number"
  >("page-of-total");
  const [pageNumberPosition, setPageNumberPosition] = useState<
    "bottom-center" | "bottom-right" | "top-center" | "top-right"
  >("bottom-center");
  const [pageNumberSize, setPageNumberSize] = useState(10);
  const [compareMode, setCompareMode] = useState<"side-by-side" | "difference">(
    "side-by-side",
  );
  const [extractedText, setExtractedText] = useState("");
  const [info, setInfo] = useState<PdfInfo | null>(null);
  const [attachments, setAttachments] = useState<PdfAttachment[]>([]);
  const [attachmentsInspected, setAttachmentsInspected] = useState(false);
  const [structureReport, setStructureReport] = useState<StructureReport | null>(
    null,
  );
  const [output, setOutput] = useState<{
    blob: Blob;
    name: string;
    pages: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dragIndex = useRef<number | null>(null);

  useEffect(() => {
    if (
      initialFile &&
      (initialFile.type === "application/pdf" ||
        /\.pdf$/i.test(initialFile.name))
    ) {
      setFiles(
        slug === "pdf-compare"
          ? (previous) =>
              previous.includes(initialFile)
                ? previous
                : [...previous, initialFile].slice(-2)
          : [initialFile],
      );
    }
  }, [initialFile, slug]);

  useEffect(() => {
    setPageCount(0);
    setOrder([]);
    setAnnotations([]);
    setCurrentPage(0);
    setInfo(null);
    setExtractedText("");
    setAttachments([]);
    setAttachmentsInspected(false);
    setStructureReport(null);
    setOutput(null);
    setError(null);
    if (files.length === 0) return;
    let cancelled = false;
    const inspect = async () => {
      try {
        const bytes = new Uint8Array(await files[0].arrayBuffer());
        const doc = await PDFDocument.load(bytes);
        const documentInfo =
          slug === "pdf-inspector" ? await summarizePdf(bytes) : null;
        if (!cancelled) {
          setPageCount(doc.getPageCount());
          setOrder(
            Array.from({ length: doc.getPageCount() }, (_, index) => index),
          );
          if (documentInfo) setInfo(documentInfo);
        }
      } catch (cause) {
        if (!cancelled)
          setError(
            cause instanceof Error
              ? cause.message
              : t("Could not read this PDF.", "无法读取此 PDF。"),
          );
      }
    };
    void inspect();
    return () => {
      cancelled = true;
    };
  }, [files, slug]);

  const chooseFiles = (selected: File[]) => {
    const valid = selected.filter(
      (file) => file.type === "application/pdf" || /\.pdf$/i.test(file.name),
    );
    if (!valid.length) {
      setError(t("Choose a valid PDF file.", "请选择有效的 PDF 文件。"));
      return;
    }
    if (slug === "pdf-compare") {
      if (valid.length > 2) {
        setError(
          t("Choose no more than two PDF files.", "最多选择两个 PDF 文件。"),
        );
        return;
      }
      const selectedFiles =
        valid.length === 2 ? valid : [...files, ...valid].slice(-2);
      setFiles(selectedFiles);
      setOutput(null);
      setError(null);
      return;
    }
    setFiles([valid[0]]);
    setOutput(null);
    setError(null);
  };

  const loadSample = async () => {
    const sample = await createSamplePdfFile("sample-document.pdf", 4);
    if (slug === "pdf-compare") {
      const second = await createSamplePdfFile("sample-revision.pdf", 4);
      chooseFiles([sample, second]);
    } else chooseFiles([sample]);
  };

  const reset = () => {
    setFiles([]);
    setOutput(null);
    setError(null);
    setExtractedText("");
    setInfo(null);
    setAttachments([]);
    setAttachmentsInspected(false);
    setStructureReport(null);
    setAnnotations([]);
  };

  const reorder = (from: number, to: number) => {
    setOrder((current) => {
      if (to < 0 || to >= current.length || from < 0 || from >= current.length)
        return current;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setOutput(null);
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("PDF processing failed.", "PDF 处理失败。"),
      );
    } finally {
      setBusy(false);
    }
  };

  const generate = () =>
    run(async () => {
      const file = files[0];
      if (!file) return;
      let bytes: Uint8Array;
      let name: string;
      if (slug === "pdf-organizer") {
        bytes = await reorderPages(file, order);
        name = `${file.name.replace(/\.pdf$/i, "")}-reordered.pdf`;
      } else if (slug === "pdf-page-numbers") {
        bytes = await addPageNumbers(file, {
          start: Math.max(1, pageNumberStart),
          format: pageNumberFormat,
          position: pageNumberPosition,
          size: pageNumberSize,
        });
        name = `${file.name.replace(/\.pdf$/i, "")}-numbered.pdf`;
      } else {
        if (!annotations.length)
          throw new Error(
            t(
              "Add at least one annotation before exporting.",
              "导出前请至少添加一条批注。",
            ),
          );
        bytes = await applyAnnotations(file, annotations);
        name = `${file.name.replace(/\.pdf$/i, "")}-annotated.pdf`;
      }
      const doc = await PDFDocument.load(bytes);
      setOutput({ ...savePdfBytes(bytes, name), pages: doc.getPageCount() });
    });

  const extractText = () =>
    run(async () => {
      const file = files[0];
      if (!file) return;
      const task = getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
      });
      try {
        const document = await task.promise;
        const pages: string[] = [];
        let hasSelectableText = false;
        for (
          let pageNumber = 1;
          pageNumber <= document.numPages;
          pageNumber++
        ) {
          const page = await document.getPage(pageNumber);
          const content = await page.getTextContent();
          const pageText = formatPdfPageText(
            content.items,
            t(`Page ${pageNumber}`, `第 ${pageNumber} 页`),
          );
          if (pageText.split("\n").slice(1).join("\n").trim())
            hasSelectableText = true;
          pages.push(pageText);
        }
        setExtractedText(pages.join("\n\n"));
        if (!hasSelectableText) {
          setError(
            t(
              "No selectable text was found. This may be a scanned PDF.",
              "未找到可选择的文本。该文件可能是扫描版 PDF。",
            ),
          );
        }
      } finally {
        await task.destroy();
      }
    });

  const downloadText = () => {
    if (!extractedText) return;
    downloadBlob(
      new Blob([extractedText], { type: "text/plain;charset=utf-8" }),
      `${files[0]?.name.replace(/\.pdf$/i, "") || "document"}.txt`,
    );
  };

  const inspectAttachments = () =>
    run(async () => {
      const file = files[0];
      if (!file) return;
      setAttachments([]);
      setAttachmentsInspected(false);
      const task = getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
      });
      try {
        const document = await task.promise;
        const embeddedFiles = await document.getAttachments();
        if ((embeddedFiles?.size ?? 0) > MAX_PDF_ATTACHMENTS) {
          throw new Error(
            t(
              `This PDF contains more than ${MAX_PDF_ATTACHMENTS} embedded files, which exceeds the safe extraction limit.`,
              `此 PDF 包含超过 ${MAX_PDF_ATTACHMENTS} 个内嵌文件，超出安全提取上限。`,
            ),
          );
        }
        const usedNames = new Set<string>();
        const result: PdfAttachment[] = [];
        let totalBytes = 0;
        for (const [id, attachment] of embeddedFiles ?? []) {
          const content =
            attachment.content ?? (await document.getAttachmentContent(id));
          if (content === null) {
            throw new Error(
              t(
                `Could not read the embedded file "${attachment.filename}".`,
                `无法读取内嵌文件“${attachment.filename}”。`,
              ),
            );
          }
          totalBytes += content.byteLength;
          if (totalBytes > MAX_PDF_ATTACHMENT_BYTES) {
            throw new Error(
              t(
                "The embedded files exceed the 100 MB extraction limit.",
                "内嵌文件总大小超过 100 MB 提取上限。",
              ),
            );
          }
          const filename = attachment.filename || id;
          const base = safeAttachmentName(filename);
          const dot = base.lastIndexOf(".");
          const stem = dot > 0 ? base.slice(0, dot) : base;
          const extension = dot > 0 ? base.slice(dot) : "";
          let safeName = base;
          let suffix = 2;
          while (usedNames.has(safeName.toLowerCase())) {
            safeName = `${stem} (${suffix})${extension}`;
            suffix++;
          }
          usedNames.add(safeName.toLowerCase());
          result.push({
            id,
            filename,
            safeName,
            description: attachment.description || "",
            content,
          });
        }
        setAttachments(result);
        setAttachmentsInspected(true);
      } finally {
        await task.destroy();
      }
    });

  const downloadAttachmentsZip = () =>
    run(async () => {
      if (!attachments.length) return;
      const zip = new JSZip();
      attachments.forEach((attachment) =>
        zip.file(attachment.safeName, attachment.content),
      );
      const blob = await zip.generateAsync({ type: "blob" });
      const baseName =
        files[0]?.name.replace(/\.pdf$/i, "") || "document";
      downloadBlob(blob, `${baseName}-attachments.zip`);
    });

  const inspectStructure = () =>
    run(async () => {
      const file = files[0];
      if (!file) return;
      setStructureReport(null);
      const task = getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
      });
      try {
        const document = await task.promise;
        const pages: StructurePage[] = [];
        const roleCounts = new Map<string, number>();
        let elementCount = 0;
        let taggedPageCount = 0;
        let scannedPageCount = 0;
        const pageLimit = Math.min(document.numPages, MAX_STRUCTURE_PAGES);
        let truncated = document.numPages > pageLimit;
        for (
          let pageNumber = 1;
          pageNumber <= pageLimit;
          pageNumber++
        ) {
          if (elementCount >= MAX_STRUCTURE_ENTRIES) {
            truncated = true;
            break;
          }
          const page = await document.getPage(pageNumber);
          const tree = await page.getStructTree();
          scannedPageCount = pageNumber;
          if (!tree || tree.children.length === 0) {
            page.cleanup();
            continue;
          }
          taggedPageCount++;
          const flattened = flattenPdfStructureTree(
            tree,
            MAX_STRUCTURE_ENTRIES - elementCount,
          );
          pages.push({ pageNumber, entries: flattened.entries });
          for (const entry of flattened.entries) {
            if (entry.kind !== "element" || entry.role === "Root") continue;
            elementCount++;
            roleCounts.set(entry.role, (roleCounts.get(entry.role) ?? 0) + 1);
          }
          page.cleanup();
          if (flattened.truncated) {
            truncated = true;
            break;
          }
        }
        setStructureReport({
          pageCount: document.numPages,
          scannedPageCount,
          taggedPageCount,
          elementCount,
          roleCounts: [...roleCounts.entries()]
            .map(([role, count]) => ({ role, count }))
            .sort((a, b) => b.count - a.count || a.role.localeCompare(b.role)),
          pages,
          truncated,
        });
      } finally {
        await task.destroy();
      }
    });

  const addAnnotation = (annotation: PdfAnnotation) => {
    setAnnotations((current) => [...current, annotation]);
    setOutput(null);
  };

  if (!isPdfFeature(slug)) return null;
  const compareFileCount = slug === "pdf-compare";
  const titleMap: Record<PdfFeatureSlug, [string, string]> = {
    "pdf-organizer": ["PDF Reorder & Organizer", "PDF 页面排序与整理"],
    "pdf-annotate": ["PDF Annotate", "PDF 批注"],
    "pdf-page-numbers": ["PDF Page Numbers", "PDF 页码"],
    "pdf-compare": ["PDF Compare", "PDF 对比"],
    "pdf-to-text": ["PDF to Text", "PDF 转文本"],
    "pdf-inspector": ["PDF Inspector", "PDF 检查器"],
    "pdf-attachments": ["PDF Attachments", "PDF 附件"],
    "pdf-structure": ["PDF Structure Inspector", "PDF 结构检查器"],
  };
  const title = t(...titleMap[slug]);
  const readyForAction =
    slug === "pdf-compare" ? files.length === 2 : files.length === 1;
  return (
    <ToolFrame
      lang={lang}
      leftTitle={t("PDF & Options", "PDF 与选项")}
      rightTitle={title}
      onUseSample={loadSample}
      onReset={reset}
      rightActions={
        <div className="flex items-center gap-2">
          {busy && (
            <span
              role="status"
              aria-live="polite"
              className="text-xs text-jk-brand"
            >
              {t("Processing locally…", "正在本地处理…")}
            </span>
          )}
          {slug === "pdf-attachments" && attachments.length > 0 && (
            <button
              type="button"
              onClick={() => void downloadAttachmentsZip()}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-jk-subtle px-3 py-1.5 text-xs font-semibold hover:bg-jk-surface-subtle disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {t("Download all as ZIP", "全部打包下载")}
            </button>
          )}
          {output && (
            <button
              type="button"
              onClick={() => downloadBlob(output.blob, output.name)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-jk-brand px-3 py-1.5 text-xs font-semibold text-jk-on-brand hover:bg-jk-brand-hover"
            >
              <Download className="h-3.5 w-3.5" />
              {t("Download PDF", "下载 PDF")}
            </button>
          )}
        </div>
      }
      left={
        <div className="space-y-4">
          <FileDropBox
            accept=".pdf,application/pdf"
            multiple={compareFileCount}
            title={
              compareFileCount
                ? t("Choose two PDFs to compare", "选择两个 PDF 进行对比")
                : t("Choose a PDF file", "选择 PDF 文件")
            }
            subtitle={t(
              "All processing stays in this browser; files are never uploaded.",
              "所有处理均在浏览器本地完成，不会上传文件。",
            )}
            onFiles={chooseFiles}
          />
          {files.length > 0 && (
            <ul className="space-y-2">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-jk-subtle px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium" title={file.name}>
                    {file.name} · {formatBytes(file.size)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setFiles((current) =>
                        current.filter((_, fileIndex) => fileIndex !== index),
                      )
                    }
                    aria-label={t(`Remove ${file.name}`, `移除 ${file.name}`)}
                    className="shrink-0 rounded p-1 text-jk-muted hover:text-jk-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {slug === "pdf-compare" && files.length === 1 && (
            <p role="status" className="text-xs text-jk-muted">
              {t(
                "Choose one more PDF to start the comparison.",
                "再选择一个 PDF 即可开始对比。",
              )}
            </p>
          )}

          {slug === "pdf-organizer" && pageCount > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-jk-muted">
                {t(
                  "Drag pages to reorder, or use the arrow buttons.",
                  "拖动页面进行排序，也可以使用箭头按钮。",
                )}
              </p>
              <ol className="max-h-[560px] space-y-2 overflow-auto rounded-xl border border-jk-subtle p-2">
                {order.map((pageIndex, position) => (
                  <li
                    key={pageIndex}
                    draggable
                    onDragStart={() => {
                      dragIndex.current = position;
                    }}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => {
                      if (dragIndex.current !== null)
                        reorder(dragIndex.current, position);
                      dragIndex.current = null;
                    }}
                    className="flex items-center gap-2 rounded-lg border border-jk-subtle bg-jk-surface p-2"
                  >
                    <GripVertical
                      className="h-4 w-4 shrink-0 cursor-grab text-jk-muted"
                      aria-hidden="true"
                    />
                    <PageThumbnail file={files[0]} pageIndex={pageIndex} />
                    <span className="flex-1 text-xs font-medium">
                      {t("Page", "页面")} {pageIndex + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => reorder(position, position - 1)}
                      disabled={position === 0}
                      aria-label={t(
                        `Move page ${pageIndex + 1} up`,
                        `将第 ${pageIndex + 1} 页上移`,
                      )}
                      className="rounded p-1 text-jk-muted hover:bg-jk-surface-subtle disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => reorder(position, position + 1)}
                      disabled={position === order.length - 1}
                      aria-label={t(
                        `Move page ${pageIndex + 1} down`,
                        `将第 ${pageIndex + 1} 页下移`,
                      )}
                      className="rounded p-1 text-jk-muted hover:bg-jk-surface-subtle disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {slug === "pdf-page-numbers" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t("Starting number", "起始页码")}
                <input
                  type="number"
                  min={1}
                  max={999999}
                  value={pageNumberStart}
                  onChange={(event) =>
                    setPageNumberStart(
                      Math.max(
                        1,
                        Math.min(999999, Number(event.target.value) || 1),
                      ),
                    )
                  }
                  className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm text-jk-primary"
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t("Format", "格式")}
                <select
                  value={pageNumberFormat}
                  onChange={(event) =>
                    setPageNumberFormat(
                      event.target.value as typeof pageNumberFormat,
                    )
                  }
                  className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm text-jk-primary"
                >
                  <option value="page-of-total">
                    {t("Page X of Y", "第 X 页，共 Y 页")}
                  </option>
                  <option value="number">{t("Number only", "仅页码")}</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t("Position", "位置")}
                <select
                  value={pageNumberPosition}
                  onChange={(event) =>
                    setPageNumberPosition(
                      event.target.value as typeof pageNumberPosition,
                    )
                  }
                  className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm text-jk-primary"
                >
                  <option value="bottom-center">
                    {t("Bottom center", "底部居中")}
                  </option>
                  <option value="bottom-right">
                    {t("Bottom right", "右下角")}
                  </option>
                  <option value="top-center">
                    {t("Top center", "顶部居中")}
                  </option>
                  <option value="top-right">{t("Top right", "右上角")}</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t("Text size (pt)", "字号（pt）")}
                <input
                  type="number"
                  min={6}
                  max={36}
                  value={pageNumberSize}
                  onChange={(event) =>
                    setPageNumberSize(
                      Math.max(
                        6,
                        Math.min(36, Number(event.target.value) || 10),
                      ),
                    )
                  }
                  className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm text-jk-primary"
                />
              </label>
            </div>
          )}

          {slug === "pdf-annotate" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                  {t("Annotation tool", "批注工具")}
                  <select
                    value={annotationMode}
                    onChange={(event) =>
                      setAnnotationMode(
                        event.target.value as typeof annotationMode,
                      )
                    }
                    className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-2 text-sm text-jk-primary"
                  >
                    <option value="highlight">{t("Highlight", "高亮")}</option>
                    <option value="note">{t("Note", "便签")}</option>
                    <option value="draw">{t("Draw", "绘图")}</option>
                    <option value="signature">{t("Signature", "签名")}</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                  {t("Color", "颜色")}
                  <input
                    type="color"
                    value={annotationColor}
                    onChange={(event) => setAnnotationColor(event.target.value)}
                    className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface p-1"
                  />
                </label>
              </div>
              {annotationMode === "note" && (
                <label className="block space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                  {t(
                    "Note text (then click the page)",
                    "便签内容（然后点击页面）",
                  )}
                  <input
                    value={noteText}
                    maxLength={70}
                    onChange={(event) => setNoteText(event.target.value)}
                    className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm text-jk-primary"
                  />
                </label>
              )}
              <p className="text-xs leading-relaxed text-jk-muted">
                {t(
                  "Annotations are flattened into the exported page. Use the signature tool to draw a handwritten signature.",
                  "批注会扁平化到导出的页面中。使用签名工具绘制手写签名。",
                )}
              </p>
            </div>
          )}

          {slug === "pdf-compare" && files.length === 2 && (
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t("Page number", "页码")}
                <input
                  type="number"
                  min={1}
                  value={currentPage + 1}
                  onChange={(event) =>
                    setCurrentPage(
                      Math.max(0, Number(event.target.value) - 1 || 0),
                    )
                  }
                  className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm text-jk-primary"
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t("View", "视图")}
                <select
                  value={compareMode}
                  onChange={(event) =>
                    setCompareMode(event.target.value as typeof compareMode)
                  }
                  className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-2 text-sm text-jk-primary"
                >
                  <option value="side-by-side">
                    {t("Side by side", "并排对比")}
                  </option>
                  <option value="difference">
                    {t("Highlight differences", "高亮差异")}
                  </option>
                </select>
              </label>
            </div>
          )}

          {slug === "pdf-inspector" && info && (
            <p className="text-xs text-jk-muted">
              {t(
                "Document information is read locally and is not changed.",
                "文档信息仅在本地读取，不会修改文件。",
              )}
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-jk-danger-subtle px-3 py-2 text-xs text-jk-danger"
            >
              {error}
            </p>
          )}

          {["pdf-organizer", "pdf-annotate", "pdf-page-numbers"].includes(
            slug,
          ) && (
            <button
              type="button"
              onClick={() => void generate()}
              disabled={
                !readyForAction ||
                busy ||
                (slug === "pdf-organizer" && order.length < 1)
              }
              className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand hover:bg-jk-brand-hover disabled:opacity-40"
            >
              {busy
                ? t("Preparing PDF…", "正在生成 PDF…")
                : slug === "pdf-organizer"
                  ? t("Export reordered PDF", "导出排序后的 PDF")
                  : slug === "pdf-annotate"
                    ? t("Export annotated PDF", "导出带批注的 PDF")
                    : t("Add page numbers", "添加页码")}
            </button>
          )}
          {slug === "pdf-to-text" && (
            <button
              type="button"
              onClick={() => void extractText()}
              disabled={!readyForAction || busy}
              className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand hover:bg-jk-brand-hover disabled:opacity-40"
            >
              {busy
                ? t("Extracting text…", "正在提取文本…")
                : t("Extract text", "提取文本")}
            </button>
          )}
          {slug === "pdf-attachments" && (
            <button
              type="button"
              onClick={() => void inspectAttachments()}
              disabled={!readyForAction || busy}
              className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand hover:bg-jk-brand-hover disabled:opacity-40"
            >
              {busy
                ? t("Reading attachments…", "正在读取附件…")
                : t("List attachments", "列出附件")}
            </button>
          )}
          {slug === "pdf-structure" && (
            <button
              type="button"
              onClick={() => void inspectStructure()}
              disabled={!readyForAction || busy}
              className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand hover:bg-jk-brand-hover disabled:opacity-40"
            >
              {busy
                ? t("Inspecting structure…", "正在检查结构…")
                : t("Inspect structure", "检查结构")}
            </button>
          )}
        </div>
      }
      right={
        slug === "pdf-compare" && files.length === 2 ? (
          <ComparisonPreview
            left={files[0]}
            right={files[1]}
            pageNumber={currentPage + 1}
            mode={compareMode}
            lang={lang}
          />
        ) : slug === "pdf-compare" ? (
          <EmptyState
            lang={lang}
            text={t(
              "Choose two PDFs to compare matching pages or highlight visual differences.",
              "选择两个 PDF，即可并排比较对应页面或高亮视觉差异。",
            )}
          />
        ) : slug === "pdf-organizer" && output ? (
          <OutputCard output={output} lang={lang} />
        ) : slug === "pdf-annotate" && files[0] ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t("Page", "页面")}
                <input
                  type="number"
                  min={1}
                  max={pageCount || 1}
                  value={currentPage + 1}
                  onChange={(event) =>
                    setCurrentPage(
                      Math.max(
                        0,
                        Math.min(
                          pageCount - 1,
                          Number(event.target.value) - 1 || 0,
                        ),
                      ),
                    )
                  }
                  className="h-8 w-20 rounded-lg border border-jk-subtle bg-jk-surface px-2 text-sm text-jk-primary"
                />
                <span>/ {pageCount}</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setAnnotations((current) =>
                    current.filter(
                      (annotation) => annotation.page !== currentPage,
                    ),
                  );
                  setOutput(null);
                }}
                className="text-xs text-jk-danger hover:underline"
              >
                {t("Clear this page", "清除此页批注")}
              </button>
            </div>
            <AnnotationCanvas
              file={files[0]}
              pageIndex={currentPage}
              annotations={annotations}
              mode={annotationMode}
              color={annotationColor}
              note={noteText}
              onAdd={addAnnotation}
            />
            <p className="text-xs text-jk-muted">
              {t(
                `${annotations.filter((annotation) => annotation.page === currentPage).length} annotation(s) on this page.`,
                `此页有 ${annotations.filter((annotation) => annotation.page === currentPage).length} 条批注。`,
              )}
            </p>
          </div>
        ) : slug === "pdf-page-numbers" && output ? (
          <OutputCard output={output} lang={lang} />
        ) : slug === "pdf-to-text" ? (
          <div className="space-y-3">
            {extractedText ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={extractedText} lang={lang} />
                  <button
                    type="button"
                    onClick={downloadText}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-jk-subtle px-3 text-xs font-medium hover:bg-jk-surface-subtle"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t("Download TXT", "下载 TXT")}
                  </button>
                </div>
                <textarea
                  value={extractedText}
                  readOnly
                  aria-label={t("Extracted PDF text", "提取的 PDF 文本")}
                  className="min-h-[360px] w-full resize-y rounded-xl border border-jk-subtle bg-jk-surface-subtle p-3 font-mono text-xs leading-relaxed text-jk-primary"
                />
              </>
            ) : (
              <EmptyState
                lang={lang}
                text={t(
                  "Load a PDF and extract its selectable text.",
                  "加载 PDF 并提取其中可选择的文本。",
                )}
              />
            )}
          </div>
        ) : slug === "pdf-inspector" ? (
          info ? (
            <InspectorInfo info={info} lang={lang} file={files[0]} />
          ) : (
            <EmptyState
              lang={lang}
              text={t(
                "Load a PDF to inspect its metadata and page dimensions.",
                "加载 PDF 以检查元数据和页面尺寸。",
              )}
            />
          )
        ) : slug === "pdf-attachments" ? (
          attachmentsInspected ? (
            attachments.length > 0 ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-jk-primary">
                  {t(
                    `${attachments.length} embedded file(s) found`,
                    `找到 ${attachments.length} 个内嵌文件`,
                  )}
                </p>
                <ul className="space-y-2">
                  {attachments.map((attachment) => (
                    <li
                      key={attachment.id}
                      className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-jk-subtle p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-jk-primary">
                          {attachment.filename}
                        </p>
                        <p className="text-xs text-jk-muted">
                          {formatBytes(attachment.content.length)}
                          {attachment.description
                            ? ` · ${attachment.description}`
                            : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          downloadBlob(
                            new Blob([attachment.content.slice().buffer], {
                              type: "application/octet-stream",
                            }),
                            attachment.safeName,
                          )
                        }
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-jk-subtle px-3 py-1.5 text-xs font-medium hover:bg-jk-surface-subtle"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {t("Save", "保存")}
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="rounded-lg bg-jk-warning-subtle px-3 py-2 text-xs leading-relaxed text-jk-secondary dark:text-jk-muted">
                  {t(
                    "Embedded files may be unsafe. Only save or open attachments from PDFs you trust.",
                    "内嵌文件可能不安全。请仅保存或打开来自可信 PDF 的附件。",
                  )}
                </p>
              </div>
            ) : (
              <EmptyState
                lang={lang}
                text={t(
                  "No embedded attachments were found in this PDF.",
                  "此 PDF 中没有找到内嵌附件。",
                )}
              />
            )
          ) : (
            <EmptyState
              lang={lang}
              text={t(
                "Inspect the PDF to list embedded files.",
                "检查 PDF 以列出其中的内嵌文件。",
              )}
            />
          )
        ) : slug === "pdf-structure" ? (
          structureReport ? (
            <StructureInfo report={structureReport} lang={lang} />
          ) : (
            <EmptyState
              lang={lang}
              text={t(
                "Inspect the PDF to view its tagged structure tree.",
                "检查 PDF 以查看其标记结构树。",
              )}
            />
          )
        ) : output ? (
          <OutputCard output={output} lang={lang} />
        ) : (
          <EmptyState
            lang={lang}
            text={t(
              "Choose a PDF to get started. Processing stays on this device.",
              "选择 PDF 开始使用。所有处理均在本地完成。",
            )}
          />
        )
      }
    />
  );
}

function OutputCard({
  output,
  lang,
}: {
  output: { blob: Blob; name: string; pages: number };
  lang: Lang;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-jk-success bg-jk-success-subtle/60 p-4">
        <p className="text-xs font-semibold text-jk-success">
          {localize(lang, "PDF ready locally", "PDF 已在本地就绪")}
        </p>
        <p className="mt-1 truncate text-sm font-bold text-jk-primary">
          {output.name}
        </p>
        <p className="mt-1 text-xs text-jk-muted">
          {localize(
            lang,
            `${output.pages} pages · ${formatBytes(output.blob.size)}`,
            `${output.pages} 页 · ${formatBytes(output.blob.size)}`,
          )}
        </p>
      </div>
    </div>
  );
}

function InspectorInfo({
  info,
  lang,
  file,
}: {
  info: PdfInfo;
  lang: Lang;
  file: File;
}) {
  const fields: Array<[string, string]> = [
    [localize(lang, "File name", "文件名"), file.name],
    [localize(lang, "File size", "文件大小"), formatBytes(file.size)],
    [localize(lang, "Pages", "页数"), String(info.pageCount)],
    [
      localize(lang, "PDF version", "PDF 版本"),
      info.version || localize(lang, "Unknown", "未知"),
    ],
    [localize(lang, "Title", "标题"), info.title || "—"],
    [localize(lang, "Author", "作者"), info.author || "—"],
    [localize(lang, "Subject", "主题"), info.subject || "—"],
    [localize(lang, "Creator", "创建程序"), info.creator || "—"],
    [localize(lang, "Producer", "生成程序"), info.producer || "—"],
    [localize(lang, "Created", "创建时间"), info.created || "—"],
    [localize(lang, "Modified", "修改时间"), info.modified || "—"],
  ];
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {fields.map(([label, value]) => (
          <div
            key={label}
            className="min-w-0 rounded-lg border border-jk-subtle bg-jk-surface-subtle/50 p-3"
          >
            <dt className="text-xs text-jk-muted">{label}</dt>
            <dd className="mt-1 break-words text-sm font-medium text-jk-primary">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-jk-secondary dark:text-jk-muted">
          {localize(lang, "Page dimensions", "页面尺寸")}
        </h3>
        <div className="max-h-[300px] overflow-auto rounded-lg border border-jk-subtle">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-jk-surface-subtle text-jk-muted">
              <tr>
                <th className="px-3 py-2">{localize(lang, "Page", "页面")}</th>
                <th className="px-3 py-2">
                  {localize(lang, "Size (pt)", "尺寸（pt）")}
                </th>
                <th className="px-3 py-2">
                  {localize(lang, "Orientation", "方向")}
                </th>
                <th className="px-3 py-2">
                  {localize(lang, "Rotation", "旋转")}
                </th>
              </tr>
            </thead>
            <tbody>
              {info.pages.map((page, index) => (
                <tr key={index} className="border-t border-jk-subtle">
                  <td className="px-3 py-2">{index + 1}</td>
                  <td className="px-3 py-2">
                    {Math.round(page.width)} × {Math.round(page.height)}
                  </td>
                  <td className="px-3 py-2">
                    {page.width >= page.height
                      ? localize(lang, "Landscape", "横向")
                      : localize(lang, "Portrait", "纵向")}
                  </td>
                  <td className="px-3 py-2">{page.rotation}°</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StructureInfo({
  report,
  lang,
}: {
  report: StructureReport;
  lang: Lang;
}) {
  const topRoles = report.roleCounts.slice(0, 12);
  const remainingRoles = report.roleCounts.length - topRoles.length;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[
          [
            localize(lang, "Pages scanned", "已检查页数"),
            `${report.scannedPageCount} / ${report.pageCount}`,
          ],
          [
            localize(lang, "Tagged pages", "含标签的页面"),
            String(report.taggedPageCount),
          ],
          [
            localize(lang, "Structure elements", "结构元素"),
            String(report.elementCount),
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg border border-jk-subtle bg-jk-surface-subtle/50 p-3"
          >
            <p className="text-xs text-jk-muted">{label}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-jk-primary">
              {value}
            </p>
          </div>
        ))}
      </div>
      {report.taggedPageCount === 0 ? (
        <p className="rounded-xl border border-jk-subtle bg-jk-surface-subtle/50 p-4 text-sm leading-relaxed text-jk-secondary dark:text-jk-muted">
          {localize(
            lang,
            "No tagged structure was found. This is common in untagged PDFs; this tool reports existing tags and does not infer accessibility structure.",
            "未发现标记结构。未标记 PDF 中很常见；此工具仅显示现有标签，不会推断无障碍结构。",
          )}
        </p>
      ) : (
        <>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-jk-secondary dark:text-jk-muted">
              {localize(lang, "Most common roles", "常见结构角色")}
            </h3>
            <div className="flex flex-wrap gap-2">
              {topRoles.map(({ role, count }) => (
                <span
                  key={role}
                  className="rounded-md border border-jk-subtle px-2 py-1 text-xs text-jk-secondary dark:text-jk-muted"
                >
                  <code className="font-mono">{role}</code> · {count}
                </span>
              ))}
              {remainingRoles > 0 && (
                <span className="px-1 py-1 text-xs text-jk-muted">
                  {localize(
                    lang,
                    `${remainingRoles} more role(s)`,
                    `另有 ${remainingRoles} 种角色`,
                  )}
                </span>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-jk-secondary dark:text-jk-muted">
              {localize(lang, "Structure tree by page", "按页面查看结构树")}
            </h3>
            <div className="max-h-[520px] space-y-2 overflow-auto">
              {report.pages.map((page, index) => (
                <details
                  key={page.pageNumber}
                  open={index === 0}
                  className="rounded-lg border border-jk-subtle"
                >
                  <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-jk-secondary dark:text-jk-muted">
                    {localize(lang, "Page", "页面")} {page.pageNumber} ·{" "}
                    {page.entries.filter((entry) => entry.kind === "element").length}{" "}
                    {localize(lang, "elements", "个元素")}
                  </summary>
                  <ol className="space-y-1 border-t border-jk-subtle px-3 py-2">
                    {page.entries.map((entry, entryIndex) => (
                      <li
                        key={`${entry.kind}-${entryIndex}`}
                        className="min-w-0 border-l border-jk-subtle py-1 pl-2"
                        style={{
                          marginInlineStart: `${Math.min(entry.depth, 18) * 12}px`,
                        }}
                      >
                        <code className="break-all text-xs font-semibold text-jk-primary">
                          {entry.kind === "content"
                            ? localize(lang, "Content reference", "内容引用")
                            : entry.kind === "object"
                              ? localize(lang, "Object reference", "对象引用")
                              : entry.role}
                        </code>
                        {entry.details.length > 0 && (
                          <span className="ml-2 break-words text-xs text-jk-muted">
                            {entry.details.join(" · ")}
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                </details>
              ))}
            </div>
          </div>
        </>
      )}
      {report.truncated && (
        <p role="status" className="text-xs text-jk-muted">
          {localize(
            lang,
            "Inspection stopped at the display limit. The report may not include every page or element.",
            "已达到显示上限，报告可能未包含所有页面或元素。",
          )}
        </p>
      )}
      <p className="text-xs leading-relaxed text-jk-muted">
        {localize(
          lang,
          "This is a structural overview, not a PDF/UA or accessibility compliance check.",
          "此处仅提供结构概览，不代表 PDF/UA 或无障碍合规性检查。",
        )}
      </p>
    </div>
  );
}

function EmptyState({ text }: { lang: Lang; text: string }) {
  return (
    <div className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-jk-subtle p-8 text-center text-sm text-jk-muted">
      <FileText className="h-6 w-6" />
      {text}
    </div>
  );
}
