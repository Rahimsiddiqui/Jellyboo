import { useEffect, useState } from "react";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { Download, Trash2 } from "lucide-react";
import type { Lang } from "../../data/catalog";
import { tr } from "../../data/i18n";
import { createSamplePdfFile, downloadBlob } from "../../utils/browserHelpers";
import { formatBytes } from "../../utils/fileDetect";
import { EmptyState, OutputCard } from "./PdfAdvancedResultViews";
import { FileDropBox, ToolFrame } from "../ToolFrame";

export function PdfWatermarkTool({
  lang,
  initialFile,
}: {
  lang: Lang;
  initialFile?: File | null;
}) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  const [file, setFile] = useState<File | null>(null);
  const [watermarkText, setWatermarkText] = useState(
    lang === "zh" ? "机密文件" : "CONFIDENTIAL",
  );
  const [opacity, setOpacity] = useState(25);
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
      (item) => item.type === "application/pdf" || /\.pdf$/i.test(item.name),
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

  const applyWatermark = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const source = await PDFDocument.load(await file.arrayBuffer());
      const result = await PDFDocument.create();
      const pages = await result.copyPages(source, source.getPageIndices());
      const text = watermarkText || "CONFIDENTIAL";
      if (/^[\x20-\x7E]*$/.test(text)) {
        const font = await result.embedFont(StandardFonts.HelveticaBold);
        pages.forEach((page) => {
          const { width, height } = page.getSize();
          page.drawText(text, {
            x: width * 0.2,
            y: height * 0.45,
            size: 42,
            font,
            color: rgb(0.15, 0.25, 0.45),
            opacity: opacity / 100,
            rotate: degrees(35),
          });
          result.addPage(page);
        });
      } else {
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 220;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas rendering is unavailable.");
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.font = "bold 54px sans-serif";
        context.fillStyle = `rgba(38, 64, 115, ${opacity / 100})`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(text, canvas.width / 2, canvas.height / 2);
        const watermarkBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (blob) =>
              blob ? resolve(blob) : reject(new Error("Could not render the watermark.")),
            "image/png",
          );
        });
        const image = await result.embedPng(await watermarkBlob.arrayBuffer());
        pages.forEach((page) => {
          const { width, height } = page.getSize();
          const drawWidth = Math.min(width * 0.72, 420);
          const drawHeight = (drawWidth * image.height) / image.width;
          page.drawImage(image, {
            x: width * 0.2,
            y: height * 0.42,
            width: drawWidth,
            height: drawHeight,
            rotate: degrees(35),
          });
          result.addPage(page);
        });
      }
      const bytes = await result.save();
      const copy = bytes.slice();
      setOutput({
        blob: new Blob([copy.buffer], { type: "application/pdf" }),
        name: `pdf-watermark-${file.name}`,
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
      rightTitle={t("Watermark PDF", "PDF 添加水印")}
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
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t("Watermark text", "水印文字")}
              </span>
              <input
                type="text"
                value={watermarkText}
                onChange={(event) => setWatermarkText(event.target.value)}
                className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="flex justify-between text-xs text-jk-secondary dark:text-jk-muted">
                <span>{t("Opacity", "不透明度")}</span>
                <span className="font-mono">{opacity}%</span>
              </span>
              <input
                type="range"
                min={5}
                max={80}
                value={opacity}
                onChange={(event) => setOpacity(Number(event.target.value))}
                className="w-full accent-jk-brand"
              />
            </label>
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-jk-danger-subtle px-3 py-2 text-xs text-jk-danger">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={() => void applyWatermark()}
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
              "Load a PDF and add a local watermark.",
              "加载 PDF 并添加本地水印。",
            )}
          />
        )
      }
    />
  );
}
