import { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import QRCode from 'qrcode';
import { Download, Pause, Play, RefreshCw } from 'lucide-react';
import type { Lang } from '../data/catalog';
import { tr } from '../data/i18n';
import {
  createSampleAudioWavFile,
  downloadBlob,
  downloadText,
} from '../utils/browserHelpers';
import {
  UNIT_CATEGORIES,
  calculateCompoundInterest,
  convertUnit,
  simplifyAspectRatio,
  type UnitCategory,
} from '../utils/calcMath';
import { detectMagicSignature, formatBytes } from '../utils/fileDetect';
import {
  digestBufferHex,
  generatePassphrase,
  generatePassword,
  generatePin,
  generateRandomBytesBase64,
  generateRandomBytesHex,
} from '../utils/securityCrypto';
import { CopyButton, FileDropBox, ToolFrame } from './ToolFrame';

function encodeWavFromAudioBuffer(buffer: AudioBuffer, startSec: number, endSec: number): Blob {
  const sampleRate = buffer.sampleRate;
  const startSample = Math.max(0, Math.floor(startSec * sampleRate));
  const endSample = Math.min(buffer.length, Math.floor(endSec * sampleRate));
  const frameCount = Math.max(1, endSample - startSample);
  const numChannels = buffer.numberOfChannels;
  const dataLength = frameCount * numChannels * 2;
  const wav = new ArrayBuffer(44 + dataLength);
  const view = new DataView(wav);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[startSample + i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([wav], { type: 'audio/wav' });
}

export function FilesUtilSecurityMediaTools({
  slug,
  lang,
  initialFile,
}: {
  slug: string;
  lang: Lang;
  initialFile?: File | null;
}) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  // Files state
  const [files, setFiles] = useState<File[]>([]);
  const [fileReport, setFileReport] = useState<{
    name: string;
    size: number;
    mime: string;
    lastModified: string;
    signature: string;
    sha256: string;
  } | null>(null);
  const [zipEntries, setZipEntries] = useState<Array<{ name: string; dir: boolean; size: number; getData: () => Promise<Blob> }>>([]);
  const [renamePrefix, setRenamePrefix] = useState('asset-');

  // Utilities state
  const [unitCat, setUnitCat] = useState<UnitCategory>('length');
  const [unitVal, setUnitVal] = useState(1);
  const [fromUnit, setFromUnit] = useState('km');
  const [toUnit, setToUnit] = useState('mi');
  const [aspectW, setAspectW] = useState(1920);
  const [aspectH, setAspectH] = useState(1080);
  const [qrText, setQrText] = useState('https://jellyboo.org');
  const [qrFg, setQrFg] = useState('#0F172A');
  const [qrBg, setQrBg] = useState('#FFFFFF');
  const [qrLevel, setQrLevel] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [qrSvg, setQrSvg] = useState('');
  const [qrPngUrl, setQrPngUrl] = useState('');
  const [ciParams, setCiParams] = useState({ principal: 10000, monthly: 400, rate: 7.5, years: 15 });
  const [dateA, setDateA] = useState('2026-01-01');
  const [dateB, setDateB] = useState('2026-12-31');

  // Security state
  const [pwOpts, setPwOpts] = useState({ length: 20, uppercase: true, lowercase: true, numbers: true, symbols: true, excludeAmbiguous: false });
  const [pwResult, setPwResult] = useState(() =>
    generatePassword({ length: 20, uppercase: true, lowercase: true, numbers: true, symbols: true })
  );
  const [ppOpts, setPpOpts] = useState({ wordCount: 5, separator: '-', capitalize: true, includeNumber: true });
  const [ppResult, setPpResult] = useState(() =>
    generatePassphrase({ wordCount: 5, separator: '-', capitalize: true, includeNumber: true })
  );
  const [hashText, setHashText] = useState(lang === 'zh' ? 'Jellyboo 本地校验值' : 'Jellyboo local checksum');
  const [hashAlgo, setHashAlgo] = useState<'SHA-256' | 'SHA-384' | 'SHA-512' | 'SHA-1'>('SHA-256');
  const [hashDigest, setHashDigest] = useState('');
  const [expectedHash, setExpectedHash] = useState('');
  const [keyByteLen, setKeyByteLen] = useState(32);
  const [hexKey, setHexKey] = useState(() => generateRandomBytesHex(32));
  const [b64UrlSafe, setB64UrlSafe] = useState(true);
  const [b64Key, setB64Key] = useState(() => generateRandomBytesBase64(32, true));
  const [pinLen, setPinLen] = useState(6);
  const [pinVal, setPinVal] = useState(() => generatePin(6));

  // Media state
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaMeta, setMediaMeta] = useState<{ duration: number; width: number; height: number } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [capturedFrames, setCapturedFrames] = useState<Array<{ time: number; url: string; blob: Blob }>>([]);
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(2);
  const [isPlayingTrim, setIsPlayingTrim] = useState(false);
  const waveformCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!initialFile) return;
    if (slug === 'file-info' || slug === 'sha256') {
      setFiles([initialFile]);
    } else if (slug === 'zip-extract' && initialFile.name.toLowerCase().endsWith('.zip')) {
      setFiles([initialFile]);
    } else if (slug === 'zip-create' || slug === 'file-size-analyzer') {
      setFiles([initialFile]);
    } else if (slug.startsWith('media-') || slug.startsWith('video-') || slug.startsWith('audio-')) {
      setMediaFile(initialFile);
    }
  }, [initialFile, slug]);

  // File Inspector & SHA-256 computation
  useEffect(() => {
    if (slug !== 'file-info' || files.length === 0) return;
    const f = files[0];
    f.arrayBuffer().then(async (buf) => {
      const bytes = new Uint8Array(buf);
      const sig = detectMagicSignature(bytes, lang) ?? t('Plain / Unknown', '纯文本 / 未知格式');
      const sha = await digestBufferHex(buf, 'SHA-256');
      setFileReport({
        name: f.name,
        size: f.size,
        mime: f.type || 'application/octet-stream',
        lastModified: new Date(f.lastModified).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US'),
        signature: sig,
        sha256: sha,
      });
    });
  }, [files, slug, lang]);

  // ZIP Extract inspection
  useEffect(() => {
    if (slug !== 'zip-extract' || files.length === 0) return;
    JSZip.loadAsync(files[0]).then((zip) => {
      const entries = Object.values(zip.files).map((entry) => ({
        name: entry.name,
        dir: entry.dir,
        size: (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0,
        getData: () => entry.async('blob'),
      }));
      setZipEntries(entries);
    }).catch(() => setZipEntries([]));
  }, [files, slug]);

  // QR Code Live Generation
  useEffect(() => {
    if (slug !== 'qr') return;
    const payload = qrText.trim() || 'https://jellyboo.org';
    QRCode.toString(payload, {
      type: 'svg',
      color: { dark: qrFg, light: qrBg },
      errorCorrectionLevel: qrLevel,
      margin: 2,
    })
      .then(setQrSvg)
      .catch(() => {});

    QRCode.toDataURL(payload, {
      width: 512,
      color: { dark: qrFg, light: qrBg },
      errorCorrectionLevel: qrLevel,
      margin: 2,
    })
      .then(setQrPngUrl)
      .catch(() => {});
  }, [slug, qrText, qrFg, qrBg, qrLevel]);

  // SHA Hasher
  useEffect(() => {
    if (slug !== 'sha256') return;
    const compute = async () => {
      if (files.length > 0) {
        const buf = await files[0].arrayBuffer();
        setHashDigest(await digestBufferHex(buf, hashAlgo));
      } else {
        const enc = new TextEncoder().encode(hashText);
        setHashDigest(await digestBufferHex(enc.buffer as ArrayBuffer, hashAlgo));
      }
    };
    compute();
  }, [slug, files, hashText, hashAlgo]);

  // Media URL & Audio decode
  useEffect(() => {
    if (!mediaFile) {
      setMediaUrl(null);
      setAudioBuffer(null);
      return;
    }
    const url = URL.createObjectURL(mediaFile);
    setMediaUrl(url);

    if (slug === 'audio-trim' || slug === 'audio-waveform') {
      mediaFile.arrayBuffer().then(async (buf) => {
        try {
          const ctx = new AudioContext();
          const decoded = await ctx.decodeAudioData(buf);
          setAudioBuffer(decoded);
          setTrimStart(0);
          setTrimEnd(Number(decoded.duration.toFixed(2)));
          await ctx.close();
        } catch {
          setAudioBuffer(null);
        }
      });
    }

    return () => URL.revokeObjectURL(url);
  }, [mediaFile, slug]);

  // Draw audio waveform on canvas
  useEffect(() => {
    if (!audioBuffer || !waveformCanvasRef.current) return;
    const canvas = waveformCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, w, h);

    const data = audioBuffer.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / w));
    const mid = h / 2;

    for (let x = 0; x < w; x++) {
      let min = 1;
      let max = -1;
      for (let i = 0; i < step; i++) {
        const s = data[x * step + i] ?? 0;
        if (s < min) min = s;
        if (s > max) max = s;
      }
      const t = (x / w) * audioBuffer.duration;
      const inSelection = slug === 'audio-trim' && t >= trimStart && t <= trimEnd;
      ctx.fillStyle = inSelection ? '#3B82F6' : '#475569';
      const top = mid + min * (h * 0.42);
      const barH = Math.max(2, (max - min) * (h * 0.42));
      ctx.fillRect(x, top, 1, barH);
    }
  }, [audioBuffer, trimStart, trimEnd, slug]);

  // --- Renderers ---

  if (slug === 'file-info') {
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Select File', '选择文件')}
        rightTitle={t('Inspected Properties', '文件属性详情')}
        left={
          <FileDropBox
            title={t('Drop any file to inspect locally', '拖入任意文件以在本地检查')}
            subtitle={t('Reads MIME type, byte size, magic header signature, and SHA-256', '读取 MIME 类型、精确字节数、文件头签名与 SHA-256 摘要')}
            onFiles={(f) => setFiles([f[0]])}
          />
        }
        right={
          fileReport ? (
            <div className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl text-xs">
              {[
                [t('File name', '文件名'), fileReport.name],
                [
                  t('Byte size', '字节大小'),
                  `${formatBytes(fileReport.size)} (${fileReport.size.toLocaleString()} ${t('bytes', '字节')})`,
                ],
                [t('Declared MIME', '声明 MIME 类型'), fileReport.mime],
                [t('Magic signature', '文件头签名'), fileReport.signature],
                [t('Last modified', '最后修改时间'), fileReport.lastModified],
                ['SHA-256', fileReport.sha256],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-jk-muted">{k}</p>
                    <p className="font-mono font-semibold text-jk-primary break-all mt-0.5">{v}</p>
                  </div>
                  <CopyButton text={v} lang={lang} />
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-jk-subtle dark:border-jk-control p-10 text-center text-sm text-jk-muted">
              {t('Choose a file on the left to inspect its header bytes and cryptographic digest.', '在左侧选择文件以检查文件头签名与加密摘要。')}
            </div>
          )
        }
      />
    );
  }

  if (slug === 'zip-create' || slug === 'file-size-analyzer') {
    const totalSize = files.reduce((s, f) => s + f.size, 0);
    const buildZip = async () => {
      if (files.length === 0) return;
      const zip = new JSZip();
      files.forEach((f, idx) => {
        const finalName =
          slug === 'file-size-analyzer' ? `${renamePrefix}${String(idx + 1).padStart(2, '0')}-${f.name}` : f.name;
        zip.file(finalName, f);
      });
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, slug === 'zip-create' ? 'archive.zip' : 'renamed-files.zip');
    };

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Files to Bundle', '待打包文件')}
        rightTitle={slug === 'zip-create' ? t('Archive Summary', '压缩包摘要') : t('Size Breakdown & Rename Preview', '体积占比与重命名预览')}
        onReset={() => setFiles([])}
        rightActions={
          files.length > 0 && (
            <button
              type="button"
              onClick={buildZip}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('Download ZIP', '下载 ZIP')}</span>
            </button>
          )
        }
        left={
          <div className="space-y-4">
            <FileDropBox
              multiple
              title={t('Add files', '添加文件')}
              subtitle={t('Bundle or analyze any number of local files', '在本地打包或分析任意数量的文件')}
              onFiles={(f) => setFiles((prev) => [...prev, ...f])}
            />
            {slug === 'file-size-analyzer' && (
              <label className="block space-y-1">
                <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Filename prefix', '文件名前缀')}</span>
                <input
                  type="text"
                  value={renamePrefix}
                  onChange={(e) => setRenamePrefix(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
                />
              </label>
            )}
          </div>
        }
        right={
          files.length === 0 ? (
            <div className="rounded-xl border border-dashed border-jk-subtle dark:border-jk-control p-10 text-center text-sm text-jk-muted">
              {t('Add one or more files on the left to build a ZIP archive locally.', '在左侧添加一个或多个文件即可在本地生成 ZIP 压缩包。')}
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs font-mono text-jk-muted">
                {lang === 'zh'
                  ? `共 ${files.length} 个文件 · 总计 ${formatBytes(totalSize)}`
                  : `${files.length} file(s) · Total ${formatBytes(totalSize)}`}
              </p>
              <div className="space-y-2.5">
                {files.map((f, idx) => {
                  const pct = totalSize > 0 ? Math.round((f.size / totalSize) * 100) : 0;
                  return (
                    <div key={`${f.name}-${idx}`} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium truncate">
                          {slug === 'file-size-analyzer'
                            ? `${renamePrefix}${String(idx + 1).padStart(2, '0')}-${f.name}`
                            : f.name}
                        </span>
                        <span className="font-mono tabular-nums text-jk-muted shrink-0">
                          {formatBytes(f.size)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-jk-surface-subtle overflow-hidden">
                        <div className="h-full bg-jk-brand rounded-full" style={{ width: `${pct}%` }} />
                      </div>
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

  if (slug === 'zip-extract') {
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('ZIP Archive', 'ZIP 压缩包')}
        rightTitle={t('Archive Contents', '压缩包内容')}
        onReset={() => {
          setFiles([]);
          setZipEntries([]);
        }}
        left={
          <FileDropBox
            accept=".zip,application/zip"
            title={t('Drop a .zip archive', '拖入 .zip 压缩包')}
            subtitle={t('Inspect directory contents and extract files locally', '本地浏览目录结构并提取文件')}
            onFiles={(f) => setFiles([f[0]])}
          />
        }
        right={
          zipEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-jk-subtle dark:border-jk-control p-10 text-center text-sm text-jk-muted">
              {t('Select a ZIP file on the left to list and extract entries.', '在左侧选择 ZIP 文件以列出并提取内容。')}
            </div>
          ) : (
            <div className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl max-h-[380px] overflow-auto">
              {zipEntries
                .filter((e) => !e.dir)
                .map((entry) => (
                  <div key={entry.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="font-mono font-medium truncate">{entry.name}</p>
                      <p className="font-mono text-jk-muted">{formatBytes(entry.size)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const blob = await entry.getData();
                        downloadBlob(blob, entry.name.split('/').pop() || 'extracted');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-jk-subtle dark:border-jk-control hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t('Extract', '提取')}</span>
                    </button>
                  </div>
                ))}
            </div>
          )
        }
      />
    );
  }

  if (slug === 'units') {
    const units = UNIT_CATEGORIES[unitCat].units;
    const converted = convertUnit(unitCat, unitVal, fromUnit, toUnit);
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Category & Source Value', '单位类别与数值')}
        rightTitle={t('Converted Results', '换算结果')}
        left={
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(UNIT_CATEGORIES) as UnitCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setUnitCat(cat);
                    setFromUnit(UNIT_CATEGORIES[cat].units[0].id);
                    setToUnit(UNIT_CATEGORIES[cat].units[1]?.id ?? UNIT_CATEGORIES[cat].units[0].id);
                  }}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
                    unitCat === cat
                      ? 'border-jk-brand bg-jk-brand-subtle text-jk-brand'
                      : 'border-jk-subtle dark:border-jk-control'
                  }`}
                >
                  {lang === 'zh' ? UNIT_CATEGORIES[cat].labelZh : UNIT_CATEGORIES[cat].label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="number"
                value={unitVal}
                onChange={(e) => setUnitVal(Number(e.target.value))}
                className="h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm"
              />
              <select
                value={fromUnit}
                onChange={(e) => setFromUnit(e.target.value)}
                className="h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {lang === 'zh' ? u.labelZh : u.label}
                  </option>
                ))}
              </select>
              <select
                value={toUnit}
                onChange={(e) => setToUnit(e.target.value)}
                className="h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {lang === 'zh' ? u.labelZh : u.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        }
        right={
          <div className="space-y-4">
            <div className="p-5 rounded-xl border border-jk-subtle bg-jk-surface-subtle">
              <p className="text-xs text-jk-muted">{t('Result', '换算结果')}</p>
              <p className="font-display text-3xl font-bold tabular-nums text-jk-brand mt-1">
                {Number.isInteger(converted) ? converted : converted.toPrecision(6)} {toUnit}
              </p>
            </div>
            <div className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl text-xs">
              {units.map((u) => {
                const v = convertUnit(unitCat, unitVal, fromUnit, u.id);
                return (
                  <div key={u.id} className="flex justify-between px-4 py-2.5">
                    <span className="text-jk-secondary dark:text-jk-muted">{lang === 'zh' ? u.labelZh : u.label}</span>
                    <span className="font-mono tabular-nums font-semibold">
                      {Number.isInteger(v) ? v : Number(v.toPrecision(6))}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        }
      />
    );
  }

  if (slug === 'aspect-ratio') {
    const res = simplifyAspectRatio(aspectW, aspectH);
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Dimensions', '尺寸输入')}
        rightTitle={t('Simplified Ratio', '化简比例')}
        left={
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">{t('Width (px)', '宽度 (px)')}</span>
                <input type="number" value={aspectW} onChange={(e) => setAspectW(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">{t('Height (px)', '高度 (px)')}</span>
                <input type="number" value={aspectH} onChange={(e) => setAspectH(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                ['1080p (1920×1080)', 1920, 1080],
                ['4K (3840×2160)', 3840, 2160],
                [t('Square (1080×1080)', '正方形 (1080×1080)'), 1080, 1080],
                [t('Portrait (1080×1350)', '竖版 (1080×1350)'), 1080, 1350],
              ].map(([label, w, h]) => (
                <button
                  key={String(label)}
                  type="button"
                  onClick={() => {
                    setAspectW(Number(w));
                    setAspectH(Number(h));
                  }}
                  className="px-2.5 py-1 rounded-lg border border-jk-subtle dark:border-jk-control text-xs font-medium"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        }
        right={
          <div className="grid grid-cols-2 gap-4">
            <div className="p-5 rounded-xl border border-jk-subtle">
              <p className="text-xs text-jk-muted">{t('Aspect Ratio', '宽高比')}</p>
              <p className="font-display text-3xl font-bold tabular-nums text-jk-brand mt-1">
                {res.rw}:{res.rh}
              </p>
            </div>
            <div className="p-5 rounded-xl border border-jk-subtle">
              <p className="text-xs text-jk-muted">{t('Decimal Ratio', '小数比值')}</p>
              <p className="font-display text-3xl font-bold tabular-nums mt-1">{res.decimal}</p>
            </div>
          </div>
        }
      />
    );
  }

  if (slug === 'qr') {
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('QR Content & Styling', '二维码内容与样式')}
        rightTitle={t('Live QR Code', '实时预览')}
        rightActions={
          <>
            {qrSvg && (
              <button
                type="button"
                onClick={() => downloadText(qrSvg, 'qrcode.svg', 'image/svg+xml')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-jk-subtle dark:border-jk-control text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                <span>SVG</span>
              </button>
            )}
            {qrPngUrl && (
              <a
                href={qrPngUrl}
                download="qrcode.png"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PNG</span>
              </a>
            )}
          </>
        }
        left={
          <div className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('URL or Text', '网址或文本内容')}</span>
              <textarea
                rows={4}
                value={qrText}
                onChange={(e) => setQrText(e.target.value)}
                placeholder="https://jellyboo.org"
                className="w-full p-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
              />
            </label>
            <div className="grid grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">{t('Foreground', '前景色')}</span>
                <input type="color" value={qrFg} onChange={(e) => setQrFg(e.target.value)} className="w-full h-9 rounded" />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">{t('Background', '背景色')}</span>
                <input type="color" value={qrBg} onChange={(e) => setQrBg(e.target.value)} className="w-full h-9 rounded" />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">{t('Correction', '容错等级')}</span>
                <select value={qrLevel} onChange={(e) => setQrLevel(e.target.value as typeof qrLevel)} className="w-full h-9 px-2 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs">
                  <option value="L">L (7%)</option>
                  <option value="M">M (15%)</option>
                  <option value="Q">Q (25%)</option>
                  <option value="H">H (30%)</option>
                </select>
              </label>
            </div>
          </div>
        }
        right={
          <div className="flex flex-col items-center justify-center p-6 rounded-xl border border-jk-subtle bg-jk-surface-subtle">
            {qrPngUrl && (
              <img
                src={qrPngUrl}
                alt={t('Generated QR code', '生成的二维码')}
                referrerPolicy="no-referrer"
                className="w-56 h-56 rounded-xl border border-jk-subtle dark:border-jk-control bg-white p-2"
              />
            )}
          </div>
        }
      />
    );
  }

  if (slug === 'compound-interest') {
    const res = calculateCompoundInterest({
      principal: ciParams.principal,
      monthlyContribution: ciParams.monthly,
      annualRatePct: ciParams.rate,
      years: ciParams.years,
    });

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Investment Inputs', '投资参数')}
        rightTitle={t('Projected Growth', '预期收益')}
        left={
          <div className="space-y-3">
            {(
              [
                [t('Initial Principal ($)', '初始本金 ($)'), 'principal'],
                [t('Monthly Contribution ($)', '每月定投 ($)'), 'monthly'],
                [t('Annual Interest Rate (%)', '年化收益率 (%)'), 'rate'],
                [t('Years', '投资年限 (年)'), 'years'],
              ] as const
            ).map(([label, key]) => (
              <label key={key} className="block space-y-1">
                <span className="text-xs text-jk-muted">{label}</span>
                <input
                  type="number"
                  step={key === 'rate' ? 0.1 : 1}
                  value={ciParams[key]}
                  onChange={(e) => setCiParams((p) => ({ ...p, [key]: Number(e.target.value) }))}
                  className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm"
                />
              </label>
            ))}
          </div>
        }
        right={
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl border border-jk-subtle">
                <span className="text-jk-muted">{t('Final Balance', '期末总额')}</span>
                <p className="font-display text-lg font-bold tabular-nums text-jk-brand mt-0.5">
                  ${res.finalBalance.toLocaleString()}
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-jk-subtle">
                <span className="text-jk-muted">{t('Contributions', '累计投入')}</span>
                <p className="font-display text-lg font-bold tabular-nums mt-0.5">
                  ${res.totalContributions.toLocaleString()}
                </p>
              </div>
              <div className="p-3.5 rounded-xl border border-jk-subtle">
                <span className="text-jk-muted">{t('Interest Earned', '累计利息')}</span>
                <p className="font-display text-lg font-bold tabular-nums text-jk-success mt-0.5">
                  ${res.totalInterest.toLocaleString()}
                </p>
              </div>
            </div>
            <div className="max-h-60 overflow-auto rounded-xl border border-jk-subtle">
              <table className="w-full text-xs">
                <thead className="bg-jk-surface-subtle dark:bg-jk-surface-subtle/70">
                  <tr>
                    <th className="px-3 py-2 text-left">{t('Year', '年份')}</th>
                    <th className="px-3 py-2 text-right">{t('Contributed', '累计投入')}</th>
                    <th className="px-3 py-2 text-right">{t('Interest', '累计利息')}</th>
                    <th className="px-3 py-2 text-right">{t('Balance', '账户余额')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-jk-subtle font-mono tabular-nums">
                  {res.schedule.map((row) => (
                    <tr key={row.year}>
                      <td className="px-3 py-1.5">{row.year}</td>
                      <td className="px-3 py-1.5 text-right">${row.contributions.toLocaleString()}</td>
                      <td className="px-3 py-1.5 text-right text-jk-success">${row.interestEarned.toLocaleString()}</td>
                      <td className="px-3 py-1.5 text-right font-semibold">${row.balance.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        }
      />
    );
  }

  if (slug === 'date-duration') {
    const tA = new Date(dateA).getTime();
    const tB = new Date(dateB).getTime();
    const days = Number.isFinite(tA) && Number.isFinite(tB) ? Math.round(Math.abs(tB - tA) / 86400000) : 0;
    const weeks = (days / 7).toFixed(1);
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Select Dates', '选择日期')}
        rightTitle={t('Duration', '时间间隔')}
        left={
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-jk-muted">{t('Start date', '开始日期')}</span>
              <input type="date" value={dateA} onChange={(e) => setDateA(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-jk-muted">{t('End date', '结束日期')}</span>
              <input type="date" value={dateB} onChange={(e) => setDateB(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
            </label>
          </div>
        }
        right={
          <div className="grid grid-cols-3 gap-3">
            <div className="p-4 rounded-xl border border-jk-subtle">
              <p className="text-xs text-jk-muted">{t('Total Days', '总天数')}</p>
              <p className="font-display text-2xl font-bold tabular-nums mt-1">{days}</p>
            </div>
            <div className="p-4 rounded-xl border border-jk-subtle">
              <p className="text-xs text-jk-muted">{t('Weeks', '周数')}</p>
              <p className="font-display text-2xl font-bold tabular-nums mt-1">{weeks}</p>
            </div>
            <div className="p-4 rounded-xl border border-jk-subtle">
              <p className="text-xs text-jk-muted">{t('Hours', '小时数')}</p>
              <p className="font-display text-2xl font-bold tabular-nums mt-1">{(days * 24).toLocaleString()}</p>
            </div>
          </div>
        }
      />
    );
  }

  // Security tools
  if (slug === 'password') {
    const regen = (next = pwOpts) => setPwResult(generatePassword(next));
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Password Policy', '密码规则')}
        rightTitle={t('Generated Password', '生成结果')}
        rightActions={<CopyButton text={pwResult.value} lang={lang} />}
        left={
          <div className="space-y-4">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-jk-secondary dark:text-jk-muted">
                <span>{t('Length', '长度')}</span>
                <span className="font-mono tabular-nums">
                  {pwOpts.length} {t('chars', '位')}
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={64}
                value={pwOpts.length}
                onChange={(e) => {
                  const next = { ...pwOpts, length: Number(e.target.value) };
                  setPwOpts(next);
                  regen(next);
                }}
                className="w-full accent-jk-brand"
              />
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {(
                [
                  ['uppercase', t('Uppercase (A-Z)', '大写字母 (A-Z)')],
                  ['lowercase', t('Lowercase (a-z)', '小写字母 (a-z)')],
                  ['numbers', t('Numbers (0-9)', '数字 (0-9)')],
                  ['symbols', t('Symbols (!@#$%)', '特殊符号 (!@#$%)')],
                  ['excludeAmbiguous', t('Exclude Il1O0o', '排除易混字符 Il1O0o')],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={pwOpts[k]}
                    onChange={(e) => {
                      const next = { ...pwOpts, [k]: e.target.checked };
                      setPwOpts(next);
                      regen(next);
                    }}
                    className="rounded accent-jk-brand"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={() => regen()}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-jk-brand text-jk-on-brand text-sm font-semibold hover:bg-jk-brand-hover"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t('Regenerate', '重新生成')}</span>
            </button>
          </div>
        }
        right={
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-jk-subtle bg-jk-surface-subtle font-mono text-base sm:text-lg font-bold break-all">
              {pwResult.value}
            </div>
            <p className="text-xs font-mono text-jk-success">
              {lang === 'zh'
                ? `估算熵值: ${pwResult.entropyBits} bits (Web Crypto CSPRNG)`
                : `Estimated entropy: ${pwResult.entropyBits} bits (Web Crypto CSPRNG)`}
            </p>
          </div>
        }
      />
    );
  }

  if (slug === 'passphrase') {
    const regen = (next = ppOpts) => setPpResult(generatePassphrase(next));
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Passphrase Settings', '助记词设置')}
        rightTitle={t('Generated Passphrase', '生成的助记密码')}
        rightActions={<CopyButton text={ppResult.value} lang={lang} />}
        left={
          <div className="space-y-4">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-jk-secondary dark:text-jk-muted">
                <span>{t('Words', '单词数量')}</span>
                <span className="font-mono">{ppOpts.wordCount}</span>
              </div>
              <input
                type="range"
                min={3}
                max={10}
                value={ppOpts.wordCount}
                onChange={(e) => {
                  const next = { ...ppOpts, wordCount: Number(e.target.value) };
                  setPpOpts(next);
                  regen(next);
                }}
                className="w-full accent-jk-brand"
              />
            </label>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block space-y-1">
                <span className="text-jk-muted">{t('Separator', '分隔符')}</span>
                <select
                  value={ppOpts.separator}
                  onChange={(e) => {
                    const next = { ...ppOpts, separator: e.target.value };
                    setPpOpts(next);
                    regen(next);
                  }}
                  className="w-full h-9 px-2 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle"
                >
                  <option value="-">{t('Hyphen (-)', '连字符 (-)')}</option>
                  <option value=".">{t('Dot (.)', '句点 (.)')}</option>
                  <option value="_">{t('Underscore (_)', '下划线 (_)')}</option>
                  <option value=" ">{t('Space', '空格')}</option>
                </select>
              </label>
            </div>
            <button
              type="button"
              onClick={() => regen()}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-jk-brand text-jk-on-brand text-sm font-semibold"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t('Generate Passphrase', '生成助记词')}</span>
            </button>
          </div>
        }
        right={
          <div className="space-y-3">
            <div className="p-4 rounded-xl border border-jk-subtle bg-jk-surface-subtle font-mono text-base font-bold break-all">
              {ppResult.value}
            </div>
            <p className="text-xs font-mono text-jk-success">
              {lang === 'zh' ? `熵值: ~${ppResult.entropyBits} bits` : `Entropy: ~${ppResult.entropyBits} bits`}
            </p>
          </div>
        }
      />
    );
  }

  if (slug === 'sha256') {
    const matchStatus =
      expectedHash.trim().length > 0
        ? expectedHash.trim().toLowerCase() === hashDigest.toLowerCase()
        : null;
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('File or Text Input', '文件或文本输入')}
        rightTitle={t('Cryptographic Checksum', '哈希校验结果')}
        onReset={() => {
          setFiles([]);
          setHashText('');
          setExpectedHash('');
        }}
        rightActions={hashDigest && <CopyButton text={hashDigest} lang={lang} />}
        left={
          <div className="space-y-4">
            <FileDropBox
              title={t('Drop a file to hash locally', '拖入文件在本地计算哈希')}
              subtitle={
                files[0]
                  ? lang === 'zh'
                    ? `当前文件: ${files[0].name}`
                    : `Active file: ${files[0].name}`
                  : t('Or enter text below', '或在下方输入文本')
              }
              onFiles={(f) => setFiles([f[0]])}
            />
            <div className="flex gap-2">
              {(['SHA-256', 'SHA-384', 'SHA-512', 'SHA-1'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setHashAlgo(a)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-mono ${
                    hashAlgo === a
                      ? 'border-jk-brand bg-jk-brand-subtle text-jk-brand'
                      : 'border-jk-subtle dark:border-jk-control'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
            {files.length === 0 && (
              <textarea
                rows={4}
                value={hashText}
                onChange={(e) => setHashText(e.target.value)}
                placeholder={t('Text to hash...', '输入要计算哈希的文本...')}
                className="w-full p-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle font-mono text-xs"
              />
            )}
          </div>
        }
        right={
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-jk-subtle bg-jk-surface-subtle font-mono text-xs break-all">
              {hashDigest || t('Computing...', '计算中...')}
            </div>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t('Verify against expected digest (optional)', '与预期哈希值比对（可选）')}
              </span>
              <input
                type="text"
                value={expectedHash}
                onChange={(e) => setExpectedHash(e.target.value)}
                placeholder={t('Paste expected hex hash...', '粘贴预期的十六进制哈希值...')}
                className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
              />
            </label>
            {matchStatus !== null && (
              <p className={`text-xs font-semibold ${matchStatus ? 'text-jk-success' : 'text-jk-danger'}`}>
                {matchStatus ? t('Checksum matches exactly.', '校验和完全匹配。') : t('Checksum does NOT match.', '校验和不匹配。')}
              </p>
            )}
          </div>
        }
      />
    );
  }

  if (slug === 'random-hex' || slug === 'random-base64' || slug === 'pin-generator') {
    const val = slug === 'random-hex' ? hexKey : slug === 'random-base64' ? b64Key : pinVal;
    const regen = () => {
      if (slug === 'random-hex') setHexKey(generateRandomBytesHex(keyByteLen));
      else if (slug === 'random-base64') setB64Key(generateRandomBytesBase64(keyByteLen, b64UrlSafe));
      else setPinVal(generatePin(pinLen));
    };

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Key Parameters', '密钥参数')}
        rightTitle={t('Generated Output', '生成结果')}
        rightActions={<CopyButton text={val} lang={lang} />}
        left={
          <div className="space-y-4">
            {slug === 'pin-generator' ? (
              <label className="block space-y-1">
                <div className="flex justify-between text-xs">
                  <span>{t('PIN length', 'PIN 位数')}</span>
                  <span className="font-mono">
                    {pinLen} {t('digits', '位')}
                  </span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={12}
                  value={pinLen}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    setPinLen(n);
                    setPinVal(generatePin(n));
                  }}
                  className="w-full accent-jk-brand"
                />
              </label>
            ) : (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>{t('Byte length', '字节长度')}</span>
                    <span className="font-mono">
                      {keyByteLen} {t('bytes', '字节')} ({keyByteLen * 8}-bit)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={64}
                    step={4}
                    value={keyByteLen}
                    onChange={(e) => {
                      const b = Number(e.target.value);
                      setKeyByteLen(b);
                      if (slug === 'random-hex') setHexKey(generateRandomBytesHex(b));
                      else setB64Key(generateRandomBytesBase64(b, b64UrlSafe));
                    }}
                    className="w-full accent-jk-brand"
                  />
                </label>
                {slug === 'random-base64' && (
                  <label className="inline-flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={b64UrlSafe}
                      onChange={(e) => {
                        setB64UrlSafe(e.target.checked);
                        setB64Key(generateRandomBytesBase64(keyByteLen, e.target.checked));
                      }}
                      className="rounded accent-jk-brand"
                    />
                    <span>{t('URL-safe (base64url)', 'URL 安全 (base64url)')}</span>
                  </label>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={regen}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-jk-brand text-jk-on-brand text-sm font-semibold"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t('Generate New', '重新生成')}</span>
            </button>
          </div>
        }
        right={
          <div className="p-4 rounded-xl border border-jk-subtle bg-jk-surface-subtle font-mono text-base font-bold break-all">
            {val}
          </div>
        }
      />
    );
  }

  // Media tools: audio-trim, audio-waveform, video-frame, media-info
  const playTrimmedPreview = async () => {
    if (!audioBuffer) return;
    setIsPlayingTrim(true);
    const ctx = new AudioContext();
    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(ctx.destination);
    const dur = Math.max(0.1, trimEnd - trimStart);
    src.start(0, trimStart, dur);
    src.onended = () => {
      setIsPlayingTrim(false);
      ctx.close().catch(() => {});
    };
  };

  const captureVideoFrame = () => {
    const v = videoRef.current;
    if (!v) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth || 640;
    canvas.height = v.videoHeight || 360;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(v, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      setCapturedFrames((prev) => [{ time: v.currentTime, url, blob }, ...prev]);
    }, 'image/png');
  };

  const isAudioTool = slug === 'audio-trim' || slug === 'audio-waveform';

  return (
    <ToolFrame
      lang={lang}
      leftTitle={t('Media File & Controls', '媒体文件与控制')}
      rightTitle={t('Inspector / Output', '分析与输出')}
      onUseSample={() => {
        if (isAudioTool || slug === 'media-info') {
          setMediaFile(createSampleAudioWavFile());
        }
      }}
      onReset={() => {
        capturedFrames.forEach((f) => URL.revokeObjectURL(f.url));
        setMediaFile(null);
        setMediaMeta(null);
        setCapturedFrames([]);
      }}
      left={
        <div className="space-y-4">
          <FileDropBox
            accept={isAudioTool ? 'audio/*' : slug === 'video-frame' ? 'video/*' : 'audio/*,video/*'}
            title={
              isAudioTool
                ? t('Drop an audio file', '拖入音频文件')
                : slug === 'video-frame'
                  ? t('Drop a video file', '拖入视频文件')
                  : t('Drop an audio or video file', '拖入音频或视频文件')
            }
            subtitle={t('Processed 100% locally via Web Audio & Canvas APIs', '通过 Web Audio 与 Canvas 接口 100% 本地处理')}
            onFiles={(f) => setMediaFile(f[0])}
          />

          {slug === 'audio-trim' && audioBuffer && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="block space-y-1">
                  <span>{t('Start (s):', '起点 (秒):')} {trimStart.toFixed(2)}</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, trimEnd - 0.1)}
                    step={0.05}
                    value={trimStart}
                    onChange={(e) => setTrimStart(Number(e.target.value))}
                    className="w-full accent-jk-brand"
                  />
                </label>
                <label className="block space-y-1">
                  <span>{t('End (s):', '终点 (秒):')} {trimEnd.toFixed(2)}</span>
                  <input
                    type="range"
                    min={Math.min(audioBuffer.duration, trimStart + 0.1)}
                    max={audioBuffer.duration}
                    step={0.05}
                    value={trimEnd}
                    onChange={(e) => setTrimEnd(Number(e.target.value))}
                    className="w-full accent-jk-brand"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={playTrimmedPreview}
                  disabled={isPlayingTrim}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-jk-subtle dark:border-jk-control text-xs font-semibold"
                >
                  {isPlayingTrim ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{t('Preview clip', '试听片段')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const wav = encodeWavFromAudioBuffer(audioBuffer, trimStart, trimEnd);
                    downloadBlob(wav, `trimmed-${mediaFile?.name.replace(/\.[^.]+$/, '') || 'audio'}.wav`);
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('Export WAV', '导出 WAV')}</span>
                </button>
              </div>
            </div>
          )}

          {slug === 'audio-waveform' && audioBuffer && (
            <button
              type="button"
              onClick={() => {
                waveformCanvasRef.current?.toBlob((b) => {
                  if (b) downloadBlob(b, 'waveform.png');
                }, 'image/png');
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('Download Waveform PNG', '下载波形图 PNG')}</span>
            </button>
          )}
        </div>
      }
      right={
        !mediaFile || !mediaUrl ? (
          <div className="rounded-xl border border-dashed border-jk-subtle dark:border-jk-control p-10 text-center text-sm text-jk-muted">
            {t(
              'Select a media file on the left (or click "Use sample" for audio) to inspect or edit locally.',
              '在左侧选择媒体文件（音频工具可点击“加载示例”）即可在本地检查或编辑。'
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {(slug === 'audio-trim' || slug === 'audio-waveform') && (
              <div className="space-y-2">
                <canvas
                  ref={waveformCanvasRef}
                  width={640}
                  height={160}
                  className="w-full h-36 rounded-xl border border-jk-subtle dark:border-jk-control"
                />
                {audioBuffer && (
                  <p className="text-xs font-mono tabular-nums text-jk-muted">
                    {t('Duration:', '时长:')} {audioBuffer.duration.toFixed(2)}s · {audioBuffer.sampleRate} Hz ·{' '}
                    {lang === 'zh' ? `${audioBuffer.numberOfChannels} 声道` : `${audioBuffer.numberOfChannels} ch`}
                  </p>
                )}
              </div>
            )}

            {slug === 'video-frame' && (
              <div className="space-y-3">
                <video
                  ref={videoRef}
                  src={mediaUrl}
                  controls
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    setMediaMeta({ duration: v.duration, width: v.videoWidth, height: v.videoHeight });
                  }}
                  className="w-full rounded-xl border border-jk-subtle dark:border-jk-control max-h-64 bg-black"
                />
                <button
                  type="button"
                  onClick={captureVideoFrame}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-jk-brand text-jk-on-brand text-xs font-semibold"
                >
                  {t('Capture Current Frame', '截取当前帧')}
                </button>
                {capturedFrames.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    {capturedFrames.map((f, i) => (
                      <div key={i} className="rounded-xl border border-jk-subtle p-2 space-y-1.5">
                        <img src={f.url} alt={lang === 'zh' ? `${f.time.toFixed(2)}秒截图` : `Frame at ${f.time.toFixed(2)}s`} className="w-full rounded" />
                        <div className="flex justify-between items-center text-[11px] font-mono">
                          <span>{f.time.toFixed(2)}s</span>
                          <button
                            type="button"
                            onClick={() => downloadBlob(f.blob, `frame-${f.time.toFixed(2)}s.png`)}
                            className="text-jk-brand font-semibold"
                          >
                            {t('Save PNG', '保存 PNG')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {slug === 'media-info' && (
              <div className="space-y-3">
                {mediaFile.type.startsWith('video/') ? (
                  <video
                    src={mediaUrl}
                    controls
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      setMediaMeta({ duration: v.duration, width: v.videoWidth, height: v.videoHeight });
                    }}
                    className="w-full rounded-xl max-h-56 bg-black"
                  />
                ) : (
                  <audio
                    src={mediaUrl}
                    controls
                    onLoadedMetadata={(e) => {
                      const a = e.currentTarget;
                      setMediaMeta({ duration: a.duration, width: 0, height: 0 });
                    }}
                    className="w-full"
                  />
                )}
                <div className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl text-xs">
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-jk-muted">{t('File', '文件名')}</span>
                    <span className="font-mono font-semibold">{mediaFile.name}</span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-jk-muted">{t('Size / Type', '大小 / 类型')}</span>
                    <span className="font-mono">{formatBytes(mediaFile.size)} · {mediaFile.type || 'media'}</span>
                  </div>
                  {mediaMeta && (
                    <>
                      <div className="flex justify-between px-4 py-2.5">
                        <span className="text-jk-muted">{t('Duration', '时长')}</span>
                        <span className="font-mono">{mediaMeta.duration.toFixed(2)} s</span>
                      </div>
                      {mediaMeta.width > 0 && (
                        <div className="flex justify-between px-4 py-2.5">
                          <span className="text-jk-muted">{t('Dimensions', '分辨率')}</span>
                          <span className="font-mono">{mediaMeta.width} × {mediaMeta.height}</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )
      }
    />
  );
}
