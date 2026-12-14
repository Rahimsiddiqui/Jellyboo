import { useEffect, useState } from 'react';
import { Plus, Printer, Trash2 } from 'lucide-react';
import type { Lang } from '../data/catalog';
import { tr } from '../data/i18n';
import { calculateDiscount, calculateMargin } from '../utils/calcMath';
import { matchJobKeywords } from '../utils/textTransform';
import { CopyButton, ToolFrame } from './ToolFrame';

interface LineItem {
  description: string;
  qty: number;
  unitPrice: number;
}

type DocumentNumericField = 'quantity' | 'unitPrice' | 'taxRate';

interface DocumentNumericError {
  field: DocumentNumericField;
  itemIndex?: number;
  message: string;
}

const MAX_LINE_ITEM_QUANTITY = 1_000;
const MAX_DOCUMENT_LINE_ITEMS = 100;
const MAX_UNIT_PRICE = 1_000_000;
const MAX_TAX_RATE = 100;
const SUPPORTED_CURRENCY_CODES = new Set(
  typeof Intl.supportedValuesOf === 'function'
    ? Intl.supportedValuesOf('currency')
    : ['AUD', 'CAD', 'CHF', 'CNY', 'EUR', 'GBP', 'HKD', 'INR', 'JPY', 'NZD', 'SGD', 'USD']
);

function normalizeCurrencyInput(value: string): string | null {
  const trimmed = value.trim();
  if (/^\p{Sc}$/u.test(trimmed)) return trimmed;
  const code = trimmed.toUpperCase();
  return /^[A-Z]{3}$/.test(code) && SUPPORTED_CURRENCY_CODES.has(code) ? code : null;
}

function isCurrencyCodePrefix(value: string): boolean {
  return /^[A-Za-z]{1,2}$/.test(value.trim());
}

