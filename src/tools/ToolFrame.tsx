import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy, RotateCcw, Sparkles, Upload } from 'lucide-react';
import type { Lang } from '../data/catalog';
import { UI_COPY, tr } from '../data/i18n';

function AnimatedHeight({ children }: { children: ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const previousHeightRef = useRef<number | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;

    let frame = 0;
    const updateHeight = () => {
      const nextHeight = content.getBoundingClientRect().height;
      const previousHeight = previousHeightRef.current;

      if (previousHeight === null) {
        container.style.height = `${nextHeight}px`;
        previousHeightRef.current = nextHeight;
        return;
      }
      if (Math.abs(nextHeight - previousHeight) < 1) return;

      if (frame) cancelAnimationFrame(frame);
      container.style.height = `${container.getBoundingClientRect().height}px`;
      container.getBoundingClientRect();
      frame = requestAnimationFrame(() => {
        container.style.height = `${nextHeight}px`;
        previousHeightRef.current = nextHeight;
        frame = 0;
      });
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(content);

    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="min-w-0 overflow-hidden transition-[height] duration-200 ease-out"
    >
      <div ref={contentRef}>{children}</div>
    </div>
  );
}

interface ToolFrameProps {
  lang: Lang;
  leftTitle: string;
  rightTitle: string;
  onUseSample?: () => void;
  onReset?: () => void;
  leftActions?: ReactNode;
  rightActions?: ReactNode;
  left: ReactNode;
  right: ReactNode;
  singleColumn?: boolean;
}

export function ToolFrame({
  lang,
  leftTitle,
  rightTitle,
  onUseSample,
  onReset,
  leftActions,
  rightActions,
  left,
  right,
  singleColumn = false,
}: ToolFrameProps) {
  const copy = UI_COPY[lang];

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-6 space-y-4">
      <div
        className={`grid grid-cols-1 ${
          singleColumn ? '' : 'lg:grid-cols-2'
        } gap-5 items-start`}
      >
        <AnimatedHeight>
          <section className="no-print min-w-0 rounded-2xl border border-jk-subtle bg-jk-surface overflow-hidden shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-jk-subtle/80 bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle/40">
              <h2 className="text-sm font-semibold text-jk-secondary dark:text-jk-muted">
                {leftTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                {leftActions}
                {onUseSample && (
                  <button
                    type="button"
                    onClick={onUseSample}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface text-xs font-medium text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle transition-colors whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-jk-brand" />
                    <span>{copy.useSample}</span>
                  </button>
                )}
                {onReset && (
                  <button
                    type="button"
                    onClick={onReset}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface text-xs font-medium text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{copy.reset}</span>
                  </button>
                )}
              </div>
            </div>
            <div className="min-w-0 p-5 space-y-5 break-words">{left}</div>
          </section>
        </AnimatedHeight>

        <AnimatedHeight>
          <section className="min-w-0 rounded-2xl border border-jk-subtle bg-jk-surface overflow-hidden shadow-xs">
            <div className="no-print flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-jk-subtle/80 bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle/40">
              <h2 className="text-sm font-semibold text-jk-secondary dark:text-jk-muted">
                {rightTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-2">{rightActions}</div>
            </div>
            <div className="min-w-0 p-5 space-y-5 break-words overflow-x-hidden">{right}</div>
          </section>
        </AnimatedHeight>
      </div>

      <div className="no-print flex items-center justify-between text-xs text-jk-muted px-1">
        <span>{copy.localNotice}</span>
      </div>
    </div>
  );
}

export function CopyButton({
  text,
  label,
  iconOnly = false,
  accessibleLabel,
  lang = 'en',
}: {
  text: string;
  label?: string;
  iconOnly?: boolean;
  accessibleLabel?: string;
  lang?: Lang;
}) {
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState('');
  const resolvedLabel = label ?? tr(lang, 'Copy', '复制');

  const handleCopy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setStatus(
        lang === 'zh'
          ? `已复制${accessibleLabel ?? resolvedLabel}`
          : `${accessibleLabel ?? resolvedLabel} copied`
      );
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
      setStatus(
        tr(
          lang,
          'Copy failed. Select the text and copy it manually.',
          '复制失败，请手动选中文本复制。'
        )
      );
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleCopy}
        disabled={!text}
        aria-label={iconOnly ? accessibleLabel ?? resolvedLabel : undefined}
        className={`inline-flex items-center gap-1.5 min-h-9 ${iconOnly ? 'w-9 justify-center px-0' : 'px-3'} py-1.5 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface text-xs font-medium text-jk-secondary dark:text-jk-muted hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle disabled:cursor-not-allowed disabled:opacity-40 transition-colors whitespace-nowrap`}
      >
        {copied ? <Check className="w-3.5 h-3.5 text-jk-success" /> : <Copy className="w-3.5 h-3.5" />}
        {!iconOnly && <span>{copied ? tr(lang, 'Copied', '已复制') : resolvedLabel}</span>}
      </button>
      <span className="sr-only" role="status" aria-live="polite">{status}</span>
    </>
  );
}

export function FileDropBox({
  accept,
  multiple = false,
  title,
  subtitle,
  onFiles,
}: {
  accept?: string;
  multiple?: boolean;
  title: string;
  subtitle: string;
  onFiles: (files: File[]) => void;
}) {
  const [dragging, setDragging] = useState(false);

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
        const list = Array.from(e.dataTransfer.files);
        if (list.length > 0) onFiles(list);
      }}
      className={`flex flex-col items-center justify-center text-center gap-2 p-6 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${
        dragging
          ? 'border-jk-brand bg-jk-brand-subtle'
          : 'border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle/30 hover:border-jk-brand/70'
      }`}
    >
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []);
          if (list.length > 0) onFiles(list);
          e.target.value = '';
        }}
      />
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-jk-surface border border-jk-subtle dark:border-jk-control text-jk-brand shadow-xs">
        <Upload className="w-5 h-5" />
      </span>
      <div>
        <p className="text-sm font-semibold text-jk-primary">{title}</p>
        <p className="text-xs text-jk-muted mt-0.5">{subtitle}</p>
      </div>
    </label>
  );
}
