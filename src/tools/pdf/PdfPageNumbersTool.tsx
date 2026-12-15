import { useEffect, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { Download, Trash2 } from "lucide-react";
import type { Lang } from '../../data/catalog';
import { tr } from '../../data/i18n';
import { createSamplePdfFile, downloadBlob } from "../../utils/browserHelpers";
import { formatBytes } from "../../utils/fileDetect";
import { numberPdfPages } from "../../utils/pdfAdvanced";
import { EmptyState, OutputCard } from "./PdfAdvancedResultViews";
import { FileDropBox, ToolFrame } from '../ToolFrame';

interface PdfPageNumbersToolProps {
  lang: Lang;
  initialFile?: File | null;
}

export function PdfPageNumbersTool({ lang, initialFile }: PdfPageNumbersToolProps) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  const [file, setFile] = useState<File | null>(null);
  const [start, setStart] = useState(1);
  const [format, setFormat] = useState<"page-of-total" | "number">("page-of-total");
  const [position, setPosition] = useState<
    "bottom-center" | "bottom-right" | "top-center" | "top-right"
  >("bottom-center");
  const [size, setSize] = useState(10);
  const [output, setOutput] = useState<{
    blob: Blob;
    name: string;
    pages: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialFile && (initialFile.type === "application/pdf" || /\.pdf$/i.test(initialFile.name))) {
      setFile(initialFile);
    }
  }, [initialFile]);

  const chooseFiles = (selected: File[]) => {
    const selectedFile = selected.find(
      (candidate) =>
        candidate.type === "application/pdf" || /\.pdf$/i.test(candidate.name),
    );
    if (!selectedFile) {
      setError(t("Choose a valid PDF file.", "请选择有效的 PDF 文件。"));
      return;
    }
    setFile(selectedFile);
    setOutput(null);
    setError(null);
  };

  const reset = () => {
    setFile(null);
    setOutput(null);
    setError(null);
  };

  const generate = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = await numberPdfPages(file, { start, format, position, size });
      const document = await PDFDocument.load(bytes);
      const copy = bytes.slice();
      setOutput({
        blob: new Blob([copy.buffer], { type: "application/pdf" }),
        name: `${file.name.replace(/\.pdf$/i, "")}-numbered.pdf`,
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
      rightTitle={t("PDF Page Numbers", "PDF 页码")}
      onUseSample={() =>
        void createSamplePdfFile("sample-document.pdf", 4).then((sample) =>
          chooseFiles([sample]),
        )
      }
      onReset={reset}
      rightActions={
        output && (
          <button
            type="button"
            onClick={() => downloadBlob(output.blob, output.name)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-jk-brand px-3 py-1.5 text-xs font-semibold text-jk-on-brand hover:bg-jk-brand-hover"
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
              "All processing stays in this browser; files are never uploaded.",
              "所有处理均在浏览器本地完成，不会上传文件。",
            )}
            onFiles={chooseFiles}
          />
          {file && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-jk-subtle px-3 py-2 text-xs">
              <span className="truncate font-medium" title={file.name}>
                {file.name} · {formatBytes(file.size)}
              </span>
              <button
                type="button"
                onClick={() => setFile(null)}
                aria-label={t(`Remove ${file.name}`, `移除 ${file.name}`)}
                className="rounded p-1 text-jk-muted hover:text-jk-danger"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
              {t("Starting number", "起始页码")}
              <input
                type="number"
                min={1}
                max={999999}
                value={start}
                onChange={(event) =>
                  setStart(Math.max(1, Math.min(999999, Number(event.target.value) || 1)))
                }
                className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm text-jk-primary"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
              {t("Format", "格式")}
              <select
                value={format}
                onChange={(event) => setFormat(event.target.value as typeof format)}
                className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm text-jk-primary"
              >
                <option value="page-of-total">{t("Page X of Y", "第 X 页，共 Y 页")}</option>
                <option value="number">{t("Number only", "仅页码")}</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
              {t("Position", "位置")}
              <select
                value={position}
                onChange={(event) => setPosition(event.target.value as typeof position)}
                className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm text-jk-primary"
              >
                <option value="bottom-center">{t("Bottom center", "底部居中")}</option>
                <option value="bottom-right">{t("Bottom right", "右下角")}</option>
                <option value="top-center">{t("Top center", "顶部居中")}</option>
                <option value="top-right">{t("Top right", "右上角")}</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
              {t("Text size (pt)", "字号（pt）")}
              <input
                type="number"
                min={6}
                max={36}
                value={size}
                onChange={(event) =>
                  setSize(Math.max(6, Math.min(36, Number(event.target.value) || 10)))
                }
                className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm text-jk-primary"
              />
            </label>
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-jk-danger-subtle px-3 py-2 text-xs text-jk-danger">
              {error}
            </p>
          )}
          {busy && <p role="status" className="text-xs text-jk-brand">{t("Processing locally…", "正在本地处理…")}</p>}
          <button
            type="button"
            onClick={() => void generate()}
            disabled={!file || busy}
            className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand hover:bg-jk-brand-hover disabled:opacity-40"
          >
            {busy ? t("Preparing PDF…", "正在生成 PDF…") : t("Add page numbers", "添加页码")}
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
