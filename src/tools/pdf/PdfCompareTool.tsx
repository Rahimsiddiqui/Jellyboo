import { useEffect, useState } from 'react';
import type { Lang } from '../../data/catalog';
import { ComparisonPreview } from './PdfAdvancedPageViews';
import { EmptyState } from './PdfAdvancedResultViews';
import { PdfAdvancedWorkspace } from './PdfAdvancedWorkspace';
import { usePdfWorkspace } from './usePdfWorkspace';

interface PdfCompareToolProps {
  lang: Lang;
  initialFile?: File | null;
}

export function PdfCompareTool({ lang, initialFile }: PdfCompareToolProps) {
  const workspace = usePdfWorkspace({ lang, initialFile, multiple: true });
  const [currentPage, setCurrentPage] = useState(0);
  const [compareMode, setCompareMode] = useState<'side-by-side' | 'difference'>(
    'side-by-side',
  );
  const [left, right] = workspace.files;
  const title = workspace.t('PDF Compare', 'PDF 对比');

  useEffect(() => setCurrentPage(0), [workspace.files]);

  return (
    <PdfAdvancedWorkspace
      lang={lang}
      title={title}
      files={workspace.files}
      multiple
      error={workspace.error}
      busy={workspace.busy}
      onFiles={workspace.chooseFiles}
      onRemoveFile={(index) =>
        workspace.setFiles((files) => files.filter((_, fileIndex) => fileIndex !== index))
      }
      onUseSample={() => void workspace.loadSample()}
      onReset={workspace.reset}
      fileNote={
        workspace.files.length === 1 && (
          <p role="status" className="text-xs text-jk-muted">
            {workspace.t(
              'Choose one more PDF to start the comparison.',
              '再选择一个 PDF 即可开始对比。',
            )}
          </p>
        )
      }
      leftExtra={
        left && right && (
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
              {workspace.t('Page number', '页码')}
              <input
                type="number"
                min={1}
                value={currentPage + 1}
                onChange={(event) =>
                  setCurrentPage(Math.max(0, Number(event.target.value) - 1 || 0))
                }
                className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-3 text-sm text-jk-primary"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-jk-secondary dark:text-jk-muted">
              {workspace.t('View', '视图')}
              <select
                value={compareMode}
                onChange={(event) =>
                  setCompareMode(event.target.value as typeof compareMode)
                }
                className="h-9 w-full rounded-lg border border-jk-subtle bg-jk-surface px-2 text-sm text-jk-primary"
              >
                <option value="side-by-side">
                  {workspace.t('Side by side', '并排对比')}
                </option>
                <option value="difference">
                  {workspace.t('Highlight differences', '高亮差异')}
                </option>
              </select>
            </label>
          </div>
        )
      }
      right={
        left && right ? (
          <ComparisonPreview
            left={left}
            right={right}
            pageNumber={currentPage + 1}
            mode={compareMode}
            lang={lang}
          />
        ) : (
          <EmptyState
            lang={lang}
            text={workspace.t(
              'Choose two PDFs to compare matching pages or highlight visual differences.',
              '选择两个 PDF，即可并排比较对应页面或高亮视觉差异。',
            )}
          />
        )
      }
    />
  );
}
