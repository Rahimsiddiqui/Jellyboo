import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { getDocument } from 'pdfjs-dist';
import type { Lang } from '../../data/catalog';
import { downloadBlob } from '../../utils/browserHelpers';
import { formatPdfPageText } from '../../utils/pdfAdvanced';
import { CopyButton } from '../ToolFrame';
import './configurePdfJsWorker';
import { EmptyState } from './PdfAdvancedResultViews';
import { PdfAdvancedWorkspace } from './PdfAdvancedWorkspace';
import { usePdfWorkspace } from './usePdfWorkspace';

interface PdfToTextToolProps {
  lang: Lang;
  initialFile?: File | null;
}

export function PdfToTextTool({ lang, initialFile }: PdfToTextToolProps) {
  const workspace = usePdfWorkspace({ lang, initialFile });
  const [extractedText, setExtractedText] = useState('');
  const file = workspace.files[0];
  const title = workspace.t('PDF to Text', 'PDF 转文本');

  useEffect(() => setExtractedText(''), [workspace.files]);

  const extractText = () =>
    workspace.run(async () => {
      if (!file) return;
      const task = getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
      });
      try {
        const document = await task.promise;
        const pages: string[] = [];
        let hasSelectableText = false;
        for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
          const page = await document.getPage(pageNumber);
          const content = await page.getTextContent();
          const pageText = formatPdfPageText(
            content.items,
            workspace.t(`Page ${pageNumber}`, `第 ${pageNumber} 页`),
          );
          if (pageText.split('\n').slice(1).join('\n').trim()) {
            hasSelectableText = true;
          }
          pages.push(pageText);
        }
        setExtractedText(pages.join('\n\n'));
        if (!hasSelectableText) {
          workspace.setError(
            workspace.t(
              'No selectable text was found. This may be a scanned PDF.',
              '未找到可选择的文本。该文件可能是扫描版 PDF。',
            ),
          );
        }
      } finally {
        await task.destroy();
      }
    });

  const downloadText = () => {
    if (!extractedText) return;
    downloadBlob(
      new Blob([extractedText], { type: 'text/plain;charset=utf-8' }),
      `${file?.name.replace(/\.pdf$/i, '') || 'document'}.txt`,
    );
  };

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
        setExtractedText('');
      }}
      leftExtra={
        <button
          type="button"
          onClick={() => void extractText()}
          disabled={!file || workspace.busy}
          className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand hover:bg-jk-brand-hover disabled:opacity-40"
        >
          {workspace.busy
            ? workspace.t('Extracting text…', '正在提取文本…')
            : workspace.t('Extract text', '提取文本')}
        </button>
      }
      right={
        extractedText ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <CopyButton text={extractedText} lang={lang} />
              <button
                type="button"
                onClick={downloadText}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-jk-subtle px-3 text-xs font-medium hover:bg-jk-surface-subtle"
              >
                <Download className="h-3.5 w-3.5" />
                {workspace.t('Download TXT', '下载 TXT')}
              </button>
            </div>
            <textarea
              value={extractedText}
              readOnly
              aria-label={workspace.t('Extracted PDF text', '提取的 PDF 文本')}
              className="min-h-[360px] w-full resize-y rounded-xl border border-jk-subtle bg-jk-surface-subtle p-3 font-mono text-xs leading-relaxed text-jk-primary"
            />
          </div>
        ) : (
          <EmptyState
            lang={lang}
            text={workspace.t(
              'Load a PDF and extract its selectable text.',
              '加载 PDF 并提取其中可选择的文本。',
            )}
          />
        )
      }
    />
  );
}
