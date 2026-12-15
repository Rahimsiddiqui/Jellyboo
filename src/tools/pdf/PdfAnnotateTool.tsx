import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import type { Lang } from '../../data/catalog';
import { downloadBlob } from '../../utils/browserHelpers';
import { applyPdfAnnotations, type PdfAnnotation } from '../../utils/pdfAdvanced';
import { AnnotationCanvas } from './PdfAdvancedPageViews';
import { EmptyState } from './PdfAdvancedResultViews';
import { PdfAdvancedWorkspace } from './PdfAdvancedWorkspace';
import { usePdfWorkspace } from './usePdfWorkspace';

interface PdfAnnotateToolProps {
  lang: Lang;
  initialFile?: File | null;
}

type AnnotationMode = 'highlight' | 'note' | 'draw' | 'signature';

export function PdfAnnotateTool({ lang, initialFile }: PdfAnnotateToolProps) {
  const workspace = usePdfWorkspace({ lang, initialFile });
  const [annotations, setAnnotations] = useState<PdfAnnotation[]>([]);
  const [annotationMode, setAnnotationMode] = useState<AnnotationMode>('highlight');
  const [annotationColor, setAnnotationColor] = useState('#eab308');
  const [noteText, setNoteText] = useState('');
  const [currentPage, setCurrentPage] = useState(0);
  const file = workspace.files[0];
  const title = workspace.t('PDF Annotate', 'PDF 批注');

  useEffect(() => {
    setAnnotations([]);
    setCurrentPage(0);
  }, [workspace.files]);

  const reset = () => {
    workspace.reset();
    setAnnotations([]);
    setCurrentPage(0);
    setNoteText('');
  };

  const generate = () =>
    workspace.run(async () => {
      if (!file) return;
      if (!annotations.length) {
        throw new Error(
          workspace.t(
            'Add at least one annotation before exporting.',
            '导出前请至少添加一条批注。',
          ),
        );
      }
      const bytes = await applyPdfAnnotations(file, annotations);
      const document = await PDFDocument.load(bytes);
      const copy = bytes.slice();
      workspace.setOutput({
        blob: new Blob([copy.buffer], { type: 'application/pdf' }),
        name: `${file.name.replace(/\.pdf$/i, '')}-annotated.pdf`,
        pages: document.getPageCount(),
      });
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
      onReset={reset}
      rightActions={
        workspace.output && (
          <button
            type="button"
            onClick={() =>
              downloadBlob(workspace.output!.blob, workspace.output!.name)
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-jk-brand px-3 py-1.5 text-xs font-semibold text-jk-on-brand hover:bg-jk-brand-hover"
          >
            <Download className="h-3.5 w-3.5" />
            {workspace.t('Download PDF', '下载 PDF')}
          </button>
        )
      }
      leftExtra={
        <>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {workspace.t('Annotation tool', '批注工具')}
                <select
                  value={annotationMode}
                  onChange={(event) =>
                    setAnnotationMode(event.target.value as AnnotationMode)
                  }
                  className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-2 text-sm text-jk-primary"
                >
                  <option value="highlight">{workspace.t('Highlight', '高亮')}</option>
                  <option value="note">{workspace.t('Note', '便签')}</option>
                  <option value="draw">{workspace.t('Draw', '绘图')}</option>
                  <option value="signature">{workspace.t('Signature', '签名')}</option>
                </select>
              </label>
              <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {workspace.t('Color', '颜色')}
                <input
                  type="color"
                  value={annotationColor}
                  onChange={(event) => setAnnotationColor(event.target.value)}
                  className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface p-1"
                />
              </label>
            </div>
            {annotationMode === 'note' && (
              <label className="block space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {workspace.t('Note text (then click the page)', '便签内容（然后点击页面）')}
                <input
                  value={noteText}
                  maxLength={70}
                  onChange={(event) => setNoteText(event.target.value)}
                  className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm text-jk-primary"
                />
              </label>
            )}
            <p className="text-xs leading-relaxed text-jk-muted">
              {workspace.t(
                'Annotations are flattened into the exported page. Use the signature tool to draw a handwritten signature.',
                '批注会扁平化到导出的页面中。使用签名工具绘制手写签名。',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void generate()}
            disabled={!file || workspace.busy}
            className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand hover:bg-jk-brand-hover disabled:opacity-40"
          >
            {workspace.busy
              ? workspace.t('Preparing PDF…', '正在生成 PDF…')
              : workspace.t('Export annotated PDF', '导出带批注的 PDF')}
          </button>
        </>
      }
      right={
        file ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {workspace.t('Page', '页面')}
                <input
                  type="number"
                  min={1}
                  max={workspace.pageCount || 1}
                  value={currentPage + 1}
                  onChange={(event) =>
                    setCurrentPage(
                      Math.max(
                        0,
                        Math.min(
                          workspace.pageCount - 1,
                          Number(event.target.value) - 1 || 0,
                        ),
                      ),
                    )
                  }
                  className="h-8 w-20 rounded-lg border border-jk-subtle bg-jk-surface px-2 text-sm text-jk-primary"
                />
                <span>/ {workspace.pageCount}</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setAnnotations((current) =>
                    current.filter((annotation) => annotation.page !== currentPage),
                  );
                  workspace.setOutput(null);
                }}
                className="text-xs text-jk-danger hover:underline"
              >
                {workspace.t('Clear this page', '清除此页批注')}
              </button>
            </div>
            <AnnotationCanvas
              file={file}
              pageIndex={currentPage}
              annotations={annotations}
              mode={annotationMode}
              color={annotationColor}
              note={noteText}
              onAdd={(annotation) => {
                setAnnotations((current) => [...current, annotation]);
                workspace.setOutput(null);
              }}
            />
            <p className="text-xs text-jk-muted">
              {workspace.t(
                `${annotations.filter((annotation) => annotation.page === currentPage).length} annotation(s) on this page.`,
                `此页有 ${annotations.filter((annotation) => annotation.page === currentPage).length} 条批注。`,
              )}
            </p>
          </div>
        ) : (
          <EmptyState
            lang={lang}
            text={workspace.t(
              'Choose a PDF to get started. Processing stays on this device.',
              '选择 PDF 开始使用。所有处理均在本地完成。',
            )}
          />
        )
      }
    />
  );
}
