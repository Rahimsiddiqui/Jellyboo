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
const PdfTools = lazy(() =>
  import('./PdfTools').then((module) => ({ default: module.PdfTools }))
);
const PdfAdvancedTools = lazy(() =>
  import('./PdfAdvancedTools').then((module) => ({ default: module.PdfAdvancedTools }))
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
        if (
          ['pdf-organizer', 'pdf-annotate', 'pdf-page-numbers', 'pdf-compare', 'pdf-to-text', 'pdf-inspector', 'pdf-attachments', 'pdf-structure']
            .includes(tool.slug)
        ) {
          return <PdfAdvancedTools slug={tool.slug} lang={lang} initialFile={initialFile} />;
        }
        return <PdfTools slug={tool.slug} lang={lang} initialFile={initialFile} />;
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
