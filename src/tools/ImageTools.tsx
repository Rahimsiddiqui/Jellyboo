import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import JSZip from 'jszip';
import { Download, FlipHorizontal, FlipVertical, Loader2, Package, RotateCw, X } from 'lucide-react';
import type { Lang } from '../data/catalog';
import { tr } from '../data/i18n';
import { createSampleImageFile, downloadBlob } from '../utils/browserHelpers';
import { formatBytes } from '../utils/fileDetect';
import { parseHex, rgbToHex, rgbToHsl } from '../utils/designMath';
import { CopyButton, FileDropBox, ToolFrame } from './ToolFrame';

interface ImageToolProps {
  slug: string;
  lang: Lang;
  initialFile?: File | null;
}

interface ProcessedImage {
  name: string;
  originalSize: number;
  outputSize: number;
  width: number;
  height: number;
  origWidth: number;
  origHeight: number;
  originalUrl: string;
  outputUrl: string;
  blob: Blob;
}

interface NormalizedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface LoadedImage {
  image: HTMLImageElement;
  url: string;
}

function loadImgFromFile(file: File): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ image: img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Unable to decode ${file.name}`));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b ?? new Blob()), mime, quality);
  });
}

export function ImageTools({ slug, lang, initialFile }: ImageToolProps) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  const [files, setFiles] = useState<File[]>([]);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string | null>(null);
  const [results, setResults] = useState<ProcessedImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [processError, setProcessError] = useState<string | null>(null);
  const activeUrlsRef = useRef<string[]>([]);

  const revokeUrls = useCallback((urls: string[]) => {
    for (const u of urls) {
      try {
        URL.revokeObjectURL(u);
      } catch {
        // ignore already-revoked URLs
      }
    }
  }, []);

  const replaceActiveUrls = useCallback(
    (nextUrls: string[]) => {
      revokeUrls(activeUrlsRef.current);
      activeUrlsRef.current = nextUrls;
    },
    [revokeUrls]
  );

  useEffect(() => {
    return () => {
      revokeUrls(activeUrlsRef.current);
      activeUrlsRef.current = [];
    };
  }, [revokeUrls]);

  // Compress / Convert / Resize options
  const [format, setFormat] = useState<'keep' | 'image/jpeg' | 'image/webp' | 'image/png'>(
    slug === 'image-convert' ? 'image/webp' : 'keep'
  );
  const [quality, setQuality] = useState(80);
  const [targetKb, setTargetKb] = useState('');
  const [maxWidth, setMaxWidth] = useState('');

  // Resize specific
  const [resizeMode, setResizeMode] = useState<'pixels' | 'percent' | 'preset'>('pixels');
  const [targetWidth, setTargetWidth] = useState(1200);
  const [targetHeight, setTargetHeight] = useState(800);
  const [scalePct, setScalePct] = useState(50);
  const [lockAspect, setLockAspect] = useState(true);
  const [origDims, setOrigDims] = useState<{ w: number; h: number } | null>(null);

  // Rotate specific
  const [rotationDeg, setRotationDeg] = useState(90);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  // Crop specific
  const [cropAspect, setCropAspect] = useState<'free' | '1:1' | '16:9' | '4:3' | '9:16'>('free');
  const [cropCircle, setCropCircle] = useState(false);
  const [cropRect, setCropRect] = useState({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 });

  // Photo Editor filters
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [grayscale, setGrayscale] = useState(0);
  const [sepia, setSepia] = useState(0);
  const [blurPx, setBlurPx] = useState(0);

  // Image Redact
  const [redactRegions, setRedactRegions] = useState<NormalizedRect[]>([]);
  const [draftRedactRegion, setDraftRedactRegion] = useState<NormalizedRect | null>(null);
  const [redactMode, setRedactMode] = useState<'pixelate' | 'solid'>('solid');
  const [redactBlockSize, setRedactBlockSize] = useState(18);
  const [redactColor, setRedactColor] = useState('#111827');
  const redactStartRef = useRef<{ x: number; y: number } | null>(null);

  // Color Picker specific
  const pickerCanvasRef = useRef<HTMLCanvasElement>(null);
  const [pickedHex, setPickedHex] = useState('#2563EB');
  const [dominantColors, setDominantColors] = useState<string[]>([]);

  // Compare slider for Image Compressor
  const [comparePos, setComparePos] = useState(50);

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      setFiles([initialFile]);
    }
  }, [initialFile]);

  useEffect(() => {
    if (slug !== 'image-redact' || !files[0]) {
      setSourcePreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(files[0]);
    setSourcePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [files, slug]);

  const handleUseSample = async () => {
    const sample = await createSampleImageFile();
    setFiles([sample]);
    setRedactRegions([]);
    setDraftRedactRegion(null);
  };

  const handleReset = () => {
    replaceActiveUrls([]);
    setFiles([]);
    setResults([]);
    setProcessError(null);
    setQuality(80);
    setTargetKb('');
    setMaxWidth('');
    setRotationDeg(90);
    setFlipH(false);
    setFlipV(false);
    setBrightness(100);
    setContrast(100);
    setSaturate(100);
    setGrayscale(0);
    setSepia(0);
    setBlurPx(0);
    setDominantColors([]);
    setRedactRegions([]);
    setDraftRedactRegion(null);
    setRedactMode('solid');
    setRedactBlockSize(18);
    setRedactColor('#111827');
  };

  const getRedactPoint = (event: PointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)),
    };
  };

  const commitRedactRegion = (region: NormalizedRect) => {
    if (region.w >= 0.008 && region.h >= 0.008) {
      setRedactRegions((current) => [...current, region]);
    }
    setDraftRedactRegion(null);
  };

  const handleRedactPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = getRedactPoint(event);
    redactStartRef.current = point;
    setDraftRedactRegion({ x: point.x, y: point.y, w: 0, h: 0 });
  };

  const handleRedactPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const start = redactStartRef.current;
    if (!start) return;
    const point = getRedactPoint(event);
    setDraftRedactRegion({
      x: Math.min(start.x, point.x),
      y: Math.min(start.y, point.y),
      w: Math.abs(point.x - start.x),
      h: Math.abs(point.y - start.y),
    });
  };

  const handleRedactPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    const start = redactStartRef.current;
    if (!start) return;
    redactStartRef.current = null;
    const point = getRedactPoint(event);
    commitRedactRegion({
      x: Math.min(start.x, point.x),
      y: Math.min(start.y, point.y),
      w: Math.abs(point.x - start.x),
      h: Math.abs(point.y - start.y),
    });
  };

  const handleRedactKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setDraftRedactRegion(null);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (draftRedactRegion) {
        commitRedactRegion(draftRedactRegion);
      } else {
        setDraftRedactRegion({ x: 0.4, y: 0.4, w: 0.2, h: 0.2 });
      }
      return;
    }
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    const step = event.shiftKey ? 0.02 : 0.005;
    setDraftRedactRegion((current) => {
      const rect = current
        ? { ...current }
        : { x: 0.4, y: 0.4, w: 0.2, h: 0.2 };
      if (event.shiftKey) {
        if (event.key === 'ArrowRight') rect.w = Math.min(1 - rect.x, rect.w + step);
        if (event.key === 'ArrowDown') rect.h = Math.min(1 - rect.y, rect.h + step);
        if (event.key === 'ArrowLeft') rect.w = Math.max(0.01, rect.w - step);
        if (event.key === 'ArrowUp') rect.h = Math.max(0.01, rect.h - step);
      } else {
        if (event.key === 'ArrowRight') rect.x = Math.min(1 - rect.w, rect.x + step);
        if (event.key === 'ArrowDown') rect.y = Math.min(1 - rect.h, rect.y + step);
        if (event.key === 'ArrowLeft') rect.x = Math.max(0, rect.x - step);
        if (event.key === 'ArrowUp') rect.y = Math.max(0, rect.y - step);
      }
      return { ...rect };
    });
  };

  // Update original dimensions when first file changes
  useEffect(() => {
    if (files.length === 0) {
      setOrigDims(null);
      replaceActiveUrls([]);
      setResults([]);
      setProcessError(null);
      return;
    }
    let cancelled = false;
    loadImgFromFile(files[0])
      .then(({ image, url }) => {
        try {
          if (cancelled) return;
          setOrigDims({ w: image.naturalWidth, h: image.naturalHeight });
          if (slug === 'image-resize' && files.length === 1) {
            setTargetWidth(image.naturalWidth);
            setTargetHeight(image.naturalHeight);
          }
        } finally {
          URL.revokeObjectURL(url);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [files, slug, replaceActiveUrls]);

  // Process images whenever files or parameters change (except color-picker)
  useEffect(() => {
    if (files.length === 0 || slug === 'image-color-picker') {
      setBusy(false);
      return;
    }
    if (slug === 'image-redact' && redactRegions.length === 0) {
      setBusy(false);
      setProcessError(null);
      replaceActiveUrls([]);
      setResults([]);
      return;
    }
    let cancelled = false;
    setBusy(true);
    setProcessError(null);

    const run = async () => {
      const nextResults: ProcessedImage[] = [];
      const createdUrls: string[] = [];
      let failedCount = 0;
      let processingError: string | null = null;

      for (let idx = 0; idx < files.length; idx++) {
        const file = files[idx];
        if (cancelled) break;
        let origUrl = '';
        try {
          const loadedImage = await loadImgFromFile(file);
          const img = loadedImage.image;
          origUrl = loadedImage.url;
          if (cancelled) {
            URL.revokeObjectURL(origUrl);
            break;
          }
          const ow = img.naturalWidth;
          const oh = img.naturalHeight;

          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(origUrl);
            failedCount++;
            continue;
          }

          let outW = ow;
          let outH = oh;

          if (slug === 'image-compress' || slug === 'image-convert') {
            const maxW = parseInt(maxWidth, 10);
            if (maxW > 0 && ow > maxW) {
              outW = maxW;
              outH = Math.round((oh * maxW) / ow);
            }
            canvas.width = outW;
            canvas.height = outH;
            ctx.drawImage(img, 0, 0, outW, outH);
          } else if (slug === 'image-resize') {
            if (resizeMode === 'percent') {
              outW = Math.max(1, Math.round((ow * scalePct) / 100));
              outH = Math.max(1, Math.round((oh * scalePct) / 100));
            } else {
              outW = Math.max(1, targetWidth);
              outH = Math.max(1, targetHeight);
            }
            canvas.width = outW;
            canvas.height = outH;
            ctx.drawImage(img, 0, 0, outW, outH);
          } else if (slug === 'image-rotate') {
            const rad = (rotationDeg * Math.PI) / 180;
            const sin = Math.abs(Math.sin(rad));
            const cos = Math.abs(Math.cos(rad));
            outW = Math.round(ow * cos + oh * sin);
            outH = Math.round(ow * sin + oh * cos);
            canvas.width = outW;
            canvas.height = outH;
            ctx.translate(outW / 2, outH / 2);
            ctx.rotate(rad);
            ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
            ctx.drawImage(img, -ow / 2, -oh / 2);
          } else if (slug === 'image-crop') {
            const sx = Math.round(cropRect.x * ow);
            const sy = Math.round(cropRect.y * oh);
            const sw = Math.max(1, Math.round(cropRect.w * ow));
            const sh = Math.max(1, Math.round(cropRect.h * oh));
            outW = sw;
            outH = sh;
            canvas.width = outW;
            canvas.height = outH;
            if (cropCircle) {
              ctx.beginPath();
              ctx.arc(outW / 2, outH / 2, Math.min(outW, outH) / 2, 0, Math.PI * 2);
              ctx.clip();
            }
            ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
          } else if (slug === 'photo-editor') {
            canvas.width = ow;
            canvas.height = oh;
            ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) grayscale(${grayscale}%) sepia(${sepia}%) blur(${blurPx}px)`;
            ctx.drawImage(img, 0, 0);
          } else if (slug === 'image-redact') {
            canvas.width = ow;
            canvas.height = oh;
            ctx.drawImage(img, 0, 0);
            for (const region of redactRegions) {
              const sx = Math.round(region.x * ow);
              const sy = Math.round(region.y * oh);
              const sw = Math.max(1, Math.round(region.w * ow));
              const sh = Math.max(1, Math.round(region.h * oh));
              if (redactMode === 'solid') {
                ctx.fillStyle = redactColor;
                ctx.fillRect(sx, sy, sw, sh);
                continue;
              }

              const pixelCanvas = document.createElement('canvas');
              const pixelWidth = Math.max(1, Math.ceil(sw / redactBlockSize));
              const pixelHeight = Math.max(1, Math.ceil(sh / redactBlockSize));
              pixelCanvas.width = pixelWidth;
              pixelCanvas.height = pixelHeight;
              const pixelCtx = pixelCanvas.getContext('2d');
              if (!pixelCtx) {
                processingError = t(
                  'Pixelation is unavailable in this browser.',
                  '当前浏览器无法执行像素化处理。'
                );
                throw new Error('Pixelation canvas is unavailable.');
              }
              pixelCtx.drawImage(img, sx, sy, sw, sh, 0, 0, pixelWidth, pixelHeight);
              ctx.imageSmoothingEnabled = false;
              ctx.drawImage(pixelCanvas, 0, 0, pixelWidth, pixelHeight, sx, sy, sw, sh);
              ctx.imageSmoothingEnabled = true;
            }
          }

          const keepOrigUrl = slug === 'image-compress' && idx === 0;
          if (keepOrigUrl) {
            createdUrls.push(origUrl);
          } else {
            URL.revokeObjectURL(origUrl);
            origUrl = '';
          }

          let outMime =
            format === 'keep'
              ? file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/jpeg'
                ? file.type
                : 'image/png'
              : format;
          if (slug === 'image-crop' && cropCircle) outMime = 'image/png';

          let blob = await canvasToBlob(canvas, outMime, quality / 100);

          // Target KB binary search for JPEG/WebP
          const targetBytes = parseFloat(targetKb) * 1024;
          if (
            slug === 'image-compress' &&
            Number.isFinite(targetBytes) &&
            targetBytes > 0 &&
            (outMime === 'image/jpeg' || outMime === 'image/webp' || format === 'keep')
          ) {
            const searchMime = outMime === 'image/png' ? 'image/jpeg' : outMime;
            let lo = 0.08;
            let hi = 0.96;
            for (let iter = 0; iter < 7; iter++) {
              if (cancelled) break;
              const mid = (lo + hi) / 2;
              const trial = await canvasToBlob(canvas, searchMime, mid);
              blob = trial;
              if (trial.size > targetBytes) hi = mid;
              else lo = mid;
            }
            outMime = searchMime;
          }

          if (cancelled) break;

          const ext = outMime === 'image/jpeg' ? 'jpg' : outMime === 'image/webp' ? 'webp' : 'png';
          const base = file.name.replace(/\.[^.]+$/, '');
          const outputUrl = URL.createObjectURL(blob);
          createdUrls.push(outputUrl);

          nextResults.push({
            name: `${base}${slug === 'image-redact' ? '-redacted' : ''}.${ext}`,
            originalSize: file.size,
            outputSize: blob.size,
            width: outW,
            height: outH,
            origWidth: ow,
            origHeight: oh,
            originalUrl: origUrl,
            outputUrl,
            blob,
          });
        } catch {
          if (origUrl) URL.revokeObjectURL(origUrl);
          failedCount++;
        }
      }

      if (cancelled) {
        revokeUrls(createdUrls);
        return;
      }

      replaceActiveUrls(createdUrls);
      setResults(nextResults);
      if (failedCount > 0 && nextResults.length === 0) {
        setProcessError(
          processingError ?? tr(
            lang,
            'Could not decode the selected image file.',
            '无法解码所选图片文件，请确认格式有效。'
          )
        );
      }
      setBusy(false);
    };

    const timer = setTimeout(run, 80);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    files,
    slug,
    format,
    quality,
    targetKb,
    maxWidth,
    resizeMode,
    targetWidth,
    targetHeight,
    scalePct,
    rotationDeg,
    flipH,
    flipV,
    cropRect,
    cropCircle,
    brightness,
    contrast,
    saturate,
    grayscale,
    sepia,
    blurPx,
    redactRegions,
    redactMode,
    redactBlockSize,
    redactColor,
    lang,
    replaceActiveUrls,
    revokeUrls,
  ]);

  // Draw image onto picker canvas & compute dominant palette
  useEffect(() => {
    if (slug !== 'image-color-picker' || files.length === 0) return;
    let cancelled = false;
    loadImgFromFile(files[0])
      .then(({ image, url }) => {
        try {
          if (cancelled || !pickerCanvasRef.current) return;
          const canvas = pickerCanvasRef.current;
          const maxW = 540;
          const scale = Math.min(1, maxW / image.naturalWidth);
          canvas.width = Math.round(image.naturalWidth * scale);
          canvas.height = Math.round(image.naturalHeight * scale);
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          const buckets = new Map<string, number>();
          for (let i = 0; i < data.length; i += 4 * 16) {
            const r = Math.round(data[i] / 32) * 32;
            const g = Math.round(data[i + 1] / 32) * 32;
            const b = Math.round(data[i + 2] / 32) * 32;
            const hex = rgbToHex({ r, g, b });
            buckets.set(hex, (buckets.get(hex) ?? 0) + 1);
          }
          const top = Array.from(buckets.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([hex]) => hex);
          setDominantColors(top);
        } finally {
          URL.revokeObjectURL(url);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [files, slug]);

  const handleDownloadZip = async () => {
    if (results.length === 0) return;
    const zip = new JSZip();
    results.forEach((r, i) => {
      zip.file(`${i + 1}-${r.name}`, r.blob);
    });
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(zipBlob, `jellyboo-${slug}.zip`);
  };

  const applyAspectPreset = (preset: typeof cropAspect) => {
    setCropAspect(preset);
    if (preset === 'free') return;
    const [aw, ah] = preset.split(':').map(Number);
    const imgRatio = origDims ? origDims.w / origDims.h : 1;
    const targetRatio = aw / ah;
    let w = 0.8;
    let h = (w * imgRatio) / targetRatio;
    if (h > 0.85) {
      h = 0.85;
      w = (h * targetRatio) / imgRatio;
    }
    setCropRect({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
  };

  if (slug === 'image-color-picker') {
    const rgb = parseHex(pickedHex) ?? { r: 37, g: 99, b: 235 };
    const hsl = rgbToHsl(rgb);
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Image Canvas', '图片画布')}
        rightTitle={t('Sampled Colors', '取色结果')}
        onUseSample={handleUseSample}
        onReset={handleReset}
        left={
          <div className="space-y-4">
            <FileDropBox
              accept="image/*"
              title={t('Choose an image to sample', '选择要取色的图片')}
              subtitle={t('Click any pixel on the canvas below to copy its color', '点击下方画布任意像素即可读取色值')}
              onFiles={(f) => setFiles([f[0]])}
            />
            {files.length > 0 && (
              <canvas
                ref={pickerCanvasRef}
                onClick={(e) => {
                  const canvas = pickerCanvasRef.current;
                  if (!canvas) return;
                  const rect = canvas.getBoundingClientRect();
                  const x = Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width);
                  const y = Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height);
                  const ctx = canvas.getContext('2d');
                  if (!ctx) return;
                  const p = ctx.getImageData(x, y, 1, 1).data;
                  setPickedHex(rgbToHex({ r: p[0], g: p[1], b: p[2] }));
                }}
                className="w-full rounded-xl border border-jk-subtle dark:border-jk-control cursor-crosshair"
              />
            )}
          </div>
        }
        right={
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-xl border border-jk-subtle dark:border-jk-control shrink-0"
                style={{ backgroundColor: pickedHex }}
              />
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-base font-bold text-jk-primary">
                    {pickedHex}
                  </span>
                  <CopyButton text={pickedHex} lang={lang} />
                </div>
                <p className="font-mono text-xs text-jk-muted">
                  rgb({rgb.r}, {rgb.g}, {rgb.b}) · hsl({hsl.h}°, {hsl.s}%, {hsl.l}%)
                </p>
              </div>
            </div>

            {dominantColors.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-jk-subtle">
                <h3 className="text-xs font-semibold text-jk-secondary dark:text-jk-muted">
                  {t('Dominant Palette', '主色调色板')}
                </h3>
                <div className="grid grid-cols-3 gap-2.5">
                  {dominantColors.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setPickedHex(hex)}
                      className="flex items-center gap-2 p-2 rounded-lg border border-jk-subtle dark:border-jk-control hover:border-jk-brand transition-colors"
                    >
                      <span
                        className="w-5 h-5 rounded-md border border-jk-subtle/70 shrink-0"
                        style={{ backgroundColor: hex }}
                      />
                      <span className="font-mono text-xs text-jk-secondary dark:text-jk-muted">{hex}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        }
      />
    );
  }

  return (
    <ToolFrame
      lang={lang}
      leftTitle={t('Source & Controls', '源文件与参数')}
      rightTitle={t('Processed Output', '处理结果')}
      onUseSample={handleUseSample}
      onReset={handleReset}
      rightActions={
        <div className="flex items-center gap-2">
          {busy && (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-jk-brand-subtle text-jk-brand text-xs font-medium"
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{t('Processing...', '处理中...')}</span>
            </span>
          )}
          {results.length > 1 ? (
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold hover:bg-jk-brand-hover disabled:opacity-50 transition-colors"
            >
              <Package className="w-3.5 h-3.5" />
              <span>{t(`Download ZIP (${results.length})`, `打包下载 ZIP (${results.length})`)}</span>
            </button>
          ) : results.length === 1 ? (
            <button
              type="button"
              onClick={() => downloadBlob(results[0].blob, results[0].name)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold hover:bg-jk-brand-hover disabled:opacity-50 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('Download', '下载')}</span>
            </button>
          ) : null}
        </div>
      }
      left={
        <div className="space-y-5">
          <FileDropBox
            accept="image/*"
            multiple={slug === 'image-compress' || slug === 'image-resize' || slug === 'image-convert'}
            title={t('Choose image(s)', '选择图片')}
            subtitle={t('Drop JPG, PNG, or WebP here, or click Use sample above', '拖入 JPG、PNG 或 WebP 图片，或点击上方加载示例')}
            onFiles={(f) => {
              setFiles(f);
              setRedactRegions([]);
              setDraftRedactRegion(null);
            }}
          />

          {files.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-jk-muted">
                <span>{t(`${files.length} file(s) queued`, `已选择 ${files.length} 个文件`)}</span>
              </div>
              <ul className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl max-h-36 overflow-y-auto">
                {files.map((f, idx) => (
                  <li key={`${f.name}-${idx}`} className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs">
                    <span className="truncate font-medium text-jk-primary">{f.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-jk-muted">{formatBytes(f.size)}</span>
                      <button
                        type="button"
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={t(`Remove ${f.name}`, `移除 ${f.name}`)}
                        className="p-1 rounded text-jk-muted hover:text-jk-danger hover:bg-jk-danger-subtle transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {slug === 'image-redact' && (
            <div className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                  {t('Redaction style', '遮挡方式')}
                </span>
                <select
                  value={redactMode}
                  onChange={(e) => setRedactMode(e.target.value as typeof redactMode)}
                  className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-sm text-jk-primary"
                >
                  <option value="solid">{t('Solid cover (recommended for privacy)', '纯色遮挡（更适合保护隐私）')}</option>
                  <option value="pixelate">{t('Pixelate', '像素化')}</option>
                </select>
              </label>

              {redactMode === 'solid' ? (
                <label className="flex items-center justify-between gap-3 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                  <span>{t('Cover color', '遮挡颜色')}</span>
                  <input
                    type="color"
                    value={redactColor}
                    onChange={(e) => setRedactColor(e.target.value)}
                    aria-label={t('Redaction cover color', '遮挡颜色')}
                    className="h-9 w-14 rounded border border-jk-subtle dark:border-jk-control bg-jk-surface"
                  />
                </label>
              ) : (
                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted">
                    <span>{t('Pixel block size', '像素块大小')}</span>
                    <span className="font-mono tabular-nums">{redactBlockSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={64}
                    step={4}
                    value={redactBlockSize}
                    onChange={(e) => setRedactBlockSize(Number(e.target.value))}
                    aria-label={t('Pixel block size', '像素块大小')}
                    className="w-full accent-jk-brand"
                  />
                </label>
              )}

              <div className="space-y-2">
                <p id="redact-selection-help" className="text-xs text-jk-muted leading-relaxed">
                  {t(
                    'Drag on the image to mark areas. Keyboard: press Enter to start a centered area, use arrow keys to move and Shift + arrows to resize, then Enter to apply. Press Escape to cancel.',
                    '在图片上拖动以标记区域。键盘操作：按 Enter 创建居中区域，使用方向键移动、Shift + 方向键调整大小，再按 Enter 应用；按 Escape 取消。'
                  )}
                </p>
                {sourcePreviewUrl && (
                  <div className="rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/50 p-2 overflow-auto">
                    <div className="relative inline-block max-w-full align-top">
                      <img
                        src={sourcePreviewUrl}
                        alt={t('Image area selection preview', '图片区域选择预览')}
                        draggable={false}
                        className="block max-h-[420px] max-w-full select-none"
                      />
                      <svg
                        viewBox="0 0 1000 1000"
                        preserveAspectRatio="none"
                        role="application"
                        aria-label={t('Redaction area selector', '遮挡区域选择器')}
                        aria-describedby="redact-selection-help"
                        aria-keyshortcuts="Enter Escape ArrowUp ArrowDown ArrowLeft ArrowRight Shift+ArrowUp Shift+ArrowDown Shift+ArrowLeft Shift+ArrowRight"
                        tabIndex={0}
                        onPointerDown={handleRedactPointerDown}
                        onPointerMove={handleRedactPointerMove}
                        onPointerUp={handleRedactPointerUp}
                        onPointerCancel={() => {
                          redactStartRef.current = null;
                          setDraftRedactRegion(null);
                        }}
                        onKeyDown={handleRedactKeyDown}
                        className="absolute inset-0 h-full w-full touch-none cursor-crosshair rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-jk-focus"
                      >
                        {[...redactRegions, ...(draftRedactRegion ? [draftRedactRegion] : [])].map((region, index) => (
                          <rect
                            key={`${index}-${region.x}-${region.y}`}
                            x={region.x * 1000}
                            y={region.y * 1000}
                            width={region.w * 1000}
                            height={region.h * 1000}
                            fill="#c2410c"
                            fillOpacity={draftRedactRegion && index === redactRegions.length ? 0.18 : 0.28}
                            stroke="#c2410c"
                            strokeWidth="3"
                            strokeDasharray={draftRedactRegion && index === redactRegions.length ? '10 6' : undefined}
                            vectorEffect="non-scaling-stroke"
                            pointerEvents="none"
                          />
                        ))}
                      </svg>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span role="status" aria-live="polite" className="text-xs text-jk-muted">
                    {t(`${redactRegions.length} areas marked`, `已标记 ${redactRegions.length} 个区域`)}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setRedactRegions((current) => current.slice(0, -1))}
                      disabled={redactRegions.length === 0}
                      className="text-xs font-medium text-jk-muted hover:text-jk-primary disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {t('Undo last', '撤销上一个')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRedactRegions([]);
                        setDraftRedactRegion(null);
                      }}
                      disabled={redactRegions.length === 0 && !draftRedactRegion}
                      className="text-xs font-medium text-jk-muted hover:text-jk-danger disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {t('Clear areas', '清除标记')}
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-jk-muted leading-relaxed">
                  {t(
                    'Pixelation can leave details recognizable. Use a solid cover for sensitive information.',
                    '像素化后仍可能辨认出细节。处理敏感信息时请使用纯色遮挡。'
                  )}
                </p>
              </div>
            </div>
          )}

          {(slug === 'image-compress' || slug === 'image-convert') && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                    {t('Output format', '输出格式')}
                  </span>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as typeof format)}
                    className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-sm text-jk-primary"
                  >
                    <option value="keep">{t('Original (keep format)', '保持原格式')}</option>
                    <option value="image/webp">{t('WebP (smaller)', 'WebP（体积更小）')}</option>
                    <option value="image/jpeg">JPEG</option>
                    <option value="image/png">{t('PNG (lossless)', 'PNG（无损）')}</option>
                  </select>
                </label>

                {slug === 'image-compress' && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                      {t('Target size (KB, optional)', '目标大小（KB，可选）')}
                    </span>
                    <input
                      type="number"
                      min={5}
                      placeholder={t('Auto (e.g. 120)', '自动（例如 120）')}
                      value={targetKb}
                      onChange={(e) => setTargetKb(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-sm font-mono text-jk-primary"
                    />
                  </label>
                )}
              </div>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted">
                  <span>{t('Quality', '压缩质量')}</span>
                  <span className="font-mono tabular-nums">{quality}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-jk-brand"
                />
              </label>

              {slug === 'image-compress' && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                    {t('Max width (px, optional)', '最大宽度（像素，可选）')}
                  </span>
                  <input
                    type="number"
                    min={50}
                    placeholder={t('Keep original width', '保持原始宽度')}
                    value={maxWidth}
                    onChange={(e) => setMaxWidth(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-sm font-mono text-jk-primary"
                  />
                </label>
              )}
            </div>
          )}

          {slug === 'image-resize' && (
            <div className="space-y-4">
              <div className="inline-flex p-1 rounded-lg bg-jk-surface-subtle gap-1">
                {(
                  [
                    ['pixels', t('Pixels', '像素')],
                    ['percent', t('Percent', '百分比')],
                    ['preset', t('Preset', '常用预设')],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setResizeMode(m)}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                      resizeMode === m
                        ? 'bg-jk-surface text-jk-primary shadow-xs'
                        : 'text-jk-secondary dark:text-jk-muted'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {resizeMode === 'percent' ? (
                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted">
                    <span>{t('Scale percentage', '缩放比例')}</span>
                    <span className="font-mono tabular-nums">{scalePct}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={200}
                    value={scalePct}
                    onChange={(e) => setScalePct(Number(e.target.value))}
                    className="w-full accent-jk-brand"
                  />
                </label>
              ) : resizeMode === 'preset' ? (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'HD (1280×720)', w: 1280, h: 720 },
                    { label: 'Full HD (1920×1080)', w: 1920, h: 1080 },
                    { label: 'Instagram (1080×1080)', w: 1080, h: 1080 },
                    { label: 'OpenGraph (1200×630)', w: 1200, h: 630 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setTargetWidth(p.w);
                        setTargetHeight(p.h);
                      }}
                      className="px-3 py-2 rounded-lg border border-jk-subtle dark:border-jk-control text-xs font-medium text-left hover:border-jk-brand transition-colors"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                        {t('Width (px)', '宽度 (px)')}
                      </span>
                      <input
                        type="number"
                        min={1}
                        value={targetWidth}
                        onChange={(e) => {
                          const w = Math.max(1, Number(e.target.value));
                          setTargetWidth(w);
                          if (lockAspect && origDims) {
                            setTargetHeight(Math.max(1, Math.round((w * origDims.h) / origDims.w)));
                          }
                        }}
                        className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-sm font-mono"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                        {t('Height (px)', '高度 (px)')}
                      </span>
                      <input
                        type="number"
                        min={1}
                        value={targetHeight}
                        onChange={(e) => {
                          const h = Math.max(1, Number(e.target.value));
                          setTargetHeight(h);
                          if (lockAspect && origDims) {
                            setTargetWidth(Math.max(1, Math.round((h * origDims.w) / origDims.h)));
                          }
                        }}
                        className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-sm font-mono"
                      />
                    </label>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-jk-secondary dark:text-jk-muted">
                    <input
                      type="checkbox"
                      checked={lockAspect}
                      onChange={(e) => setLockAspect(e.target.checked)}
                      className="rounded accent-jk-brand"
                    />
                    <span>{t('Lock aspect ratio', '锁定宽高比')}</span>
                  </label>
                </div>
              )}
            </div>
          )}

          {slug === 'image-rotate' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[0, 90, 180, 270].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setRotationDeg(deg)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      rotationDeg === deg
                        ? 'border-jk-brand bg-jk-brand-subtle text-jk-brand'
                        : 'border-jk-subtle dark:border-jk-control'
                    }`}
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>{deg}°</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setFlipH((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                    flipH
                      ? 'border-jk-brand bg-jk-brand-subtle text-jk-brand'
                      : 'border-jk-subtle dark:border-jk-control'
                  }`}
                >
                  <FlipHorizontal className="w-3.5 h-3.5" />
                  <span>{t('Flip H', '水平翻转')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlipV((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                    flipV
                      ? 'border-jk-brand bg-jk-brand-subtle text-jk-brand'
                      : 'border-jk-subtle dark:border-jk-control'
                  }`}
                >
                  <FlipVertical className="w-3.5 h-3.5" />
                  <span>{t('Flip V', '垂直翻转')}</span>
                </button>
              </div>
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted">
                  <span>{t('Fine angle', '精细角度')}</span>
                  <span className="font-mono tabular-nums">{rotationDeg}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={rotationDeg}
                  onChange={(e) => setRotationDeg(Number(e.target.value))}
                  className="w-full accent-jk-brand"
                />
              </label>
            </div>
          )}

          {slug === 'image-crop' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {(['free', '1:1', '16:9', '4:3', '9:16'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => applyAspectPreset(p)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${
                      cropAspect === p
                        ? 'border-jk-brand bg-jk-brand-subtle text-jk-brand'
                        : 'border-jk-subtle dark:border-jk-control'
                    }`}
                  >
                    {p === 'free' ? t('Free', '自由比例') : p}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-jk-muted">
                    {t('X Offset', '水平起点')} ({Math.round(cropRect.x * 100)}%)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, 1 - cropRect.w)}
                    step={0.01}
                    value={cropRect.x}
                    onChange={(e) => setCropRect((r) => ({ ...r, x: Number(e.target.value) }))}
                    className="w-full accent-jk-brand"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-jk-muted">
                    {t('Y Offset', '垂直起点')} ({Math.round(cropRect.y * 100)}%)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, 1 - cropRect.h)}
                    step={0.01}
                    value={cropRect.y}
                    onChange={(e) => setCropRect((r) => ({ ...r, y: Number(e.target.value) }))}
                    className="w-full accent-jk-brand"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-jk-muted">
                    {t('Width', '宽度')} ({Math.round(cropRect.w * 100)}%)
                  </span>
                  <input
                    type="range"
                    min={0.1}
                    max={1 - cropRect.x}
                    step={0.01}
                    value={cropRect.w}
                    onChange={(e) => setCropRect((r) => ({ ...r, w: Number(e.target.value) }))}
                    className="w-full accent-jk-brand"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-jk-muted">
                    {t('Height', '高度')} ({Math.round(cropRect.h * 100)}%)
                  </span>
                  <input
                    type="range"
                    min={0.1}
                    max={1 - cropRect.y}
                    step={0.01}
                    value={cropRect.h}
                    onChange={(e) => setCropRect((r) => ({ ...r, h: Number(e.target.value) }))}
                    className="w-full accent-jk-brand"
                  />
                </label>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-jk-secondary dark:text-jk-muted">
                <input
                  type="checkbox"
                  checked={cropCircle}
                  onChange={(e) => setCropCircle(e.target.checked)}
                  className="rounded accent-jk-brand"
                />
                <span>{t('Circle avatar crop (PNG transparency)', '圆形头像裁切（PNG 透明背景）')}</span>
              </label>
            </div>
          )}

          {slug === 'photo-editor' && (
            <div className="space-y-3">
              {[
                { label: t('Brightness', '亮度'), val: brightness, set: setBrightness, min: 30, max: 200, unit: '%' },
                { label: t('Contrast', '对比度'), val: contrast, set: setContrast, min: 30, max: 200, unit: '%' },
                { label: t('Saturation', '饱和度'), val: saturate, set: setSaturate, min: 0, max: 250, unit: '%' },
                { label: t('Grayscale', '灰度'), val: grayscale, set: setGrayscale, min: 0, max: 100, unit: '%' },
                { label: t('Sepia', '复古棕褐'), val: sepia, set: setSepia, min: 0, max: 100, unit: '%' },
                { label: t('Blur', '模糊'), val: blurPx, set: setBlurPx, min: 0, max: 16, unit: 'px' },
              ].map((ctrl) => (
                <label key={ctrl.label} className="block space-y-1">
                  <div className="flex justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted">
                    <span>{ctrl.label}</span>
                    <span className="font-mono tabular-nums">
                      {ctrl.val}
                      {ctrl.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    value={ctrl.val}
                    onChange={(e) => ctrl.set(Number(e.target.value))}
                    className="w-full accent-jk-brand"
                  />
                </label>
              ))}
            </div>
          )}
        </div>
      }
      right={
        processError ? (
          <div role="alert" className="rounded-xl border border-jk-danger bg-jk-danger-subtle p-4 text-xs font-medium text-jk-danger">
            {processError}
          </div>
        ) : results.length === 0 ? (
          <div
            aria-busy={busy}
            className="rounded-xl border border-dashed border-jk-subtle dark:border-jk-control p-10 text-center text-sm text-jk-muted flex flex-col items-center justify-center gap-2"
          >
            {busy && <Loader2 className="w-5 h-5 animate-spin text-jk-brand" />}
            <span>
              {busy
                ? t('Processing locally...', '正在本地处理...')
                : slug === 'image-redact'
                  ? files.length > 0
                    ? t('Mark at least one area to preview and download the redacted image.', '请至少标记一个区域，以预览并下载处理后的图片。')
                    : t('Choose or drop an image to begin redacting sensitive areas locally.', '选择或拖入图片，即可在本地遮挡敏感区域。')
                  : t('Drop one or more images (or click "Use sample") to preview and download locally.', '拖入一张或多张图片（或点击“加载示例”）即可在本地预览并下载。')}
            </span>
          </div>
        ) : (
          <div className="relative space-y-5" aria-busy={busy}>
            {/* Before / After visual comparison for first item */}
            {slug === 'image-compress' && results[0] && (
              <div className="space-y-2">
                <div
                  className="relative w-full max-h-72 mx-auto rounded-xl overflow-hidden border border-jk-subtle dark:border-jk-control checkerboard-bg select-none"
                  style={{ aspectRatio: `${results[0].width} / ${results[0].height}` }}
                >
                  <img
                    src={results[0].outputUrl}
                    alt={t('Compressed preview', '压缩后预览')}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                  >
                    <img
                      src={results[0].originalUrl}
                      alt={t('Original preview', '原图预览')}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-jk-brand pointer-events-none"
                    style={{ left: `${comparePos}%` }}
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-white text-[11px] font-medium">
                    {t('Before', '压缩前')} ({formatBytes(results[0].originalSize)})
                  </span>
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-jk-brand/90 text-jk-on-brand text-[11px] font-medium">
                    {t('After', '压缩后')} ({formatBytes(results[0].outputSize)})
                  </span>
                  {busy && (
                    <div className="absolute inset-0 bg-jk-canvas/45 backdrop-blur-[1px] flex items-center justify-center">
                      <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-jk-surface border border-jk-subtle shadow-sm text-xs font-medium text-jk-primary">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-jk-brand" />
                        <span>{t('Updating preview...', '正在更新预览...')}</span>
                      </span>
                    </div>
                  )}
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={comparePos}
                  onChange={(e) => setComparePos(Number(e.target.value))}
                  aria-label={t('Before and after comparison position', '前后对比滑块位置')}
                  className="w-full accent-jk-brand"
                />
                {format === 'keep' && files[0]?.type === 'image/png' && (
                  <p className="text-xs text-jk-muted">
                    {t(
                      'PNG keeps lossless quality. Switch Output format to WebP or JPEG for higher size savings.',
                      'PNG 会保留无损画质。如需大幅减小体积，请将输出格式切换为 WebP 或 JPEG。'
                    )}
                  </p>
                )}
              </div>
            )}

            {slug !== 'image-compress' && results[0] && (
              <div className="relative rounded-xl border border-jk-subtle dark:border-jk-control checkerboard-bg p-3 flex items-center justify-center max-h-72 overflow-hidden">
                <img
                  src={results[0].outputUrl}
                  alt={results[0].name}
                  referrerPolicy="no-referrer"
                  className="max-h-64 object-contain rounded"
                />
                {busy && (
                  <div className="absolute inset-0 bg-jk-canvas/45 backdrop-blur-[1px] flex items-center justify-center">
                    <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-jk-surface border border-jk-subtle shadow-sm text-xs font-medium text-jk-primary">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-jk-brand" />
                      <span>{t('Updating preview...', '正在更新预览...')}</span>
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl overflow-hidden">
              {results.map((r, i) => {
                const deltaPct = Math.round(((r.originalSize - r.outputSize) / Math.max(1, r.originalSize)) * 100);
                return (
                  <div key={`${r.name}-${i}`} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-jk-primary truncate">{r.name}</p>
                      <p className="font-mono tabular-nums text-jk-muted mt-0.5">
                        {r.width}×{r.height} · {formatBytes(r.originalSize)} → {formatBytes(r.outputSize)}{' '}
                        <span className={deltaPct >= 0 ? 'text-jk-success' : 'text-jk-warning'}>
                          ({deltaPct >= 0 ? `-${deltaPct}%` : `+${Math.abs(deltaPct)}%`})
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadBlob(r.blob, r.name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-jk-subtle dark:border-jk-control hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle font-medium shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t('Save', '保存')}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )
      }
    />
  );
}
