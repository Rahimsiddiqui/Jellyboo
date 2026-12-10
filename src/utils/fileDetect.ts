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
  extension: string;
  mime: string;
  suggestedTools: string[];
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val < 10 && idx > 0 ? val.toFixed(2) : val < 100 && idx > 0 ? val.toFixed(1) : Math.round(val)} ${units[idx]}`;
}

export function detectMagicSignature(bytes: Uint8Array): string | null {
  if (bytes.length < 4) return null;
  const hex = Array.from(bytes.slice(0, 12))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return 'PDF Document (%PDF)';
  }
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'PNG Image (89 50 4E 47)';
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'JPEG Image (FF D8 FF)';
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
    return 'WebP Image (RIFF WEBP)';
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return 'GIF Image (GIF8)';
  }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05)) {
    return 'ZIP Archive (PK)';
  }
  if (
    bytes[0] === 0x49 &&
    bytes[1] === 0x44 &&
    bytes[2] === 0x33
  ) {
    return 'MP3 Audio (ID3)';
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46
  ) {
    return 'RIFF Media Container (WAV/AVI)';
  }
  if (bytes.length >= 8 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    return 'ISO Base Media (MP4/MOV)';
  }
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return 'Matroska / WebM Media';
  }
  return `Hex Header: ${hex.slice(0, 23)}`;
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
        extension: ext || 'svg',
        mime: mime || 'image/svg+xml',
        suggestedTools: ['svg-tools', 'image-convert', 'file-info'],
      };
    }
    return {
      kind: 'image',
      label: 'Image',
      extension: ext || 'png',
      mime: mime || 'image/png',
      suggestedTools: ['image-compress', 'image-resize', 'image-convert', 'image-crop', 'photo-editor'],
    };
  }

  if (mime === 'application/pdf' || ext === 'pdf' || sig?.startsWith('PDF')) {
    return {
      kind: 'pdf',
      label: 'PDF Document',
      extension: 'pdf',
      mime: 'application/pdf',
      suggestedTools: ['pdf-merge', 'pdf-split', 'pdf-rotate', 'pdf-delete-pages', 'pdf-reverse'],
    };
  }

  if (ext === 'csv' || ext === 'tsv' || mime === 'text/csv') {
    return {
      kind: 'csv',
      label: 'CSV Table',
      extension: ext || 'csv',
      mime: mime || 'text/csv',
      suggestedTools: ['csv-preview', 'csv-json', 'csv-cleaner', 'csv-duplicates'],
    };
  }

  if (ext === 'json' || mime === 'application/json') {
    return {
      kind: 'json',
      label: 'JSON Data',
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
    extension: ext || 'bin',
    mime: mime || 'application/octet-stream',
    suggestedTools: ['file-info', 'sha256', 'zip-create', 'base64'],
  };
}
