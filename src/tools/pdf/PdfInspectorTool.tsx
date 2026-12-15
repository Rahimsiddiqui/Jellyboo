import { useEffect, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import type { Lang } from '../../data/catalog';
import type { PdfInfo } from './PdfAdvancedTypes';
import { EmptyState, InspectorInfo } from './PdfAdvancedResultViews';
import { PdfAdvancedWorkspace } from './PdfAdvancedWorkspace';
import { usePdfWorkspace } from './usePdfWorkspace';

interface PdfInspectorToolProps {
  lang: Lang;
  initialFile?: File | null;
}

async function summarizePdf(bytes: Uint8Array): Promise<PdfInfo> {
  const document = await PDFDocument.load(bytes);
  const pages = document.getPages().map((page) => {
    const { width, height } = page.getSize();
    return { width, height, rotation: page.getRotation().angle };
  });
  const date = (value: Date | undefined) => value?.toLocaleString() ?? '';
  const version = new TextDecoder()
    .decode(bytes.slice(0, 12))
    .match(/%PDF-(\d\.\d)/)?.[1] ?? '';

  return {
    pageCount: document.getPageCount(),
    title: document.getTitle() ?? '',
    author: document.getAuthor() ?? '',
    subject: document.getSubject() ?? '',
    creator: document.getCreator() ?? '',
    producer: document.getProducer() ?? '',
    created: date(document.getCreationDate()),
    modified: date(document.getModificationDate()),
    version,
    pages,
  };
}

export function PdfInspectorTool({ lang, initialFile }: PdfInspectorToolProps) {
  const workspace = usePdfWorkspace({ lang, initialFile });
  const [info, setInfo] = useState<PdfInfo | null>(null);
  const file = workspace.files[0];
  const title = workspace.t('PDF Inspector', 'PDF 检查器');

  useEffect(() => {
    setInfo(null);
    if (!file) return;

    let cancelled = false;
    const inspect = async () => {
      try {
        const result = await summarizePdf(
          new Uint8Array(await file.arrayBuffer()),
        );
        if (!cancelled) setInfo(result);
      } catch (cause) {
        if (!cancelled) {
          workspace.setError(
            cause instanceof Error
              ? cause.message
              : workspace.t('Could not read this PDF.', '无法读取此 PDF。'),
          );
        }
      }
    };
    void inspect();
    return () => {
      cancelled = true;
    };
  }, [file, workspace.setError, workspace.t]);

  return (
    <PdfAdvancedWorkspace
      lang={lang}
      title={title}
      files={workspace.files}
      error={workspace.error}
      busy={false}
      onFiles={workspace.chooseFiles}
      onRemoveFile={(index) =>
        workspace.setFiles((files) => files.filter((_, fileIndex) => fileIndex !== index))
      }
      onUseSample={() => void workspace.loadSample()}
      onReset={() => {
        workspace.reset();
        setInfo(null);
      }}
      leftExtra={
        info && (
          <p className="text-xs text-jk-muted">
            {workspace.t(
              'Document information is read locally and is not changed.',
              '文档信息仅在本地读取，不会修改文件。',
            )}
          </p>
        )
      }
      right={
        info && file ? (
          <InspectorInfo info={info} lang={lang} file={file} />
        ) : (
          <EmptyState
            lang={lang}
            text={workspace.t(
              'Load a PDF to inspect its metadata and page dimensions.',
              '加载 PDF 以检查元数据和页面尺寸。',
            )}
          />
        )
      }
    />
  );
}
