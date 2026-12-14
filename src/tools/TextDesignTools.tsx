import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import type { Lang } from "../data/catalog";
import { tr } from "../data/i18n";
import { downloadBlob, downloadText } from "../utils/browserHelpers";
import {
  contrastRatio,
  generateHarmonyPalette,
  generateTintsAndShades,
  hslToRgb,
  parseHex,
  rgbToCmyk,
  rgbToHex,
  rgbToHsl,
} from "../utils/designMath";
import {
  analyzeText,
  cleanTextContent,
  convertCaseText,
  deduplicateLinesText,
  renderMarkdownToSafeHtml,
  sortLinesText,
  type CaseStyle,
  type SortMode,
} from "../utils/textTransform";
import { CopyButton, ToolFrame } from "./ToolFrame";

const SAMPLE_TEXT = `Jellyboo executes every workflow directly inside your browser tab.

With zero uploads, private documents stay on your local disk.

Built for speed, clarity, and everyday engineering.`;

const SAMPLE_TEXT_ZH = `Jellyboo 可在浏览器标签页中直接运行每一项工作流。

借助零上传设计，私密文档始终保留在您的本地设备上。

专为速度、清晰度与日常效率而打造。`;

const SAMPLE_MD = `# Jellyboo Release Notes

Everything runs **locally** in your browser with *zero server uploads*.

- Drag any file onto the universal dropzone
- Press \`Ctrl+K\` to search tools instantly
- Visit [Jellyboo](https://jellyboo.org) anytime

> Privacy by architecture, not policy.`;

const SAMPLE_MD_ZH = `# Jellyboo 更新说明

所有操作都可在浏览器中**本地运行**，并实现*零服务器上传*。

- 将任意文件拖入通用拖放区
- 按 \`Ctrl+K\` 快速搜索工具
- 随时访问 [Jellyboo](https://jellyboo.org)

> 以架构保障隐私，而非仅靠承诺。`;

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <rect width="120" height="120" rx="24" fill="#1D4ED8"/>
  <circle cx="60" cy="60" r="32" fill="#FFFFFF" fill-opacity="0.92"/>
  <circle cx="60" cy="60" r="14" fill="#0F172A"/>
