import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Wand2 } from 'lucide-react';
import type { Lang } from '../data/catalog';
import { tr } from '../data/i18n';
import { downloadText } from '../utils/browserHelpers';
import {
  cleanCsvText,
  csvToJson,
  deduplicateCsv,
  getJsonErrorLocation,
  jsonToCsv,
  jsonToYaml,
  parseCsv,
  repairJsonString,
  sortJsonKeys,
} from '../utils/dataTransform';
import { decodeJwtToken, generateUuidV4, generateUuidV7 } from '../utils/securityCrypto';
import { CopyButton, ToolFrame } from './ToolFrame';

const SAMPLE_CSV = `name,department,role,salary,active
"Alice Chen",Engineering,Staff Engineer,185000,true
"Marcus Vance",Design,Product Lead,162000,true
"Priya Patel",Data,Analytics Engineer,154000,true
"Marcus Vance",Design,Product Lead,162000,true
"Jonas Lind",Security,AppSec Lead,172000,false`;

const SAMPLE_JSON = `{
  "workspace": "Jellyboo",
  "localOnly": true,
  "version": 2,
  "categories": ["Images", "PDF", "Data", "Developer"],
  "metrics": {
    "uploads": 0,
    "latencyMs": 1
  }
}`;

const SAMPLE_CSV_ZH = `姓名,部门,职位,薪资,在职
"陈爱丽",工程部,高级工程师,185000,true
"王马可",设计部,产品负责人,162000,true
"普里娅·帕特尔",数据部,数据分析工程师,154000,true
"王马可",设计部,产品负责人,162000,true
"林乔纳斯",安全部,应用安全负责人,172000,false`;

const SAMPLE_JSON_ZH = `{
  "工作台": "Jellyboo",
  "仅本地处理": true,
  "版本": 2,
  "分类": ["图像", "PDF", "数据", "开发"],
  "指标": {
    "上传次数": 0,
    "延迟毫秒": 1
  }
}`;

function JsonTreeNode({
  name,
  value,
  path,
  filter,
  lang,
  onCopyPath,
}: {
  name: string;
  value: unknown;
  path: string;
  filter: string;
  lang: Lang;
  onCopyPath: (p: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const isObj = value !== null && typeof value === 'object';
  const matchesFilter =
    !filter ||
    name.toLowerCase().includes(filter) ||
    (!isObj && String(value).toLowerCase().includes(filter));

  if (!isObj) {
    if (!matchesFilter) return null;
    return (
      <div className="flex items-center justify-between gap-2 py-1 px-2 rounded hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle/60 font-mono text-xs group">
        <div className="min-w-0 flex-1 truncate" title={`${name}: ${JSON.stringify(value)}`}>
          <span className="text-jk-brand">{name}</span>
          <span className="text-jk-muted">: </span>
          <span
            className={
              typeof value === 'string'
                ? 'text-emerald-700 dark:text-emerald-400'
                : typeof value === 'number'
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-violet-600 dark:text-violet-400'
            }
          >
            {JSON.stringify(value)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onCopyPath(path)}
          className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 text-[10px] px-1.5 py-0.5 rounded bg-jk-surface-subtle text-jk-secondary dark:text-jk-muted shrink-0"
        >
          {tr(lang, 'Copy path', '复制路径')}
        </button>
      </div>
    );
  }

  const entries = Array.isArray(value)
    ? value.map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);

  return (
    <div className="pl-3 border-l border-jk-subtle">
      <div className="flex items-center justify-between gap-2 py-1 px-1.5 rounded hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle/60 font-mono text-xs group">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          title={name}
          className="min-w-0 flex-1 truncate text-left font-semibold text-jk-secondary dark:text-jk-muted"
        >
          {open ? '▾' : '▸'} {name}{' '}
          <span className="text-jk-muted font-normal">
            {Array.isArray(value) ? `[${entries.length}]` : `{${entries.length}}`}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onCopyPath(path)}
          className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 text-[10px] px-1.5 py-0.5 rounded bg-jk-surface-subtle text-jk-secondary dark:text-jk-muted"
        >
          {tr(lang, 'Copy path', '复制路径')}
        </button>
      </div>
      {open &&
        entries.map(([k, v]) => (
          <JsonTreeNode
            key={k}
            name={k}
            value={v}
            path={Array.isArray(value) ? `${path}[${k}]` : `${path}.${k}`}
            filter={filter}
            lang={lang}
            onCopyPath={onCopyPath}
          />
        ))}
    </div>
  );
}

