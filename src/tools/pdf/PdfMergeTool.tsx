import { useEffect, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { ArrowDown, ArrowUp, Download, Trash2, X } from "lucide-react";
import type { Lang } from "../../data/catalog";
import { tr } from "../../data/i18n";
import { createSamplePdfFile, downloadBlob } from "../../utils/browserHelpers";
import { formatBytes } from "../../utils/fileDetect";
import { PdfFirstPageThumbnail } from "./PdfBasicViews";
import { FileDropBox, ToolFrame } from "../ToolFrame";

interface PdfItem {
  file: File;
  pageCount: number;
}

interface PdfMergeToolProps {
  lang: Lang;
  initialFile?: File | null;
}

export function PdfMergeTool({ lang, initialFile }: PdfMergeToolProps) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  const [pdfs, setPdfs] = useState<PdfItem[]>([]);
  const [output, setOutput] = useState<{
    blob: Blob;
    name: string;
    pages: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const addPdfFiles = async (incoming: File[]) => {
    setError(null);
    const loaded: PdfItem[] = [];
    for (const file of incoming) {
      try {
        const document = await PDFDocument.load(await file.arrayBuffer());
        loaded.push({ file, pageCount: document.getPageCount() });
      } catch {
        setError(
          lang === "zh"
            ? `无法解析 ${file.name}，请确认它是未加密的有效 PDF 文件。`
            : `Could not parse ${file.name}. Ensure it is an unencrypted PDF.`,
        );
      }
    }
    setPdfs((previous) => [...previous, ...loaded]);
  };

  useEffect(() => {
    if (initialFile) void addPdfFiles([initialFile]);
    // The initial file is consumed once per incoming drop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const loadSample = async () => {
    setError(null);
    const first = await createSamplePdfFile("report-part-1.pdf", 2);
    const second = await createSamplePdfFile("report-part-2.pdf", 3);
    await addPdfFiles([first, second]);
  };

  const movePdf = (index: number, direction: -1 | 1) => {
    setPdfs((previous) => {
      const next = [...previous];
      const target = index + direction;
      if (target < 0 || target >= next.length) return previous;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const merge = async () => {
    if (!pdfs.length) return;
    setBusy(true);
    setError(null);
    try {
      const merged = await PDFDocument.create();
      for (const item of pdfs) {
        const source = await PDFDocument.load(await item.file.arrayBuffer());
        const pages = await merged.copyPages(source, source.getPageIndices());
        pages.forEach((page) => merged.addPage(page));
      }
      const bytes = await merged.save();
      const buffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      setOutput({
        blob: new Blob([buffer], { type: "application/pdf" }),
        name: "merged.pdf",
        pages: merged.getPageCount(),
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

  const reset = () => {
    setPdfs([]);
    setOutput(null);
    setError(null);
  };

  return (
    <ToolFrame
      lang={lang}
      leftTitle={t("Input & Options", "输入文件与选项")}
      rightTitle={t("Merge PDF", "合并 PDF")}
      onUseSample={() => void loadSample()}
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
            multiple
            title={t("Add PDF files to merge", "添加要合并的 PDF 文件")}
            subtitle={t(
              "Processed 100% locally via pdf-lib · zero uploads",
              "通过 pdf-lib 100% 本地处理 · 零上传",
            )}
            onFiles={(files) => void addPdfFiles(files)}
          />
          {pdfs.length > 0 && (
            <ul className="divide-y divide-jk-subtle rounded-xl border border-jk-subtle">
              {pdfs.map((item, index) => (
                <li
                  key={`${item.file.name}-${index}`}
                  className="flex items-center justify-between gap-3 px-2.5 py-2.5 text-xs"
                >
                  <PdfFirstPageThumbnail file={item.file} lang={lang} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{item.file.name}</p>
                    <p className="font-mono text-jk-muted">
                      {lang === "zh"
                        ? `${item.pageCount} 页`
                        : `${item.pageCount} pages`}{" "}
                      · {formatBytes(item.file.size)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => movePdf(index, -1)}
                      disabled={index === 0}
                      aria-label={t("Move up", "上移")}
                      className="rounded p-1 hover:bg-jk-surface-subtle disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => movePdf(index, 1)}
                      disabled={index === pdfs.length - 1}
                      aria-label={t("Move down", "下移")}
                      className="rounded p-1 hover:bg-jk-surface-subtle disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPdfs((previous) =>
                          previous.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                      aria-label={t(
                        `Remove ${item.file.name}`,
                        `移除 ${item.file.name}`,
                      )}
                      className="rounded-md p-1.5 text-jk-danger hover:bg-jk-danger-subtle"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {error && (
            <p role="alert" className="rounded-lg bg-jk-danger-subtle px-3 py-2 text-xs text-jk-danger">
              {error}
            </p>
          )}
          {busy && <p role="status" className="text-xs text-jk-brand">{t("Building PDF...", "正在生成 PDF...")}</p>}
          <button
            type="button"
            onClick={() => void merge()}
            disabled={busy || pdfs.length === 0}
            className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand disabled:opacity-40"
          >
            {t("Generate PDF", "生成 PDF")}
          </button>
        </div>
      }
      right={
        output ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-jk-success bg-jk-success-subtle/60 p-5">
              <p className="text-xs font-semibold text-jk-success">{t("PDF ready locally", "PDF 已在本地就绪")}</p>
              <p className="text-base font-bold text-jk-primary">{output.name}</p>
              <p className="text-xs font-mono text-jk-secondary dark:text-jk-muted">
                {lang === "zh" ? `${output.pages} 页` : `${output.pages} pages`} · {formatBytes(output.blob.size)}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-jk-subtle p-10 text-center text-sm text-jk-muted">
            {t(
              'Load PDFs (or click "Use sample") and generate a merged PDF locally.',
              "加载 PDF 文件（或点击“加载示例”），即可在浏览器本地合并。",
            )}
          </div>
        )
      }
    />
  );
}
