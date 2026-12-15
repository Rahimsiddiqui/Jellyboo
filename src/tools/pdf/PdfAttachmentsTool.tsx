import { useEffect, useState } from 'react';
import JSZip from 'jszip';
import { Download } from 'lucide-react';
import { getDocument } from 'pdfjs-dist';
import type { Lang } from '../../data/catalog';
import { downloadBlob } from '../../utils/browserHelpers';
import { formatBytes } from '../../utils/fileDetect';
import type { PdfAttachment } from './PdfAdvancedTypes';
import './configurePdfJsWorker';
import { EmptyState } from './PdfAdvancedResultViews';
import { PdfAdvancedWorkspace } from './PdfAdvancedWorkspace';
import { usePdfWorkspace } from './usePdfWorkspace';

interface PdfAttachmentsToolProps {
  lang: Lang;
  initialFile?: File | null;
}

const MAX_PDF_ATTACHMENTS = 250;
const MAX_PDF_ATTACHMENT_BYTES = 100 * 1024 * 1024;

function safeAttachmentName(filename: string): string {
  const safeName = filename
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/[. ]+$/g, '')
    .trim();
  return safeName && safeName !== '.' && safeName !== '..'
    ? safeName
    : 'attachment.bin';
}

export function PdfAttachmentsTool({
  lang,
  initialFile,
}: PdfAttachmentsToolProps) {
  const workspace = usePdfWorkspace({ lang, initialFile });
  const [attachments, setAttachments] = useState<PdfAttachment[]>([]);
  const [inspected, setInspected] = useState(false);
  const file = workspace.files[0];
  const title = workspace.t('PDF Attachments', 'PDF 附件');

  useEffect(() => {
    setAttachments([]);
    setInspected(false);
  }, [workspace.files]);

  const inspectAttachments = () =>
    workspace.run(async () => {
      if (!file) return;
      setAttachments([]);
      setInspected(false);
      const task = getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
      });
      try {
        const document = await task.promise;
        const embeddedFiles = await document.getAttachments();
        if ((embeddedFiles?.size ?? 0) > MAX_PDF_ATTACHMENTS) {
          throw new Error(
            workspace.t(
              `This PDF contains more than ${MAX_PDF_ATTACHMENTS} embedded files, which exceeds the safe extraction limit.`,
              `此 PDF 包含超过 ${MAX_PDF_ATTACHMENTS} 个内嵌文件，超出安全提取上限。`,
            ),
          );
        }
        const usedNames = new Set<string>();
        const result: PdfAttachment[] = [];
        let totalBytes = 0;
        for (const [id, attachment] of embeddedFiles ?? []) {
          const content =
            attachment.content ?? (await document.getAttachmentContent(id));
          if (content === null) {
            throw new Error(
              workspace.t(
                `Could not read the embedded file "${attachment.filename}".`,
                `无法读取内嵌文件“${attachment.filename}”。`,
              ),
            );
          }
          totalBytes += content.byteLength;
          if (totalBytes > MAX_PDF_ATTACHMENT_BYTES) {
            throw new Error(
              workspace.t(
                'The embedded files exceed the 100 MB extraction limit.',
                '内嵌文件总大小超过 100 MB 提取上限。',
              ),
            );
          }
          const filename = attachment.filename || id;
          const base = safeAttachmentName(filename);
          const dot = base.lastIndexOf('.');
          const stem = dot > 0 ? base.slice(0, dot) : base;
          const extension = dot > 0 ? base.slice(dot) : '';
          let safeName = base;
          let suffix = 2;
          while (usedNames.has(safeName.toLowerCase())) {
            safeName = `${stem} (${suffix})${extension}`;
            suffix++;
          }
          usedNames.add(safeName.toLowerCase());
          result.push({
            id,
            filename,
            safeName,
            description: attachment.description || '',
            content,
          });
        }
        setAttachments(result);
        setInspected(true);
      } finally {
        await task.destroy();
      }
    });

  const downloadAttachmentsZip = () =>
    workspace.run(async () => {
      if (!attachments.length) return;
      const zip = new JSZip();
      attachments.forEach((attachment) =>
        zip.file(attachment.safeName, attachment.content),
      );
      const blob = await zip.generateAsync({ type: 'blob' });
      const baseName = file?.name.replace(/\.pdf$/i, '') || 'document';
      downloadBlob(blob, `${baseName}-attachments.zip`);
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
        setAttachments([]);
        setInspected(false);
      }}
      rightActions={
        attachments.length > 0 && (
          <button
            type="button"
            onClick={() => void downloadAttachmentsZip()}
            disabled={workspace.busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-jk-subtle px-3 py-1.5 text-xs font-semibold hover:bg-jk-surface-subtle disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            {workspace.t('Download all as ZIP', '全部打包下载')}
          </button>
        )
      }
      leftExtra={
        <button
          type="button"
          onClick={() => void inspectAttachments()}
          disabled={!file || workspace.busy}
          className="h-10 rounded-xl bg-jk-brand px-4 text-sm font-semibold text-jk-on-brand hover:bg-jk-brand-hover disabled:opacity-40"
        >
          {workspace.busy
            ? workspace.t('Reading attachments…', '正在读取附件…')
            : workspace.t('List attachments', '列出附件')}
        </button>
      }
      right={
        inspected && attachments.length > 0 ? (
          <div className="space-y-3">
            <p className="text-sm font-semibold text-jk-primary">
              {workspace.t(
                `${attachments.length} embedded file(s) found`,
                `找到 ${attachments.length} 个内嵌文件`,
              )}
            </p>
            <ul className="space-y-2">
              {attachments.map((attachment) => (
                <li
                  key={attachment.id}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-jk-subtle p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-jk-primary">
                      {attachment.filename}
                    </p>
                    <p className="text-xs text-jk-muted">
                      {formatBytes(attachment.content.length)}
                      {attachment.description ? ` · ${attachment.description}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        new Blob([attachment.content.slice().buffer], {
                          type: 'application/octet-stream',
                        }),
                        attachment.safeName,
                      )
                    }
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-jk-subtle px-3 py-1.5 text-xs font-medium hover:bg-jk-surface-subtle"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {workspace.t('Save', '保存')}
                  </button>
                </li>
              ))}
            </ul>
            <p className="rounded-lg bg-jk-warning-subtle px-3 py-2 text-xs leading-relaxed text-jk-secondary dark:text-jk-muted">
              {workspace.t(
                'Embedded files may be unsafe. Only save or open attachments from PDFs you trust.',
                '内嵌文件可能不安全。请仅保存或打开来自可信 PDF 的附件。',
              )}
            </p>
          </div>
        ) : inspected ? (
          <EmptyState
            lang={lang}
            text={workspace.t(
              'No embedded attachments were found in this PDF.',
              '此 PDF 中没有找到内嵌附件。',
            )}
          />
        ) : (
          <EmptyState
            lang={lang}
            text={workspace.t(
              'Inspect the PDF to list embedded files.',
              '检查 PDF 以列出其中的内嵌附件。',
            )}
          />
        )
      }
    />
  );
}
