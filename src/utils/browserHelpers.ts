import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(content: string, filename: string, mime = 'text/plain;charset=utf-8'): void {
  downloadBlob(new Blob([content], { type: mime }), filename);
}

export async function createSampleImageFile(name = 'sample-photo.jpg'): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 960, 640);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, '#1d4ed8');
    grad.addColorStop(1, '#0d9488');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 640);

    // Architectural grid & geometric focal shapes for compression/resize testing
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 960; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 640);
      ctx.stroke();
    }
    for (let y = 0; y <= 640; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(960, y);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(320, 320, 130, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = '600 32px sans-serif';
    ctx.fillText('Jellyboo Sample', 500, 305);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '400 20px monospace';
    ctx.fillText('960 x 640 · Local Canvas Asset', 500, 345);
  }
  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b ?? new Blob()), 'image/jpeg', 0.98)
  );
  return new File([blob], name, { type: 'image/jpeg' });
}

export async function createSamplePdfFile(name = 'sample-packet.pdf', pages = 3): Promise<File> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const bodyFont = await doc.embedFont(StandardFonts.Helvetica);

  for (let i = 1; i <= pages; i++) {
    const page = doc.addPage([595, 842]);
    page.drawRectangle({ x: 48, y: 740, width: 499, height: 48, color: rgb(0.11, 0.31, 0.85) });
    page.drawText(`Jellyboo Sample Document — Page ${i} of ${pages}`, {
      x: 64,
      y: 758,
      size: 16,
      font,
      color: rgb(1, 1, 1),
    });
    page.drawText('Generated 100% locally in your browser with zero server uploads.', {
      x: 48,
      y: 690,
      size: 12,
      font: bodyFont,
      color: rgb(0.2, 0.25, 0.33),
    });
    page.drawText(`Section ${i}.1 — Reference Block`, {
      x: 48,
      y: 640,
      size: 14,
      font,
      color: rgb(0.06, 0.09, 0.16),
    });
  }

  const bytes = await doc.save();
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new File([buffer], name, { type: 'application/pdf' });
}

export function createSampleAudioWavFile(name = 'sample-chime.wav', durationSec = 4): File {
  const sampleRate = 22050;
  const numSamples = sampleRate * durationSec;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const note = t < 1.3 ? 440 : t < 2.6 ? 554.37 : 659.25;
    const env = Math.sin((Math.PI * (t % 1.33)) / 1.33);
    const sample = Math.sin(2 * Math.PI * note * t) * 0.45 * env;
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 32767, true);
  }

  return new File([buffer], name, { type: 'audio/wav' });
}
