export type DetectedFileKind =
  | 'image'
  | 'pdf'
  | 'csv'
  | 'json'
  | 'zip'
  | 'text'
  | 'audio'
  | 'video'
  | 'unknown';

export interface FileDetectionResult {
  kind: DetectedFileKind;
  label: string;
  labelZh?: string;
  extension: string;
  mime: string;
  suggestedTools: string[];
}

export function getDetectedFileLabel(result: FileDetectionResult, lang: 'en' | 'zh'): string {
  return lang === 'zh' && result.labelZh ? result.labelZh : result.label;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val < 10 && idx > 0 ? val.toFixed(2) : val < 100 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`;
}

export function detectMagicSignature(bytes: Uint8Array, lang: 'en' | 'zh' = 'en'): string | null {
  if (bytes.length < 4) return null;
  const hex = Array.from(bytes.slice(0, 12))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return lang === 'zh' ? 'PDF 文档 (%PDF)' : 'PDF Document (%PDF)';
  }
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return lang === 'zh' ? 'PNG 图片 (89 50 4E 47)' : 'PNG Image (89 50 4E 47)';
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return lang === 'zh' ? 'JPEG 图片 (FF D8 FF)' : 'JPEG Image (FF D8 FF)';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return lang === 'zh' ? 'WebP 图片 (RIFF WEBP)' : 'WebP Image (RIFF WEBP)';
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return lang === 'zh' ? 'GIF 图片 (GIF8)' : 'GIF Image (GIF8)';
  }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05)) {
    return lang === 'zh' ? 'ZIP 压缩包 (PK)' : 'ZIP Archive (PK)';
  }
  if (
    bytes[0] === 0x49 &&
    bytes[1] === 0x44 &&
    bytes[2] === 0x33
  ) {
    return lang === 'zh' ? 'MP3 音频 (ID3)' : 'MP3 Audio (ID3)';
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46
  ) {
    return lang === 'zh' ? 'RIFF 媒体容器 (WAV/AVI)' : 'RIFF Media Container (WAV/AVI)';
  }
  if (bytes.length >= 8 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    return lang === 'zh' ? 'ISO 基础媒体 (MP4/MOV)' : 'ISO Base Media (MP4/MOV)';
  }
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return lang === 'zh' ? 'Matroska / WebM 媒体' : 'Matroska / WebM Media';
  }
  return lang === 'zh' ? `十六进制文件头: ${hex.slice(0, 23)}` : `Hex Header: ${hex.slice(0, 23)}`;
}

export function detectFileKind(
  fileName: string,
  mimeType = '',
  headerBytes?: Uint8Array
): FileDetectionResult {
  const ext = fileName.includes('.') ? fileName.split('.').pop()?.toLowerCase() ?? '' : '';
  const mime = mimeType.toLowerCase();
  const sig = headerBytes ? detectMagicSignature(headerBytes) : null;

  if (
    mime.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'avif', 'svg'].includes(ext) ||
    (sig && sig.includes('Image'))
  ) {
    if (ext === 'svg' || mime === 'image/svg+xml') {
      return {
        kind: 'image',
        label: 'SVG Vector',
        labelZh: 'SVG 矢量图',
        extension: ext || 'svg',
        mime: mime || 'image/svg+xml',
        suggestedTools: ['svg-tools', 'image-convert', 'file-info'],
      };
    }
    return {
      kind: 'image',
      label: 'Image',
      labelZh: '图片',
      extension: ext || 'png',
      mime: mime || 'image/png',
      suggestedTools: ['image-compress', 'image-resize', 'image-convert', 'image-crop', 'image-redact', 'image-watermark', 'image-metadata', 'photo-editor'],
    };
  }

  if (mime === 'application/pdf' || ext === 'pdf' || sig?.startsWith('PDF')) {
    return {
      kind: 'pdf',
      label: 'PDF Document',
      labelZh: 'PDF 文档',
      extension: 'pdf',
      mime: 'application/pdf',
      suggestedTools: [
        'pdf-attachments',
        'pdf-structure',
        'pdf-organizer',
        'pdf-to-text',
        'pdf-inspector',
        'pdf-annotate',
        'pdf-page-numbers',
        'pdf-compare',
        'pdf-merge',
        'pdf-split',
        'pdf-rotate',
        'pdf-delete-pages',
        'pdf-reverse',
      ],
    };
  }

  if (ext === 'csv' || ext === 'tsv' || mime === 'text/csv') {
    return {
      kind: 'csv',
      label: 'CSV Table',
      labelZh: 'CSV 表格',
      extension: ext || 'csv',
      mime: mime || 'text/csv',
      suggestedTools: ['csv-preview', 'csv-json', 'csv-cleaner', 'csv-duplicates'],
    };
  }

  if (ext === 'json' || mime === 'application/json') {
    return {
      kind: 'json',
      label: 'JSON Data',
      labelZh: 'JSON 数据',
      extension: 'json',
      mime: 'application/json',
      suggestedTools: ['json-formatter', 'json-csv', 'yaml-json', 'sha256'],
    };
  }

  if (
    ext === 'zip' ||
    mime === 'application/zip' ||
    mime === 'application/x-zip-compressed' ||
    sig?.startsWith('ZIP')
  ) {
    return {
      kind: 'zip',
      label: 'ZIP Archive',
      labelZh: 'ZIP 压缩包',
      extension: 'zip',
      mime: 'application/zip',
      suggestedTools: ['zip-extract', 'file-info', 'sha256'],
    };
  }

  if (
    mime.startsWith('audio/') ||
    ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'opus'].includes(ext)
  ) {
    return {
      kind: 'audio',
      label: 'Audio Clip',
      labelZh: '音频文件',
      extension: ext || 'audio',
      mime: mime || 'audio/mpeg',
      suggestedTools: ['audio-trim', 'media-info', 'audio-waveform', 'sha256'],
    };
  }

  if (
    mime.startsWith('video/') ||
    ['mp4', 'webm', 'mov', 'mkv', 'avi'].includes(ext)
  ) {
    return {
      kind: 'video',
      label: 'Video Clip',
      labelZh: '视频文件',
      extension: ext || 'mp4',
      mime: mime || 'video/mp4',
      suggestedTools: ['video-frame', 'media-info', 'sha256'],
    };
  }

  if (
    mime.startsWith('text/') ||
    ['txt', 'md', 'markdown', 'log', 'xml', 'yaml', 'yml', 'html', 'css', 'js', 'ts'].includes(ext)
  ) {
    const isMd = ext === 'md' || ext === 'markdown';
    return {
      kind: 'text',
      label: isMd ? 'Markdown' : 'Text File',
      labelZh: isMd ? 'Markdown 文档' : '文本文件',
      extension: ext || 'txt',
      mime: mime || 'text/plain',
      suggestedTools: isMd
        ? ['markdown-preview', 'word-count', 'text-cleaner', 'sha256']
        : ['word-count', 'text-cleaner', 'sort-lines', 'base64'],
    };
  }

  return {
    kind: 'unknown',
    label: 'Binary / File',
    labelZh: '二进制 / 文件',
    extension: ext || 'bin',
    mime: mime || 'application/octet-stream',
    suggestedTools: ['file-info', 'sha256', 'zip-create', 'base64'],
  };
}
