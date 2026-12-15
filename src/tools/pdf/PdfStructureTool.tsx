import { useEffect, useState } from 'react';
import { getDocument } from 'pdfjs-dist';
import type { Lang } from '../../data/catalog';
import { flattenPdfStructureTree } from '../../utils/pdfAdvanced';
import type { StructurePage, StructureReport } from './PdfAdvancedTypes';
import './configurePdfJsWorker';
import { EmptyState, StructureInfo } from './PdfAdvancedResultViews';
import { PdfAdvancedWorkspace } from './PdfAdvancedWorkspace';
import { usePdfWorkspace } from './usePdfWorkspace';

interface PdfStructureToolProps {
  lang: Lang;
  initialFile?: File | null;
}

const MAX_STRUCTURE_PAGES = 500;
const MAX_STRUCTURE_ENTRIES = 2500;

export function PdfStructureTool({ lang, initialFile }: PdfStructureToolProps) {
  const workspace = usePdfWorkspace({ lang, initialFile });
  const [report, setReport] = useState<StructureReport | null>(null);
  const file = workspace.files[0];
  const title = workspace.t('PDF Structure Inspector', 'PDF 结构检查器');

  useEffect(() => setReport(null), [workspace.files]);

  const inspectStructure = () =>
    workspace.run(async () => {
      if (!file) return;
      setReport(null);
      const task = getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
      });
      try {
        const document = await task.promise;
        const pages: StructurePage[] = [];
        const roleCounts = new Map<string, number>();
        let elementCount = 0;
        let taggedPageCount = 0;
        let scannedPageCount = 0;
        const pageLimit = Math.min(document.numPages, MAX_STRUCTURE_PAGES);
        let truncated = document.numPages > pageLimit;
        for (let pageNumber = 1; pageNumber <= pageLimit; pageNumber++) {
          if (elementCount >= MAX_STRUCTURE_ENTRIES) {
            truncated = true;
            break;
          }
          const page = await document.getPage(pageNumber);
          const tree = await page.getStructTree();
          scannedPageCount = pageNumber;
          if (!tree || tree.children.length === 0) {
            page.cleanup();
            continue;
          }
          taggedPageCount++;
          const flattened = flattenPdfStructureTree(
            tree,
            MAX_STRUCTURE_ENTRIES - elementCount,
          );
          pages.push({ pageNumber, entries: flattened.entries });
          for (const entry of flattened.entries) {
            if (entry.kind !== 'element' || entry.role === 'Root') continue;
            elementCount++;
            roleCounts.set(entry.role, (roleCounts.get(entry.role) ?? 0) + 1);
          }
          page.cleanup();
          if (flattened.truncated) {
            truncated = true;
            break;
          }
        }
        setReport({
          pageCount: document.numPages,
          scannedPageCount,
          taggedPageCount,
          elementCount,
          roleCounts: [...roleCounts.entries()]
            .map(([role, count]) => ({ role, count }))
            .sort((a, b) => b.count - a.count || a.role.localeCompare(b.role)),
          pages,
          truncated,
        });
      } finally {
        await task.destroy();
      }
    });

  return (
    <PdfAdvancedWorkspace
      lang={lang}
      title={title}
      files={workspace.files}
      error={workspace.error}
      busy={workspace.busy}
      onFiles={workspace.chooseFiles}
      onRemoveFile={(index) =>
        workspace.setFiles((files) => files.filter((_, fileIndex) => fileIndex !== index))
      }
      onUseSample={() => void workspace.loadSample()}
      onReset={() => {
        workspace.reset();
        setReport(null);
      }}
      leftExtra={
        <button
          type="button"
          onClick={() => void inspectStructure()}
          disabled={!file || workspace.busy}
          className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand hover:bg-jk-brand-hover disabled:opacity-40"
        >
          {workspace.busy
            ? workspace.t('Inspecting structure…', '正在检查结构…')
            : workspace.t('Inspect structure', '检查结构')}
        </button>
      }
      right={
        report ? (
          <StructureInfo report={report} lang={lang} />
        ) : (
          <EmptyState
            lang={lang}
            text={workspace.t(
              'Inspect the PDF to view its tagged structure tree.',
              '检查 PDF 以查看其标记结构树。',
            )}
          />
        )
      }
    />
  );
}
