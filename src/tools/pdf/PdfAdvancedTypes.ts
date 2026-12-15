import type { PdfStructureEntry } from '../../utils/pdfAdvanced';

export interface PdfInfo {
  pageCount: number;
  title: string;
  author: string;
  subject: string;
  creator: string;
  producer: string;
  created: string;
  modified: string;
  version: string;
  pages: Array<{ width: number; height: number; rotation: number }>;
}

export interface PdfAttachment {
  id: string;
  filename: string;
  safeName: string;
  description: string;
  content: Uint8Array;
}

export interface StructurePage {
  pageNumber: number;
  entries: PdfStructureEntry[];
}

export interface StructureReport {
  pageCount: number;
  scannedPageCount: number;
  taggedPageCount: number;
  elementCount: number;
  roleCounts: Array<{ role: string; count: number }>;
  pages: StructurePage[];
  truncated: boolean;
}
