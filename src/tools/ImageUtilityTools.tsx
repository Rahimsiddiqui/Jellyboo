import { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import { Download, FileImage, Loader2 } from 'lucide-react';
import type { Lang } from '../data/catalog';
import { tr } from '../data/i18n';
import { createSampleImageFile, downloadBlob } from '../utils/browserHelpers';
import { formatBytes } from '../utils/fileDetect';
import { FileDropBox, ToolFrame } from './ToolFrame';

interface ImageUtilityToolsProps {
  slug: string;
  lang: Lang;
  initialFile?: File | null;
}

interface ImageInfo {
  file: File;
  image: HTMLImageElement;
  url: string;
}

interface ExportFile {
  name: string;
  blob: Blob;
  width?: number;
  height?: number;
}

interface ExifSummary {
  camera: string | null;
  date: string | null;
  orientation: number | null;
  gps: string | null;
}

const OUTPUT_MIME = 'image/png';

function loadImage(file: File): Promise<ImageInfo> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve({ file, image, url });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Unable to open ${file.name}.`));
    };
    image.src = url;
  });
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('The image could not be exported.'));
    }, OUTPUT_MIME);
  });
}

function canvasFor(width: number, height: number): {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas processing is unavailable in this browser.');
  return { canvas, context };
}

function baseName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '');
}

function clampNumber(value: string, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.floor(parsed))) : fallback;
}

function fieldClass(): string {
  return 'w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-sm text-jk-primary';
}

function parseExif(file: File): Promise<ExifSummary> {
  if (!file.type.includes('jpeg') && !/\.jpe?g$/i.test(file.name)) {
    return Promise.resolve({ camera: null, date: null, orientation: null, gps: null });
  }
  return file.arrayBuffer().then((buffer) => {
    const view = new DataView(buffer);
    if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) {
      return { camera: null, date: null, orientation: null, gps: null };
    }

    const readAscii = (offset: number, length: number) => {
      let value = '';
      for (let i = 0; i < length && offset + i < view.byteLength; i++) {
        const char = view.getUint8(offset + i);
        if (char === 0) break;
        value += String.fromCharCode(char);
      }
      return value.trim();
    };

    const readTiff = (tiffOffset: number): ExifSummary => {
      if (tiffOffset + 8 > view.byteLength) {
        return { camera: null, date: null, orientation: null, gps: null };
      }
      const byteOrder = readAscii(tiffOffset, 2);
      if (byteOrder !== 'II' && byteOrder !== 'MM') {
        return { camera: null, date: null, orientation: null, gps: null };
      }
      const littleEndian = byteOrder === 'II';
      if (view.getUint16(tiffOffset + 2, littleEndian) !== 42) {
        return { camera: null, date: null, orientation: null, gps: null };
      }
      const getOffset = (relative: number) => tiffOffset + relative;
      const exifPointer = 0x8769;
      let camera: string | null = null;
      let date: string | null = null;
      let orientation: number | null = null;
      let gpsLatitudeRef = '';
      let gpsLongitudeRef = '';
      let gpsLatitude: number[] | null = null;
      let gpsLongitude: number[] | null = null;
      const visited = new Set<number>();

      const readIfd = (relativeOffset: number, kind: 'main' | 'exif' | 'gps') => {
        const ifdOffset = getOffset(relativeOffset);
        if (visited.has(ifdOffset) || ifdOffset + 2 > view.byteLength) return;
        visited.add(ifdOffset);
        const count = Math.min(view.getUint16(ifdOffset, littleEndian), 512);
        for (let i = 0; i < count; i++) {
          const entry = ifdOffset + 2 + i * 12;
          if (entry + 12 > view.byteLength) break;
          const tag = view.getUint16(entry, littleEndian);
          const type = view.getUint16(entry + 2, littleEndian);
          const elements = view.getUint32(entry + 4, littleEndian);
          const valueOffset = getOffset(view.getUint32(entry + 8, littleEndian));
          if (kind === 'main' && tag === 0x8825 && valueOffset + 2 <= view.byteLength) {
            readIfd(view.getUint32(entry + 8, littleEndian), 'gps');
          } else if (kind === 'gps' && tag === 1 && (type === 2 || type === 7)) {
            gpsLatitudeRef = readAscii(elements <= 4 ? entry + 8 : valueOffset, elements);
          } else if (kind === 'gps' && tag === 3 && (type === 2 || type === 7)) {
            gpsLongitudeRef = readAscii(elements <= 4 ? entry + 8 : valueOffset, elements);
          } else if (kind === 'gps' && (tag === 2 || tag === 4) && type === 5 && elements >= 3 && valueOffset + 24 <= view.byteLength) {
            const coordinates = Array.from({ length: 3 }, (_, index) => {
              const numerator = view.getUint32(valueOffset + index * 8, littleEndian);
              const denominator = view.getUint32(valueOffset + index * 8 + 4, littleEndian);
              return denominator === 0 ? 0 : numerator / denominator;
            });
            if (tag === 2) gpsLatitude = coordinates;
            else gpsLongitude = coordinates;
          } else if (kind === 'main' && tag === exifPointer && valueOffset + 2 <= view.byteLength) {
            readIfd(view.getUint32(entry + 8, littleEndian), 'exif');
          } else if (kind === 'main' && tag === 0x0112 && type === 3 && elements === 1) {
            orientation = view.getUint16(entry + 8, littleEndian);
          } else if ((tag === 0x010f || tag === 0x0110) && (type === 2 || type === 7)) {
            const textOffset = elements <= 4 ? entry + 8 : valueOffset;
            const value = readAscii(textOffset, Math.min(elements, 128));
            if (value) camera = camera ? `${camera} ${value}` : value;
          } else if ((tag === 0x0132 || tag === 0x9003) && (type === 2 || type === 7)) {
            const textOffset = elements <= 4 ? entry + 8 : valueOffset;
            date = readAscii(textOffset, Math.min(elements, 64)) || date;
          }
        }
      };

      const firstIfd = view.getUint32(tiffOffset + 4, littleEndian);
      readIfd(firstIfd, 'main');
      const decimalDegrees = (parts: number[] | null, reference: string) => {
        if (!parts) return null;
        const degrees = parts[0] + parts[1] / 60 + parts[2] / 3600;
        return reference === 'S' || reference === 'W' ? -degrees : degrees;
      };
      const latitude = decimalDegrees(gpsLatitude, gpsLatitudeRef);
      const longitude = decimalDegrees(gpsLongitude, gpsLongitudeRef);
      return {
        camera,
        date,
        orientation,
        gps: latitude !== null && longitude !== null
          ? `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
          : null,
      };
    };

    for (let offset = 2; offset + 4 <= view.byteLength;) {
      if (view.getUint8(offset) !== 0xff) break;
      const marker = view.getUint8(offset + 1);
      if (marker === 0xda || marker === 0xd9) break;
      const length = view.getUint16(offset + 2);
      if (length < 2 || offset + 2 + length > view.byteLength) break;
      if (
        marker === 0xe1 &&
        length >= 8 &&
        readAscii(offset + 4, 6) === 'Exif'
      ) {
        return Promise.resolve(readTiff(offset + 10));
      }
      offset += 2 + length;
    }
    return Promise.resolve({ camera: null, date: null, orientation: null, gps: null });
  });
}

