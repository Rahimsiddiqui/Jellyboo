import { useEffect, useRef, useState } from "react";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentLoadingTask,
  type RenderTask,
} from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import JSZip from "jszip";
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileText,
  Trash2,
  X,
} from "lucide-react";
import type { Lang } from "../data/catalog";
import { tr } from "../data/i18n";
import {
  createSampleImageFile,
  createSamplePdfFile,
  downloadBlob,
} from "../utils/browserHelpers";
import { formatBytes } from "../utils/fileDetect";
import { FileDropBox, ToolFrame } from "./ToolFrame";

GlobalWorkerOptions.workerSrc = pdfjsWorker;

interface PdfItem {
  file: File;
  pageCount: number;
}

function PdfFirstPageThumbnail({ file, lang }: { file: File; lang: Lang }) {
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

function parsePageRange(input: string, maxPages: number): number[] {
  const indices = new Set<number>();
  const parts = input
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const part of parts) {
    if (part.includes("-")) {
      const [aStr, bStr] = part.split("-");
      const a = Math.max(1, parseInt(aStr, 10) || 1);
      const b = Math.min(maxPages, parseInt(bStr, 10) || maxPages);
      for (let p = Math.min(a, b); p <= Math.max(a, b); p++) {
        indices.add(p - 1);
      }
    } else {
      const p = parseInt(part, 10);
      if (p >= 1 && p <= maxPages) indices.add(p - 1);
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

export function PdfTools({
  slug,
  lang,
  initialFile,
}: {
  slug: string;
  lang: Lang;
  initialFile?: File | null;
}) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  const [pdfs, setPdfs] = useState<PdfItem[]>([]);
  const [images, setImages] = useState<File[]>([]);
  const [pageRange, setPageRange] = useState("1-2");
  const [rotateDeg, setRotateDeg] = useState<90 | 180 | 270>(90);
  const [pageSize, setPageSize] = useState<"a4" | "letter">("a4");
  const [watermarkText, setWatermarkText] = useState(
    lang === "zh" ? "机密文件" : "CONFIDENTIAL",
  );
  const [watermarkOpacity, setWatermarkOpacity] = useState(25);
  const [outputBlob, setOutputBlob] = useState<{
    blob: Blob;
    name: string;
    pages: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const addPdfFiles = async (incoming: File[]) => {
    setError(null);
    const loaded: PdfItem[] = [];
    for (const f of incoming) {
      try {
        const bytes = await f.arrayBuffer();
        const doc = await PDFDocument.load(bytes);
        loaded.push({ file: f, pageCount: doc.getPageCount() });
      } catch {
        setError(
          lang === "zh"
            ? `无法解析 ${f.name}，请确认它是未加密的有效 PDF 文件。`
            : `Could not parse ${f.name}. Ensure it is an unencrypted PDF.`,
        );
      }
    }
    if (slug === "pdf-merge") {
      setPdfs((prev) => [...prev, ...loaded]);
    } else if (loaded.length > 0) {
      setPdfs([loaded[0]]);
    }
  };

  useEffect(() => {
    if (!initialFile) return;
    if (slug === "images-to-pdf" && initialFile.type.startsWith("image/")) {
      setImages([initialFile]);
    } else if (
      initialFile.type === "application/pdf" ||
      initialFile.name.toLowerCase().endsWith(".pdf")
    ) {
      addPdfFiles([initialFile]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile, slug]);

  const handleUseSample = async () => {
    setError(null);
    if (slug === "images-to-pdf") {
      const img1 = await createSampleImageFile("slide-1.png");
      const img2 = await createSampleImageFile("slide-2.png");
      setImages([img1, img2]);
    } else if (slug === "pdf-merge") {
      const p1 = await createSamplePdfFile("report-part-1.pdf", 2);
      const p2 = await createSamplePdfFile("report-part-2.pdf", 3);
      await addPdfFiles([p1, p2]);
    } else {
      const p = await createSamplePdfFile("sample-packet.pdf", 4);
      await addPdfFiles([p]);
    }
  };

  const handleReset = () => {
    setPdfs([]);
    setImages([]);
    setOutputBlob(null);
    setError(null);
  };

  const processPdf = async () => {
    setError(null);
    setBusy(true);
    try {
      if (slug === "images-to-pdf") {
        if (images.length === 0) return;
        const out = await PDFDocument.create();
        const [pw, ph] = pageSize === "a4" ? [595.28, 841.89] : [612, 792];

        for (const file of images) {
          const canvas = document.createElement("canvas");
          const url = URL.createObjectURL(file);
          const imgEl = await new Promise<HTMLImageElement>((res, rej) => {
            const i = new Image();
            i.onload = () => res(i);
            i.onerror = rej;
            i.src = url;
          });
          canvas.width = imgEl.naturalWidth;
          canvas.height = imgEl.naturalHeight;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(imgEl, 0, 0);
          URL.revokeObjectURL(url);
          const pngBlob = await new Promise<Blob>((r) =>
            canvas.toBlob((b) => r(b!), "image/png"),
          );
          const pngBytes = await pngBlob.arrayBuffer();
          const embedded = await out.embedPng(pngBytes);

          const page = out.addPage([pw, ph]);
          const margin = 36;
          const availW = pw - margin * 2;
          const availH = ph - margin * 2;
          const scale = Math.min(
            availW / embedded.width,
            availH / embedded.height,
          );
          const drawW = embedded.width * scale;
          const drawH = embedded.height * scale;
          page.drawImage(embedded, {
            x: (pw - drawW) / 2,
            y: (ph - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        }
        const saved = await out.save();
        const buf = saved.buffer.slice(
          saved.byteOffset,
          saved.byteOffset + saved.byteLength,
        ) as ArrayBuffer;
        setOutputBlob({
          blob: new Blob([buf], { type: "application/pdf" }),
          name: "images-combined.pdf",
          pages: out.getPageCount(),
        });
      } else if (slug === "pdf-merge") {
        if (pdfs.length === 0) return;
        const merged = await PDFDocument.create();
        for (const item of pdfs) {
          const src = await PDFDocument.load(await item.file.arrayBuffer());
          const copied = await merged.copyPages(src, src.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
        }
        const saved = await merged.save();
        const buf = saved.buffer.slice(
          saved.byteOffset,
          saved.byteOffset + saved.byteLength,
        ) as ArrayBuffer;
        setOutputBlob({
          blob: new Blob([buf], { type: "application/pdf" }),
          name: "merged.pdf",
          pages: merged.getPageCount(),
        });
      } else if (pdfs[0]) {
        const item = pdfs[0];
        const src = await PDFDocument.load(await item.file.arrayBuffer());
        const total = src.getPageCount();
        const out = await PDFDocument.create();

        if (slug === "pdf-split") {
          const indices = parsePageRange(pageRange, total);
          if (indices.length === 0) {
            setError(
              lang === "zh"
                ? `请输入 1 到 ${total} 之间的有效页码。`
                : `Enter valid page numbers between 1 and ${total}.`,
            );
            setBusy(false);
            return;
          }
          const copied = await out.copyPages(src, indices);
          copied.forEach((p) => out.addPage(p));
        } else if (slug === "pdf-rotate") {
          const copied = await out.copyPages(src, src.getPageIndices());
          copied.forEach((p) => {
            p.setRotation(degrees((p.getRotation().angle + rotateDeg) % 360));
            out.addPage(p);
          });
        } else if (slug === "pdf-delete-pages") {
          const toDelete = new Set(parsePageRange(pageRange, total));
          const keep = src.getPageIndices().filter((idx) => !toDelete.has(idx));
          if (keep.length === 0) {
            setError(
              t(
                "Cannot delete every page in the PDF.",
                "不能删除 PDF 中的所有页面。",
              ),
            );
            setBusy(false);
            return;
          }
          const copied = await out.copyPages(src, keep);
          copied.forEach((p) => out.addPage(p));
        } else if (slug === "pdf-reverse") {
          const rev = [...src.getPageIndices()].reverse();
          const copied = await out.copyPages(src, rev);
          copied.forEach((p) => out.addPage(p));
        } else if (slug === "pdf-watermark") {
          const copied = await out.copyPages(src, src.getPageIndices());
          const stampText = watermarkText || "CONFIDENTIAL";
          const isAscii = /^[\x20-\x7E]*$/.test(stampText);
          if (isAscii) {
            const font = await out.embedFont(StandardFonts.HelveticaBold);
            copied.forEach((p) => {
              const { width, height } = p.getSize();
              p.drawText(stampText, {
                x: width * 0.2,
                y: height * 0.45,
                size: 42,
                font,
                color: rgb(0.15, 0.25, 0.45),
                opacity: watermarkOpacity / 100,
                rotate: degrees(35),
              });
              out.addPage(p);
            });
          } else {
            const wmCanvas = document.createElement("canvas");
            wmCanvas.width = 640;
            wmCanvas.height = 220;
            const wctx = wmCanvas.getContext("2d");
            if (wctx) {
              wctx.clearRect(0, 0, wmCanvas.width, wmCanvas.height);
              wctx.font = "bold 54px sans-serif";
              wctx.fillStyle = `rgba(38, 64, 115, ${watermarkOpacity / 100})`;
              wctx.textAlign = "center";
              wctx.textBaseline = "middle";
              wctx.fillText(stampText, wmCanvas.width / 2, wmCanvas.height / 2);
            }
            const wmBlob = await new Promise<Blob>((r) =>
              wmCanvas.toBlob((b) => r(b!), "image/png"),
            );
            const wmImage = await out.embedPng(await wmBlob.arrayBuffer());
            copied.forEach((p) => {
              const { width, height } = p.getSize();
              const drawW = Math.min(width * 0.72, 420);
              const drawH = (drawW * wmImage.height) / wmImage.width;
              p.drawImage(wmImage, {
                x: width * 0.2,
                y: height * 0.42,
                width: drawW,
                height: drawH,
                rotate: degrees(35),
              });
              out.addPage(p);
            });
          }
        }

        const saved = await out.save();
        const buf = saved.buffer.slice(
          saved.byteOffset,
          saved.byteOffset + saved.byteLength,
        ) as ArrayBuffer;
        setOutputBlob({
          blob: new Blob([buf], { type: "application/pdf" }),
          name: `${slug}-${item.file.name}`,
          pages: out.getPageCount(),
        });
      }
    } catch (e) {
      setError(
        lang === "zh"
          ? t("PDF processing failed", "PDF 处理失败")
          : e instanceof Error
            ? e.message
            : t("PDF processing failed", "PDF 处理失败"),
      );
    } finally {
      setBusy(false);
    }
  };

  const splitAllToZip = async () => {
    if (!pdfs[0]) return;
    setBusy(true);
    try {
      const src = await PDFDocument.load(await pdfs[0].file.arrayBuffer());
      const zip = new JSZip();
      for (let i = 0; i < src.getPageCount(); i++) {
        const single = await PDFDocument.create();
        const [page] = await single.copyPages(src, [i]);
        single.addPage(page);
        const saved = await single.save();
        zip.file(`page-${i + 1}.pdf`, saved);
      }
      const blob = await zip.generateAsync({ type: "blob" });
      downloadBlob(
        blob,
        `${pdfs[0].file.name.replace(/\.pdf$/i, "")}-pages.zip`,
      );
    } finally {
      setBusy(false);
    }
  };

  const movePdf = (idx: number, dir: -1 | 1) => {
    setPdfs((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  return (
    <ToolFrame
      lang={lang}
      leftTitle={t("Input & Options", "输入文件与选项")}
      rightTitle={t("PDF Output", "PDF 输出")}
      onUseSample={handleUseSample}
      onReset={handleReset}
      rightActions={
        outputBlob && (
          <button
            type="button"
            onClick={() => downloadBlob(outputBlob.blob, outputBlob.name)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold hover:bg-jk-brand-hover transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t("Download PDF", "下载 PDF")}</span>
          </button>
        )
      }
      left={
        <div className="space-y-4">
          {slug === "images-to-pdf" ? (
            <>
              <FileDropBox
                accept="image/*"
                multiple
                title={t(
                  "Add JPG, PNG, or WebP images",
                  "添加 JPG、PNG 或 WebP 图片",
                )}
                subtitle={t(
                  "Combine multiple images into a single local PDF",
                  "在本地将多张图片合成为单个 PDF",
                )}
                onFiles={(f) => setImages((prev) => [...prev, ...f])}
              />
              {images.length > 0 && (
                <div className="space-y-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                      {t("Page size", "页面尺寸")}
                    </span>
                    <select
                      value={pageSize}
                      onChange={(e) =>
                        setPageSize(e.target.value as "a4" | "letter")
                      }
                      className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-sm"
                    >
                      <option value="a4">A4 (595 × 842 pt)</option>
                      <option value="letter">
                        {t(
                          "US Letter (612 × 792 pt)",
                          "美式信纸 Letter (612 × 792 pt)",
                        )}
                      </option>
                    </select>
                  </label>
                  <ul className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl">
                    {images.map((img, i) => (
                      <li
                        key={`${img.name}-${i}`}
                        className="flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <span className="truncate font-medium">
                          {i + 1}. {img.name} ({formatBytes(img.size)})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) =>
                              prev.filter((_, idx) => idx !== i),
                            )
                          }
                          aria-label={t(
                            `Remove ${img.name}`,
                            `移除 ${img.name}`,
                          )}
                          className="text-jk-muted hover:text-jk-danger p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <>
              <FileDropBox
                accept=".pdf,application/pdf"
                multiple={slug === "pdf-merge"}
                title={
                  slug === "pdf-merge"
                    ? t("Add PDF files to merge", "添加要合并的 PDF 文件")
                    : t("Choose a PDF file", "选择 PDF 文件")
                }
                subtitle={t(
                  "Processed 100% locally via pdf-lib · zero uploads",
                  "通过 pdf-lib 100% 本地处理 · 零上传",
                )}
                onFiles={addPdfFiles}
              />

              {pdfs.length > 0 && (
                <ul className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl">
                  {pdfs.map((p, idx) => (
                    <li
                      key={`${p.file.name}-${idx}`}
                      className="flex items-center justify-between gap-3 px-2.5 py-2.5 text-xs"
                    >
                      <PdfFirstPageThumbnail file={p.file} lang={lang} />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold truncate">{p.file.name}</p>
                        <p className="font-mono text-jk-muted">
                          {lang === "zh"
                            ? `${p.pageCount} 页`
                            : `${p.pageCount} pages`}{" "}
                          · {formatBytes(p.file.size)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {slug === "pdf-merge" && (
                          <>
                            <button
                              type="button"
                              onClick={() => movePdf(idx, -1)}
                              disabled={idx === 0}
                              aria-label={t("Move up", "上移")}
                              className="p-1 rounded hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => movePdf(idx, 1)}
                              disabled={idx === pdfs.length - 1}
                              aria-label={t("Move down", "下移")}
                              className="p-1 rounded hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setPdfs((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={t(
                            `Remove ${p.file.name}`,
                            `移除 ${p.file.name}`,
                          )}
                          className="p-1.5 rounded-md text-jk-danger hover:bg-jk-danger-subtle dark:hover:bg-jk-danger-subtle-hover/40"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {(slug === "pdf-split" || slug === "pdf-delete-pages") && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {slug === "pdf-split"
                  ? t(
                      "Pages to extract (e.g. 1-2, 4)",
                      "要提取的页码（如 1-2, 4）",
                    )
                  : t("Pages to remove (e.g. 2, 4)", "要删除的页码（如 2, 4）")}
              </span>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-sm font-mono"
              />
            </label>
          )}

          {slug === "pdf-rotate" && (
            <div className="flex gap-2">
              {([90, 180, 270] as const).map((deg) => (
                <button
                  key={deg}
                  type="button"
                  onClick={() => setRotateDeg(deg)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                    rotateDeg === deg
                      ? "border-jk-brand bg-jk-brand-subtle text-jk-brand"
                      : "border-jk-subtle dark:border-jk-control"
                  }`}
                >
                  {lang === "zh" ? `旋转 ${deg}°` : `Rotate ${deg}°`}
                </button>
              ))}
            </div>
          )}

          {slug === "pdf-watermark" && (
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                  {t("Watermark text", "水印文字")}
                </span>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-sm"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-jk-secondary dark:text-jk-muted">
                  <span>{t("Opacity", "不透明度")}</span>
                  <span className="font-mono">{watermarkOpacity}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={80}
                  value={watermarkOpacity}
                  onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                  className="w-full accent-jk-brand"
                />
              </label>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-jk-danger bg-jk-danger-subtle px-3 py-2 rounded-lg"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={processPdf}
              disabled={
                busy ||
                (slug === "images-to-pdf"
                  ? images.length === 0
                  : pdfs.length === 0)
              }
              className="h-10 px-4 rounded-xl bg-jk-brand hover:bg-jk-brand-hover disabled:opacity-40 text-jk-on-brand text-sm font-semibold transition-colors"
            >
              {busy
                ? t("Building PDF...", "正在生成 PDF...")
                : t("Generate PDF", "生成 PDF")}
            </button>

            {slug === "pdf-split" && pdfs.length > 0 && (
              <button
                type="button"
                onClick={splitAllToZip}
                disabled={busy}
                className="h-10 px-4 rounded-xl border border-jk-subtle dark:border-jk-control text-sm font-medium hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle transition-colors"
              >
                {t("Split all pages into ZIP", "将全部页面拆分为 ZIP")}
              </button>
            )}
          </div>
        </div>
      }
      right={
        outputBlob ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-jk-success bg-jk-success-subtle/60 dark:bg-jk-success-subtle p-5 space-y-2">
              <p className="text-xs font-semibold text-jk-success">
                {t("PDF ready locally", "PDF 已在本地就绪")}
              </p>
              <p className="text-base font-bold text-jk-primary">
                {outputBlob.name}
              </p>
              <p className="text-xs font-mono tabular-nums text-jk-secondary dark:text-jk-muted">
                {lang === "zh"
                  ? `${outputBlob.pages} 页`
                  : `${outputBlob.pages} pages`}{" "}
                · {formatBytes(outputBlob.blob.size)}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-jk-subtle dark:border-jk-control p-10 text-center text-sm text-jk-muted">
            {t(
              'Load a PDF (or click "Use sample") and click Generate PDF to process locally in your browser.',
              "请加载 PDF 文件（或点击“加载示例”），然后点击“生成 PDF”即可在浏览器本地完成处理。",
            )}
          </div>
        )
      }
    />
  );
}
