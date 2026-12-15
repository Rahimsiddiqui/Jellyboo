import { useEffect, useState } from "react";
import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import { Download, Trash2 } from "lucide-react";
import type { Lang } from "../../data/catalog";
import { tr } from "../../data/i18n";
import { createSamplePdfFile, downloadBlob } from "../../utils/browserHelpers";
import { formatBytes } from "../../utils/fileDetect";
import { EmptyState, OutputCard } from "./PdfAdvancedResultViews";
import { FileDropBox, ToolFrame } from "../ToolFrame";

type SelectionMode = "extract" | "delete";

interface PdfPageSelectionToolProps {
  lang: Lang;
  initialFile?: File | null;
  mode: SelectionMode;
}

function parsePageRange(input: string, maxPages: number): number[] {
  const indices = new Set<number>();
  const parts = input
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  for (const part of parts) {
    if (part.includes("-")) {
      const [startText, endText] = part.split("-");
      const start = Math.max(1, Number.parseInt(startText, 10) || 1);
      const end = Math.min(maxPages, Number.parseInt(endText, 10) || maxPages);
      for (let page = Math.min(start, end); page <= Math.max(start, end); page += 1) {
        indices.add(page - 1);
      }
    } else {
      const page = Number.parseInt(part, 10);
      if (page >= 1 && page <= maxPages) indices.add(page - 1);
    }
  }
  return [...indices].sort((a, b) => a - b);
}

