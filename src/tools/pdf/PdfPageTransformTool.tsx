import { useEffect, useState } from "react";
import { PDFDocument, degrees } from "pdf-lib";
import { Download, Trash2 } from "lucide-react";
import type { Lang } from "../../data/catalog";
import { tr } from "../../data/i18n";
import { createSamplePdfFile, downloadBlob } from "../../utils/browserHelpers";
import { formatBytes } from "../../utils/fileDetect";
import { reorderPdfPages } from "../../utils/pdfAdvanced";
import { EmptyState, OutputCard } from "./PdfAdvancedResultViews";
import { FileDropBox, ToolFrame } from "../ToolFrame";

type TransformMode = "rotate" | "reverse";

export function PdfPageTransformTool({
  lang,
  initialFile,
  mode,
}: {
  lang: Lang;
  initialFile?: File | null;
  mode: TransformMode;
}) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  const isRotate = mode === "rotate";
  const [file, setFile] = useState<File | null>(null);
  const [rotateDeg, setRotateDeg] = useState<90 | 180 | 270>(90);
  const [output, setOutput] = useState<{
    blob: Blob;
    name: string;
    pages: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (
      initialFile &&
      (initialFile.type === "application/pdf" || /\.pdf$/i.test(initialFile.name))
    ) {
      setFile(initialFile);
    }
  }, [initialFile]);

  const chooseFile = (selected: File[]) => {
    const candidate = selected.find(
      (item) =>
        item.type === "application/pdf" || /\.pdf$/i.test(item.name),
    );
    if (!candidate) {
      setError(t("Choose a valid PDF file.", "请选择有效的 PDF 文件。"));
      return;
    }
    setFile(candidate);
    setOutput(null);
    setError(null);
  };

  const reset = () => {
    setFile(null);
    setOutput(null);
    setError(null);
  };

  const process = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const source = await PDFDocument.load(await file.arrayBuffer());
      let bytes: Uint8Array;
      if (!isRotate) {
        bytes = await reorderPdfPages(
          file,
          [...source.getPageIndices()].reverse(),
        );
      } else {
        const outputDocument = await PDFDocument.create();
        const pages = await outputDocument.copyPages(
          source,
          source.getPageIndices(),
        );
        pages.forEach((page) => {
          page.setRotation(degrees((page.getRotation().angle + rotateDeg) % 360));
          outputDocument.addPage(page);
        });
        bytes = await outputDocument.save();
      }
      const result = await PDFDocument.load(bytes);
      const copy = bytes.slice();
      setOutput({
        blob: new Blob([copy.buffer], { type: "application/pdf" }),
        name: `${isRotate ? "pdf-rotate" : "pdf-reverse"}-${file.name}`,
        pages: result.getPageCount(),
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

  return (
    <ToolFrame
      lang={lang}
      leftTitle={t("Input & Options", "输入文件与选项")}
      rightTitle={
        isRotate ? t("Rotate PDF", "旋转 PDF") : t("Reverse PDF Pages", "反转 PDF 页序")
      }
      onUseSample={() =>
        void createSamplePdfFile("sample-packet.pdf", 4).then((sample) =>
          chooseFile([sample]),
        )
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
            onFiles={chooseFile}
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
          {isRotate && (
            <div className="flex gap-2">
              {([90, 180, 270] as const).map((degreesValue) => (
                <button
                  key={degreesValue}
                  type="button"
                  onClick={() => setRotateDeg(degreesValue)}
                  aria-pressed={rotateDeg === degreesValue}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    rotateDeg === degreesValue
                      ? "border-jk-brand bg-jk-brand-subtle text-jk-brand"
                      : "border-jk-subtle"
                  }`}
                >
                  {lang === "zh"
                    ? `旋转 ${degreesValue}°`
                    : `Rotate ${degreesValue}°`}
                </button>
              ))}
            </div>
          )}
          {error && (
            <p role="alert" className="rounded-lg bg-jk-danger-subtle px-3 py-2 text-xs text-jk-danger">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={() => void process()}
            disabled={!file || busy}
            className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand disabled:opacity-40"
          >
            {busy ? t("Building PDF...", "正在生成 PDF...") : t("Generate PDF", "生成 PDF")}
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
              "Load a PDF and apply the page transformation locally.",
              "加载 PDF 并在本地应用页面变换。",
            )}
          />
        )
      }
    />
  );
}
