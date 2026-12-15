import type { ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import type { Lang } from '../../data/catalog';
import { formatBytes } from '../../utils/fileDetect';
import { FileDropBox, ToolFrame } from '../ToolFrame';

interface PdfAdvancedWorkspaceProps {
  lang: Lang;
  title: string;
  files: File[];
  multiple?: boolean;
  error: string | null;
  busy: boolean;
  onFiles: (files: File[]) => void;
  onRemoveFile: (index: number) => void;
  onUseSample: () => void;
  onReset: () => void;
  leftExtra?: ReactNode;
  fileNote?: ReactNode;
  rightActions?: ReactNode;
  right: ReactNode;
}

export function PdfAdvancedWorkspace({
  lang,
  title,
  files,
  multiple = false,
  error,
  busy,
  onFiles,
  onRemoveFile,
  onUseSample,
  onReset,
  leftExtra,
  fileNote,
  rightActions,
  right,
}: PdfAdvancedWorkspaceProps) {
  const t = (en: string, zh: string) => (lang === 'zh' ? zh : en);

  return (
    <ToolFrame
      lang={lang}
      leftTitle={t('PDF & Options', 'PDF 与选项')}
      rightTitle={title}
      onUseSample={onUseSample}
      onReset={onReset}
      rightActions={
        <>
          {busy && (
            <span role="status" aria-live="polite" className="text-xs text-jk-brand">
              {t('Processing locally…', '正在本地处理…')}
            </span>
          )}
          {rightActions}
        </>
      }
      left={
        <div className="space-y-4">
          <FileDropBox
            accept=".pdf,application/pdf"
            multiple={multiple}
            title={
              multiple
                ? t('Choose two PDFs to compare', '选择两个 PDF 进行对比')
                : t('Choose a PDF file', '选择 PDF 文件')
            }
            subtitle={t(
              'All processing stays in this browser; files are never uploaded.',
              '所有处理均在浏览器本地完成，不会上传文件。',
            )}
            onFiles={onFiles}
          />
          {files.length > 0 && (
            <ul className="space-y-2">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-jk-subtle px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium" title={file.name}>
                    {file.name} · {formatBytes(file.size)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveFile(index)}
                    aria-label={t(`Remove ${file.name}`, `移除 ${file.name}`)}
                    className="shrink-0 rounded p-1 text-jk-muted hover:text-jk-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {fileNote}
          {leftExtra}
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-jk-danger-subtle px-3 py-2 text-xs text-jk-danger"
            >
              {error}
            </p>
          )}
        </div>
      }
      right={right}
    />
  );
}
