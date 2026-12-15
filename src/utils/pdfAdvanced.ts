import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type {
  StructTreeContent,
  StructTreeNode,
  TextContent,
} from 'pdfjs-dist/types/src/display/api';

export interface PdfAnnotation {
  page: number;
  kind: 'highlight' | 'note' | 'path';
  x: number;
  y: number;
  width: number;
  height: number;
  points?: Array<{ x: number; y: number }>;
  text?: string;
  color: string;
}

export interface PdfStructureEntry {
  kind: 'element' | 'content' | 'object' | 'limit';
  role: string;
  depth: number;
  details: string[];
}

export function flattenPdfStructureTree(root: StructTreeNode, maxEntries: number) {
  const entries: PdfStructureEntry[] = [];
  let truncated = false;
  const visit = (item: StructTreeNode | StructTreeContent, depth: number) => {
    if (entries.length >= maxEntries) {
      truncated = true;
      return;
    }
    if (depth > 18) {
      entries.push({
        kind: 'limit',
        role: '…',
        depth: 18,
        details: ['Maximum nesting depth reached'],
      });
      truncated = true;
      return;
    }
    if ('role' in item) {
      const details: string[] = [];
      if (item.summary) details.push(item.summary);
      if (item.scope) details.push(`Scope: ${item.scope}`);
      if (item.rowSpan) details.push(`Rows spanned: ${item.rowSpan}`);
      if (item.colSpan) details.push(`Columns spanned: ${item.colSpan}`);
      entries.push({ kind: 'element', role: item.role, depth, details });
      for (const child of item.children) {
        if (truncated) break;
        visit(child, depth + 1);
      }
    } else {
      entries.push({
        kind: item.type === 'content' ? 'content' : 'object',
        role: item.type === 'content' ? 'Content reference' : 'Object reference',
        depth,
        details: [],
      });
    }
  };
  visit(root, 0);
  return { entries, truncated };
}

export function formatPdfPageText(items: TextContent['items'], pageLabel: string): string {
  const output: string[] = [];
  let lastX: number | null = null;
  let lastY: number | null = null;
  for (const item of items) {
    if (!('str' in item)) continue;
    const [, , c, d, x, y] = item.transform;
    const fontSize = Math.max(1, item.height || Math.hypot(c, d));
    if (lastY !== null && Math.abs(y - lastY) > Math.max(2, fontSize * 0.35)) {
      output.push('\n');
      lastX = null;
    } else if (lastX !== null && x - lastX > Math.max(1, fontSize * 0.12)) {
      output.push(' ');
    }
    output.push(item.str);
    if (item.hasEOL) {
      output.push('\n');
      lastX = null;
    } else {
      lastX = item.dir === 'rtl' ? x - item.width : x + item.width;
    }
    lastY = y;
  }
  return `--- ${pageLabel} ---\n${output.join('').trim()}`;
}

function normalizedPointToPdf(
  x: number,
  y: number,
  width: number,
  height: number,
  rotation: number,
): { x: number; y: number } {
  switch (((rotation % 360) + 360) % 360) {
    case 90:
      return { x: y * width, y: x * height };
    case 180:
      return { x: (1 - x) * width, y: y * height };
    case 270:
      return { x: (1 - y) * width, y: (1 - x) * height };
    default:
      return { x: x * width, y: (1 - y) * height };
  }
}

function hexToRgb(hex: string) {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}

export async function reorderPdfPages(file: File, order: number[]): Promise<Uint8Array> {
  const source = await PDFDocument.load(await file.arrayBuffer());
  if (
    order.length !== source.getPageCount() ||
    new Set(order).size !== order.length ||
    order.some((page) => !Number.isInteger(page) || page < 0 || page >= source.getPageCount())
  ) {
    throw new Error('The page order is invalid. Please reset the organizer and try again.');
  }
  const result = await PDFDocument.create();
  const pages = await result.copyPages(source, order);
  pages.forEach((page) => result.addPage(page));
  return result.save();
}