function getCopy(lang: Lang) {
  return (en: string, zh: string) => tr(lang, en, zh);
}

export function ImageUtilityTools({ slug, lang, initialFile }: ImageUtilityToolsProps) {
  const t = getCopy(lang);
  const [files, setFiles] = useState<File[]>([]);
  const [exports, setExports] = useState<ExportFile[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('Jellyboo');
  const [opacity, setOpacity] = useState(55);
  const [watermarkSize, setWatermarkSize] = useState(36);
  const [watermarkColor, setWatermarkColor] = useState('#ffffff');
  const [watermarkPosition, setWatermarkPosition] = useState<'center' | 'bottom-right' | 'tile'>('bottom-right');
  const [columns, setColumns] = useState(3);
  const [tileRows, setTileRows] = useState(3);
  const [tileColumns, setTileColumns] = useState(3);
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>('horizontal');
  const [spacing, setSpacing] = useState(12);
  const [background, setBackground] = useState('#ffffff');
  const [comparePosition, setComparePosition] = useState(50);
  const [differenceMode, setDifferenceMode] = useState(false);
  const [cleanPreview, setCleanPreview] = useState<string | null>(null);
  const [exif, setExif] = useState<ExifSummary | null>(null);
  const [metadataImage, setMetadataImage] = useState<ImageInfo | null>(null);
  const processVersion = useRef(0);
  const multi = ['image-contact-sheet', 'image-watermark', 'image-combine', 'image-compare'].includes(slug);

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      setFiles([initialFile]);
    }
  }, [initialFile]);

  useEffect(() => {
    let active = true;
    setExports([]);
    setError(null);
    const oldPreview = cleanPreview;
    setCleanPreview(null);
    setExif(null);
    setMetadataImage(null);
    if (oldPreview) URL.revokeObjectURL(oldPreview);

    if (slug === 'image-metadata' && files[0]) {
      parseExif(files[0])
        .then((summary) => {
          if (active) setExif(summary);
        })
        .catch((cause: unknown) => {
          if (active) setError(cause instanceof Error ? cause.message : t('Could not read image metadata.', '无法读取图片元数据。'));
        });
      loadImage(files[0])
        .then((info) => {
          if (!active) {
            URL.revokeObjectURL(info.url);
            return;
          }
          setMetadataImage(info);
        })
        .catch((cause: unknown) => {
          if (active) setError(cause instanceof Error ? cause.message : t('Could not open this image.', '无法打开此图片。'));
        });
    }
    return () => {
      active = false;
    };
    // Reset result state when the source image changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, slug]);

  useEffect(() => {
    return () => {
      if (cleanPreview) URL.revokeObjectURL(cleanPreview);
      if (metadataImage) URL.revokeObjectURL(metadataImage.url);
    };
  }, [cleanPreview, metadataImage]);

  const sourceSummary = useMemo(() => files.map((file) => file.name).join(', '), [files]);

  const addFiles = (selected: File[]) => {
    const valid = selected.filter((file) => file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name));
    const limit = slug === 'image-compare' ? 2 : slug === 'image-contact-sheet' ? 60 : slug === 'image-watermark' ? 50 : slug === 'image-combine' ? 20 : 1;
    if (valid.length > limit) {
      setError(t(`Select no more than ${limit} images at a time.`, `一次最多选择 ${limit} 张图片。`));
      return;
    }
    setFiles(multi ? valid : valid.slice(0, 1));
    setExports([]);
    setError(null);
  };

  const reset = () => {
    setFiles([]);
    setExports([]);
    setError(null);
    setText('Jellyboo');
    setOpacity(55);
    setWatermarkSize(36);
    setWatermarkPosition('bottom-right');
    setColumns(3);
    setTileRows(3);
    setTileColumns(3);
    setWatermarkColor('#ffffff');
    setSpacing(12);
    setBackground('#ffffff');
    setComparePosition(50);
    setDifferenceMode(false);
  };

  const loadSample = async () => {
    const sample = await createSampleImageFile();
    const count = slug === 'image-contact-sheet' ? 6 : slug === 'image-combine' || slug === 'image-compare' ? 2 : 1;
    addFiles(Array.from({ length: count }, (_, index) =>
      new File([sample], count > 1 ? `sample-photo-${index + 1}.jpg` : sample.name, { type: sample.type })
    ));
  };

  const process = async () => {
    if (files.length === 0) return;
    const version = ++processVersion.current;
    setBusy(true);
    setError(null);
    setExports([]);
    try {
      const images: ImageInfo[] = [];
      try {
        for (const file of files) images.push(await loadImage(file));
        let next: ExportFile[] = [];

        if (slug === 'image-watermark') {
          next = await Promise.all(images.map(async ({ file, image }) => {
            const { canvas, context } = canvasFor(image.naturalWidth, image.naturalHeight);
            context.drawImage(image, 0, 0);
            context.save();
            context.globalAlpha = opacity / 100;
            context.fillStyle = watermarkColor;
            context.strokeStyle = 'rgba(0,0,0,0.65)';
            context.lineWidth = Math.max(2, watermarkSize / 12);
            context.font = `700 ${watermarkSize}px sans-serif`;
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            if (watermarkPosition === 'tile') {
              const stepX = Math.max(watermarkSize * 4, context.measureText(text).width + watermarkSize * 2);
              const stepY = watermarkSize * 3;
              for (let y = stepY / 2; y < canvas.height; y += stepY) {
                for (let x = stepX / 2; x < canvas.width; x += stepX) {
                  context.save();
                  context.translate(x, y);
                  context.rotate(-Math.PI / 6);
                  context.strokeText(text, 0, 0);
                  context.fillText(text, 0, 0);
                  context.restore();
                }
              }
            } else {
              const x = watermarkPosition === 'center' ? canvas.width / 2 : canvas.width - 24;
              const y = watermarkPosition === 'center' ? canvas.height / 2 : canvas.height - 24;
              context.textAlign = watermarkPosition === 'center' ? 'center' : 'right';
              context.strokeText(text, x, y);
              context.fillText(text, x, y);
            }
            context.restore();
            return { name: `${baseName(file.name)}-watermarked.png`, blob: await canvasBlob(canvas), width: canvas.width, height: canvas.height };
          }));
        } else if (slug === 'image-contact-sheet') {
          const cellWidth = 220;
          const imageHeight = 160;
          const captionHeight = 38;
          const rows = Math.ceil(images.length / columns);
          const { canvas, context } = canvasFor(
            spacing + columns * (cellWidth + spacing),
            spacing + rows * (imageHeight + captionHeight + spacing),
          );
          context.fillStyle = background;
          context.fillRect(0, 0, canvas.width, canvas.height);
          for (let i = 0; i < images.length; i++) {
            const { image, file } = images[i];
            const col = i % columns;
            const row = Math.floor(i / columns);
            const x = spacing + col * (cellWidth + spacing);
            const y = spacing + row * (imageHeight + captionHeight + spacing);
            const scale = Math.min(cellWidth / image.naturalWidth, imageHeight / image.naturalHeight);
            const width = image.naturalWidth * scale;
            const height = image.naturalHeight * scale;
            context.fillStyle = '#e5e7eb';
            context.fillRect(x, y, cellWidth, imageHeight);
            context.drawImage(image, x + (cellWidth - width) / 2, y + (imageHeight - height) / 2, width, height);
            context.fillStyle = '#111827';
            context.font = '12px sans-serif';
            context.textAlign = 'left';
            context.textBaseline = 'middle';
            const label = `${i + 1}. ${file.name}`;
            context.fillText(label.length > 32 ? `${label.slice(0, 29)}...` : label, x, y + imageHeight + captionHeight / 2, cellWidth);
          }
          next = [{ name: 'contact-sheet.png', blob: await canvasBlob(canvas), width: canvas.width, height: canvas.height }];
        } else if (slug === 'image-split') {
          const { image, file } = images[0];
          const zip = new JSZip();
          for (let row = 0; row < tileRows; row++) {
            for (let col = 0; col < tileColumns; col++) {
              const left = Math.round(col * image.naturalWidth / tileColumns);
              const top = Math.round(row * image.naturalHeight / tileRows);
              const right = Math.round((col + 1) * image.naturalWidth / tileColumns);
              const bottom = Math.round((row + 1) * image.naturalHeight / tileRows);
              const { canvas, context } = canvasFor(right - left, bottom - top);
              context.drawImage(image, left, top, right - left, bottom - top, 0, 0, canvas.width, canvas.height);
              zip.file(`${baseName(file.name)}-${String(row + 1).padStart(2, '0')}-${String(col + 1).padStart(2, '0')}.png`, await canvasBlob(canvas));
            }
          }
          next = [{ name: `${baseName(file.name)}-tiles.zip`, blob: await zip.generateAsync({ type: 'blob' }) }];
        } else if (slug === 'image-combine') {
          const gap = spacing;
          const dimensions = images.map(({ image }) => {
            const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
            return { width: Math.round(image.naturalWidth * scale), height: Math.round(image.naturalHeight * scale) };
          });
          const canvasWidth = orientation === 'horizontal'
            ? dimensions.reduce((total, item) => total + item.width, 0) + gap * (images.length - 1)
            : Math.max(...dimensions.map((item) => item.width));
          const canvasHeight = orientation === 'vertical'
            ? dimensions.reduce((total, item) => total + item.height, 0) + gap * (images.length - 1)
            : Math.max(...dimensions.map((item) => item.height));
          const { canvas, context } = canvasFor(canvasWidth, canvasHeight);
          context.fillStyle = background;
          context.fillRect(0, 0, canvas.width, canvas.height);
          let cursor = 0;
          images.forEach(({ image }, index) => {
            const { width, height } = dimensions[index];
            const x = orientation === 'horizontal' ? cursor : (canvasWidth - width) / 2;
            const y = orientation === 'vertical' ? cursor : (canvasHeight - height) / 2;
            context.drawImage(image, x, y, width, height);
            cursor += (orientation === 'horizontal' ? width : height) + gap;
          });
          next = [{ name: 'combined-image.png', blob: await canvasBlob(canvas), width: canvas.width, height: canvas.height }];
        } else if (slug === 'favicon-generator') {
          const { image, file } = images[0];
          const zip = new JSZip();
          const iconSizes = [16, 32, 48, 180, 192, 512];
          for (const size of iconSizes) {
            const { canvas, context } = canvasFor(size, size);
            const scale = Math.min(size / image.naturalWidth, size / image.naturalHeight);
            const width = image.naturalWidth * scale;
            const height = image.naturalHeight * scale;
            context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
            zip.file(`icon-${size}.png`, await canvasBlob(canvas));
          }
          zip.file('favicon-snippet.html', '<link rel="icon" type="image/png" sizes="32x32" href="/icon-32.png">\\n<link rel="apple-touch-icon" href="/icon-180.png">');
          next = [{ name: `${baseName(file.name)}-icons.zip`, blob: await zip.generateAsync({ type: 'blob' }) }];
        } else if (slug === 'image-metadata') {
          const { image, file } = images[0];
          const { canvas, context } = canvasFor(image.naturalWidth, image.naturalHeight);
          context.drawImage(image, 0, 0);
          const cleanBlob = await canvasBlob(canvas);
          next = [{ name: `${baseName(file.name)}-metadata-free.png`, blob: cleanBlob, width: canvas.width, height: canvas.height }];
          const previewUrl = URL.createObjectURL(cleanBlob);
          if (processVersion.current === version) setCleanPreview(previewUrl);
          else URL.revokeObjectURL(previewUrl);
        }
        if (processVersion.current === version) setExports(next);
      } finally {
        images.forEach(({ url }) => URL.revokeObjectURL(url));
      }
    } catch (cause) {
      if (processVersion.current === version) {
        setError(cause instanceof Error ? cause.message : t('Image processing failed.', '图片处理失败。'));
      }
    } finally {
      if (processVersion.current === version) setBusy(false);
    }
  };

  useEffect(() => {
    processVersion.current++;
    setExports([]);
    setError(null);
    setCleanPreview(null);

    if (files.length === 0 || slug === 'image-compare') {
      setBusy(false);
      return;
    }

    const version = processVersion.current;
    setBusy(true);
    const timeout = window.setTimeout(() => {
      if (processVersion.current === version) void process();
    }, 250);
    return () => {
      window.clearTimeout(timeout);
      processVersion.current++;
    };
    // Re-run processing when its inputs or output settings change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, slug, lang, text, opacity, watermarkSize, watermarkColor, watermarkPosition, columns, tileRows, tileColumns, orientation, spacing, background]);

  const downloadAll = async () => {
    if (exports.length === 0) return;
    if (exports.length === 1) {
      downloadBlob(exports[0].blob, exports[0].name);
      return;
    }
    const zip = new JSZip();
    exports.forEach((file) => zip.file(file.name, file.blob));
    downloadBlob(await zip.generateAsync({ type: 'blob' }), 'jellyboo-image-exports.zip');
  };

  const leftTitle = t('Images & settings', '图片与设置');
  const rightTitle = slug === 'image-metadata' ? t('Image details', '图片信息') : slug === 'image-compare' ? t('Comparison', '对比预览') : t('Preview & export', '预览与导出');

  const sliderPreview = useMemo(() => {
    if (slug !== 'image-compare' || files.length < 2) return null;
    return files.slice(0, 2);
  }, [files, slug]);

  return (
    <ToolFrame
      lang={lang}
      leftTitle={leftTitle}
      rightTitle={rightTitle}
      onUseSample={loadSample}
      onReset={reset}
      rightActions={
        <div className="flex items-center gap-2">
          {busy && (
            <span role="status" aria-live="polite" className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-jk-brand-subtle text-jk-brand text-xs font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {t('Processing…', '处理中…')}
            </span>
          )}
          {exports.length > 0 && (
            <button type="button" onClick={() => void downloadAll()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-jk-subtle dark:border-jk-control text-xs font-semibold hover:bg-jk-surface-subtle">
              <Download className="w-3.5 h-3.5" />
              {t('Download', '下载')}
            </button>
          )}
        </div>
      }
      left={
        <div className="space-y-4">
          <FileDropBox
            accept="image/*"
            multiple={multi}
            title={multi ? t('Choose image files', '选择图片文件') : t('Choose an image', '选择图片')}
            subtitle={multi
              ? t('Select multiple images or drop them here. Processing stays on this device.', '选择或拖入多张图片，所有处理均在本地完成。')
              : t('Select an image or drop it here. Processing stays on this device.', '选择或拖入图片，所有处理均在本地完成。')}
            onFiles={addFiles}
          />

          {files.length > 0 && (
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-jk-secondary dark:text-jk-muted truncate" title={sourceSummary}>
                {t(`${files.length} image(s) selected`, `已选择 ${files.length} 张图片`)}
              </span>
              <button type="button" onClick={() => setFiles([])} className="text-jk-muted hover:text-jk-danger">
                {t('Clear', '清除')}
              </button>
            </div>
          )}

          {slug === 'image-watermark' && (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Watermark text', '水印文字')}</span>
                <input value={text} onChange={(event) => setText(event.target.value)} maxLength={80} className={fieldClass()} />
              </label>
              <label className="block space-y-1.5">
                <span className="flex justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted"><span>{t('Opacity', '不透明度')}</span><span>{opacity}%</span></span>
                <input type="range" min={10} max={100} value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} className="w-full accent-jk-brand" />
              </label>
              <label className="block space-y-1.5">
                <span className="flex justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted"><span>{t('Text size', '文字大小')}</span><span>{watermarkSize}px</span></span>
                <input type="range" min={12} max={96} value={watermarkSize} onChange={(event) => setWatermarkSize(Number(event.target.value))} className="w-full accent-jk-brand" />
              </label>
              <label className="flex items-center justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t('Text color', '文字颜色')}
                <input type="color" value={watermarkColor} onChange={(event) => setWatermarkColor(event.target.value)} aria-label={t('Watermark text color', '水印文字颜色')} className="h-9 w-14 rounded border border-jk-subtle" />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Position', '位置')}</span>
                <select value={watermarkPosition} onChange={(event) => setWatermarkPosition(event.target.value as typeof watermarkPosition)} className={fieldClass()}>
                  <option value="bottom-right">{t('Bottom right', '右下角')}</option>
                  <option value="center">{t('Center', '居中')}</option>
                  <option value="tile">{t('Repeat across image', '平铺')}</option>
                </select>
              </label>
            </>
          )}

          {slug === 'image-contact-sheet' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t('Columns', '列数')}
                <input type="number" min={1} max={8} value={columns} onChange={(event) => setColumns(clampNumber(event.target.value, 3, 1, 8))} className={fieldClass()} />
              </label>
              <label className="space-y-1.5 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t('Spacing (px)', '间距（像素）')}
                <input type="number" min={0} max={80} value={spacing} onChange={(event) => setSpacing(clampNumber(event.target.value, 12, 0, 80))} className={fieldClass()} />
              </label>
              <label className="col-span-2 flex items-center justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t('Background', '背景色')}
                <input type="color" value={background} onChange={(event) => setBackground(event.target.value)} aria-label={t('Background color', '背景色')} className="h-9 w-14 rounded border border-jk-subtle" />
              </label>
            </div>
          )}

          {slug === 'image-split' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t('Rows', '行数')}
                <input type="number" min={2} max={10} value={tileRows} onChange={(event) => setTileRows(clampNumber(event.target.value, 3, 2, 10))} className={fieldClass()} />
              </label>
              <label className="space-y-1.5 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t('Columns', '列数')}
                <input type="number" min={2} max={10} value={tileColumns} onChange={(event) => setTileColumns(clampNumber(event.target.value, 3, 2, 10))} className={fieldClass()} />
              </label>
            </div>
          )}

          {slug === 'image-combine' && (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Layout', '排列方向')}</span>
                <select value={orientation} onChange={(event) => setOrientation(event.target.value as typeof orientation)} className={fieldClass()}>
                  <option value="horizontal">{t('Side by side', '水平并排')}</option>
                  <option value="vertical">{t('Stacked', '垂直堆叠')}</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="flex justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted"><span>{t('Spacing (px)', '间距（像素）')}</span><span>{spacing}</span></span>
                <input type="range" min={0} max={100} value={spacing} onChange={(event) => setSpacing(Number(event.target.value))} className="w-full accent-jk-brand" />
              </label>
              <label className="flex items-center justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t('Background', '背景色')}
                <input type="color" value={background} onChange={(event) => setBackground(event.target.value)} aria-label={t('Background color', '背景色')} className="h-9 w-14 rounded border border-jk-subtle" />
              </label>
            </>
          )}

          {slug === 'image-compare' && files.length !== 2 && (
            <p className="text-xs text-jk-muted">{t('Choose exactly two images to compare.', '请选择两张图片进行对比。')}</p>
          )}

          {slug === 'image-metadata' && (
            <p className="text-xs text-jk-muted leading-relaxed">
              {t('Removing metadata re-encodes the image as PNG. Animated images become a single frame.', '移除元数据会将图片重新编码为 PNG。动图将转换为单帧图片。')}
            </p>
          )}

          {error && <p role="alert" className="rounded-lg bg-jk-danger-subtle px-3 py-2 text-xs text-jk-danger">{error}</p>}
        </div>
      }
      right={
        slug === 'image-compare' ? (
          sliderPreview ? (
            <div className="space-y-3">
              <div className="flex justify-end">
                <label className="inline-flex items-center gap-2 text-xs text-jk-secondary dark:text-jk-muted">
                  <input type="checkbox" checked={differenceMode} onChange={(event) => setDifferenceMode(event.target.checked)} className="accent-jk-brand" />
                  {t('Difference view', '差异视图')}
                </label>
              </div>
              {differenceMode ? (
                <DifferencePreview images={sliderPreview} />
              ) : (
                <div className="relative mx-auto max-h-[520px] overflow-hidden rounded-xl border border-jk-subtle bg-jk-surface-subtle">
                  <BlobImage file={sliderPreview[1]} alt={t('Second image', '第二张图片')} className="block max-h-[520px] w-full object-contain" />
                  <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - comparePosition}% 0 0)` }}>
                    <BlobImage file={sliderPreview[0]} alt={t('First image', '第一张图片')} className="h-full w-full object-contain" />
                  </div>
                  <span className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-1 text-[11px] text-white">{sliderPreview[0].name}</span>
                  <span className="absolute bottom-2 right-2 rounded bg-black/70 px-2 py-1 text-[11px] text-white">{sliderPreview[1].name}</span>
                </div>
              )}
              {!differenceMode && (
                <label className="block space-y-1 text-xs text-jk-muted">
                  <span>{t('Comparison position', '对比位置')} · {comparePosition}%</span>
                  <input type="range" min={0} max={100} value={comparePosition} onChange={(event) => setComparePosition(Number(event.target.value))} aria-label={t('Comparison position', '对比位置')} className="w-full accent-jk-brand" />
                </label>
              )}
            </div>
          ) : <EmptyState lang={lang} text={t('Choose two images to compare them.', '选择两张图片即可开始对比。')} />
        ) : slug === 'image-metadata' ? (
          files[0] && metadataImage ? (
            <div className="space-y-4">
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <MetadataField label={t('Filename', '文件名')} value={files[0].name} />
                <MetadataField label={t('Format', '格式')} value={files[0].type || t('Unknown', '未知')} />
                <MetadataField label={t('Dimensions', '尺寸')} value={`${metadataImage.image.naturalWidth} × ${metadataImage.image.naturalHeight}`} />
                <MetadataField label={t('File size', '文件大小')} value={formatBytes(files[0].size)} />
                <MetadataField label={t('Last modified', '修改时间')} value={new Date(files[0].lastModified).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US')} />
                <MetadataField label="EXIF" value={exif?.camera || exif?.date || exif?.gps ? t('Present', '包含') : t('Not found / unsupported', '未发现或不支持')} />
                {exif?.camera && <MetadataField label={t('Camera', '相机')} value={exif.camera} />}
                {exif?.date && <MetadataField label={t('EXIF date', '拍摄时间')} value={exif.date} />}
                {exif?.orientation && <MetadataField label={t('Orientation', '方向')} value={String(exif.orientation)} />}
                {exif?.gps && <MetadataField label="GPS" value={exif.gps} />}
              </dl>
              {cleanPreview && (
                <img src={cleanPreview} alt={t('Metadata-free PNG preview', '已移除元数据的 PNG 预览')} className="max-h-64 max-w-full rounded-lg border border-jk-subtle object-contain" />
              )}
            </div>
          ) : <EmptyState lang={lang} text={t('Choose an image to inspect its dimensions and available EXIF details.', '选择图片以查看尺寸及可读取的 EXIF 信息。')} />
        ) : exports.length > 0 ? (
          <div className="space-y-4">
            {exports.filter((file) => file.blob.type.startsWith('image/')).map((file) => (
              <div key={file.name} className="space-y-2">
                <p className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{file.name}{file.width && file.height ? ` · ${file.width} × ${file.height}` : ''}</p>
                <BlobImage file={file.blob} alt={file.name} className="max-h-[520px] max-w-full rounded-xl border border-jk-subtle object-contain" />
              </div>
            ))}
            {exports.some((file) => file.name.endsWith('.zip')) && (
              <p className="text-sm text-jk-secondary dark:text-jk-muted">{t(`${exports.length} archive ready to download.`, `已生成 ${exports.length} 个压缩包，可供下载。`)}</p>
            )}
          </div>
        ) : (
          <EmptyState lang={lang} text={busy ? t('Processing images locally…', '正在本地处理图片…') : t('Add images to see the output.', '添加图片以查看处理结果。')} />
        )
      }
    />
  );
}

function MetadataField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-jk-subtle bg-jk-surface-subtle/50 p-3">
      <dt className="text-jk-muted">{label}</dt>
      <dd className="mt-1 break-words font-medium text-jk-primary">{value}</dd>
    </div>
  );
}

function EmptyState({ text }: { lang: Lang; text: string }) {
  return (
    <div className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-jk-subtle p-8 text-center text-sm text-jk-muted">
      <FileImage className="h-6 w-6" />
      {text}
    </div>
  );
}

function BlobImage({ file, alt, className }: { file: Blob; alt: string; className: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return url ? <img src={url} alt={alt} className={className} /> : null;
}

function DifferencePreview({ images }: { images: File[] }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let first: ImageInfo | null = null;
    let second: ImageInfo | null = null;
    let active = true;
    setError(null);
    Promise.all([loadImage(images[0]), loadImage(images[1])])
      .then(async ([a, b]) => {
        first = a;
        second = b;
        const scale = Math.min(
          1,
          1600 / Math.max(a.image.naturalWidth, b.image.naturalWidth),
          1600 / Math.max(a.image.naturalHeight, b.image.naturalHeight),
        );
        const width = Math.max(a.image.naturalWidth, b.image.naturalWidth) * scale;
        const height = Math.max(a.image.naturalHeight, b.image.naturalHeight) * scale;
        const { canvas, context } = canvasFor(width, height);
        const firstWidth = a.image.naturalWidth * scale;
        const firstHeight = a.image.naturalHeight * scale;
        const secondWidth = b.image.naturalWidth * scale;
        const secondHeight = b.image.naturalHeight * scale;
        context.drawImage(a.image, (width - firstWidth) / 2, (height - firstHeight) / 2, firstWidth, firstHeight);
        context.globalCompositeOperation = 'difference';
        context.globalAlpha = 1;
        context.drawImage(b.image, (width - secondWidth) / 2, (height - secondHeight) / 2, secondWidth, secondHeight);
        const blob = await canvasBlob(canvas);
        if (active) setPreview(URL.createObjectURL(blob));
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to compare images.');
      });
    return () => {
      active = false;
      if (first) URL.revokeObjectURL(first.url);
      if (second) URL.revokeObjectURL(second.url);
    };
  }, [images]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  if (error) return <p role="alert" className="text-xs text-jk-danger">{error}</p>;
  if (!preview) return <div className="p-8 text-center text-sm text-jk-muted">Comparing images locally…</div>;
  return <img src={preview} alt="Difference between the two images" className="max-h-[520px] max-w-full rounded-xl border border-jk-subtle object-contain" />;
}