export function PdfPageSelectionTool({
  lang,
  initialFile,
  mode,
}: PdfPageSelectionToolProps) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  const isExtract = mode === "extract";
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageRange, setPageRange] = useState("1-2");
  const [output, setOutput] = useState<{
    blob: Blob;
    name: string;
    pages: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const chooseFile = async (selected: File) => {
    setError(null);
    try {
      const document = await PDFDocument.load(await selected.arrayBuffer());
      setFile(selected);
      setPageCount(document.getPageCount());
      setOutput(null);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("Could not read this PDF.", "无法读取此 PDF。"),
      );
    }
  };

  useEffect(() => {
    if (
      initialFile &&
      (initialFile.type === "application/pdf" || /\.pdf$/i.test(initialFile.name))
    ) {
      void chooseFile(initialFile);
    }
    // The initial file is consumed once per incoming drop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const reset = () => {
    setFile(null);
    setPageCount(0);
    setOutput(null);
    setError(null);
  };

  const process = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const source = await PDFDocument.load(await file.arrayBuffer());
      const selected = parsePageRange(pageRange, source.getPageCount());
      if (!selected.length) {
        throw new Error(
          t(
            `Enter valid page numbers between 1 and ${source.getPageCount()}.`,
            `请输入 1 到 ${source.getPageCount()} 之间的有效页码。`,
          ),
        );
      }
      const indices = isExtract
        ? selected
        : source.getPageIndices().filter((index) => !selected.includes(index));
      if (!indices.length) {
        throw new Error(
          t(
            "Cannot delete every page in the PDF.",
            "不能删除 PDF 中的所有页面。",
          ),
        );
      }
      const outputDocument = await PDFDocument.create();
      const pages = await outputDocument.copyPages(source, indices);
      pages.forEach((page) => outputDocument.addPage(page));
      const bytes = await outputDocument.save();
      const buffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      setOutput({
        blob: new Blob([buffer], { type: "application/pdf" }),
        name: `${isExtract ? "pdf-split" : "pdf-delete-pages"}-${file.name}`,
        pages: outputDocument.getPageCount(),
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("PDF processing failed", "PDF 处理失败"),
      );
    } finally {
      setBusy(false);
    }
  };

  const splitAllToZip = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const source = await PDFDocument.load(await file.arrayBuffer());
      const zip = new JSZip();
      for (let index = 0; index < source.getPageCount(); index += 1) {
        const single = await PDFDocument.create();
        const [page] = await single.copyPages(source, [index]);
        single.addPage(page);
        zip.file(`page-${index + 1}.pdf`, await single.save());
      }
      const blob = await zip.generateAsync({ type: "blob" });
      downloadBlob(blob, `${file.name.replace(/\.pdf$/i, "")}-pages.zip`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("Could not split this PDF.", "无法拆分此 PDF。"),
      );
    } finally {
      setBusy(false);
    }
  };

  const title = isExtract
    ? t("Split PDF", "拆分 PDF")
    : t("Delete PDF Pages", "删除 PDF 页面");

  return (
    <ToolFrame
      lang={lang}
      leftTitle={t("Input & Options", "输入文件与选项")}
      rightTitle={title}
      onUseSample={() =>
        void createSamplePdfFile("sample-packet.pdf", 4).then(chooseFile)
      }
      onReset={reset}
      rightActions={
        output && (
          <button
            type="button"
            onClick={() => downloadBlob(output.blob, output.name)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-jk-brand px-3 py-1 text-xs font-semibold text-jk-on-brand hover:bg-jk-brand-hover"
          >
            <Download className="h-3.5 w-3.5" />
            {t("Download PDF", "下载 PDF")}
          </button>
        )
      }
      left={
        <div className="space-y-4">
          <FileDropBox
            accept=".pdf,application/pdf"
            title={t("Choose a PDF file", "选择 PDF 文件")}
            subtitle={t(
              "Processed 100% locally via pdf-lib · zero uploads",
              "通过 pdf-lib 100% 本地处理 · 零上传",
            )}
            onFiles={(files) => {
              const candidate = files.find(
                (item) =>
                  item.type === "application/pdf" || /\.pdf$/i.test(item.name),
              );
              if (candidate) void chooseFile(candidate);
              else setError(t("Choose a valid PDF file.", "请选择有效的 PDF 文件。"));
            }}
          />
          {file && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-jk-subtle px-3 py-2 text-xs">
              <span className="truncate font-medium" title={file.name}>
                {file.name} · {formatBytes(file.size)}
              </span>
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setPageCount(0);
                  setOutput(null);
                }}
                aria-label={t(`Remove ${file.name}`, `移除 ${file.name}`)}
                className="rounded p-1 text-jk-muted hover:text-jk-danger"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {file && (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {isExtract
                  ? t("Pages to extract (e.g. 1-2, 4)", "要提取的页码（如 1-2, 4）")
                  : t("Pages to remove (e.g. 2, 4)", "要删除的页码（如 2, 4）")}
              </span>
              <input
                type="text"
                value={pageRange}
                onChange={(event) => setPageRange(event.target.value)}
                aria-describedby="pdf-page-selection-count"
                className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 font-mono text-sm"
              />
              <span id="pdf-page-selection-count" className="text-xs text-jk-muted">
                {t(`PDF has ${pageCount} pages.`, `PDF 共 ${pageCount} 页。`)}
              </span>
            </label>
          )}
          {error && (
            <p role="alert" className="rounded-lg bg-jk-danger-subtle px-3 py-2 text-xs text-jk-danger">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void process()}
              disabled={busy || !file}
              className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand disabled:opacity-40"
            >
              {busy ? t("Building PDF...", "正在生成 PDF...") : t("Generate PDF", "生成 PDF")}
            </button>
            {isExtract && file && (
              <button
                type="button"
                onClick={() => void splitAllToZip()}
                disabled={busy}
                className="h-10 rounded-xl border border-jk-subtle px-4 text-sm font-medium disabled:opacity-40"
              >
                {t("Split all pages into ZIP", "将全部页面拆分为 ZIP")}
              </button>
            )}
          </div>
        </div>
      }
      right={
        output ? (
          <OutputCard output={output} lang={lang} />
        ) : (
          <EmptyState
            lang={lang}
            text={t(
              "Load a PDF and choose the pages to process locally.",
              "加载 PDF 并选择要在本地处理的页面。",
            )}
          />
        )
      }
    />
  );
}
