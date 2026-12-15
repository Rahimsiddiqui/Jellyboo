import { lazy, Suspense } from 'react';
import type { Lang, ToolMeta } from '../data/catalog';
import { tr } from '../data/i18n';

const BusinessCareerSocialTools = lazy(() =>
  import('./BusinessCareerSocialTools').then((module) => ({ default: module.BusinessCareerSocialTools }))
);
const DataDevTools = lazy(() =>
  import('./DataDevTools').then((module) => ({ default: module.DataDevTools }))
);
const FilesUtilSecurityMediaTools = lazy(() =>
  import('./FilesUtilSecurityMediaTools').then((module) => ({ default: module.FilesUtilSecurityMediaTools }))
);
const ImageTools = lazy(() =>
  import('./ImageTools').then((module) => ({ default: module.ImageTools }))
);
const ImageUtilityTools = lazy(() =>
  import('./ImageUtilityTools').then((module) => ({ default: module.ImageUtilityTools }))
);
const PdfMergeTool = lazy(() =>
  import('./pdf/PdfMergeTool').then((module) => ({ default: module.PdfMergeTool }))
);
const PdfSplitTool = lazy(() =>
  import('./pdf/PdfSplitTool').then((module) => ({ default: module.PdfSplitTool }))
);
const PdfDeletePagesTool = lazy(() =>
  import('./pdf/PdfDeletePagesTool').then((module) => ({ default: module.PdfDeletePagesTool }))
);
const PdfRotateTool = lazy(() =>
  import('./pdf/PdfRotateTool').then((module) => ({ default: module.PdfRotateTool }))
);
const PdfReverseTool = lazy(() =>
  import('./pdf/PdfReverseTool').then((module) => ({ default: module.PdfReverseTool }))
);
const PdfWatermarkTool = lazy(() =>
  import('./pdf/PdfWatermarkTool').then((module) => ({ default: module.PdfWatermarkTool }))
);
const ImagesToPdfTool = lazy(() =>
  import('./pdf/ImagesToPdfTool').then((module) => ({ default: module.ImagesToPdfTool }))
);
const PdfAnnotateTool = lazy(() =>
  import('./pdf/PdfAnnotateTool').then((module) => ({ default: module.PdfAnnotateTool }))
);
const PdfCompareTool = lazy(() =>
  import('./pdf/PdfCompareTool').then((module) => ({ default: module.PdfCompareTool }))
);
const PdfToTextTool = lazy(() =>
  import('./pdf/PdfToTextTool').then((module) => ({ default: module.PdfToTextTool }))
);
const PdfInspectorTool = lazy(() =>
  import('./pdf/PdfInspectorTool').then((module) => ({ default: module.PdfInspectorTool }))
);
const PdfAttachmentsTool = lazy(() =>
  import('./pdf/PdfAttachmentsTool').then((module) => ({ default: module.PdfAttachmentsTool }))
);
const PdfStructureTool = lazy(() =>
  import('./pdf/PdfStructureTool').then((module) => ({ default: module.PdfStructureTool }))
);
const PdfOrganizerTool = lazy(() =>
  import('./pdf/PdfOrganizerTool').then((module) => ({ default: module.PdfOrganizerTool }))
);
const PdfPageNumbersTool = lazy(() =>
  import('./pdf/PdfPageNumbersTool').then((module) => ({ default: module.PdfPageNumbersTool }))
);
const TextDesignTools = lazy(() =>
  import('./TextDesignTools').then((module) => ({ default: module.TextDesignTools }))
);

interface ToolRouterProps {
  tool: ToolMeta;
  lang: Lang;
  initialFile?: File | null;
  initialText?: string;
}

export function ToolRouter({ tool, lang, initialFile, initialText }: ToolRouterProps) {
  const renderTool = () => {
    switch (tool.category) {
      case 'images':
        if (
          [
            'image-contact-sheet',
            'image-watermark',
            'image-split',
            'image-combine',
            'image-compare',
            'favicon-generator',
            'image-metadata',
          ].includes(tool.slug)
        ) {
          return <ImageUtilityTools slug={tool.slug} lang={lang} initialFile={initialFile} />;
        }
        return <ImageTools slug={tool.slug} lang={lang} initialFile={initialFile} />;
      case 'pdf':
        if (tool.slug === 'images-to-pdf') {
          return <ImagesToPdfTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-merge') {
          return <PdfMergeTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-split') {
          return <PdfSplitTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-delete-pages') {
          return <PdfDeletePagesTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-rotate') {
          return <PdfRotateTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-reverse') {
          return <PdfReverseTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-watermark') {
          return <PdfWatermarkTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-organizer') {
          return <PdfOrganizerTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-page-numbers') {
          return <PdfPageNumbersTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-annotate') {
          return <PdfAnnotateTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-compare') {
          return <PdfCompareTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-to-text') {
          return <PdfToTextTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-inspector') {
          return <PdfInspectorTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-attachments') {
          return <PdfAttachmentsTool lang={lang} initialFile={initialFile} />;
        }
        if (tool.slug === 'pdf-structure') {
          return <PdfStructureTool lang={lang} initialFile={initialFile} />;
        }
        return null;
      case 'data':
      case 'developer':
        return <DataDevTools slug={tool.slug} lang={lang} initialText={initialText} />;
      case 'text':
      case 'design':
        return <TextDesignTools slug={tool.slug} lang={lang} initialText={initialText} />;
      case 'career':
      case 'business':
      case 'social':
        return <BusinessCareerSocialTools slug={tool.slug} lang={lang} />;
      case 'files':
      case 'utilities':
      case 'security':
      case 'media':
        return <FilesUtilSecurityMediaTools slug={tool.slug} lang={lang} initialFile={initialFile} />;
      default:
        return null;
    }
  };

  return (
    <Suspense
      fallback={
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-6" role="status" aria-live="polite">
          <div className="rounded-xl border border-jk-subtle bg-jk-surface p-5 text-sm text-jk-muted">
            {tr(lang, 'Loading tool…', '正在加载工具…')}
          </div>
        </div>
      }
    >
      {renderTool()}
    </Suspense>
  );
}
