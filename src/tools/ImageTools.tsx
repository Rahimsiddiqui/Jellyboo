import { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { Download, FlipHorizontal, FlipVertical, Package, RotateCw } from 'lucide-react';
import type { Lang } from '../data/catalog';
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

function loadImgFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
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
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<ProcessedImage[]>([]);
  const [busy, setBusy] = useState(false);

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

  const handleUseSample = async () => {
    const sample = await createSampleImageFile();
    setFiles([sample]);
  };

  const handleReset = () => {
    setFiles([]);
    setResults([]);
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
  };

  // Update original dimensions when first file changes
  useEffect(() => {
    if (files.length === 0) {
      setOrigDims(null);
      setResults([]);
      return;
    }
    let cancelled = false;
    loadImgFromFile(files[0]).then((img) => {
      if (cancelled) return;
      setOrigDims({ w: img.naturalWidth, h: img.naturalHeight });
      if (slug === 'image-resize' && files.length === 1) {
        setTargetWidth(img.naturalWidth);
        setTargetHeight(img.naturalHeight);
      }
      URL.revokeObjectURL(img.src);
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [files, slug]);

  // Process images whenever files or parameters change (except color-picker)
  useEffect(() => {
    if (files.length === 0 || slug === 'image-color-picker') return;
    let cancelled = false;

    const run = async () => {
      setBusy(true);
      const nextResults: ProcessedImage[] = [];

      for (const file of files) {
        try {
          const img = await loadImgFromFile(file);
          const origUrl = img.src;
          const ow = img.naturalWidth;
          const oh = img.naturalHeight;

          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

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
              const mid = (lo + hi) / 2;
              const trial = await canvasToBlob(canvas, searchMime, mid);
              blob = trial;
              if (trial.size > targetBytes) hi = mid;
              else lo = mid;
            }
            outMime = searchMime;
          }

          const ext = outMime === 'image/jpeg' ? 'jpg' : outMime === 'image/webp' ? 'webp' : 'png';
          const base = file.name.replace(/\.[^.]+$/, '');
          const outputUrl = URL.createObjectURL(blob);

          nextResults.push({
            name: `${base}.${ext}`,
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
          // ignore broken image
        }
      }

      if (!cancelled) {
        setResults(nextResults);
        setBusy(false);
      }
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
  ]);

  // Draw image onto picker canvas & compute dominant palette
  useEffect(() => {
    if (slug !== 'image-color-picker' || files.length === 0) return;
    let cancelled = false;
    loadImgFromFile(files[0]).then((img) => {
      if (cancelled || !pickerCanvasRef.current) return;
      const canvas = pickerCanvasRef.current;
      const maxW = 540;
      const scale = Math.min(1, maxW / img.naturalWidth);
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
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
      URL.revokeObjectURL(img.src);
    });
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
        leftTitle="Image Canvas"
        rightTitle="Sampled Colors"
        onUseSample={handleUseSample}
        onReset={handleReset}
        left={
          <div className="space-y-4">
            <FileDropBox
              accept="image/*"
              title="Choose an image to sample"
              subtitle="Click any pixel on the canvas below to copy its color"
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
                  <CopyButton text={pickedHex} />
                </div>
                <p className="font-mono text-xs text-jk-muted">
                  rgb({rgb.r}, {rgb.g}, {rgb.b}) · hsl({hsl.h}°, {hsl.s}%, {hsl.l}%)
                </p>
              </div>
            </div>

            {dominantColors.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-jk-subtle">
                <h3 className="text-xs font-semibold text-jk-secondary dark:text-jk-muted">
                  Dominant Palette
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
      leftTitle="Source & Controls"
      rightTitle="Processed Output"
      onUseSample={handleUseSample}
      onReset={handleReset}
      rightActions={
        results.length > 1 ? (
          <button
            type="button"
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold hover:bg-jk-brand-hover transition-colors"
          >
            <Package className="w-3.5 h-3.5" />
            <span>Download ZIP ({results.length})</span>
          </button>
        ) : results.length === 1 ? (
          <button
            type="button"
            onClick={() => downloadBlob(results[0].blob, results[0].name)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold hover:bg-jk-brand-hover transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>
        ) : null
      }
      left={
        <div className="space-y-5">
          <FileDropBox
            accept="image/*"
            multiple={slug === 'image-compress' || slug === 'image-resize' || slug === 'image-convert'}
            title="Choose image(s)"
            subtitle="Drop JPG, PNG, or WebP here, or click Use sample above"
            onFiles={(f) => setFiles(f)}
          />

          {(slug === 'image-compress' || slug === 'image-convert') && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Output format</span>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as typeof format)}
                    className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-sm text-jk-primary"
                  >
                    <option value="keep">Original (keep format)</option>
                    <option value="image/webp">WebP (smaller)</option>
                    <option value="image/jpeg">JPEG</option>
                    <option value="image/png">PNG (lossless)</option>
                  </select>
                </label>

                {slug === 'image-compress' && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                      Target size (KB, optional)
                    </span>
                    <input
                      type="number"
                      min={5}
                      placeholder="Auto (e.g. 120)"
                      value={targetKb}
                      onChange={(e) => setTargetKb(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-sm font-mono text-jk-primary"
                    />
                  </label>
                )}
              </div>

              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted">
                  <span>Quality</span>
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
                    Max width (px, optional)
                  </span>
                  <input
                    type="number"
                    min={50}
                    placeholder="Keep original width"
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
                {(['pixels', 'percent', 'preset'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setResizeMode(m)}
                    className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                      resizeMode === m
                        ? 'bg-jk-surface text-jk-primary shadow-xs'
                        : 'text-jk-secondary dark:text-jk-muted'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {resizeMode === 'percent' ? (
                <label className="block space-y-1.5">
                  <div className="flex justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted">
                    <span>Scale percentage</span>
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
                      <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Width (px)</span>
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
                      <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Height (px)</span>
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
                    <span>Lock aspect ratio</span>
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
                  <span>Flip H</span>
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
                  <span>Flip V</span>
                </button>
              </div>
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted">
                  <span>Fine angle</span>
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
                    {p}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-jk-muted">X Offset ({Math.round(cropRect.x * 100)}%)</span>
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
                  <span className="text-xs text-jk-muted">Y Offset ({Math.round(cropRect.y * 100)}%)</span>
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
                  <span className="text-xs text-jk-muted">Width ({Math.round(cropRect.w * 100)}%)</span>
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
                  <span className="text-xs text-jk-muted">Height ({Math.round(cropRect.h * 100)}%)</span>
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
                <span>Circle avatar crop (PNG transparency)</span>
              </label>
            </div>
          )}

          {slug === 'photo-editor' && (
            <div className="space-y-3">
              {[
                { label: 'Brightness', val: brightness, set: setBrightness, min: 30, max: 200, unit: '%' },
                { label: 'Contrast', val: contrast, set: setContrast, min: 30, max: 200, unit: '%' },
                { label: 'Saturation', val: saturate, set: setSaturate, min: 0, max: 250, unit: '%' },
                { label: 'Grayscale', val: grayscale, set: setGrayscale, min: 0, max: 100, unit: '%' },
                { label: 'Sepia', val: sepia, set: setSepia, min: 0, max: 100, unit: '%' },
                { label: 'Blur', val: blurPx, set: setBlurPx, min: 0, max: 16, unit: 'px' },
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
        results.length === 0 ? (
          <div className="rounded-xl border border-dashed border-jk-subtle dark:border-jk-control p-10 text-center text-sm text-jk-muted">
            {busy
              ? 'Processing locally...'
              : 'Drop one or more images (or click "Use sample") to preview and download locally.'}
          </div>
        ) : (
          <div className="space-y-5">
            {/* Before / After visual comparison for first item */}
            {slug === 'image-compress' && results[0] && (
              <div className="space-y-2">
                <div
                  className="relative w-full max-h-72 mx-auto rounded-xl overflow-hidden border border-jk-subtle dark:border-jk-control checkerboard-bg select-none"
                  style={{ aspectRatio: `${results[0].width} / ${results[0].height}` }}
                >
                  <img
                    src={results[0].outputUrl}
                    alt="Compressed preview"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                  >
                    <img
                      src={results[0].originalUrl}
                      alt="Original preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-jk-brand pointer-events-none"
                    style={{ left: `${comparePos}%` }}
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-white text-[11px] font-medium">
                    Before ({formatBytes(results[0].originalSize)})
                  </span>
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-jk-brand/90 text-jk-on-brand text-[11px] font-medium">
                    After ({formatBytes(results[0].outputSize)})
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={comparePos}
                  onChange={(e) => setComparePos(Number(e.target.value))}
                  aria-label="Before and after comparison position"
                  className="w-full accent-jk-brand"
                />
                {format === 'keep' && files[0]?.type === 'image/png' && (
                  <p className="text-xs text-jk-muted">
                    PNG keeps lossless quality. Switch Output format to WebP or JPEG for higher size savings.
                  </p>
                )}
              </div>
            )}

            {slug !== 'image-compress' && results[0] && (
              <div className="rounded-xl border border-jk-subtle dark:border-jk-control checkerboard-bg p-3 flex items-center justify-center max-h-72 overflow-hidden">
                <img
                  src={results[0].outputUrl}
                  alt={results[0].name}
                  referrerPolicy="no-referrer"
                  className="max-h-64 object-contain rounded"
                />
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
                      <span>Save</span>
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
