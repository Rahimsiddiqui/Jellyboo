export interface TextStats {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  readingMinutes: number;
  speakingMinutes: number;
  topKeywords: Array<{ word: string; count: number }>;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'are', 'was', 'were',
  'have', 'has', 'had', 'not', 'but', 'you', 'your', 'can', 'will', 'all',
  'into', 'our', 'their', 'they', 'them', 'his', 'her', 'she', 'him', 'its',
]);

export function analyzeText(text: string): TextStats {
  const characters = text.length;
  const charactersNoSpaces = text.replace(/\s/g, '').length;
  const wordMatches = text.trim().match(/[\p{L}\p{N}’'-]+/gu) ?? [];
  const words = wordMatches.length;
  const sentences = text.trim()
    ? (text.match(/[^.!?]+[.!?]+/g)?.length ?? (words > 0 ? 1 : 0))
    : 0;
  const paragraphs = text.trim()
    ? text.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length
    : 0;
  const lines = text === '' ? 0 : text.split(/\r?\n/).length;

  const freq = new Map<string, number>();
  for (const w of wordMatches) {
    const clean = w.toLowerCase().replace(/^['’-]+|['’-]+$/g, '');
    if (clean.length < 3 || STOP_WORDS.has(clean)) continue;
    freq.set(clean, (freq.get(clean) ?? 0) + 1);
  }
  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));

  return {
    characters,
    charactersNoSpaces,
    words,
    sentences,
    paragraphs,
    lines,
    readingMinutes: words === 0 ? 0 : Math.max(1, Math.ceil(words / 225)),
    speakingMinutes: words === 0 ? 0 : Math.max(1, Math.ceil(words / 135)),
    topKeywords,
  };
}

export type SortMode = 'az' | 'za' | 'numeric-asc' | 'numeric-desc' | 'length-asc' | 'length-desc' | 'reverse';

export function sortLinesText(
  text: string,
  mode: SortMode,
  options: { caseSensitive?: boolean; removeEmpty?: boolean } = {}
): string {
  const { caseSensitive = false, removeEmpty = false } = options;
  let lines = text.split(/\r?\n/);
  if (removeEmpty) lines = lines.filter((l) => l.trim().length > 0);

  if (mode === 'reverse') {
    return lines.reverse().join('\n');
  }

  const sorted = [...lines].sort((a, b) => {
    if (mode === 'numeric-asc' || mode === 'numeric-desc') {
      const na = parseFloat(a);
      const nb = parseFloat(b);
      const validA = !Number.isNaN(na);
      const validB = !Number.isNaN(nb);
      if (validA && validB) {
        return mode === 'numeric-asc' ? na - nb : nb - na;
      }
      if (validA) return -1;
      if (validB) return 1;
    }
    if (mode === 'length-asc') return a.length - b.length;
    if (mode === 'length-desc') return b.length - a.length;

    const cmpA = caseSensitive ? a : a.toLowerCase();
    const cmpB = caseSensitive ? b : b.toLowerCase();
    return mode === 'az' ? cmpA.localeCompare(cmpB) : cmpB.localeCompare(cmpA);
  });

  return sorted.join('\n');
}

export function deduplicateLinesText(
  text: string,
  options: { ignoreCase?: boolean; trimLines?: boolean; removeEmpty?: boolean } = {}
): { output: string; originalCount: number; uniqueCount: number; removedCount: number } {
  const { ignoreCase = false, trimLines = true, removeEmpty = false } = options;
  const lines = text.split(/\r?\n/);
  const seen = new Set<string>();
  const kept: string[] = [];

  for (const line of lines) {
    const processed = trimLines ? line.trim() : line;
    if (removeEmpty && processed === '') continue;
    const key = ignoreCase ? processed.toLowerCase() : processed;
    if (!seen.has(key)) {
      seen.add(key);
      kept.push(processed);
    }
  }

  return {
    output: kept.join('\n'),
    originalCount: lines.length,
    uniqueCount: kept.length,
    removedCount: lines.length - kept.length,
  };
}

export type CaseStyle =
  | 'upper'
  | 'lower'
  | 'title'
  | 'sentence'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'kebab'
  | 'constant';

function splitWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function convertCaseText(text: string, style: CaseStyle): string {
  switch (style) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'title':
      return text.replace(/\b\w+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    case 'sentence':
      return text
        .toLowerCase()
        .replace(/(^\s*[a-z]|[.!?]\s+[a-z])/g, (m) => m.toUpperCase());
    case 'camel':
      return text
        .split(/\r?\n/)
        .map((line) => {
          const words = splitWords(line);
          return words
            .map((w, idx) =>
              idx === 0
                ? w.toLowerCase()
                : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
            )
            .join('');
        })
        .join('\n');
    case 'pascal':
      return text
        .split(/\r?\n/)
        .map((line) =>
          splitWords(line)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join('')
        )
        .join('\n');
    case 'snake':
      return text
        .split(/\r?\n/)
        .map((line) => splitWords(line).map((w) => w.toLowerCase()).join('_'))
        .join('\n');
    case 'kebab':
      return text
        .split(/\r?\n/)
        .map((line) => splitWords(line).map((w) => w.toLowerCase()).join('-'))
        .join('\n');
    case 'constant':
      return text
        .split(/\r?\n/)
        .map((line) => splitWords(line).map((w) => w.toUpperCase()).join('_'))
        .join('\n');
  }
}

export function cleanTextContent(
  text: string,
  options: {
    trimLines?: boolean;
    collapseSpaces?: boolean;
    collapseBlankLines?: boolean;
    stripHtml?: boolean;
    stripUrls?: boolean;
    normalizeQuotes?: boolean;
  }
): string {
  let out = text;
  if (options.stripHtml) {
    out = out.replace(/<[^>]*>/g, ' ');
  }
  if (options.stripUrls) {
    out = out.replace(/https?:\/\/[^\s)]+/gi, '');
  }
  if (options.normalizeQuotes) {
    out = out.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  }
  if (options.trimLines) {
    out = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .join('\n');
  }
  if (options.collapseSpaces) {
    out = out
      .split(/\r?\n/)
      .map((l) => l.replace(/[ \t]+/g, ' '))
      .join('\n');
  }
  if (options.collapseBlankLines) {
    out = out.replace(/\n{3,}/g, '\n\n').trim();
  }
  return out;
}

export function renderMarkdownToSafeHtml(md: string): string {
  const escapeHtml = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const lines = md.split(/\r?\n/);
  const out: string[] = [];
  let inCodeBlock = false;
  let inList = false;

  const formatInline = (raw: string) => {
    let s = escapeHtml(raw);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return s;
  };

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      if (!inCodeBlock) {
        inCodeBlock = true;
        out.push('<pre><code>');
      } else {
        inCodeBlock = false;
        out.push('</code></pre>');
      }
      continue;
    }

    if (inCodeBlock) {
      out.push(escapeHtml(line));
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
      const lvl = headingMatch[1].length;
      out.push(`<h${lvl}>${formatInline(headingMatch[2])}</h${lvl}>`);
      continue;
    }

    const listMatch = line.match(/^\s*[-*]\s+(.*)$/);
    if (listMatch) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${formatInline(listMatch[1])}</li>`);
      continue;
    }

    if (inList) {
      out.push('</ul>');
      inList = false;
    }

    if (line.startsWith('> ')) {
      out.push(`<blockquote>${formatInline(line.slice(2))}</blockquote>`);
    } else if (line.trim() === '---' || line.trim() === '***') {
      out.push('<hr />');
    } else if (line.trim() === '') {
      // skip blank spacer
    } else {
      out.push(`<p>${formatInline(line)}</p>`);
    }
  }

  if (inList) out.push('</ul>');
  if (inCodeBlock) out.push('</code></pre>');
  return out.join('\n');
}

export function matchJobKeywords(
  resumeText: string,
  jobText: string
): { matched: string[]; missing: string[]; score: number } {
  const extractTerms = (src: string): string[] => {
    const words = src.toLowerCase().match(/[a-z0-9][a-z0-9+#.-]{2,}/g) ?? [];
    const counts = new Map<string, number>();
    for (const w of words) {
      if (STOP_WORDS.has(w)) continue;
      counts.set(w, (counts.get(w) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 35)
      .map(([w]) => w);
  };

  const jobTerms = extractTerms(jobText);
  if (jobTerms.length === 0) return { matched: [], missing: [], score: 0 };

  const resumeLower = resumeText.toLowerCase();
  const matched: string[] = [];
  const missing: string[] = [];

  for (const term of jobTerms) {
    if (resumeLower.includes(term)) matched.push(term);
    else missing.push(term);
  }

  return {
    matched,
    missing,
    score: Math.round((matched.length / jobTerms.length) * 100),
  };
}