export async function numberPdfPages(
  file: File,
  options: {
    start: number;
    format: 'page-of-total' | 'number';
    position: 'bottom-center' | 'bottom-right' | 'top-center' | 'top-right';
    size: number;
  },
): Promise<Uint8Array> {
  const source = await PDFDocument.load(await file.arrayBuffer());
  const result = await PDFDocument.create();
  const pages = await result.copyPages(source, source.getPageIndices());
  const font = await result.embedFont(StandardFonts.Helvetica);
  pages.forEach((page, index) => {
    const text = options.format === 'page-of-total'
      ? `Page ${options.start + index} of ${options.start + pages.length - 1}`
      : String(options.start + index);
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(text, options.size);
    const x = options.position.endsWith('right') ? width - textWidth - 30 : (width - textWidth) / 2;
    const y = options.position.startsWith('top') ? height - 34 : 20;
    page.drawText(text, {
      x: Math.max(12, x),
      y,
      size: options.size,
      font,
      color: rgb(0.25, 0.29, 0.35),
    });
    result.addPage(page);
  });
  return result.save();
}

export async function applyPdfAnnotations(file: File, annotations: PdfAnnotation[]): Promise<Uint8Array> {
  const source = await PDFDocument.load(await file.arrayBuffer());
  const result = await PDFDocument.create();
  const pages = await result.copyPages(source, source.getPageIndices());
  for (const [index, page] of pages.entries()) {
    const pageAnnotations = annotations.filter((annotation) => annotation.page === index);
    const { width, height } = page.getSize();
    const rotation = page.getRotation().angle;
    for (const annotation of pageAnnotations) {
      const color = hexToRgb(annotation.color);
      if (annotation.kind === 'highlight') {
        const first = normalizedPointToPdf(annotation.x, annotation.y, width, height, rotation);
        const second = normalizedPointToPdf(
          annotation.x + annotation.width,
          annotation.y + annotation.height,
          width,
          height,
          rotation,
        );
        page.drawRectangle({
          x: Math.min(first.x, second.x),
          y: Math.min(first.y, second.y),
          width: Math.max(1, Math.abs(second.x - first.x)),
          height: Math.max(1, Math.abs(second.y - first.y)),
          color,
          opacity: 0.32,
        });
      } else if (annotation.kind === 'path' && annotation.points && annotation.points.length > 1) {
        for (let point = 1; point < annotation.points.length; point++) {
          const first = normalizedPointToPdf(
            annotation.points[point - 1].x,
            annotation.points[point - 1].y,
            width,
            height,
            rotation,
          );
          const second = normalizedPointToPdf(
            annotation.points[point].x,
            annotation.points[point].y,
            width,
            height,
            rotation,
          );
          page.drawLine({
            start: first,
            end: second,
            thickness: annotation.text === 'signature' ? 3 : 2,
            color,
            opacity: 0.92,
          });
        }
      } else if (annotation.kind === 'note' && annotation.text) {
        const anchor = normalizedPointToPdf(annotation.x, annotation.y, width, height, rotation);
        const canvas = document.createElement('canvas');
        canvas.width = 600;
        canvas.height = 54;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas is unavailable for exporting PDF notes.');
        context.fillStyle = '#fff6bf';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = annotation.color;
        context.font = '24px sans-serif';
        context.textBaseline = 'middle';
        context.fillText(annotation.text.slice(0, 70), 12, 27, canvas.width - 24);
        const image = await result.embedPng(canvas.toDataURL('image/png'));
        const noteWidth = Math.min(190, width * 0.55);
        page.drawImage(image, {
          x: Math.min(Math.max(0, anchor.x), Math.max(0, width - noteWidth)),
          y: Math.min(Math.max(0, anchor.y), Math.max(0, height - noteWidth * 0.09)),
          width: noteWidth,
          height: noteWidth * 0.09,
        });
      }
    }
    result.addPage(page);
  }
  return result.save();
}
