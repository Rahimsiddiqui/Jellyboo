import { useEffect, useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { ArrowDown, ArrowUp, Download, GripVertical, Trash2 } from "lucide-react";
import type { Lang } from "../../data/catalog";
import { tr } from "../../data/i18n";
import { createSamplePdfFile, downloadBlob } from "../../utils/browserHelpers";
import { formatBytes } from "../../utils/fileDetect";
import { reorderPdfPages } from "../../utils/pdfAdvanced";
import { PageThumbnail } from "./PdfAdvancedPageViews";
import { EmptyState, OutputCard } from "./PdfAdvancedResultViews";
import { FileDropBox, ToolFrame } from "../ToolFrame";

interface PdfOrganizerToolProps {
  lang: Lang;
  initialFile?: File | null;
}

export function PdfOrganizerTool({ lang, initialFile }: PdfOrganizerToolProps) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [order, setOrder] = useState<number[]>([]);
  const [output, setOutput] = useState<{
    blob: Blob;
    name: string;
    pages: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const dragIndex = useRef<number | null>(null);

  useEffect(() => {
    if (initialFile && (initialFile.type === "application/pdf" || /\.pdf$/i.test(initialFile.name))) {
      setFile(initialFile);
    }
  }, [initialFile]);

  useEffect(() => {
    setPageCount(0);
    setOrder([]);
    setOutput(null);
    setError(null);
    if (!file) return;
    let cancelled = false;
    const inspect = async () => {
      try {
        const document = await PDFDocument.load(await file.arrayBuffer());
        if (cancelled) return;
        const count = document.getPageCount();
        setPageCount(count);
        setOrder(Array.from({ length: count }, (_, index) => index));
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : t("Could not read this PDF.", "无法读取此 PDF。"),
          );
        }
      }
    };
    void inspect();
    return () => {
      cancelled = true;
    };
  }, [file]);

  const chooseFiles = (selected: File[]) => {
    const valid = selected.find(
      (candidate) =>
        candidate.type === "application/pdf" || /\.pdf$/i.test(candidate.name),
    );
    if (!valid) {
      setError(t("Choose a valid PDF file.", "请选择有效的 PDF 文件。"));
      return;
    }
    setFile(valid);
    setOutput(null);
    setError(null);
  };

  const loadSample = async () => {
    chooseFiles([await createSamplePdfFile("sample-document.pdf", 4)]);
  };

  const reset = () => {
    setFile(null);
    setOutput(null);
    setError(null);
  };

  const reorder = (from: number, to: number) => {
    setOrder((current) => {
      if (to < 0 || to >= current.length || from < 0 || from >= current.length) {
        return current;
      }
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setOutput(null);
  };

  const generate = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await reorderPdfPages(file, order);
      const document = await PDFDocument.load(bytes);
      const copy = bytes.slice();
      setOutput({
        blob: new Blob([copy.buffer], { type: "application/pdf" }),
        name: `${file.name.replace(/\.pdf$/i, "")}-reordered.pdf`,
        pages: document.getPageCount(),
      });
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

  return (
    <ToolFrame
      lang={lang}
      leftTitle={t("PDF & Options", "PDF 与选项")}
      rightTitle={t("PDF Reorder & Organizer", "PDF 页面排序与整理")}
      onUseSample={() => void loadSample()}
      onReset={reset}
      rightActions={
        <div className="flex items-center gap-2">
          {busy && (
            <span role="status" aria-live="polite" className="text-xs text-jk-brand">
              {t("Processing locally…", "正在本地处理…")}
            </span>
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
            title={t("Choose a PDF file", "选择 PDF 文件")}
            subtitle={t(
              "All processing stays in this browser; files are never uploaded.",
              "所有处理均在浏览器本地完成，不会上传文件。",
            )}
            onFiles={chooseFiles}
          />
          {file && (
            <ul className="space-y-2">
              <li className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-jk-subtle px-3 py-2 text-xs">
                <span className="truncate font-medium" title={file.name}>
                  {file.name} · {formatBytes(file.size)}
                </span>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  aria-label={t(`Remove ${file.name}`, `移除 ${file.name}`)}
                  className="shrink-0 rounded p-1 text-jk-muted hover:text-jk-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            </ul>
          )}
          {file && pageCount > 0 && (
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
                      if (dragIndex.current !== null) {
                        reorder(dragIndex.current, position);
                      }
                      dragIndex.current = null;
                    }}
                    className="flex items-center gap-2 rounded-lg border border-jk-subtle bg-jk-surface p-2"
                  >
                    <GripVertical
                      className="h-4 w-4 shrink-0 cursor-grab text-jk-muted"
                      aria-hidden="true"
                    />
                    <PageThumbnail file={file} pageIndex={pageIndex} />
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
          {error && (
            <p role="alert" className="rounded-lg bg-jk-danger-subtle px-3 py-2 text-xs text-jk-danger">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={() => void generate()}
            disabled={!file || !order.length || busy}
            className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand hover:bg-jk-brand-hover disabled:opacity-40"
          >
            {busy
              ? t("Preparing PDF…", "正在生成 PDF…")
              : t("Export reordered PDF", "导出排序后的 PDF")}
          </button>
        </div>
      }
      right={
        output ? (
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