</svg>`;

function formatKeywordPreview(keyword: string): string {
  const words = keyword.trim().split(/\s+/);
  if (words.length > 8) return `${words.slice(0, 8).join(" ")}...`;
  if (keyword.length > 48) return `${keyword.slice(0, 48)}...`;
  return keyword;
}

export function TextDesignTools({
  slug,
  lang,
  initialText,
}: {
  slug: string;
  lang: Lang;
  initialText?: string;
}) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  const [text, setText] = useState(initialText ?? "");

  // Text tools state
  const [sortMode, setSortMode] = useState<SortMode>("az");
  const [ignoreCase, setIgnoreCase] = useState(true);
  const [caseStyle, setCaseStyle] = useState<CaseStyle>("title");
  const [cleanOpts, setCleanOpts] = useState({
    trimLines: true,
    collapseSpaces: true,
    collapseBlankLines: true,
    stripHtml: false,
    stripUrls: false,
    normalizeQuotes: true,
  });

  // Design tools state
  const [hex, setHex] = useState("#2563EB");
  const [bgHex, setBgHex] = useState("#FFFFFF");
  const [gradType, setGradType] = useState<"linear" | "radial" | "conic">(
    "linear",
  );
  const [gradAngle, setGradAngle] = useState(135);
  const [gradStop1, setGradStop1] = useState("#1D4ED8");
  const [gradStop2, setGradStop2] = useState("#0D9488");
  const [shadowCfg, setShadowCfg] = useState({
    x: 0,
    y: 14,
    blur: 32,
    spread: -8,
    opacity: 18,
    color: "#0F172A",
  });
  const [harmonyMode, setHarmonyMode] = useState<
    "complementary" | "analogous" | "triadic" | "split"
  >("analogous");
  const [svgCode, setSvgCode] = useState(SAMPLE_SVG);

  useEffect(() => {
    if (initialText) {
      if (slug === "svg-tools") setSvgCode(initialText);
      else setText(initialText);
    }
  }, [initialText, slug]);

  const handleSample = () => {
    if (slug === "markdown-preview") setText(lang === "zh" ? SAMPLE_MD_ZH : SAMPLE_MD);
    else if (slug === "svg-tools") setSvgCode(SAMPLE_SVG);
    else setText(lang === "zh" ? SAMPLE_TEXT_ZH : SAMPLE_TEXT);
  };

  const handleReset = () => {
    setText("");
    setHex("#2563EB");
    setBgHex("#FFFFFF");
  };

  // Word Counter
  if (slug === "word-count") {
    const stats = analyzeText(text);
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t("Text Input", "文本输入")}
        rightTitle={t("Live Metrics", "实时统计")}
        onUseSample={handleSample}
        onReset={handleReset}
        left={
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={15}
            placeholder={t(
              "Type or paste text to count words, characters, sentences, and reading time...",
              "输入或粘贴文本，实时统计词数、字符数、句子与阅读时长..."
            )}
            className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle text-sm leading-relaxed"
          />
        }
        right={
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: t("Words", "词数"), val: stats.words },
                { label: t("Characters", "字符数"), val: stats.characters },
                { label: t("No spaces", "不含空格"), val: stats.charactersNoSpaces },
                { label: t("Sentences", "句子数"), val: stats.sentences },
                { label: t("Paragraphs", "段落数"), val: stats.paragraphs },
                { label: t("Lines", "行数"), val: stats.lines },
                { label: t("Read time", "阅读时长"), val: lang === "zh" ? `${stats.readingMinutes} 分钟` : `${stats.readingMinutes} min` },
                { label: t("Speak time", "朗读时长"), val: lang === "zh" ? `${stats.speakingMinutes} 分钟` : `${stats.speakingMinutes} min` },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-xl border border-jk-subtle bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle/60 p-3.5"
                >
                  <p className="text-[11px] font-medium text-jk-muted">
                    {m.label}
                  </p>
                  <p className="font-display text-xl font-bold tabular-nums text-jk-primary mt-0.5">
                    {m.val}
                  </p>
                </div>
              ))}
            </div>

            {stats.topKeywords.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-jk-subtle">
                <h3 className="text-xs font-semibold text-jk-secondary dark:text-jk-muted">
                  {t("Top Keywords", "高频关键词")}
                </h3>
                <div className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl text-xs">
                  {stats.topKeywords.map((kw) => (
                    <div
                      key={kw.word}
                      className="flex min-w-0 items-center justify-between gap-3 px-3.5 py-2"
                    >
                      <span
                        className="min-w-0 flex-1 break-words font-medium text-jk-secondary dark:text-jk-muted"
                        title={kw.word}
                      >
                        {formatKeywordPreview(kw.word)}
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-jk-muted">
                        {kw.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        }
      />
    );
  }

  // Sort Lines / Unique Lines / Case Converter / Text Cleaner
  if (
    slug === "sort-lines" ||
    slug === "unique-lines" ||
    slug === "case-converter" ||
    slug === "text-cleaner"
  ) {
    let output = "";
    let note = "";
    if (text) {
      if (slug === "sort-lines") output = sortLinesText(text, sortMode);
      else if (slug === "unique-lines") {
        const res = deduplicateLinesText(text, { ignoreCase });
        output = res.output;
        note =
          lang === "zh"
            ? `${res.originalCount} 行 → ${res.uniqueCount} 行（已移除 ${res.removedCount} 行重复）`
            : `${res.originalCount} lines → ${res.uniqueCount} unique (removed ${res.removedCount})`;
      } else if (slug === "case-converter") {
        output = convertCaseText(text, caseStyle);
      } else {
        output = cleanTextContent(text, cleanOpts);
      }
    }

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t("Source Text & Options", "源文本与选项")}
        rightTitle={t("Transformed Text", "转换结果")}
        onUseSample={handleSample}
        onReset={handleReset}
        rightActions={output && <CopyButton text={output} lang={lang} />}
        left={
          <div className="space-y-3">
            {slug === "sort-lines" && (
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["az", "A → Z"],
                    ["za", "Z → A"],
                    ["numeric-asc", t("Numeric ↑", "数值升序 ↑")],
                    ["numeric-desc", t("Numeric ↓", "数值降序 ↓")],
                    ["length-asc", t("Shortest", "按长度升序")],
                    ["length-desc", t("Longest", "按长度降序")],
                    ["reverse", t("Reverse", "倒序排列")],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSortMode(id)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
                      sortMode === id
                        ? "border-jk-brand bg-jk-brand-subtle text-jk-brand"
                        : "border-jk-subtle dark:border-jk-control"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {slug === "unique-lines" && (
              <label className="inline-flex items-center gap-2 text-xs text-jk-secondary dark:text-jk-muted">
                <input
                  type="checkbox"
                  checked={ignoreCase}
                  onChange={(e) => setIgnoreCase(e.target.checked)}
                  className="rounded accent-jk-brand"
                />
                <span>{t("Ignore case when comparing duplicates", "去重时忽略大小写")}</span>
              </label>
            )}

            {slug === "case-converter" && (
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["upper", t("UPPERCASE", "全大写 UPPER")],
                    ["lower", t("lowercase", "全小写 lower")],
                    ["title", t("Title Case", "首字母大写")],
                    ["sentence", t("Sentence case", "句首大写")],
                    ["camel", "camelCase"],
                    ["pascal", "PascalCase"],
                    ["snake", "snake_case"],
                    ["kebab", "kebab-case"],
                    ["constant", "CONSTANT_CASE"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCaseStyle(id)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
                      caseStyle === id
                        ? "border-jk-brand bg-jk-brand-subtle text-jk-brand"
                        : "border-jk-subtle dark:border-jk-control"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {slug === "text-cleaner" && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                {(
                  [
                    ["trimLines", t("Trim line whitespace", "清除行首尾空格")],
                    ["collapseSpaces", t("Collapse double spaces", "合并多余空格")],
                    ["collapseBlankLines", t("Collapse blank lines", "合并多余空行")],
                    ["stripHtml", t("Strip HTML tags", "剥离 HTML 标签")],
                    ["stripUrls", t("Remove URLs", "移除网址 URL")],
                    ["normalizeQuotes", t("Normalize smart quotes", "统一中英文引号")],
                  ] as const
                ).map(([k, label]) => (
                  <label
                    key={k}
                    className="inline-flex items-center gap-2 text-jk-secondary dark:text-jk-muted"
                  >
                    <input
                      type="checkbox"
                      checked={cleanOpts[k]}
                      onChange={(e) =>
                        setCleanOpts((o) => ({ ...o, [k]: e.target.checked }))
                      }
                      className="rounded accent-jk-brand"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            )}

            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={12}
              placeholder={t("Paste or type text here...", "在此粘贴或输入文本...")}
              className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle text-sm"
            />
          </div>
        }
        right={
          <div className="space-y-2">
            {note && (
              <p className="text-xs font-mono text-jk-success">
                {note}
              </p>
            )}
            <pre className="p-4 rounded-xl border border-jk-subtle bg-jk-surface-subtle text-sm whitespace-pre-wrap min-h-[260px]">
              {output || t("Output will appear here...", "转换结果将显示在这里...")}
            </pre>
          </div>
        }
      />
    );
  }

  // Markdown Preview
  if (slug === "markdown-preview") {
    const html = useMemo(() => renderMarkdownToSafeHtml(text), [text]);
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t("Markdown Source", "Markdown 源码")}
        rightTitle={t("Sanitized Preview", "安全 HTML 预览")}
        onUseSample={handleSample}
        onReset={handleReset}
        rightActions={
          html && (
            <>
              <CopyButton text={html} label={t("Copy HTML", "复制 HTML")} lang={lang} />
              <button
                type="button"
                onClick={() => downloadText(html, "document.html", "text/html")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t("Save HTML", "保存 HTML")}</span>
              </button>
            </>
          )
        }
        left={
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={16}
            placeholder={t("# Write Markdown here...", "# 在此编写 Markdown...")}
            className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle font-mono text-xs leading-relaxed"
          />
        }
        right={
          html ? (
            <div
              className="prose prose-slate dark:prose-invert max-w-none text-sm space-y-3 [&_h1]:font-display [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-jk-strong [&_blockquote]:pl-3 [&_blockquote]:italic [&_code]:bg-jk-surface-subtle [&_code]:dark:bg-jk-surface-subtle [&_code]:px-1 [&_code]:rounded [&_a]:text-jk-brand [&_a]:underline"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-jk-subtle dark:border-jk-control p-10 text-center text-sm text-jk-muted">
              {t(
                'Write Markdown on the left (or click "Use sample") to preview sanitized HTML.',
                '在左侧编写 Markdown（或点击“加载示例”）即可实时预览 HTML。'
              )}
            </div>
          )
        }
      />
    );
  }

  // Color Converter
  if (slug === "color") {
    const rgb = parseHex(hex) ?? { r: 37, g: 99, b: 235 };
    const hsl = rgbToHsl(rgb);
    const cmyk = rgbToCmyk(rgb);
    const normHex = rgbToHex(rgb);
    const rgbStr = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
    const hslStr = `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
    const cmykStr = `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`;

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t("Color Picker & Sliders", "取色器与滑块")}
        rightTitle={t("Converted Tokens", "转换色值")}
        onReset={handleReset}
        left={
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={normHex}
                onChange={(e) => setHex(e.target.value)}
                aria-label={t("Color picker", "颜色选择器")}
                className="w-14 h-12 rounded-xl border border-jk-subtle dark:border-jk-control cursor-pointer"
              />
              <input
                type="text"
                value={hex}
                onChange={(e) => setHex(e.target.value)}
                aria-label={t("HEX input", "HEX 色值输入")}
                className="flex-1 h-11 px-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm uppercase"
              />
            </div>

            <div className="space-y-3 pt-2">
              {(
                [
                  [
                    t("Hue", "色相 (Hue)"),
                    hsl.h,
                    360,
                    (v: number) => setHex(rgbToHex(hslToRgb({ ...hsl, h: v }))),
                  ],
                  [
                    t("Saturation", "饱和度 (Saturation)"),
                    hsl.s,
                    100,
                    (v: number) => setHex(rgbToHex(hslToRgb({ ...hsl, s: v }))),
                  ],
                  [
                    t("Lightness", "亮度 (Lightness)"),
                    hsl.l,
                    100,
                    (v: number) => setHex(rgbToHex(hslToRgb({ ...hsl, l: v }))),
                  ],
                ] as const
              ).map(([label, val, max, setter]) => (
                <label key={label} className="block space-y-1">
                  <div className="flex justify-between text-xs text-jk-secondary dark:text-jk-muted">
                    <span>{label}</span>
                    <span className="font-mono tabular-nums">{val}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={max}
                    value={val}
                    onChange={(e) => setter(Number(e.target.value))}
                    className="w-full accent-jk-brand"
                  />
                </label>
              ))}
            </div>
          </div>
        }
        right={
          <div className="space-y-4">
            <div
              className="h-24 rounded-xl border border-jk-subtle dark:border-jk-control"
              style={{ backgroundColor: normHex }}
            />
            <div className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl">
              {[
                { label: "HEX", val: normHex },
                { label: "RGB", val: rgbStr },
                { label: "HSL", val: hslStr },
                { label: "CMYK", val: cmykStr },
                { label: t("CSS Variable", "CSS 变量"), val: `--accent-color: ${normHex};` },
              ].map((r) => (
                <div
                  key={r.label}
                  className="flex items-center justify-between px-4 py-3 text-xs"
                >
                  <div>
                    <span className="text-jk-muted">{r.label}</span>
                    <p className="font-mono font-semibold text-jk-primary mt-0.5">
                      {r.val}
                    </p>
                  </div>
                  <CopyButton text={r.val} lang={lang} />
                </div>
              ))}
            </div>
          </div>
        }
      />
    );
  }

  // Gradient Generator
  if (slug === "gradient") {
    const cssGrad =
      gradType === "linear"
        ? `linear-gradient(${gradAngle}deg, ${gradStop1}, ${gradStop2})`
        : gradType === "radial"
          ? `radial-gradient(circle, ${gradStop1}, ${gradStop2})`
          : `conic-gradient(from ${gradAngle}deg, ${gradStop1}, ${gradStop2}, ${gradStop1})`;
    const snippet = `background: ${cssGrad};`;

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t("Gradient Controls", "渐变参数")}
        rightTitle={t("Live Preview & CSS", "实时预览与 CSS")}
        rightActions={<CopyButton text={snippet} label={t("Copy CSS", "复制 CSS")} lang={lang} />}
        left={
          <div className="space-y-4">
            <div className="flex gap-2">
              {(
                [
                  ["linear", t("Linear", "线性渐变")],
                  ["radial", t("Radial", "径向渐变")],
                  ["conic", t("Conic", "锥形渐变")],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setGradType(id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                    gradType === id
                      ? "border-jk-brand bg-jk-brand-subtle text-jk-brand"
                      : "border-jk-subtle dark:border-jk-control"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {gradType !== "radial" && (
              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-jk-secondary dark:text-jk-muted">
                  <span>{t("Angle", "角度")}</span>
                  <span className="font-mono">{gradAngle}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={gradAngle}
                  onChange={(e) => setGradAngle(Number(e.target.value))}
                  className="w-full accent-jk-brand"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">{t("Start color", "起始颜色")}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={gradStop1}
                    onChange={(e) => setGradStop1(e.target.value)}
                    className="w-10 h-9 rounded"
                  />
                  <input
                    type="text"
                    value={gradStop1}
                    onChange={(e) => setGradStop1(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
                  />
                </div>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">{t("End color", "结束颜色")}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={gradStop2}
                    onChange={(e) => setGradStop2(e.target.value)}
                    className="w-10 h-9 rounded"
                  />
                  <input
                    type="text"
                    value={gradStop2}
                    onChange={(e) => setGradStop2(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
                  />
                </div>
              </label>
            </div>
          </div>
        }
        right={
          <div className="space-y-4">
            <div
              className="h-56 rounded-2xl border border-jk-subtle dark:border-jk-control"
              style={{ background: cssGrad }}
            />
            <pre className="p-3.5 rounded-xl border border-jk-subtle bg-jk-surface-subtle font-mono text-xs overflow-auto">
              {snippet}
            </pre>
          </div>
        }
      />
    );
  }

  // Shadow Generator
  if (slug === "shadow") {
    const rgb = parseHex(shadowCfg.color) ?? { r: 15, g: 23, b: 42 };
    const cssShadow = `${shadowCfg.x}px ${shadowCfg.y}px ${shadowCfg.blur}px ${shadowCfg.spread}px rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(shadowCfg.opacity / 100).toFixed(2)})`;
    const snippet = `box-shadow: ${cssShadow};`;

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t("Shadow Parameters", "阴影参数")}
        rightTitle={t("Preview & CSS", "效果预览与 CSS")}
        rightActions={<CopyButton text={snippet} label={t("Copy CSS", "复制 CSS")} lang={lang} />}
        left={
          <div className="space-y-3">
            {(
              [
                [t("Offset X", "水平偏移 X"), "x", -40, 40, "px"],
                [t("Offset Y", "垂直偏移 Y"), "y", -40, 60, "px"],
                [t("Blur Radius", "模糊半径"), "blur", 0, 100, "px"],
                [t("Spread Radius", "扩散半径"), "spread", -30, 30, "px"],
                [t("Opacity", "不透明度"), "opacity", 0, 100, "%"],
              ] as const
            ).map(([label, key, min, max, unit]) => (
              <label key={key} className="block space-y-1">
                <div className="flex justify-between text-xs text-jk-secondary dark:text-jk-muted">
                  <span>{label}</span>
                  <span className="font-mono tabular-nums">
                    {shadowCfg[key]}
                    {unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  value={shadowCfg[key]}
                  onChange={(e) =>
                    setShadowCfg((s) => ({
                      ...s,
                      [key]: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-jk-brand"
                />
              </label>
            ))}
          </div>
        }
        right={
          <div className="space-y-4">
            <div className="h-60 rounded-2xl bg-jk-surface-subtle flex items-center justify-center p-8">
              <div
                className="w-44 h-28 rounded-2xl bg-jk-surface dark:bg-jk-surface-subtle border border-jk-subtle/70 dark:border-jk-control flex items-center justify-center text-xs font-semibold text-jk-secondary dark:text-jk-muted"
                style={{ boxShadow: cssShadow }}
              >
                {t("Elevated Surface", "浮层卡片预览")}
              </div>
            </div>
            <pre className="p-3.5 rounded-xl border border-jk-subtle bg-jk-surface-subtle font-mono text-xs overflow-auto">
              {snippet}
            </pre>
          </div>
        }
      />
    );
  }

  // Contrast Checker
  if (slug === "contrast-checker") {
    const ratio = contrastRatio(hex, bgHex);
    const aaNormal = ratio >= 4.5;
    const aaaNormal = ratio >= 7;
    const aaLarge = ratio >= 3;

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t("Foreground & Background", "前景色与背景色")}
        rightTitle={t("WCAG 2.1 Result", "WCAG 2.1 对比度结果")}
        onReset={handleReset}
        left={
          <div className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t("Foreground (Text)", "前景色（文字）")}
              </span>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={parseHex(hex) ? rgbToHex(parseHex(hex)!) : "#2563EB"}
                  onChange={(e) => setHex(e.target.value)}
                  className="w-12 h-10 rounded"
                />
                <input
                  type="text"
                  value={hex}
                  onChange={(e) => setHex(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm"
                />
              </div>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t("Background", "背景色")}
              </span>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={
                    parseHex(bgHex) ? rgbToHex(parseHex(bgHex)!) : "#FFFFFF"
                  }
                  onChange={(e) => setBgHex(e.target.value)}
                  className="w-12 h-10 rounded"
                />
                <input
                  type="text"
                  value={bgHex}
                  onChange={(e) => setBgHex(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm"
                />
              </div>
            </label>
            <button
              type="button"
              onClick={() => {
                setHex(bgHex);
                setBgHex(hex);
              }}
              className="px-3 py-1.5 rounded-lg border border-jk-subtle dark:border-jk-control text-xs font-medium"
            >
              {t("Swap colors", "互换前背景色")}
            </button>
          </div>
        }
        right={
          <div className="space-y-4">
            <div
              className="rounded-xl p-6 border border-jk-subtle dark:border-jk-control space-y-2"
              style={{ backgroundColor: bgHex, color: hex }}
            >
              <p className="text-xl font-bold">
                {t("Large Headline Preview (20px Bold)", "大号标题预览（20px 粗体）")}
              </p>
              <p className="text-sm">
                {t(
                  "Normal body copy contrast preview to verify real-world legibility.",
                  "常规正文文字对比度预览，用于验证实际可读性。"
                )}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl border border-jk-subtle">
                <span className="text-jk-muted">{t("Contrast Ratio", "对比度")}</span>
                <p className="font-mono text-lg font-bold tabular-nums mt-0.5">
                  {ratio}:1
                </p>
              </div>
              <div className="p-3 rounded-xl border border-jk-subtle">
                <span className="text-jk-muted">{t("AA Normal", "AA 常规文本")}</span>
                <p
                  className={`font-bold mt-1 ${aaNormal ? "text-jk-success" : "text-jk-danger"}`}
                >
                  {aaNormal ? t("PASS", "通过") : t("FAIL", "不通过")}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-jk-subtle">
                <span className="text-jk-muted">{t("AAA Normal", "AAA 常规文本")}</span>
                <p
                  className={`font-bold mt-1 ${aaaNormal ? "text-jk-success" : "text-jk-danger"}`}
                >
                  {aaaNormal ? t("PASS", "通过") : t("FAIL", "不通过")}
                </p>
              </div>
              <div className="p-3 rounded-xl border border-jk-subtle">
                <span className="text-jk-muted">{t("AA Large", "AA 大号文本")}</span>
                <p
                  className={`font-bold mt-1 ${aaLarge ? "text-jk-success" : "text-jk-danger"}`}
                >
                  {aaLarge ? t("PASS", "通过") : t("FAIL", "不通过")}
                </p>
              </div>
            </div>
          </div>
        }
      />
    );
  }

  // Palette Generator
  if (slug === "palette-generator") {
    const harmonies = generateHarmonyPalette(hex, harmonyMode);
    const scale = generateTintsAndShades(hex);
    const cssVars = scale
      .map((s) => `  --brand-${s.step}: ${s.hex};`)
      .join("\n");

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t("Base Color & Harmony", "基色与配色方案")}
        rightTitle={t("Generated Scale", "生成色阶")}
        rightActions={
          <CopyButton text={`:root {\n${cssVars}\n}`} label={t("Copy CSS vars", "复制 CSS 变量")} lang={lang} />
        }
        left={
          <div className="space-y-4">
            <div className="flex gap-2">
              <input
                type="color"
                value={parseHex(hex) ? rgbToHex(parseHex(hex)!) : "#2563EB"}
                onChange={(e) => setHex(e.target.value)}
                className="w-12 h-10 rounded"
              />
              <input
                type="text"
                value={hex}
                onChange={(e) => setHex(e.target.value)}
                className="flex-1 h-10 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["analogous", t("Analogous", "邻近色")],
                  ["complementary", t("Complementary", "互补色")],
                  ["triadic", t("Triadic", "三元色")],
                  ["split", t("Split", "分裂互补色")],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setHarmonyMode(m)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-medium ${
                    harmonyMode === m
                      ? "border-jk-brand bg-jk-brand-subtle text-jk-brand"
                      : "border-jk-subtle dark:border-jk-control"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-5 gap-2">
              {harmonies.map((h, i) => (
                <button
                  key={`${h}-${i}`}
                  type="button"
                  onClick={() => setHex(h)}
                  className="space-y-1 text-left"
                >
                  <div
                    className="h-12 rounded-lg border border-jk-subtle/70"
                    style={{ backgroundColor: h }}
                  />
                  <span className="font-mono text-[10px] block">{h}</span>
                </button>
              ))}
            </div>
          </div>
        }
        right={
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {scale.map((s) => (
              <div
                key={s.step}
                className="flex items-center justify-between gap-2 p-2 rounded-xl border border-jk-subtle"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-7 h-7 rounded-md border border-jk-subtle/70 shrink-0"
                    style={{ backgroundColor: s.hex }}
                  />
                  <div className="font-mono text-xs">
                    <div className="font-semibold">{s.step}</div>
                    <div className="text-[11px] text-jk-muted">{s.hex}</div>
                  </div>
                </div>
                <CopyButton
                  text={s.hex}
                  iconOnly
                  accessibleLabel={lang === "zh" ? `复制颜色 ${s.hex}` : `Copy color ${s.hex}`}
                  lang={lang}
                />
              </div>
            ))}
          </div>
        }
      />
    );
  }

  // SVG Viewer & Exporter
  const exportSvgPng = async () => {
    const blob = new Blob([svgCode], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(512, img.naturalWidth || 512);
      canvas.height = Math.max(512, img.naturalHeight || 512);
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((png) => {
        if (png) downloadBlob(png, "vector-export.png");
      }, "image/png");
    };
    img.src = url;
  };

  return (
    <ToolFrame
      lang={lang}
      leftTitle={t("SVG Markup", "SVG 代码")}
      rightTitle={t("Vector Preview", "矢量预览")}
      onUseSample={handleSample}
      onReset={() => setSvgCode("")}
      rightActions={
        svgCode.trim() && (
          <>
            <CopyButton text={svgCode} label={t("Copy SVG", "复制 SVG")} lang={lang} />
            <button
              type="button"
              onClick={exportSvgPng}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t("Export PNG", "导出 PNG")}</span>
            </button>
          </>
        )
      }
      left={
        <div className="space-y-3">
          <label className="inline-flex items-center px-2.5 py-1 rounded-lg border border-jk-subtle dark:border-jk-control text-xs font-medium cursor-pointer">
            <input
              type="file"
              accept=".svg,image/svg+xml"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setSvgCode(await f.text());
              }}
            />
            <span>{t("Open .svg", "打开 .svg")}</span>
          </label>
          <textarea
            value={svgCode}
            onChange={(e) => setSvgCode(e.target.value)}
            rows={14}
            className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle font-mono text-xs"
          />
        </div>
      }
      right={
        <div className="rounded-xl border border-jk-subtle dark:border-jk-control checkerboard-bg p-8 flex items-center justify-center min-h-[280px]">
          {svgCode.trim() ? (
            <img
              src={`data:image/svg+xml;utf8,${encodeURIComponent(svgCode)}`}
              alt={t("SVG vector preview", "SVG 矢量预览")}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-64"
            />
          ) : (
            <span className="text-sm text-jk-muted">
              {t("Paste or open an SVG file on the left.", "请在左侧粘贴或打开 SVG 文件。")}
            </span>
          )}
        </div>
      }
    />
  );
}
