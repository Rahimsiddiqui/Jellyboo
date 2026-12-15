import { FileText } from 'lucide-react';
import type { Lang } from '../../data/catalog';
import { tr } from '../../data/i18n';
import { formatBytes } from '../../utils/fileDetect';
import type { PdfInfo, StructureReport } from './PdfAdvancedTypes';

function localize(lang: Lang, en: string, zh: string): string {
  return tr(lang, en, zh);
}
export function OutputCard({
  output,
  lang,
}: {
  output: { blob: Blob; name: string; pages: number };
  lang: Lang;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-jk-success bg-jk-success-subtle/60 p-4">
        <p className="text-xs font-semibold text-jk-success">
          {localize(lang, "PDF ready locally", "PDF 已在本地就绪")}
        </p>
        <p className="mt-1 truncate text-sm font-bold text-jk-primary">
          {output.name}
        </p>
        <p className="mt-1 text-xs text-jk-muted">
          {localize(
            lang,
            `${output.pages} pages · ${formatBytes(output.blob.size)}`,
            `${output.pages} 页 · ${formatBytes(output.blob.size)}`,
          )}
        </p>
      </div>
    </div>
  );
}

export function InspectorInfo({
  info,
  lang,
  file,
}: {
  info: PdfInfo;
  lang: Lang;
  file: File;
}) {
  const fields: Array<[string, string]> = [
    [localize(lang, "File name", "文件名"), file.name],
    [localize(lang, "File size", "文件大小"), formatBytes(file.size)],
    [localize(lang, "Pages", "页数"), String(info.pageCount)],
    [
      localize(lang, "PDF version", "PDF 版本"),
      info.version || localize(lang, "Unknown", "未知"),
    ],
    [localize(lang, "Title", "标题"), info.title || "—"],
    [localize(lang, "Author", "作者"), info.author || "—"],
    [localize(lang, "Subject", "主题"), info.subject || "—"],
    [localize(lang, "Creator", "创建程序"), info.creator || "—"],
    [localize(lang, "Producer", "生成程序"), info.producer || "—"],
    [localize(lang, "Created", "创建时间"), info.created || "—"],
    [localize(lang, "Modified", "修改时间"), info.modified || "—"],
  ];
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {fields.map(([label, value]) => (
          <div
            key={label}
            className="min-w-0 rounded-lg border border-jk-subtle bg-jk-surface-subtle/50 p-3"
          >
            <dt className="text-xs text-jk-muted">{label}</dt>
            <dd className="mt-1 break-words text-sm font-medium text-jk-primary">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-jk-secondary dark:text-jk-muted">
          {localize(lang, "Page dimensions", "页面尺寸")}
        </h3>
        <div className="max-h-[300px] overflow-auto rounded-lg border border-jk-subtle">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-jk-surface-subtle text-jk-muted">
              <tr>
                <th className="px-3 py-2">{localize(lang, "Page", "页面")}</th>
                <th className="px-3 py-2">
                  {localize(lang, "Size (pt)", "尺寸（pt）")}
                </th>
                <th className="px-3 py-2">
                  {localize(lang, "Orientation", "方向")}
                </th>
                <th className="px-3 py-2">
                  {localize(lang, "Rotation", "旋转")}
                </th>
              </tr>
            </thead>
            <tbody>
              {info.pages.map((page, index) => (
                <tr key={index} className="border-t border-jk-subtle">
                  <td className="px-3 py-2">{index + 1}</td>
                  <td className="px-3 py-2">
                    {Math.round(page.width)} × {Math.round(page.height)}
                  </td>
                  <td className="px-3 py-2">
                    {page.width >= page.height
                      ? localize(lang, "Landscape", "横向")
                      : localize(lang, "Portrait", "纵向")}
                  </td>
                  <td className="px-3 py-2">{page.rotation}°</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function StructureInfo({
  report,
  lang,
}: {
  report: StructureReport;
  lang: Lang;
}) {
  const topRoles = report.roleCounts.slice(0, 12);
  const remainingRoles = report.roleCounts.length - topRoles.length;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[
          [
            localize(lang, "Pages scanned", "已检查页数"),
            `${report.scannedPageCount} / ${report.pageCount}`,
          ],
          [
            localize(lang, "Tagged pages", "含标签的页面"),
            String(report.taggedPageCount),
          ],
          [
            localize(lang, "Structure elements", "结构元素"),
            String(report.elementCount),
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg border border-jk-subtle bg-jk-surface-subtle/50 p-3"
          >
            <p className="text-xs text-jk-muted">{label}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-jk-primary">
              {value}
            </p>
          </div>
        ))}
      </div>
      {report.taggedPageCount === 0 ? (
        <p className="rounded-xl border border-jk-subtle bg-jk-surface-subtle/50 p-4 text-sm leading-relaxed text-jk-secondary dark:text-jk-muted">
          {localize(
            lang,
            "No tagged structure was found. This is common in untagged PDFs; this tool reports existing tags and does not infer accessibility structure.",
            "未发现标记结构。未标记 PDF 中很常见；此工具仅显示现有标签，不会推断无障碍结构。",
          )}
        </p>
      ) : (
        <>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-jk-secondary dark:text-jk-muted">
              {localize(lang, "Most common roles", "常见结构角色")}
            </h3>
            <div className="flex flex-wrap gap-2">
              {topRoles.map(({ role, count }) => (
                <span
                  key={role}
                  className="rounded-md border border-jk-subtle px-2 py-1 text-xs text-jk-secondary dark:text-jk-muted"
                >
                  <code className="font-mono">{role}</code> · {count}
                </span>
              ))}
              {remainingRoles > 0 && (
                <span className="px-1 py-1 text-xs text-jk-muted">
                  {localize(
                    lang,
                    `${remainingRoles} more role(s)`,
                    `另有 ${remainingRoles} 种角色`,
                  )}
                </span>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-jk-secondary dark:text-jk-muted">
              {localize(lang, "Structure tree by page", "按页面查看结构树")}
            </h3>
            <div className="max-h-[520px] space-y-2 overflow-auto">
              {report.pages.map((page, index) => (
                <details
                  key={page.pageNumber}
                  open={index === 0}
                  className="rounded-lg border border-jk-subtle"
                >
                  <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-jk-secondary dark:text-jk-muted">
                    {localize(lang, "Page", "页面")} {page.pageNumber} ·{" "}
                    {page.entries.filter((entry) => entry.kind === "element").length}{" "}
                    {localize(lang, "elements", "个元素")}
                  </summary>
                  <ol className="space-y-1 border-t border-jk-subtle px-3 py-2">
                    {page.entries.map((entry, entryIndex) => (
                      <li
                        key={`${entry.kind}-${entryIndex}`}
                        className="min-w-0 border-l border-jk-subtle py-1 pl-2"
                        style={{
                          marginInlineStart: `${Math.min(entry.depth, 18) * 12}px`,
                        }}
                      >
                        <code className="break-all text-xs font-semibold text-jk-primary">
                          {entry.kind === "content"
                            ? localize(lang, "Content reference", "内容引用")
                            : entry.kind === "object"
                              ? localize(lang, "Object reference", "对象引用")
                              : entry.role}
                        </code>
                        {entry.details.length > 0 && (
                          <span className="ml-2 break-words text-xs text-jk-muted">
                            {entry.details.join(" · ")}
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                </details>
              ))}
            </div>
          </div>
        </>
      )}
      {report.truncated && (
        <p role="status" className="text-xs text-jk-muted">
          {localize(
            lang,
            "Inspection stopped at the display limit. The report may not include every page or element.",
            "已达到显示上限，报告可能未包含所有页面或元素。",
          )}
        </p>
      )}
      <p className="text-xs leading-relaxed text-jk-muted">
        {localize(
          lang,
          "This is a structural overview, not a PDF/UA or accessibility compliance check.",
          "此处仅提供结构概览，不代表 PDF/UA 或无障碍合规性检查。",
        )}
      </p>
    </div>
  );
}

export function EmptyState({ text }: { lang: Lang; text: string }) {
  return (
    <div className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-jk-subtle p-8 text-center text-sm text-jk-muted">
      <FileText className="h-6 w-6" />
      {text}
    </div>
  );
}
