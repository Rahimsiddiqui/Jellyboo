import { useCallback, useEffect, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import type { Lang } from '../../data/catalog';
import { tr } from '../../data/i18n';
import { createSamplePdfFile } from '../../utils/browserHelpers';

interface UsePdfWorkspaceOptions {
  lang: Lang;
  initialFile?: File | null;
  multiple?: boolean;
}

export function usePdfWorkspace({
  lang,
  initialFile,
  multiple = false,
}: UsePdfWorkspaceOptions) {
  const [files, setFiles] = useState<File[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [output, setOutput] = useState<{
    blob: Blob;
    name: string;
    pages: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const t = useCallback((en: string, zh: string) => tr(lang, en, zh), [lang]);

  useEffect(() => {
    if (
      initialFile &&
      (initialFile.type === 'application/pdf' || /\.pdf$/i.test(initialFile.name))
    ) {
      setFiles((current) =>
        multiple
          ? current.includes(initialFile)
            ? current
            : [...current, initialFile].slice(-2)
          : [initialFile],
      );
    }
  }, [initialFile, multiple]);

  useEffect(() => {
    setPageCount(0);
    setOutput(null);
    setError(null);
    if (!files[0]) return;

    let cancelled = false;
    const inspect = async () => {
      try {
        const document = await PDFDocument.load(
          await files[0].arrayBuffer(),
        );
        if (!cancelled) setPageCount(document.getPageCount());
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : t('Could not read this PDF.', '无法读取此 PDF。'),
          );
        }
      }
    };
    void inspect();
    return () => {
      cancelled = true;
    };
  }, [files, t]);

  const chooseFiles = useCallback(
    (selected: File[]) => {
      const valid = selected.filter(
        (file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name),
      );
      if (!valid.length) {
        setError(t('Choose a valid PDF file.', '请选择有效的 PDF 文件。'));
        return;
      }
      if (multiple) {
        if (valid.length > 2) {
          setError(t('Choose no more than two PDF files.', '最多选择两个 PDF 文件。'));
          return;
        }
        setFiles((current) =>
          valid.length === 2 ? valid : [...current, ...valid].slice(-2),
        );
      } else {
        setFiles([valid[0]]);
      }
      setOutput(null);
      setError(null);
    },
    [multiple, t],
  );

  const loadSample = useCallback(async () => {
    const sample = await createSamplePdfFile('sample-document.pdf', 4);
    if (multiple) {
      const revision = await createSamplePdfFile('sample-revision.pdf', 4);
      chooseFiles([sample, revision]);
    } else {
      chooseFiles([sample]);
    }
  }, [chooseFiles, multiple]);

  const reset = useCallback(() => {
    setFiles([]);
    setPageCount(0);
    setOutput(null);
    setError(null);
  }, []);

  const run = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true);
      setError(null);
      try {
        await action();
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : t('PDF processing failed.', 'PDF 处理失败。'),
        );
      } finally {
        setBusy(false);
      }
    },
    [t],
  );

  return {
    files,
    setFiles,
    pageCount,
    output,
    setOutput,
    error,
    setError,
    busy,
    chooseFiles,
    loadSample,
    reset,
    run,
    t,
  };
}