export function DataDevTools({
  slug,
  lang,
  initialText,
}: {
  slug: string;
  lang: Lang;
  initialText?: string;
}) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  const [input, setInput] = useState(initialText ?? '');
  const [secondary, setSecondary] = useState('');

  // JSON Formatter state
  const [indent, setIndent] = useState<'2' | '4' | 'tab' | 'min'>('2');
  const [jsonView, setJsonView] = useState<'code' | 'tree'>('code');
  const [treeFilter, setTreeFilter] = useState('');
  const [copiedPathNotice, setCopiedPathNotice] = useState<string | null>(null);
  const [jsonRepairNotice, setJsonRepairNotice] = useState<{
    message: string;
    tone: 'success' | 'warning';
  } | null>(null);

  // CSV options
  const [hasHeader, setHasHeader] = useState(true);
  const [csvSearch, setCsvSearch] = useState('');
  const [dedupeCol, setDedupeCol] = useState(-1);

  // URL / Base64
  const [codecMode, setCodecMode] = useState<'encode' | 'decode'>('encode');
  const [urlSafe, setUrlSafe] = useState(false);

  // Timestamp
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [tsInput, setTsInput] = useState(() => String(Math.floor(Date.now() / 1000)));

  // UUID
  const [uuidVersion, setUuidVersion] = useState<'v4' | 'v7'>('v4');
  const [uuidCount, setUuidCount] = useState(5);
  const [uuids, setUuids] = useState<string[]>(() => Array.from({ length: 5 }, generateUuidV4));

  // Regex
  const [regexPattern, setRegexPattern] = useState('\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Z|a-z]{2,}\\b');
  const [regexFlags, setRegexFlags] = useState('g');

  useEffect(() => {
    if (initialText) {
      setInput(initialText);
      setJsonRepairNotice(null);
    }
  }, [initialText]);

  useEffect(() => {
    if (slug !== 'timestamp') return;
    const id = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, [slug]);

  const handleSample = () => {
    setJsonRepairNotice(null);
    if (slug.startsWith('csv-')) setInput(lang === 'zh' ? SAMPLE_CSV_ZH : SAMPLE_CSV);
    else if (slug === 'json-csv') {
      setInput(JSON.stringify(csvToJson(lang === 'zh' ? SAMPLE_CSV_ZH : SAMPLE_CSV), null, 2));
    } else if (slug === 'json-formatter' || slug === 'yaml-json') setInput(lang === 'zh' ? SAMPLE_JSON_ZH : SAMPLE_JSON);
    else if (slug === 'url-codec') setInput(lang === 'zh' ? 'https://jellyboo.org/search?q=本地 PDF 工具&lang=zh' : 'https://jellyboo.org/search?q=local pdf tools&lang=en');
    else if (slug === 'base64') setInput(lang === 'zh' ? 'Jellyboo 会在浏览器中 100% 本地运行！' : 'Jellyboo runs 100% locally in your browser!');
    else if (slug === 'jwt-decoder') {
      const h = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).replace(/=/g, '');
      const p = btoa(JSON.stringify({ sub: 'usr_9042', name: 'Ada Lovelace', role: 'admin', exp: 4102444800 })).replace(/=/g, '');
      setInput(`${h}.${p}.signature_placeholder`);
    } else if (slug === 'regex-tester') {
      setInput(lang === 'zh'
        ? '联系 support@jellyboo.org 或 press@jellyboo.org，截止日期为 2026-12-31。'
        : 'Contact support@jellyboo.org or press@jellyboo.org before 2026-12-31.');
    } else if (slug === 'text-diff') {
      setInput(lang === 'zh'
        ? '第一行\n旧数值 = 42\n相同内容\n待删除内容'
        : 'line one\nold value = 42\nshared line\nremoved line');
      setSecondary(lang === 'zh'
        ? '第一行\n新数值 = 99\n相同内容\n新增内容'
        : 'line one\nnew value = 99\nshared line\nadded line');
    } else if (slug === 'timestamp') {
      setTsInput(String(Math.floor(Date.now() / 1000)));
    }
  };

  const handleReset = () => {
    setInput('');
    setSecondary('');
    setCsvSearch('');
    setTreeFilter('');
    setJsonRepairNotice(null);
  };

  const handleJsonRepair = () => {
    if (!input.trim()) {
      setJsonRepairNotice({ message: t('Paste JSON to repair.', '请先粘贴需要修复的 JSON。'), tone: 'warning' });
      return;
    }

    try {
      JSON.parse(input);
      setJsonRepairNotice({ message: t('This JSON is already valid; no repair was needed.', '当前 JSON 格式已有效，无需修复。'), tone: 'success' });
      return;
    } catch {
      // Continue with common syntax repairs.
    }

    const repaired = repairJsonString(input);
    if (repaired === input) {
      setJsonRepairNotice({
        message: t('No common repair was found. Check the syntax error for details.', '未发现可自动修复的常见语法问题，请查看右侧错误详情。'),
        tone: 'warning',
      });
      return;
    }

    setInput(repaired);
    try {
      JSON.parse(repaired);
      setJsonRepairNotice({ message: t('Common syntax issues repaired.', '已修复常见语法问题。'), tone: 'success' });
    } catch {
      setJsonRepairNotice({
        message: t('Common issues were fixed, but the JSON is still invalid. Check the remaining error.', '已修复部分常见问题，但 JSON 仍存在语法错误，请查看右侧提示。'),
        tone: 'warning',
      });
    }
  };

  // JSON Formatter computation
  const jsonParsed = useMemo(() => {
    if (slug !== 'json-formatter' && slug !== 'yaml-json' && slug !== 'json-csv') return null;
    if (!input.trim()) return { empty: true as const };
    try {
      const data = JSON.parse(input);
      const space = indent === 'min' ? 0 : indent === 'tab' ? '\t' : Number(indent);
      return { empty: false as const, valid: true as const, data, formatted: JSON.stringify(data, null, space) };
    } catch (e) {
      return { empty: false as const, valid: false as const, error: getJsonErrorLocation(e, input) };
    }
  }, [slug, input, indent]);

  if (slug === 'json-formatter') {
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('JSON Input', 'JSON 输入')}
        rightTitle={t('Formatted & Tree', '格式化与树形视图')}
        onUseSample={handleSample}
        onReset={handleReset}
        leftActions={
          <label className="inline-flex items-center px-2.5 py-1 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface text-xs font-medium cursor-pointer hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle">
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setInput(await f.text());
              }}
            />
            <span>{t('Open .json', '打开 .json')}</span>
          </label>
        }
        rightActions={
          jsonParsed && !jsonParsed.empty && jsonParsed.valid ? (
            <>
              <CopyButton text={jsonParsed.formatted} lang={lang} />
              <button
                type="button"
                onClick={() => downloadText(jsonParsed.formatted, 'formatted.json', 'application/json')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-medium hover:bg-jk-brand-hover"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('Save', '保存')}</span>
              </button>
            </>
          ) : null
        }
        left={
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t('Indentation', '缩进方式')}
                value={indent}
                onChange={(e) => setIndent(e.target.value as typeof indent)}
                className="h-8 px-2.5 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs font-medium"
              >
                <option value="2">{t('2 spaces', '2 空格')}</option>
                <option value="4">{t('4 spaces', '4 空格')}</option>
                <option value="tab">{t('Tabs', '制表符 Tab')}</option>
                <option value="min">{t('Minify', '压缩为一行')}</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  if (jsonParsed && !jsonParsed.empty && jsonParsed.valid) {
                    setInput(JSON.stringify(sortJsonKeys(jsonParsed.data), null, indent === 'min' ? 0 : 2));
                  }
                }}
                className="h-8 px-2.5 rounded-lg border border-jk-subtle dark:border-jk-control text-xs font-medium hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle"
              >
                {t('Sort keys', '按键名排序')}
              </button>
              <button
                type="button"
                onClick={() => setInput(JSON.stringify(input))}
                className="h-8 px-2.5 rounded-lg border border-jk-subtle dark:border-jk-control text-xs font-medium hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle"
              >
                {t('Escape', '转义')}
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    const v = JSON.parse(input);
                    if (typeof v === 'string') setInput(v);
                  } catch {
                    // ignore
                  }
                }}
                className="h-8 px-2.5 rounded-lg border border-jk-subtle dark:border-jk-control text-xs font-medium hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle"
              >
                {t('Unescape', '反转义')}
              </button>
              <button
                type="button"
                onClick={handleJsonRepair}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-jk-control bg-jk-surface-subtle text-jk-secondary text-xs font-medium hover:border-jk-brand hover:bg-jk-brand-subtle"
              >
                <Wand2 className="w-3.5 h-3.5 text-jk-brand" />
                <span>{t('Auto-repair', '一键修复')}</span>
              </button>
            </div>
            <textarea
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setJsonRepairNotice(null);
              }}
              placeholder={t('Paste or drop JSON here — formats and validates locally...', '在此粘贴或拖入 JSON — 在本地实时格式化与校验...')}
              rows={16}
              className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle font-mono text-xs leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-jk-focus/70"
            />
            {jsonRepairNotice && (
              <p role="status" className={`text-xs ${jsonRepairNotice.tone === 'success' ? 'text-jk-success' : 'text-jk-warning'}`}>
                {jsonRepairNotice.message}
              </p>
            )}
          </div>
        }
        right={
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-0.5 rounded-lg bg-jk-surface-subtle">
                <button
                  type="button"
                  onClick={() => setJsonView('code')}
                  className={`px-3 py-1 rounded-md text-xs font-medium ${
                    jsonView === 'code' ? 'bg-jk-surface shadow-xs' : 'text-jk-muted'
                  }`}
                >
                  {t('Code', '代码')}
                </button>
                <button
                  type="button"
                  onClick={() => setJsonView('tree')}
                  className={`px-3 py-1 rounded-md text-xs font-medium ${
                    jsonView === 'tree' ? 'bg-jk-surface shadow-xs' : 'text-jk-muted'
                  }`}
                >
                  {t('Tree', '树形')}
                </button>
              </div>
              {jsonView === 'tree' && (
                <input
                  type="text"
                  value={treeFilter}
                  onChange={(e) => setTreeFilter(e.target.value)}
                  placeholder={t('Filter keys/values...', '筛选键名或值...')}
                  className="flex-1 min-w-[140px] h-8 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
                />
              )}
              {copiedPathNotice && (
                <span className="text-xs font-mono text-jk-success">
                  {t('Copied', '已复制')} {copiedPathNotice}
                </span>
              )}
            </div>

            {!jsonParsed || jsonParsed.empty ? (
              <div className="rounded-xl border border-dashed border-jk-subtle dark:border-jk-control p-10 text-center text-sm text-jk-muted">
                {t(
                  'Paste JSON on the left (or click "Use sample") for live validation, Tree explorer, JSONPath copy, and Auto-repair.',
                  '在左侧粘贴 JSON（或点击“加载示例”）即可实时校验、树形浏览、复制路径或自动修复。'
                )}
              </div>
            ) : !jsonParsed.valid ? (
              <div className="rounded-xl border border-jk-danger bg-jk-danger-subtle p-4 space-y-2">
                <p className="text-xs font-semibold text-jk-danger">
                  {t('Syntax Error', '语法错误')}{' '}
                  {jsonParsed.error.line
                    ? lang === 'zh'
                      ? `(第 ${jsonParsed.error.line} 行，第 ${jsonParsed.error.column} 列)`
                      : `(Line ${jsonParsed.error.line}, Col ${jsonParsed.error.column})`
                    : ''}
                </p>
                <p className="font-mono text-xs text-jk-danger">{jsonParsed.error.message}</p>
                <button
                  type="button"
                  onClick={handleJsonRepair}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-jk-danger text-jk-on-danger text-xs font-semibold hover:bg-jk-danger-hover"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{t('Try Auto-repair', '尝试自动修复')}</span>
                </button>
              </div>
            ) : jsonView === 'code' ? (
              <pre className="p-4 rounded-xl border border-jk-subtle bg-jk-surface-subtle font-mono text-xs overflow-auto max-h-[420px] leading-relaxed">
                {jsonParsed.formatted}
              </pre>
            ) : (
              <div className="p-3 rounded-xl border border-jk-subtle bg-jk-surface-subtle overflow-auto max-h-[420px]">
                <JsonTreeNode
                  name="$"
                  value={jsonParsed.data}
                  path="$"
                  filter={treeFilter.trim().toLowerCase()}
                  lang={lang}
                  onCopyPath={(p) => {
                    navigator.clipboard?.writeText(p).catch(() => {});
                    setCopiedPathNotice(p);
                    setTimeout(() => setCopiedPathNotice(null), 1500);
                  }}
                />
              </div>
            )}
          </div>
        }
      />
    );
  }

  if (slug === 'csv-json' || slug === 'csv-cleaner' || slug === 'csv-duplicates' || slug === 'csv-preview') {
    const parsedRows = parseCsv(input);
    const headers = parsedRows[0] ?? [];

    let outStr = '';
    let statsNote = '';
    if (input.trim()) {
      if (slug === 'csv-json') {
        outStr = JSON.stringify(csvToJson(input, { hasHeader }), null, 2);
      } else if (slug === 'csv-cleaner') {
        const res = cleanCsvText(input);
        outStr = res.csv;
        statsNote = lang === 'zh' ? `${res.beforeRows} 行 → ${res.afterRows} 行` : `${res.beforeRows} rows → ${res.afterRows} rows`;
      } else if (slug === 'csv-duplicates') {
        const res = deduplicateCsv(input, { hasHeader, keyColumnIndex: dedupeCol });
        outStr = res.csv;
        statsNote =
          lang === 'zh'
            ? `已移除 ${res.removedCount} 条重复 · 保留 ${res.keptCount} 条`
            : `Removed ${res.removedCount} duplicate(s) · Kept ${res.keptCount}`;
      }
    }

    const filteredRows =
      slug === 'csv-preview' && parsedRows.length > 0
        ? [
            parsedRows[0],
            ...parsedRows
              .slice(1)
              .filter((r) => !csvSearch || r.some((c) => c.toLowerCase().includes(csvSearch.toLowerCase()))),
          ]
        : [];

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('CSV Input', 'CSV 输入')}
        rightTitle={slug === 'csv-preview' ? t('Table View', '表格视图') : t('Converted Output', '转换结果')}
        onUseSample={handleSample}
        onReset={handleReset}
        rightActions={
          (outStr || slug === 'csv-preview') && (
            <>
              {outStr && <CopyButton text={outStr} lang={lang} />}
              {outStr && (
                <button
                  type="button"
                  onClick={() =>
                    downloadText(
                      outStr,
                      slug === 'csv-json' ? 'data.json' : 'cleaned.csv',
                      slug === 'csv-json' ? 'application/json' : 'text/csv'
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('Save', '保存')}</span>
                </button>
              )}
            </>
          )
        }
        left={
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center px-2.5 py-1 rounded-lg border border-jk-subtle dark:border-jk-control text-xs font-medium cursor-pointer hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle">
                <input
                  type="file"
                  accept=".csv,.tsv,text/csv"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setInput(await f.text());
                  }}
                />
                <span>{t('Open .csv', '打开 .csv')}</span>
              </label>
              {(slug === 'csv-json' || slug === 'csv-duplicates') && (
                <label className="inline-flex items-center gap-1.5 text-xs text-jk-secondary dark:text-jk-muted">
                  <input
                    type="checkbox"
                    checked={hasHeader}
                    onChange={(e) => setHasHeader(e.target.checked)}
                    className="rounded accent-jk-brand"
                  />
                  <span>{t('First row is header', '首行为表头')}</span>
                </label>
              )}
              {slug === 'csv-duplicates' && headers.length > 0 && (
                <select
                  value={dedupeCol}
                  onChange={(e) => setDedupeCol(Number(e.target.value))}
                  className="h-8 px-2 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
                >
                  <option value={-1}>{t('Match entire row', '按整行匹配')}</option>
                  {headers.map((h, idx) => (
                    <option key={idx} value={idx}>
                      {t('Key:', '主键列:')} {h || (lang === 'zh' ? `第 ${idx + 1} 列` : `Col ${idx + 1}`)}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('Paste CSV or TSV text here...', '在此粘贴 CSV 或 TSV 文本...')}
              rows={15}
              className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle font-mono text-xs leading-relaxed"
            />
          </div>
        }
        right={
          !input.trim() ? (
            <div className="rounded-xl border border-dashed border-jk-subtle dark:border-jk-control p-10 text-center text-sm text-jk-muted">
              {t('Paste CSV data or click "Use sample" to inspect and convert locally.', '粘贴 CSV 数据或点击“加载示例”即可在本地查看与转换。')}
            </div>
          ) : slug === 'csv-preview' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={csvSearch}
                  onChange={(e) => setCsvSearch(e.target.value)}
                  placeholder={t('Filter rows...', '筛选行内容...')}
                  className="h-8 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs flex-1"
                />
                <span className="text-xs font-mono tabular-nums text-jk-muted">
                  {Math.max(0, filteredRows.length - 1)} {t('rows', '行')}
                </span>
              </div>
              <div className="overflow-auto max-h-[380px] rounded-xl border border-jk-subtle">
                <table className="w-full table-fixed text-left text-xs">
                  <thead className="bg-jk-surface-subtle dark:bg-jk-surface-subtle/80 border-b border-jk-subtle dark:border-jk-control">
                    <tr>
                      {filteredRows[0]?.map((h, i) => (
                        <th
                          key={i}
                          title={h}
                          className="truncate px-3 py-2 font-semibold text-jk-secondary dark:text-jk-muted"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-jk-subtle">
                    {filteredRows.slice(1).map((row, ri) => (
                      <tr key={ri} className="hover:bg-jk-surface-subtle dark:hover:bg-jk-surface-subtle/40">
                        {row.map((cell, ci) => (
                          <td
                            key={ci}
                            title={cell}
                            className="truncate px-3 py-2 text-jk-secondary dark:text-jk-muted"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {statsNote && <p className="text-xs font-mono text-jk-success">{statsNote}</p>}
              <pre className="p-4 rounded-xl border border-jk-subtle bg-jk-surface-subtle font-mono text-xs overflow-auto max-h-[420px]">
                {outStr}
              </pre>
            </div>
          )
        }
      />
    );
  }

  if (slug === 'json-csv' || slug === 'yaml-json') {
    let output = '';
    let errMsg = '';
    if (input.trim()) {
      try {
        const parsed = JSON.parse(input);
        output = slug === 'json-csv' ? jsonToCsv(parsed).csv : jsonToYaml(parsed);
      } catch (e) {
        errMsg = lang === 'zh'
          ? t('Invalid JSON', '无效的 JSON')
          : e instanceof Error ? e.message : t('Invalid JSON', '无效的 JSON');
      }
    }
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('JSON Input', 'JSON 输入')}
        rightTitle={slug === 'json-csv' ? t('CSV Output', 'CSV 输出') : t('YAML Output', 'YAML 输出')}
        onUseSample={handleSample}
        onReset={handleReset}
        rightActions={
          output && (
            <>
              <CopyButton text={output} lang={lang} />
              <button
                type="button"
                onClick={() => downloadText(output, slug === 'json-csv' ? 'export.csv' : 'config.yaml')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('Save', '保存')}</span>
              </button>
            </>
          )
        }
        left={
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('Paste JSON array or object...', '粘贴 JSON 数组或对象...')}
            rows={16}
            className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle font-mono text-xs"
          />
        }
        right={
          errMsg ? (
            <p className="text-xs font-mono text-jk-danger bg-jk-danger-subtle p-3 rounded-xl">{errMsg}</p>
          ) : output ? (
            <pre className="p-4 rounded-xl border border-jk-subtle bg-jk-surface-subtle font-mono text-xs overflow-auto max-h-[420px]">
              {output}
            </pre>
          ) : (
            <div className="rounded-xl border border-dashed border-jk-subtle dark:border-jk-control p-10 text-center text-sm text-jk-muted">
              {t('Paste valid JSON on the left to convert locally.', '在左侧粘贴有效 JSON 即可本地转换。')}
            </div>
          )
        }
      />
    );
  }

  if (slug === 'url-codec' || slug === 'base64') {
    let result = '';
    let err = '';
    if (input) {
      try {
        if (slug === 'url-codec') {
          result = codecMode === 'encode' ? encodeURIComponent(input) : decodeURIComponent(input);
        } else {
          if (codecMode === 'encode') {
            const bytes = new TextEncoder().encode(input);
            let bin = '';
            bytes.forEach((b) => (bin += String.fromCharCode(b)));
            const b64 = btoa(bin);
            result = urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
          } else {
            const norm = input.trim().replace(/-/g, '+').replace(/_/g, '/');
            const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
            const bin = atob(norm + pad);
            const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
            result = new TextDecoder().decode(bytes);
          }
        }
      } catch (e) {
        err = lang === 'zh'
          ? t('Conversion failed', '转换失败')
          : e instanceof Error ? e.message : t('Conversion failed', '转换失败');
      }
    }

    let queryEntries: Array<[string, string]> = [];
    if (slug === 'url-codec') {
      try {
        const u = new URL(input.trim());
        queryEntries = Array.from(u.searchParams.entries());
      } catch {
        // not a full URL
      }
    }

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Input', '输入')}
        rightTitle={t('Result', '结果')}
        onUseSample={handleSample}
        onReset={handleReset}
        rightActions={result && <CopyButton text={result} lang={lang} />}
        left={
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex p-0.5 rounded-lg bg-jk-surface-subtle">
                {(['encode', 'decode'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCodecMode(m)}
                    className={`px-3 py-1 rounded-md text-xs font-medium ${
                      codecMode === m ? 'bg-jk-surface shadow-xs' : 'text-jk-muted'
                    }`}
                  >
                    {m === 'encode' ? t('Encode', '编码') : t('Decode', '解码')}
                  </button>
                ))}
              </div>
              {slug === 'base64' && (
                <label className="inline-flex items-center gap-1.5 text-xs text-jk-secondary dark:text-jk-muted">
                  <input
                    type="checkbox"
                    checked={urlSafe}
                    onChange={(e) => setUrlSafe(e.target.checked)}
                    className="rounded accent-jk-brand"
                  />
                  <span>{t('URL-safe (base64url)', 'URL 安全 (base64url)')}</span>
                </label>
              )}
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={10}
              placeholder={t('Enter text...', '请输入文本...')}
              className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle font-mono text-xs"
            />
          </div>
        }
        right={
          <div className="space-y-4">
            {err ? (
              <p className="text-xs font-mono text-jk-danger bg-jk-danger-subtle p-3 rounded-xl">{err}</p>
            ) : (
              <pre className="p-4 rounded-xl border border-jk-subtle bg-jk-surface-subtle font-mono text-xs whitespace-pre-wrap break-all min-h-[120px]">
                {result || t('Output appears here...', '输出将显示在这里...')}
              </pre>
            )}
            {queryEntries.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-jk-secondary dark:text-jk-muted">
                  {t('Parsed Query Parameters', '解析后的查询参数')}
                </h3>
                <div className="border border-jk-subtle rounded-xl divide-y divide-jk-subtle text-xs font-mono">
                  {queryEntries.map(([k, v], i) => (
                    <div key={`${k}-${i}`} className="flex justify-between gap-4 px-3 py-2">
                      <span className="font-semibold text-jk-brand">{k}</span>
                      <span className="text-jk-secondary dark:text-jk-muted break-all">{v}</span>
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

  if (slug === 'timestamp') {
    const parsedDate = (() => {
      const trimmed = tsInput.trim();
      if (!trimmed) return null;
      if (/^-?\d+$/.test(trimmed)) {
        const num = Number(trimmed);
        const ms = trimmed.length > 12 ? num : num * 1000;
        const d = new Date(ms);
        return Number.isNaN(d.getTime()) ? null : d;
      }
      const d = new Date(trimmed);
      return Number.isNaN(d.getTime()) ? null : d;
    })();

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Epoch or Date Input', '时间戳或日期输入')}
        rightTitle={t('Converted Formats', '转换结果')}
        onUseSample={handleSample}
        onReset={() => setTsInput('')}
        left={
          <div className="space-y-4">
            <div className="rounded-xl border border-jk-subtle bg-jk-surface-subtle p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-jk-muted">{t('Current Unix Timestamp (s)', '当前 Unix 时间戳 (秒)')}</p>
                <p className="font-mono text-2xl font-bold tabular-nums text-jk-primary mt-0.5">
                  {nowSec}
                </p>
              </div>
              <div className="flex gap-2">
                <CopyButton text={String(nowSec)} lang={lang} />
                <button
                  type="button"
                  onClick={() => setTsInput(String(nowSec))}
                  className="px-2.5 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-medium"
                >
                  {t('Use now', '填入当前')}
                </button>
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">
                {t('Enter Unix seconds, milliseconds, or ISO date string', '输入 Unix 秒、毫秒时间戳或 ISO 日期字符串')}
              </span>
              <input
                type="text"
                value={tsInput}
                onChange={(e) => setTsInput(e.target.value)}
                placeholder={t('e.g. 1765248000 or 2026-12-09T10:00:00Z', '例如 1765248000 或 2026-12-09T10:00:00Z')}
                className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm"
              />
            </label>
          </div>
        }
        right={
          parsedDate ? (
            <div className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl">
              {[
                { label: t('Unix (seconds)', 'Unix (秒)'), val: String(Math.floor(parsedDate.getTime() / 1000)) },
                { label: t('Unix (milliseconds)', 'Unix (毫秒)'), val: String(parsedDate.getTime()) },
                { label: 'ISO 8601 (UTC)', val: parsedDate.toISOString() },
                { label: t('UTC String', 'UTC 字符串'), val: parsedDate.toUTCString() },
                { label: t('Local String', '本地时间'), val: parsedDate.toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US') },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                  <div>
                    <p className="text-jk-muted">{row.label}</p>
                    <p className="font-mono font-semibold text-jk-primary mt-0.5">{row.val}</p>
                  </div>
                  <CopyButton text={row.val} lang={lang} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-jk-muted">
              {t('Enter a valid Unix timestamp or date string on the left.', '请在左侧输入有效的 Unix 时间戳或日期字符串。')}
            </p>
          )
        }
      />
    );
  }

  if (slug === 'uuid-generator') {
    const regen = (v = uuidVersion, count = uuidCount) => {
      const gen = v === 'v4' ? generateUuidV4 : generateUuidV7;
      setUuids(Array.from({ length: count }, gen));
    };
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Options', '生成选项')}
        rightTitle={t('Generated UUIDs', '生成的 UUID')}
        rightActions={<CopyButton text={uuids.join('\n')} label={t('Copy all', '全部复制')} lang={lang} />}
        left={
          <div className="space-y-4">
            <div className="flex gap-2">
              {(['v4', 'v7'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setUuidVersion(v);
                    regen(v, uuidCount);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                    uuidVersion === v
                      ? 'border-jk-brand bg-jk-brand-subtle text-jk-brand'
                      : 'border-jk-subtle dark:border-jk-control'
                  }`}
                >
                  UUID {v} {v === 'v7' ? t('(Time-ordered)', '（时间有序）') : t('(Random)', '（随机）')}
                </button>
              ))}
            </div>
            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-jk-secondary dark:text-jk-muted">
                <span>{t('Count', '数量')}</span>
                <span className="font-mono">{uuidCount}</span>
              </div>
              <input
                type="range"
                min={1}
                max={50}
                value={uuidCount}
                onChange={(e) => {
                  const c = Number(e.target.value);
                  setUuidCount(c);
                  regen(uuidVersion, c);
                }}
                className="w-full accent-jk-brand"
              />
            </label>
            <button
              type="button"
              onClick={() => regen()}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-jk-brand text-jk-on-brand text-sm font-semibold hover:bg-jk-brand-hover"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t('Generate', '重新生成')}</span>
            </button>
          </div>
        }
        right={
          <div className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl max-h-[380px] overflow-auto">
            {uuids.map((u, idx) => (
              <div key={`${u}-${idx}`} className="flex items-center justify-between px-4 py-2.5 font-mono text-xs">
                <span>{u}</span>
                <CopyButton text={u} lang={lang} />
              </div>
            ))}
          </div>
        }
      />
    );
  }

  if (slug === 'jwt-decoder') {
    let decoded: ReturnType<typeof decodeJwtToken> | null = null;
    let jwtErr = '';
    if (input.trim()) {
      try {
        decoded = decodeJwtToken(input);
      } catch (e) {
        jwtErr = lang === 'zh'
          ? t('Invalid JWT', '无效的 JWT')
          : e instanceof Error ? e.message : t('Invalid JWT', '无效的 JWT');
      }
    }
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Encoded JWT Token', 'JWT 令牌输入')}
        rightTitle={t('Decoded Claims', '解析结果')}
        onUseSample={handleSample}
        onReset={handleReset}
        left={
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={10}
            placeholder={t('Paste eyJhbGciOi... token here (decoded locally, never transmitted)', '粘贴 eyJhbGciOi... 令牌（仅在本地解析，绝不上传）')}
            className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle font-mono text-xs break-all"
          />
        }
        right={
          jwtErr ? (
            <p className="text-xs font-mono text-jk-danger bg-jk-danger-subtle p-3 rounded-xl">{jwtErr}</p>
          ) : decoded ? (
            <div className="space-y-4">
              {decoded.expiresAt && (
                <div
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium ${
                    decoded.isExpired
                      ? 'bg-jk-danger-subtle text-jk-danger'
                      : 'bg-jk-success-subtle text-jk-success'
                  }`}
                >
                  {decoded.isExpired ? t('Expired', '已过期') : t('Valid timestamp', '未过期')} · exp: {decoded.expiresAt}
                </div>
              )}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-jk-muted">{t('Header', '头部 (Header)')}</span>
                  <CopyButton text={JSON.stringify(decoded.header, null, 2)} lang={lang} />
                </div>
                <pre className="p-3 rounded-xl bg-jk-surface-subtle border border-jk-subtle font-mono text-xs overflow-auto">
                  {JSON.stringify(decoded.header, null, 2)}
                </pre>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-jk-muted">{t('Payload', '载荷 (Payload)')}</span>
                  <CopyButton text={JSON.stringify(decoded.payload, null, 2)} lang={lang} />
                </div>
                <pre className="p-3 rounded-xl bg-jk-surface-subtle border border-jk-subtle font-mono text-xs overflow-auto">
                  {JSON.stringify(decoded.payload, null, 2)}
                </pre>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-jk-subtle dark:border-jk-control p-10 text-center text-sm text-jk-muted">
              {t('Paste a JWT token on the left (or click "Use sample") to inspect header and claims locally.', '在左侧粘贴 JWT 令牌（或点击“加载示例”）即可在本地解析头部与声明信息。')}
            </div>
          )
        }
      />
    );
  }

  if (slug === 'regex-tester') {
    const matches = useMemo(() => {
      if (!regexPattern || !input) return { list: [] as Array<{ text: string; index: number }>, error: null as string | null };
      try {
        const flags = regexFlags.includes('g') ? regexFlags : `${regexFlags}g`;
        const re = new RegExp(regexPattern, flags);
        const list: Array<{ text: string; index: number }> = [];
        let m: RegExpExecArray | null;
        while ((m = re.exec(input)) !== null) {
          list.push({ text: m[0], index: m.index });
          if (m[0] === '') re.lastIndex++;
          if (list.length > 200) break;
        }
        return { list, error: null };
      } catch (e) {
            return {
              list: [],
              error: lang === 'zh'
                ? t('Invalid regex', '正则表达式无效')
                : e instanceof Error ? e.message : t('Invalid regex', '正则表达式无效'),
            };
      }
    }, [regexPattern, regexFlags, input, lang]);

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Pattern & Test String', '正则表达式与测试文本')}
        rightTitle={t('Matches', '匹配结果')}
        onUseSample={handleSample}
        onReset={handleReset}
        left={
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={regexPattern}
                onChange={(e) => setRegexPattern(e.target.value)}
                placeholder={t('Regex pattern', '正则表达式')}
                className="flex-1 h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
              />
              <input
                type="text"
                value={regexFlags}
                onChange={(e) => setRegexFlags(e.target.value)}
                placeholder={t('Flags (gim)', '修饰符 (gim)')}
                className="w-20 h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
              />
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={11}
              placeholder={t('Paste test string here...', '在此粘贴测试文本...')}
              className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle font-mono text-xs"
            />
          </div>
        }
        right={
          matches.error ? (
            <p className="text-xs font-mono text-jk-danger bg-jk-danger-subtle p-3 rounded-xl">{matches.error}</p>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-mono font-semibold text-jk-brand">
                {lang === 'zh' ? `共 ${matches.list.length} 处匹配` : `${matches.list.length} match(es)`}
              </p>
              <div className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl max-h-[340px] overflow-auto">
                {matches.list.length === 0 ? (
                  <p className="p-4 text-xs text-jk-muted">{t('No matches found.', '未找到匹配项。')}</p>
                ) : (
                  matches.list.map((m, idx) => (
                    <div key={idx} className="flex items-center justify-between px-3 py-2 font-mono text-xs">
                      <span className="font-semibold text-jk-primary">{m.text}</span>
                      <span className="text-jk-muted">{lang === 'zh' ? `位置 ${m.index}` : `index ${m.index}`}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )
        }
      />
    );
  }

  // text-diff
  const leftLines = input.split(/\r?\n/);
  const rightLines = secondary.split(/\r?\n/);
  const maxLen = Math.max(leftLines.length, rightLines.length);
  const diffRows = Array.from({ length: maxLen }, (_, i) => {
    const a = leftLines[i];
    const b = rightLines[i];
    if (a === b) return { type: 'same' as const, line: i + 1, a, b };
    return { type: 'changed' as const, line: i + 1, a, b };
  });

  return (
    <ToolFrame
      lang={lang}
      leftTitle={t('Original vs Modified', '原始文本 vs 修改后文本')}
      rightTitle={t('Line Diff', '逐行对比')}
      onUseSample={handleSample}
      onReset={handleReset}
      left={
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={12}
            placeholder={t('Original text...', '原始文本...')}
            className="w-full p-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle font-mono text-xs"
          />
          <textarea
            value={secondary}
            onChange={(e) => setSecondary(e.target.value)}
            rows={12}
            placeholder={t('Modified text...', '修改后文本...')}
            className="w-full p-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle font-mono text-xs"
          />
        </div>
      }
      right={
        <div className="border border-jk-subtle rounded-xl overflow-auto max-h-[380px] font-mono text-xs divide-y divide-jk-subtle">
          {diffRows.map((r) =>
            r.type === 'same' ? (
              <div key={r.line} className="px-3 py-1.5 text-jk-secondary dark:text-jk-muted flex gap-3">
                <span className="w-6 text-jk-muted tabular-nums shrink-0">{r.line}</span>
                <span className="whitespace-pre-wrap">{r.a ?? ''}</span>
              </div>
            ) : (
              <div key={r.line} className="divide-y divide-jk-subtle dark:divide-jk-subtle/50">
                {r.a !== undefined && (
                  <div className="px-3 py-1.5 bg-jk-danger-subtle text-jk-danger flex gap-3">
                    <span className="w-6 tabular-nums shrink-0">- {r.line}</span>
                    <span className="whitespace-pre-wrap">{r.a}</span>
                  </div>
                )}
                {r.b !== undefined && (
                  <div className="px-3 py-1.5 bg-jk-success-subtle text-jk-success flex gap-3">
                    <span className="w-6 tabular-nums shrink-0">+ {r.line}</span>
                    <span className="whitespace-pre-wrap">{r.b}</span>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      }
    />
  );
}
