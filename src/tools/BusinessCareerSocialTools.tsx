import { useEffect, useState } from 'react';
import { Plus, Printer, Trash2 } from 'lucide-react';
import type { Lang } from '../data/catalog';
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
  // Career: Resume & Cover Letter
  const [resumeData, setResumeData] = useState({
    name: 'Elena Rostova',
    title: 'Senior Frontend Engineer',
    contact: 'elena@example.com · San Francisco, CA · github.com/erostova',
    summary:
      'Product-focused frontend engineer with 7+ years building fast, accessible browser applications in TypeScript and React.',
    experience:
      'Staff UI Engineer, Northstar Labs (2023–Present)\n• Built local-first WebAssembly & Canvas document tools serving 120k monthly users.\n• Reduced bundle size by 38% and achieved 100/100 Lighthouse accessibility.\n\nFrontend Engineer, Beacon Studio (2020–2023)\n• Architected design system tokens and WCAG AA component library.',
    skills: 'TypeScript, React, Tailwind CSS, Web Audio, Canvas API, Accessibility, Node.js',
  });

  const [coverData, setCoverData] = useState({
    sender: 'Elena Rostova · elena@example.com',
    recipient: 'Hiring Team, Northstar Labs',
    date: 'December 9, 2026',
    subject: 'Application for Senior Frontend Engineer',
    body: 'Dear Hiring Team,\n\nI am writing to express my interest in the Senior Frontend Engineer role. Over the past seven years, I have focused on crafting fast, privacy-first browser software using TypeScript, React, and native Web APIs.\n\nAt Northstar Labs, I led the architecture of client-side PDF and media utilities that run entirely in-tab with zero server uploads. I would welcome the chance to bring this focus on performance and user craft to your team.\n\nSincerely,\nElena Rostova',
  });

  const [kwResume, setKwResume] = useState(
    'Senior TypeScript React engineer with experience in CSS, Tailwind, Accessibility, REST APIs, and Git.'
  );
  const [kwJob, setKwJob] = useState(
    'Seeking a Senior Frontend Engineer fluent in TypeScript, React, Tailwind, GraphQL, Docker, and Accessibility.'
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
      const label = field === 'unitPrice' ? 'Unit price' : field === 'taxRate' ? 'Tax rate' : 'Quantity';
      setDocumentNumericError({
        field,
        itemIndex,
        message: field === 'quantity'
          ? `${label} must be a whole number between ${min.toLocaleString()} and ${max.toLocaleString()}.`
          : `${label} must be between ${min.toLocaleString()} and ${max.toLocaleString()}.`,
      });
      return;
    }

    setDocumentNumericError(null);
    onValid(value);
  };

  // Social tools
  const [socialText, setSocialText] = useState(
    'Shipping Jellyboo: 55+ browser tools that run 100% locally with zero uploads. #webdev #privacy #typescript'
  );
  const [hashtagInput, setHashtagInput] = useState('webdev, Privacy, TypeScript, webdev, browserTools, #design');
  const [shareUrl, setShareUrl] = useState('https://jellyboo.org');
  const [shareTitle, setShareTitle] = useState('Free local browser utilities with zero uploads');
  const [utmSource, setUtmSource] = useState('');

  // Career: Résumé Layout
  if (slug === 'resume') {
    return (
      <ToolFrame
        lang={lang}
        leftTitle="Résumé Details"
        rightTitle="Print-Ready Preview"
        rightActions={
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold hover:bg-jk-brand-hover"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        }
        left={
          <div className="space-y-3">
            {(
              [
                ['Full name', 'name'],
                ['Headline / Role', 'title'],
                ['Contact line', 'contact'],
                ['Skills', 'skills'],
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
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Summary</span>
              <textarea
                rows={3}
                value={resumeData.summary}
                onChange={(e) => setResumeData((d) => ({ ...d, summary: e.target.value }))}
                className="w-full p-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Experience</span>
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
            <div className="border-b border-jk-subtle dark:border-slate-200 pb-4">
              <h2 className="text-2xl font-bold tracking-tight">{resumeData.name}</h2>
              <p className="text-sm font-medium text-jk-brand dark:text-slate-700">{resumeData.title}</p>
              <p className="text-xs text-jk-muted dark:text-slate-600 mt-1">{resumeData.contact}</p>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-jk-muted dark:text-slate-600 mb-1">Summary</h3>
              <p className="text-sm text-jk-secondary dark:text-slate-700 leading-relaxed">{resumeData.summary}</p>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-jk-muted dark:text-slate-600 mb-1">Experience</h3>
              <pre className="font-sans text-sm text-jk-secondary dark:text-slate-700 whitespace-pre-wrap leading-relaxed">
                {resumeData.experience}
              </pre>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-jk-muted dark:text-slate-600 mb-1">Skills</h3>
              <p className="text-sm text-jk-secondary dark:text-slate-700">{resumeData.skills}</p>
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
        leftTitle="Letter Fields"
        rightTitle="Print-Ready Preview"
        rightActions={
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        }
        left={
          <div className="space-y-3">
            {(
              [
                ['Sender', 'sender'],
                ['Recipient', 'recipient'],
                ['Date', 'date'],
                ['Subject', 'subject'],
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
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Letter Body</span>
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
            <div className="flex justify-between text-xs text-jk-muted dark:text-slate-600 border-b border-jk-subtle dark:border-slate-200 pb-3">
              <span>{coverData.sender}</span>
              <span>{coverData.date}</span>
            </div>
            <p className="text-xs font-medium text-jk-secondary dark:text-slate-700">To: {coverData.recipient}</p>
            <h2 className="text-lg font-bold">{coverData.subject}</h2>
            <div className="text-sm text-jk-secondary dark:text-slate-700 whitespace-pre-wrap leading-relaxed">{coverData.body}</div>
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
        leftTitle="Résumé & Job Description"
        rightTitle="Keyword Coverage"
        left={
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Your Résumé Text</span>
              <textarea
                rows={6}
                value={kwResume}
                onChange={(e) => setKwResume(e.target.value)}
                className="w-full p-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Job Description</span>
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
              <p className="text-xs text-jk-muted">Keyword Overlap</p>
              <p className="font-display text-3xl font-bold tabular-nums text-jk-brand">
                {res.score}%
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-jk-success">
                Matched ({res.matched.length})
              </h3>
              <p className="text-xs font-mono text-jk-secondary dark:text-jk-muted leading-relaxed">
                {res.matched.join(' · ') || 'None yet'}
              </p>
            </div>
            <div className="space-y-2 pt-2 border-t border-jk-subtle">
              <h3 className="text-xs font-semibold text-jk-warning">
                Missing from Résumé ({res.missing.length})
              </h3>
              <p className="text-xs font-mono text-jk-secondary dark:text-jk-muted leading-relaxed">
                {res.missing.join(' · ') || 'Full coverage'}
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
        leftTitle="Pricing Inputs"
        rightTitle="Breakdown"
        left={
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Original Price</span>
              <input type="number" value={listPrice} onChange={(e) => setListPrice(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Discount (%)</span>
              <input type="number" value={discountPct} onChange={(e) => setDiscountPct(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Sales Tax (%)</span>
              <input type="number" value={taxPct} onChange={(e) => setTaxPct(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
            </label>
          </div>
        }
        right={
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Final Price', val: `$${res.finalPrice.toFixed(2)}` },
              { label: 'You Save', val: `$${res.savings.toFixed(2)}` },
              { label: 'Discounted Subtotal', val: `$${res.discounted.toFixed(2)}` },
              { label: 'Tax Amount', val: `$${res.tax.toFixed(2)}` },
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
        leftTitle="Cost & Revenue"
        rightTitle="Profit Metrics"
        left={
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Unit Cost ($)</span>
              <input type="number" value={costPrice} onChange={(e) => setCostPrice(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Selling Price / Revenue ($)</span>
              <input type="number" value={salePrice} onChange={(e) => setSalePrice(Number(e.target.value))} className="w-full h-10 px-3 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-sm" />
            </label>
          </div>
        }
        right={
          <div className="grid grid-cols-3 gap-3">
            <div className="p-4 rounded-xl border border-jk-subtle">
              <p className="text-xs text-jk-muted">Gross Profit</p>
              <p className="font-display text-2xl font-bold tabular-nums mt-1">${res.profit.toFixed(2)}</p>
            </div>
            <div className="p-4 rounded-xl border border-jk-subtle">
              <p className="text-xs text-jk-muted">Profit Margin</p>
              <p className="font-display text-2xl font-bold tabular-nums text-jk-brand mt-1">
                {res.marginPct}%
              </p>
            </div>
            <div className="p-4 rounded-xl border border-jk-subtle">
              <p className="text-xs text-jk-muted">Markup</p>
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
      slug === 'invoice-generator' ? 'INVOICE' : slug === 'receipt-generator' ? 'RECEIPT' : 'QUOTATION';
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
        leftTitle="Document Details & Line Items"
        rightTitle="Printable Sheet"
        rightActions={
          <button
            type="button"
            onClick={() => window.print()}
            disabled={printDisabled}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-jk-brand text-jk-on-brand text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        }
        left={
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">Document #</span>
                <input
                  type="text"
                  value={docMeta.docNumber}
                  onChange={(e) => setDocMeta((m) => ({ ...m, docNumber: e.target.value }))}
                  className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-jk-muted">Date</span>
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
                placeholder="From..."
                className="w-full p-2.5 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
              />
              <textarea
                rows={2}
                value={docMeta.to}
                onChange={(e) => setDocMeta((m) => ({ ...m, to: e.target.value }))}
                placeholder="Bill To..."
                className="w-full p-2.5 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-semibold">Line Items</span>
                <button
                  type="button"
                  disabled={items.length >= MAX_DOCUMENT_LINE_ITEMS}
                  onClick={() => {
                    if (items.length < MAX_DOCUMENT_LINE_ITEMS) {
                      setItems((prev) => [...prev, { description: 'New Item', qty: 1, unitPrice: 100 }]);
                    }
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-jk-brand disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{items.length >= MAX_DOCUMENT_LINE_ITEMS ? 'Maximum rows reached' : 'Add row'}</span>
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
                      aria-label={`Quantity for line item ${idx + 1}`}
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
                      aria-label={`Unit price for line item ${idx + 1}`}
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
                      aria-label="Remove item"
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
                <span className="text-xs text-jk-muted">Tax (%)</span>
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
                <span className="text-xs text-jk-muted">Currency symbol / code</span>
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
                      setCurrencyError('Use one currency symbol or a supported 3-letter code, such as USD.');
                    }
                  }}
                  onBlur={() => {
                    if (!normalizeCurrencyInput(currencyDraft)) {
                      setCurrencyError(
                        currencyDraft.trim()
                          ? 'Use one currency symbol or a supported 3-letter code, such as USD.'
                          : 'Currency is required. Enter one symbol or a 3-letter code.'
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
                    One currency symbol or a supported 3-letter code.
                  </p>
                )}
              </label>
            </div>
          </div>
        }
        right={
          <div className="print-only-surface rounded-xl border border-slate-200 bg-white text-slate-900 p-7 space-y-6">
            <div className="flex justify-between items-start border-b border-jk-subtle pb-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight">{heading}</h2>
                <p
                  className="max-w-40 truncate font-mono text-xs text-jk-muted mt-0.5"
                  title={docMeta.docNumber}
                >
                  {docMeta.docNumber}
                </p>
              </div>
              <div className="text-right text-xs text-jk-secondary">
                <p>Date: {docMeta.date}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold text-jk-muted mb-1">From</p>
                <p className="whitespace-pre-line break-words line-clamp-4" title={docMeta.from}>
                  {docMeta.from}
                </p>
              </div>
              <div>
                <p className="font-semibold text-jk-muted mb-1">To</p>
                <p className="whitespace-pre-line break-words line-clamp-4" title={docMeta.to}>
                  {docMeta.to}
                </p>
              </div>
            </div>

            <table className="w-full table-fixed text-xs">
              <thead className="border-b border-jk-subtle text-jk-muted">
                <tr>
                  <th className="w-[40%] py-2 text-left">Description</th>
                  <th className="w-[12%] py-2 text-right">Qty</th>
                  <th className="w-[22%] py-2 text-right">Unit</th>
                  <th className="w-[26%] py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-jk-subtle">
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

            <div className="border-t border-jk-subtle pt-3 space-y-1 text-xs text-right">
              <p>
                Subtotal: <span className="font-mono tabular-nums">{formatCurrency(subtotal)}</span>
              </p>
              <p>
                Tax ({docMeta.taxRate}%): <span className="font-mono tabular-nums">{formatCurrency(tax)}</span>
              </p>
              <p className="text-base font-bold pt-1">
                Total: <span className="font-mono tabular-nums">{formatCurrency(total)}</span>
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
      { name: 'Instagram Caption', limit: 2200 },
      { name: 'LinkedIn Post', limit: 3000 },
      { name: 'SMS Segment', limit: 160 },
    ];
    const formattedCaption = socialText
      .split(/\n/)
      .map((l) => l.trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n');

    return (
      <ToolFrame
        lang={lang}
        leftTitle="Post Draft"
        rightTitle={slug === 'caption-formatter' ? 'Cleaned Caption & Fold Preview' : 'Platform Limits'}
        rightActions={<CopyButton text={formattedCaption} />}
        left={
          <textarea
            value={socialText}
            onChange={(e) => setSocialText(e.target.value)}
            rows={12}
            placeholder="Write your social post..."
            className="w-full p-3.5 rounded-xl border border-jk-subtle dark:border-jk-control bg-jk-surface-subtle/70 dark:bg-jk-surface-subtle text-sm"
          />
        }
        right={
          slug === 'caption-formatter' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-jk-subtle bg-jk-surface-subtle p-4 text-sm whitespace-pre-wrap">
                {formattedCaption.slice(0, 140)}
                {formattedCaption.length > 140 && (
                  <span className="text-jk-muted"> ... [See more fold at 140 chars]</span>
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
        leftTitle="Raw Hashtags or Keywords"
        rightTitle="Deduplicated Tags"
        rightActions={<CopyButton text={out} />}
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
            <p className="text-xs font-mono text-jk-muted">{cleanedTags.length} unique tags</p>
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
    { name: 'Email (mailto)', url: `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(targetWithUtm)}` },
  ];

  return (
    <ToolFrame
      lang={lang}
      leftTitle="Destination & Copy"
      rightTitle="Ready-to-Use Share URLs"
      left={
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">URL to share</span>
            <input type="url" value={shareUrl} onChange={(e) => setShareUrl(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle font-mono text-xs" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">Title / Text</span>
            <input type="text" value={shareTitle} onChange={(e) => setShareTitle(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-jk-subtle dark:border-jk-control bg-jk-surface dark:bg-jk-surface-subtle text-xs" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-jk-secondary dark:text-jk-muted">utm_source (optional)</span>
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
              <CopyButton text={s.url} />
            </div>
          ))}
        </div>
      }
    />
  );
}
