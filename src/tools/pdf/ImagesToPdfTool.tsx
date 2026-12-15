import { useEffect, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { Download, Trash2 } from "lucide-react";
import type { Lang } from "../../data/catalog";
import { tr } from "../../data/i18n";
import {
  createSampleImageFile,
  downloadBlob,
} from "../../utils/browserHelpers";
import { formatBytes } from "../../utils/fileDetect";
import { EmptyState, OutputCard } from "./PdfAdvancedResultViews";
import { FileDropBox, ToolFrame } from "../ToolFrame";

export function ImagesToPdfTool({
  lang,
  initialFile,
}: {
  lang: Lang;
  initialFile?: File | null;
}) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  const [images, setImages] = useState<File[]>([]);
  const [pageSize, setPageSize] = useState<"a4" | "letter">("a4");
  const [output, setOutput] = useState<{
    blob: Blob;
    name: string;
    pages: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialFile?.type.startsWith("image/")) {
      setImages([initialFile]);
    }
  }, [initialFile]);

  const loadSample = async () => {
    const first = await createSampleImageFile("slide-1.png");
    const second = await createSampleImageFile("slide-2.png");
    setImages([first, second]);
    setOutput(null);
    setError(null);
  };

  const reset = () => {
    setImages([]);
    setOutput(null);
    setError(null);
  };

  const createPdf = async () => {
    if (!images.length) return;
    setBusy(true);
    setError(null);
    try {
      const outputDocument = await PDFDocument.create();
      const [pageWidth, pageHeight] =
        pageSize === "a4" ? [595.28, 841.89] : [612, 792];
      for (const file of images) {
        const url = URL.createObjectURL(file);
        try {
          const image = await new Promise<HTMLImageElement>((resolve, reject) => {
            const element = new Image();
            element.onload = () => resolve(element);
            element.onerror = () => reject(new Error(`Unable to decode ${file.name}.`));
            element.src = url;
          });
          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Canvas rendering is unavailable.");
          context.drawImage(image, 0, 0);
          const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
              (result) =>
                result ? resolve(result) : reject(new Error("Could not encode the image.")),
              "image/png",
            );
          });
          const embedded = await outputDocument.embedPng(await blob.arrayBuffer());
          const page = outputDocument.addPage([pageWidth, pageHeight]);
          const margin = 36;
          const scale = Math.min(
            (pageWidth - margin * 2) / embedded.width,
            (pageHeight - margin * 2) / embedded.height,
          );
          const drawWidth = embedded.width * scale;
          const drawHeight = embedded.height * scale;
          page.drawImage(embedded, {
            x: (pageWidth - drawWidth) / 2,
            y: (pageHeight - drawHeight) / 2,
            width: drawWidth,
            height: drawHeight,
          });
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      const bytes = await outputDocument.save();
      const copy = bytes.slice();
      setOutput({
        blob: new Blob([copy.buffer], { type: "application/pdf" }),
        name: "images-combined.pdf",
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

  return (
    <ToolFrame
      lang={lang}
      leftTitle={t("Input & Options", "输入文件与选项")}
      rightTitle={t("Images to PDF", "图片转 PDF")}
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
            accept="image/*"
            multiple
            title={t("Add JPG, PNG, or WebP images", "添加 JPG、PNG 或 WebP 图片")}
            subtitle={t(
              "Combine multiple images into a single local PDF",
              "在本地将多张图片合成为单个 PDF",
            )}
            onFiles={(files) => {
              const validImages = files.filter((file) => file.type.startsWith("image/"));
              if (!validImages.length) {
                setError(t("Choose image files.", "请选择图片文件。"));
                return;
              }
              setImages((previous) => [...previous, ...validImages]);
              setOutput(null);
              setError(null);
            }}
          />
          {images.length > 0 && (
            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                  {t("Page size", "页面尺寸")}
                </span>
                <select
                  value={pageSize}
                  onChange={(event) => setPageSize(event.target.value as typeof pageSize)}
                  className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm"
                >
                  <option value="a4">A4 (595 × 842 pt)</option>
                  <option value="letter">
                    {t("US Letter (612 × 792 pt)", "美式信纸 Letter (612 × 792 pt)")}
                  </option>
                </select>
              </label>
              <ul className="divide-y divide-jk-subtle rounded-xl border border-jk-subtle">
                {images.map((image, index) => (
                  <li
                    key={`${image.name}-${index}`}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <span className="truncate font-medium">
                      {index + 1}. {image.name} ({formatBytes(image.size)})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setImages((previous) =>
                          previous.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                      aria-label={t(`Remove ${image.name}`, `移除 ${image.name}`)}
                      className="p-1 text-jk-muted hover:text-jk-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {error && (
            <p role="alert" className="rounded-lg bg-jk-danger-subtle px-3 py-2 text-xs text-jk-danger">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={() => void createPdf()}
            disabled={!images.length || busy}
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
              "Load images (or click Use sample) and generate a PDF locally.",
              "加载图片（或点击加载示例），即可在本地生成 PDF。",
            )}
          />
        )
      }
    />
  );
}