export function BusinessCareerSocialTools({ slug, lang }: { slug: string; lang: Lang }) {
  const t = (en: string, zh: string) => tr(lang, en, zh);
  // Career: Resume & Cover Letter
  const [resumeData, setResumeData] = useState({
    name: lang === 'zh' ? '张艾琳' : 'Elena Rostova',
    title: lang === 'zh' ? '高级前端工程师' : 'Senior Frontend Engineer',
    contact: lang === 'zh'
      ? 'elena@example.com · 上海 · github.com/erostova'
      : 'elena@example.com · San Francisco, CA · github.com/erostova',
    summary: lang === 'zh'
      ? '以产品为导向的前端工程师，拥有 7 年以上使用 TypeScript 与 React 构建高性能、无障碍浏览器应用的经验。'
      : 'Product-focused frontend engineer with 7+ years building fast, accessible browser applications in TypeScript and React.',
    experience: lang === 'zh'
      ? '北星实验室 · 首席界面工程师（2023 至今）\n• 构建本地优先的 WebAssembly 与 Canvas 文档工具，月活用户超过 12 万。\n• 将打包体积减少 38%，并达到 Lighthouse 无障碍评分满分。\n\n信标工作室 · 前端工程师（2020–2023）\n• 设计并落地统一设计令牌与符合 WCAG AA 标准的组件库。'
      : 'Staff UI Engineer, Northstar Labs (2023–Present)\n• Built local-first WebAssembly & Canvas document tools serving 120k monthly users.\n• Reduced bundle size by 38% and achieved 100/100 Lighthouse accessibility.\n\nFrontend Engineer, Beacon Studio (2020–2023)\n• Architected design system tokens and WCAG AA component library.',
    skills: lang === 'zh'
      ? 'TypeScript、React、Tailwind CSS、Web Audio、Canvas API、无障碍访问、Node.js'
      : 'TypeScript, React, Tailwind CSS, Web Audio, Canvas API, Accessibility, Node.js',
  });

  const [coverData, setCoverData] = useState({
    sender: lang === 'zh' ? '张艾琳 · elena@example.com' : 'Elena Rostova · elena@example.com',
    recipient: lang === 'zh' ? '北星实验室招聘团队' : 'Hiring Team, Northstar Labs',
    date: lang === 'zh' ? '2026 年 12 月 9 日' : 'December 9, 2026',
    subject: lang === 'zh' ? '高级前端工程师岗位申请' : 'Application for Senior Frontend Engineer',
    body: lang === 'zh'
      ? '尊敬的招聘团队：\n\n我有意申请贵公司的高级前端工程师岗位。过去七年，我一直使用 TypeScript、React 与原生 Web API 开发快速且坚持隐私优先的浏览器软件。\n\n在北星实验室，我负责设计完全在标签页内运行、零服务器上传的 PDF 与媒体工具架构。我希望能把对性能与用户体验的专注带入贵团队。\n\n此致\n敬礼\n张艾琳'
      : 'Dear Hiring Team,\n\nI am writing to express my interest in the Senior Frontend Engineer role. Over the past seven years, I have focused on crafting fast, privacy-first browser software using TypeScript, React, and native Web APIs.\n\nAt Northstar Labs, I led the architecture of client-side PDF and media utilities that run entirely in-tab with zero server uploads. I would welcome the chance to bring this focus on performance and user craft to your team.\n\nSincerely,\nElena Rostova',
  });

  const [kwResume, setKwResume] = useState(
    lang === 'zh'
      ? '高级 TypeScript 与 React 工程师，熟悉 CSS、Tailwind、无障碍访问、REST API 和 Git。'
      : 'Senior TypeScript React engineer with experience in CSS, Tailwind, Accessibility, REST APIs, and Git.'
  );
  const [kwJob, setKwJob] = useState(
    lang === 'zh'
      ? '招聘高级前端工程师，要求熟悉 TypeScript、React、Tailwind、GraphQL、Docker 与无障碍访问。'
      : 'Seeking a Senior Frontend Engineer fluent in TypeScript, React, Tailwind, GraphQL, Docker, and Accessibility.'
  );

  // Business: Discount & Margin
  const [listPrice, setListPrice] = useState(240);
  const [discountPct, setDiscountPct] = useState(25);
  const [taxPct, setTaxPct] = useState(8);
  const [costPrice, setCostPrice] = useState(65);
  const [salePrice, setSalePrice] = useState(110);

  // Business: Quote / Invoice / Receipt
  const [docMeta, setDocMeta] = useState({
    docNumber: slug === 'invoice-generator' ? 'INV-2026-041' : slug === 'receipt-generator' ? 'RCPT-8812' : 'QT-2026-109',
    from: 'Studio Meridian LLC\n420 Market St, Suite 300',
    to: 'Acme Operations Inc.\nAttn: Finance Team',
    date: '2026-12-09',
    dueDate: '2026-12-23',
    currency: '$',
    taxRate: 8,
    notes: 'Thank you for your business. Payment due within 14 days.',
  });
  const [currencyDraft, setCurrencyDraft] = useState(docMeta.currency);
  const [items, setItems] = useState<LineItem[]>([
    { description: 'UI Architecture & System Audit', qty: 1, unitPrice: 1800 },
    { description: 'Interactive Prototype Sprint', qty: 2, unitPrice: 950 },
  ]);
  const [currencyError, setCurrencyError] = useState('');
  const [documentNumericError, setDocumentNumericError] = useState<DocumentNumericError | null>(null);

  useEffect(() => {
    setCurrencyDraft(docMeta.currency);
    setCurrencyError('');
    setDocumentNumericError(null);
  }, [slug]);

  const updateDocumentNumber = (
    raw: string,
    field: DocumentNumericField,
    min: number,
    max: number,
    onValid: (value: number) => void,
    itemIndex?: number
  ) => {
    const value = raw.trim() ? Number(raw) : Number.NaN;
    const isWholeQuantity = field !== 'quantity' || Number.isInteger(value);
    if (!Number.isFinite(value) || value < min || value > max || !isWholeQuantity) {
      const label =
        field === 'unitPrice'
          ? t('Unit price', '单价')
          : field === 'taxRate'
            ? t('Tax rate', '税率')
            : t('Quantity', '数量');
      setDocumentNumericError({
        field,
        itemIndex,
        message:
          field === 'quantity'
            ? lang === 'zh'
              ? `${label}必须为 ${min.toLocaleString()} 到 ${max.toLocaleString()} 之间的整数。`
              : `${label} must be a whole number between ${min.toLocaleString()} and ${max.toLocaleString()}.`
            : lang === 'zh'
              ? `${label}必须在 ${min.toLocaleString()} 到 ${max.toLocaleString()} 之间。`
              : `${label} must be between ${min.toLocaleString()} and ${max.toLocaleString()}.`,
      });
      return;
    }

    setDocumentNumericError(null);
    onValid(value);
  };

  // Social tools
  const [socialText, setSocialText] = useState(
    lang === 'zh'
      ? 'Jellyboo 已上线：55 多款浏览器工具，100% 本地运行，零上传。#网页开发 #隐私 #TypeScript'
      : 'Shipping Jellyboo: 55+ browser tools that run 100% locally with zero uploads. #webdev #privacy #typescript'
  );
  const [hashtagInput, setHashtagInput] = useState(lang === 'zh'
    ? '网页开发, 隐私保护, TypeScript, 浏览器工具, 设计'
    : 'webdev, Privacy, TypeScript, webdev, browserTools, #design');
  const [shareUrl, setShareUrl] = useState('https://jellyboo.org');
  const [shareTitle, setShareTitle] = useState(lang === 'zh'
    ? '零上传、完全本地运行的浏览器效率工具'
    : 'Free local browser utilities with zero uploads');
  const [utmSource, setUtmSource] = useState('');

  // Career: Résumé Layout
  if (slug === 'resume') {
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Résumé Details', '简历信息')}
        rightTitle={t('Print-Ready Preview', '可打印预览')}
        rightActions={
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold hover:bg-jk-brand-hover"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('Print / Save PDF', '打印 / 存为 PDF')}</span>
          </button>
        }
        left={
          <div className="space-y-3">
            {(
              [
                [t('Full name', '姓名'), 'name'],
                [t('Headline / Role', '头衔 / 目标岗位'), 'title'],
                [t('Contact line', '联系方式'), 'contact'],
                [t('Skills', '技能清单'), 'skills'],
              ] as const
            ).map(([label, key]) => (
              <label key={key} className="block space-y-1">
                <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{label}</span>
                <input
                  type="text"
                  value={resumeData[key]}
                  onChange={(e) => setResumeData((d) => ({ ...d, [key]: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
                />
              </label>
            ))}
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Summary', '个人简介')}</span>
              <textarea
                rows={3}
                value={resumeData.summary}
                onChange={(e) => setResumeData((d) => ({ ...d, summary: e.target.value }))}
                className="w-full p-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Experience', '工作经历')}</span>
              <textarea
                rows={6}
                value={resumeData.experience}
                onChange={(e) => setResumeData((d) => ({ ...d, experience: e.target.value }))}
                className="w-full p-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
              />
            </label>
          </div>
        }
        right={
          <div className="print-only-surface rounded-xl border border-slate-200 bg-white text-slate-900 p-8 space-y-5">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="text-2xl font-bold tracking-tight">{resumeData.name}</h2>
              <p className="text-sm font-medium text-slate-700">{resumeData.title}</p>
              <p className="text-xs text-slate-600 mt-1">{resumeData.contact}</p>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">{t('Summary', '个人简介')}</h3>
              <p className="text-sm text-slate-700 leading-relaxed">{resumeData.summary}</p>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">{t('Experience', '工作经历')}</h3>
              <pre className="font-sans text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                {resumeData.experience}
              </pre>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">{t('Skills', '技能清单')}</h3>
              <p className="text-sm text-slate-700">{resumeData.skills}</p>
            </div>
          </div>
        }
      />
    );
  }

  // Cover Letter Layout
  if (slug === 'cover-letter') {
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Letter Fields', '信件内容')}
        rightTitle={t('Print-Ready Preview', '可打印预览')}
        rightActions={
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('Print / Save PDF', '打印 / 存为 PDF')}</span>
          </button>
        }
        left={
          <div className="space-y-3">
            {(
              [
                [t('Sender', '发件人'), 'sender'],
                [t('Recipient', '收件人'), 'recipient'],
                [t('Date', '日期'), 'date'],
                [t('Subject', '主题'), 'subject'],
              ] as const
            ).map(([label, key]) => (
              <label key={key} className="block space-y-1">
                <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{label}</span>
                <input
                  type="text"
                  value={coverData[key]}
                  onChange={(e) => setCoverData((d) => ({ ...d, [key]: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
                />
              </label>
            ))}
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Letter Body', '正文内容')}</span>
              <textarea
                rows={9}
                value={coverData.body}
                onChange={(e) => setCoverData((d) => ({ ...d, body: e.target.value }))}
                className="w-full p-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs leading-relaxed"
              />
            </label>
          </div>
        }
        right={
          <div className="print-only-surface rounded-xl border border-slate-200 bg-white text-slate-900 p-8 space-y-5">
            <div className="flex justify-between text-xs text-slate-600 border-b border-slate-200 pb-3">
              <span>{coverData.sender}</span>
              <span>{coverData.date}</span>
            </div>
            <p className="text-xs font-medium text-slate-700">{t('To:', '致：')} {coverData.recipient}</p>
            <h2 className="text-lg font-bold">{coverData.subject}</h2>
            <div className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{coverData.body}</div>
          </div>
        }
      />
    );
  }

  // Job Keyword Matcher
  if (slug === 'keyword-match') {
    const res = matchJobKeywords(kwResume, kwJob);
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Résumé & Job Description', '简历与职位描述')}
        rightTitle={t('Keyword Coverage', '关键词匹配度')}
        left={
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Your Résumé Text', '个人简历文本')}</span>
              <textarea
                rows={6}
                value={kwResume}
                onChange={(e) => setKwResume(e.target.value)}
                className="w-full p-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Job Description', '岗位描述 (JD)')}</span>
              <textarea
                rows={6}
                value={kwJob}
                onChange={(e) => setKwJob(e.target.value)}
                className="w-full p-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle text-xs"
              />
            </label>
          </div>
        }
        right={
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-jk-subtle bg-jk-surface-subtle">
              <p className="text-xs text-jk-muted">{t('Keyword Overlap', '关键词覆盖率')}</p>
              <p className="font-display text-3xl font-bold tabular-nums text-jk-brand">
                {res.score}%
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-jk-success">
                {t(`Matched (${res.matched.length})`, `已匹配 (${res.matched.length})`)}
              </h3>
              <p className="text-xs font-mono text-jk-secondary dark:text-jk-muted leading-relaxed">
                {res.matched.join(' · ') || t('None yet', '暂无匹配项')}
              </p>
            </div>
            <div className="space-y-2 pt-2 border-t border-jk-subtle">
              <h3 className="text-xs font-semibold text-jk-warning">
                {t(`Missing from Résumé (${res.missing.length})`, `简历缺失 (${res.missing.length})`)}
              </h3>
              <p className="text-xs font-mono text-jk-secondary dark:text-jk-muted leading-relaxed">
                {res.missing.join(' · ') || t('Full coverage', '已全部覆盖')}
              </p>
            </div>
          </div>
        }
      />
    );
  }

  // Discount Calculator
  if (slug === 'discount') {
    const res = calculateDiscount(listPrice, discountPct, taxPct);
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Pricing Inputs', '价格参数')}
        rightTitle={t('Breakdown', '价格明细')}
        left={
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Original Price', '原价')}</span>
              <input type="number" value={listPrice} onChange={(e) => setListPrice(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Discount (%)', '折扣比例 (%)')}</span>
              <input type="number" value={discountPct} onChange={(e) => setDiscountPct(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Sales Tax (%)', '税率 (%)')}</span>
              <input type="number" value={taxPct} onChange={(e) => setTaxPct(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
            </label>
          </div>
        }
        right={
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: t('Final Price', '最终价格'), val: `$${res.finalPrice.toFixed(2)}` },
              { label: t('You Save', '节省金额'), val: `$${res.savings.toFixed(2)}` },
              { label: t('Discounted Subtotal', '折后小计'), val: `$${res.discounted.toFixed(2)}` },
              { label: t('Tax Amount', '税额'), val: `$${res.tax.toFixed(2)}` },
            ].map((m) => (
              <div key={m.label} className="p-4 rounded-xl border border-jk-subtle">
                <p className="text-xs text-jk-muted">{m.label}</p>
                <p className="font-display text-2xl font-bold tabular-nums mt-1">{m.val}</p>
              </div>
            ))}
          </div>
        }
      />
    );
  }

  // Margin Calculator
  if (slug === 'margin') {
    const res = calculateMargin(costPrice, salePrice);
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Cost & Revenue', '成本与售价')}
        rightTitle={t('Profit Metrics', '利润指标')}
        left={
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Unit Cost ($)', '单位成本 ($)')}</span>
              <input type="number" value={costPrice} onChange={(e) => setCostPrice(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Selling Price / Revenue ($)', '销售价格 / 收入 ($)')}</span>
              <input type="number" value={salePrice} onChange={(e) => setSalePrice(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
            </label>
          </div>
        }
        right={
          <div className="grid grid-cols-3 gap-3">
            <div className="p-4 rounded-xl border border-jk-subtle">
              <p className="text-xs text-jk-muted">{t('Gross Profit', '毛利润')}</p>
              <p className="font-display text-2xl font-bold tabular-nums mt-1">${res.profit.toFixed(2)}</p>
            </div>
            <div className="p-4 rounded-xl border border-jk-subtle">
              <p className="text-xs text-jk-muted">{t('Profit Margin', '毛利率')}</p>
              <p className="font-display text-2xl font-bold tabular-nums text-jk-brand mt-1">
                {res.marginPct}%
              </p>
            </div>
            <div className="p-4 rounded-xl border border-jk-subtle">
              <p className="text-xs text-jk-muted">{t('Markup', '加价率')}</p>
              <p className="font-display text-2xl font-bold tabular-nums mt-1">{res.markupPct}%</p>
            </div>
          </div>
        }
      />
    );
  }

  // Quote / Invoice / Receipt Generator
  if (slug === 'quote' || slug === 'invoice-generator' || slug === 'receipt-generator') {
    const heading =
      slug === 'invoice-generator'
        ? t('INVOICE', '发票账单 INVOICE')
        : slug === 'receipt-generator'
          ? t('RECEIPT', '付款收据 RECEIPT')
          : t('QUOTATION', '报价单 QUOTATION');
    const subtotal = items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
    const tax = subtotal * (docMeta.taxRate / 100);
    const total = subtotal + tax;
    const currencyPrefix = /^[A-Z]{3}$/.test(docMeta.currency) ? `${docMeta.currency} ` : docMeta.currency;
    const formatCurrency = (value: number) => `${currencyPrefix}${value.toFixed(2)}`;
    const taxRateError =
      documentNumericError?.field === 'taxRate' ? documentNumericError.message : undefined;
    const printDisabled =
      !normalizeCurrencyInput(currencyDraft) || Boolean(currencyError || documentNumericError);

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Document Details & Line Items', '单据信息与明细行')}
        rightTitle={t('Printable Sheet', '可打印单据预览')}
        rightActions={
          <button
            type="button"
            onClick={() => window.print()}
            disabled={printDisabled}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('Print / Save PDF', '打印 / 存为 PDF')}</span>
          </button>
        }
        left={
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">{t('Document #', '单据编号')}</span>
                <input
                  type="text"
                  value={docMeta.docNumber}
                  onChange={(e) => setDocMeta((m) => ({ ...m, docNumber: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">{t('Date', '日期')}</span>
                <input
                  type="date"
                  value={docMeta.date}
                  onChange={(e) => setDocMeta((m) => ({ ...m, date: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <textarea
                rows={2}
                value={docMeta.from}
                onChange={(e) => setDocMeta((m) => ({ ...m, from: e.target.value }))}
                placeholder={t('From...', '开票方 / 发件方...')}
                className="w-full p-2.5 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
              />
              <textarea
                rows={2}
                value={docMeta.to}
                onChange={(e) => setDocMeta((m) => ({ ...m, to: e.target.value }))}
                placeholder={t('Bill To...', '客户 / 抬头...')}
                className="w-full p-2.5 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-semibold">{t('Line Items', '项目明细')}</span>
                <button
                  type="button"
                  disabled={items.length >= MAX_DOCUMENT_LINE_ITEMS}
                  onClick={() => {
                    if (items.length < MAX_DOCUMENT_LINE_ITEMS) {
                      setItems((prev) => [...prev, { description: t('New Item', '新增项目'), qty: 1, unitPrice: 100 }]);
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-jk-brand disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {items.length >= MAX_DOCUMENT_LINE_ITEMS
                      ? t('Maximum rows reached', '已达最大行数')
                      : t('Add row', '添加一行')}
                  </span>
                </button>
              </div>
              {items.map((it, idx) => {
                const quantityError =
                  documentNumericError?.field === 'quantity' && documentNumericError.itemIndex === idx
                    ? documentNumericError.message
                    : undefined;
                const unitPriceError =
                  documentNumericError?.field === 'unitPrice' && documentNumericError.itemIndex === idx
                    ? documentNumericError.message
                    : undefined;

                return (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={it.description}
                      onChange={(e) =>
                        setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r)))
                      }
                      className="col-span-6 h-8 px-2.5 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      max={MAX_LINE_ITEM_QUANTITY}
                      step={1}
                      value={it.qty}
                      aria-label={lang === 'zh' ? `第 ${idx + 1} 行数量` : `Quantity for line item ${idx + 1}`}
                      aria-invalid={Boolean(quantityError)}
                      aria-describedby={quantityError ? `line-item-quantity-error-${idx}` : undefined}
                      onChange={(e) =>
                        updateDocumentNumber(e.target.value, 'quantity', 1, MAX_LINE_ITEM_QUANTITY, (value) => {
                          setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, qty: value } : r)));
                        }, idx)
                      }
                      className="col-span-2 h-8 px-2 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      max={MAX_UNIT_PRICE}
                      step="0.01"
                      value={it.unitPrice}
                      aria-label={lang === 'zh' ? `第 ${idx + 1} 行单价` : `Unit price for line item ${idx + 1}`}
                      aria-invalid={Boolean(unitPriceError)}
                      aria-describedby={unitPriceError ? `line-item-price-error-${idx}` : undefined}
                      onChange={(e) =>
                        updateDocumentNumber(e.target.value, 'unitPrice', 0, MAX_UNIT_PRICE, (value) => {
                          setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, unitPrice: value } : r)));
                        }, idx)
                      }
                      className="col-span-3 h-8 px-2 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setItems((prev) => prev.filter((_, i) => i !== idx));
                        setDocumentNumericError(null);
                      }}
                      aria-label={t('Remove item', '删除该行')}
                      className="col-span-1 text-jk-muted hover:text-jk-danger flex justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    {quantityError && (
                      <p id={`line-item-quantity-error-${idx}`} role="alert" className="col-span-12 text-xs text-jk-danger">
                        {quantityError}
                      </p>
                    )}
                    {unitPriceError && (
                      <p id={`line-item-price-error-${idx}`} role="alert" className="col-span-12 text-xs text-jk-danger">
                        {unitPriceError}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">{t('Tax (%)', '税率 (%)')}</span>
                <input
                  type="number"
                  min={0}
                  max={MAX_TAX_RATE}
                  step="0.01"
                  value={docMeta.taxRate}
                  aria-invalid={Boolean(taxRateError)}
                  aria-describedby={taxRateError ? 'document-tax-error' : undefined}
                  onChange={(e) =>
                    updateDocumentNumber(e.target.value, 'taxRate', 0, MAX_TAX_RATE, (value) => {
                      setDocMeta((m) => ({ ...m, taxRate: value }));
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
                />
                {taxRateError && (
                  <p id="document-tax-error" role="alert" className="text-xs text-jk-danger">
                    {taxRateError}
                  </p>
                )}
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">{t('Currency symbol / code', '货币符号 / 代码')}</span>
                <input
                  type="text"
                  value={currencyDraft}
                  aria-invalid={Boolean(currencyError)}
                  aria-describedby={currencyError ? 'document-currency-error' : 'document-currency-help'}
                  onChange={(e) => {
                    const draft = e.target.value.toUpperCase();
                    const currency = normalizeCurrencyInput(draft);
                    setCurrencyDraft(draft);
                    if (currency !== null) {
                      setCurrencyDraft(currency);
                      setCurrencyError('');
                      setDocMeta((m) => ({ ...m, currency }));
                    } else if (isCurrencyCodePrefix(draft) || !draft.trim()) {
                      setCurrencyError('');
                    } else {
                      setCurrencyError(
                        t(
                          'Use one currency symbol or a supported 3-letter code, such as USD.',
                          '请输入单个货币符号或受支持的三字母代码（如 USD、CNY）。'
                        )
                      );
                    }
                  }}
                  onBlur={() => {
                    if (!normalizeCurrencyInput(currencyDraft)) {
                      setCurrencyError(
                        currencyDraft.trim()
                          ? t(
                              'Use one currency symbol or a supported 3-letter code, such as USD.',
                              '请输入单个货币符号或受支持的三字母代码（如 USD、CNY）。'
                            )
                          : t(
                              'Currency is required. Enter one symbol or a 3-letter code.',
                              '货币为必填项，请输入单个货币符号或三字母代码。'
                            )
                      );
                    }
                  }}
                  className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
                />
                {currencyError ? (
                  <p id="document-currency-error" role="alert" className="text-xs text-jk-danger">
                    {currencyError}
                  </p>
                ) : (
                  <p id="document-currency-help" className="text-xs text-jk-muted">
                    {t('One currency symbol or a supported 3-letter code.', '支持单个货币符号或三字母货币代码。')}
                  </p>
                )}
              </label>
            </div>
          </div>
        }
        right={
          <div className="print-only-surface rounded-xl border border-slate-200 bg-white text-slate-900 p-7 space-y-6">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight">{heading}</h2>
                <p
                  className="max-w-40 truncate font-mono text-xs text-slate-600 mt-0.5"
                  title={docMeta.docNumber}
                >
                  {docMeta.docNumber}
                </p>
              </div>
              <div className="text-right text-xs text-slate-700">
                <p>{t('Date:', '日期：')} {docMeta.date}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold text-slate-600 mb-1">{t('From', '发件方')}</p>
                <p className="whitespace-pre-line break-words" title={docMeta.from}>
                  {docMeta.from}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-600 mb-1">{t('To', '收件方')}</p>
                <p className="whitespace-pre-line break-words" title={docMeta.to}>
                  {docMeta.to}
                </p>
              </div>
            </div>

            <table className="w-full table-fixed text-xs">
              <thead className="border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="w-[40%] py-2 text-left">{t('Description', '项目描述')}</th>
                  <th className="w-[12%] py-2 text-right">{t('Qty', '数量')}</th>
                  <th className="w-[22%] py-2 text-right">{t('Unit', '单价')}</th>
                  <th className="w-[26%] py-2 text-right">{t('Amount', '金额')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="max-w-0 truncate py-2" title={it.description}>{it.description}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{it.qty}</td>
                    <td className="py-2 text-right font-mono tabular-nums">
                      {formatCurrency(it.unitPrice)}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums font-medium">
                      {formatCurrency(it.qty * it.unitPrice)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-slate-200 pt-3 space-y-1 text-xs text-right">
              <p>
                {t('Subtotal:', '小计：')} <span className="font-mono tabular-nums">{formatCurrency(subtotal)}</span>
              </p>
              <p>
                {t('Tax', '税费')} ({docMeta.taxRate}%): <span className="font-mono tabular-nums">{formatCurrency(tax)}</span>
              </p>
              <p className="text-base font-bold pt-1">
                {t('Total:', '总计：')} <span className="font-mono tabular-nums">{formatCurrency(total)}</span>
              </p>
            </div>
          </div>
        }
      />
    );
  }

  // Social Text Counter & Caption Formatter
  if (slug === 'social-count' || slug === 'caption-formatter') {
    const platforms = [
      { name: 'X / Twitter', limit: 280 },
      { name: 'Bluesky', limit: 300 },
      { name: 'Threads', limit: 500 },
      { name: t('Instagram Caption', 'Instagram 配文'), limit: 2200 },
      { name: t('LinkedIn Post', 'LinkedIn 动态'), limit: 3000 },
      { name: t('SMS Segment', '单条短信'), limit: 160 },
    ];
    const formattedCaption = socialText
      .split(/\n/)
      .map((l) => l.trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n');

    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Post Draft', '文案草稿')}
        rightTitle={
          slug === 'caption-formatter'
            ? t('Cleaned Caption & Fold Preview', '排版后文案与折叠线预览')
            : t('Platform Limits', '各平台字数限制')
        }
        rightActions={<CopyButton text={formattedCaption} lang={lang} />}
        left={
          <textarea
            value={socialText}
            onChange={(e) => setSocialText(e.target.value)}
            rows={12}
            placeholder={t('Write your social post...', '输入您的社交文案...')}
            className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle text-sm"
          />
        }
        right={
          slug === 'caption-formatter' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-jk-subtle bg-jk-surface-subtle p-4 text-sm whitespace-pre-wrap">
                {formattedCaption.slice(0, 140)}
                {formattedCaption.length > 140 && (
                  <span className="text-jk-muted">
                    {t(' ... [See more fold at 140 chars]', ' ... [约 140 字符处折叠]')}
                  </span>
                )}
              </div>
              <pre className="p-4 rounded-xl border border-jk-subtle text-xs whitespace-pre-wrap">
                {formattedCaption}
              </pre>
            </div>
          ) : (
            <div className="space-y-3">
              {platforms.map((p) => {
                const pct = Math.min(100, Math.round((socialText.length / p.limit) * 100));
                const over = socialText.length > p.limit;
                return (
                  <div key={p.name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold">{p.name}</span>
                      <span className={`font-mono tabular-nums ${over ? 'text-jk-danger font-bold' : 'text-jk-muted'}`}>
                        {socialText.length} / {p.limit}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-jk-surface-subtle overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${over ? 'bg-jk-danger' : 'bg-jk-brand'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )
        }
      />
    );
  }

  // Hashtag Organizer
  if (slug === 'hashtags') {
    const cleanedTags = Array.from(
      new Set(
        hashtagInput
          .split(/[\s,;]+/)
          .map((t) => t.trim().replace(/^#+/, ''))
          .filter(Boolean)
          .map((t) => `#${t.toLowerCase()}`)
      )
    );
    const out = cleanedTags.join(' ');
    return (
      <ToolFrame
        lang={lang}
        leftTitle={t('Raw Hashtags or Keywords', '原始标签或关键词')}
        rightTitle={t('Deduplicated Tags', '去重规范化标签')}
        rightActions={<CopyButton text={out} lang={lang} />}
        left={
          <textarea
            value={hashtagInput}
            onChange={(e) => setHashtagInput(e.target.value)}
            rows={8}
            className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle font-mono text-xs"
          />
        }
        right={
          <div className="space-y-3">
            <p className="text-xs font-mono text-jk-muted">
              {lang === 'zh' ? `共 ${cleanedTags.length} 个唯一标签` : `${cleanedTags.length} unique tags`}
            </p>
            <pre className="p-4 rounded-xl border border-jk-subtle bg-jk-surface-subtle font-mono text-sm whitespace-pre-wrap">
              {out}
            </pre>
          </div>
        }
      />
    );
  }

  // Share Link Generator
  const targetWithUtm = (() => {
    try {
      const u = new URL(shareUrl.trim() || 'https://jellyboo.org');
      if (utmSource.trim()) u.searchParams.set('utm_source', utmSource.trim());
      return u.toString();
    } catch {
      return shareUrl;
    }
  })();

  const shareLinks = [
    { name: 'X / Twitter', url: `https://twitter.com/intent/tweet?url=${encodeURIComponent(targetWithUtm)}&text=${encodeURIComponent(shareTitle)}` },
    { name: 'LinkedIn', url: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(targetWithUtm)}` },
    { name: 'Reddit', url: `https://www.reddit.com/submit?url=${encodeURIComponent(targetWithUtm)}&title=${encodeURIComponent(shareTitle)}` },
    { name: 'WhatsApp', url: `https://wa.me/?text=${encodeURIComponent(`${shareTitle} ${targetWithUtm}`)}` },
    { name: t('Email (mailto)', '电子邮件 (mailto)'), url: `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(targetWithUtm)}` },
  ];

  return (
    <ToolFrame
      lang={lang}
      leftTitle={t('Destination & Copy', '目标链接与文案')}
      rightTitle={t('Ready-to-Use Share URLs', '可直接使用的分享链接')}
      left={
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('URL to share', '要分享的网址')}</span>
            <input type="url" value={shareUrl} onChange={(e) => setShareUrl(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('Title / Text', '标题 / 附带文案')}</span>
            <input type="text" value={shareTitle} onChange={(e) => setShareTitle(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">{t('utm_source (optional)', 'utm_source 来源标记（可选）')}</span>
            <input type="text" value={utmSource} onChange={(e) => setUtmSource(e.target.value)} placeholder="newsletter" className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs" />
          </label>
        </div>
      }
      right={
        <div className="divide-y divide-jk-subtle border border-jk-subtle rounded-xl">
          {shareLinks.map((s) => (
            <div key={s.name} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
              <div className="min-w-0">
                <p className="font-semibold">{s.name}</p>
                <p className="font-mono text-jk-muted truncate mt-0.5">{s.url}</p>
              </div>
              <CopyButton text={s.url} lang={lang} />
            </div>
          ))}
        </div>
      }
    />
  );
}
