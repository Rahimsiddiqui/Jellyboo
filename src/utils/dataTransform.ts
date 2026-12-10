export interface CsvParseResult {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

export function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0) ?? '';
  const candidates = [',', '\t', ';', '|'];
  let best = ',';
  let bestCount = 0;
  for (const delim of candidates) {
    let count = 0;
    let inQuotes = false;
    for (let i = 0; i < firstLine.length; i++) {
      const ch = firstLine[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (ch === delim && !inQuotes) count++;
    }
    if (count > bestCount) {
      bestCount = count;
      best = delim;
    }
  }
  return best;
}

export function parseCsv(text: string, delimiter?: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  if (!clean.trim()) return [];
  const delim = delimiter ?? detectDelimiter(clean);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delim) {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  // Drop trailing completely empty row if text ended with newline
  if (rows.length > 0 && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') {
    rows.pop();
  }
  return rows;
}

export function serializeCsv(rows: string[][], delimiter = ','): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const str = String(cell ?? '');
          if (str.includes('"') || str.includes(delimiter) || str.includes('\n') || str.includes('\r')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        })
        .join(delimiter)
    )
    .join('\n');
}

function coercePrimitive(val: string): unknown {
  const trimmed = val.trim();
  if (trimmed === '') return '';
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const n = Number(trimmed);
    if (Number.isSafeInteger(n) || trimmed.includes('.')) return n;
  }
  return val;
}

export function csvToJson(
  text: string,
  options: { hasHeader?: boolean; delimiter?: string; inferTypes?: boolean } = {}
): unknown[] {
  const { hasHeader = true, delimiter, inferTypes = true } = options;
  const parsed = parseCsv(text, delimiter);
  if (parsed.length === 0) return [];

  if (!hasHeader) {
    return parsed.map((r) => (inferTypes ? r.map(coercePrimitive) : r));
  }

  const headers = parsed[0].map((h, i) => h.trim() || `column_${i + 1}`);
  return parsed.slice(1).map((row) => {
    const obj: Record<string, unknown> = {};
    headers.forEach((header, idx) => {
      const raw = row[idx] ?? '';
      obj[header] = inferTypes ? coercePrimitive(raw) : raw;
    });
    return obj;
  });
}

function flattenObject(obj: unknown, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  if (obj === null || obj === undefined) {
    if (prefix) out[prefix] = '';
    return out;
  }
  if (typeof obj !== 'object' || Array.isArray(obj)) {
    out[prefix || 'value'] = Array.isArray(obj) ? JSON.stringify(obj) : String(obj);
    return out;
  }
  for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
    const nextKey = prefix ? `${prefix}.${key}` : key;
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      flattenObject(val, nextKey, out);
    } else if (Array.isArray(val)) {
      out[nextKey] = JSON.stringify(val);
    } else {
      out[nextKey] = val === null || val === undefined ? '' : String(val);
    }
  }
  return out;
}

export function jsonToCsv(jsonInput: unknown, delimiter = ','): { csv: string; headers: string[]; rows: string[][] } {
  const arr = Array.isArray(jsonInput) ? jsonInput : [jsonInput];
  if (arr.length === 0) return { csv: '', headers: [], rows: [] };

  const flattened = arr.map((item) => flattenObject(item));
  const headerSet = new Set<string>();
  flattened.forEach((row) => Object.keys(row).forEach((k) => headerSet.add(k)));
  const headers = Array.from(headerSet);
  const rows = flattened.map((row) => headers.map((h) => row[h] ?? ''));
  return {
    csv: serializeCsv([headers, ...rows], delimiter),
    headers,
    rows,
  };
}

export function cleanCsvText(
  text: string,
  options: { trimCells?: boolean; collapseSpaces?: boolean; dropEmptyRows?: boolean; delimiter?: string } = {}
): { csv: string; beforeRows: number; afterRows: number } {
  const { trimCells = true, collapseSpaces = true, dropEmptyRows = true, delimiter } = options;
  const delim = delimiter ?? detectDelimiter(text);
  const parsed = parseCsv(text, delim);
  const cleaned = parsed
    .map((row) =>
      row.map((cell) => {
        let val = cell;
        if (trimCells) val = val.trim();
        if (collapseSpaces) val = val.replace(/\s+/g, ' ');
        return val;
      })
    )
    .filter((row) => !dropEmptyRows || row.some((cell) => cell.trim() !== ''));

  return {
    csv: serializeCsv(cleaned, delim),
    beforeRows: parsed.length,
    afterRows: cleaned.length,
  };
}

export function deduplicateCsv(
  text: string,
  options: { hasHeader?: boolean; keyColumnIndex?: number; delimiter?: string } = {}
): { csv: string; removedCount: number; keptCount: number } {
  const { hasHeader = true, keyColumnIndex = -1, delimiter } = options;
  const delim = delimiter ?? detectDelimiter(text);
  const parsed = parseCsv(text, delim);
  if (parsed.length === 0) return { csv: '', removedCount: 0, keptCount: 0 };

  const headerRow = hasHeader ? [parsed[0]] : [];
  const dataRows = hasHeader ? parsed.slice(1) : parsed;
  const seen = new Set<string>();
  const kept: string[][] = [];
  let removedCount = 0;

  for (const row of dataRows) {
    const key =
      keyColumnIndex >= 0 ? (row[keyColumnIndex] ?? '') : JSON.stringify(row);
    if (seen.has(key)) {
      removedCount++;
    } else {
      seen.add(key);
      kept.push(row);
    }
  }

  return {
    csv: serializeCsv([...headerRow, ...kept], delim),
    removedCount,
    keptCount: kept.length,
  };
}

export function sortJsonKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortJsonKeys);
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    Object.keys(value as Record<string, unknown>)
      .sort((a, b) => a.localeCompare(b))
      .forEach((k) => {
        sorted[k] = sortJsonKeys((value as Record<string, unknown>)[k]);
      });
    return sorted;
  }
  return value;
}

export function repairJsonString(input: string): string {
  let repaired = '';
  let previousSignificant = '';
  let index = 0;
  const escapes: Record<string, string> = {
    '0': '\0',
    "'": "'",
    '"': '"',
    '\\': '\\',
    '/': '/',
    b: '\b',
    f: '\f',
    n: '\n',
    r: '\r',
    t: '\t',
    v: '\v',
  };

  while (index < input.length) {
    const char = input[index];
    const next = input[index + 1];

    if (/\s/.test(char)) {
      repaired += char;
      index += 1;
      continue;
    }

    if (char === '/' && next === '/') {
      index += 2;
      while (index < input.length && input[index] !== '\n' && input[index] !== '\r') index += 1;
      continue;
    }

    if (char === '/' && next === '*') {
      index += 2;
      while (index < input.length && !(input[index] === '*' && input[index + 1] === '/')) {
        if (input[index] === '\n' || input[index] === '\r') repaired += input[index];
        index += 1;
      }
      index = Math.min(input.length, index + 2);
      continue;
    }

    if (char === '"' || char === "'") {
      const quote = char;
      let value = '';
      index += 1;

      while (index < input.length && input[index] !== quote) {
        if (input[index] !== '\\') {
          value += input[index];
          index += 1;
          continue;
        }

        const escaped = input[index + 1];
        if (escaped === undefined) {
          value += '\\';
          index += 1;
          continue;
        }

        if (escaped === 'u') {
          const digits = input.slice(index + 2, index + 6);
          if (/^[0-9a-f]{4}$/i.test(digits)) {
            value += String.fromCharCode(parseInt(digits, 16));
            index += 6;
            continue;
          }
        }

        if (escaped === 'x') {
          const digits = input.slice(index + 2, index + 4);
          if (/^[0-9a-f]{2}$/i.test(digits)) {
            value += String.fromCharCode(parseInt(digits, 16));
            index += 4;
            continue;
          }
        }

        value += escapes[escaped] ?? `\\${escaped}`;
        index += 2;
      }

      if (index < input.length) index += 1;
      repaired += JSON.stringify(value);
      previousSignificant = '"';
      continue;
    }

    if (/[A-Za-z_$]/.test(char)) {
      const start = index;
      index += 1;
      while (index < input.length && /[A-Za-z0-9_$-]/.test(input[index])) index += 1;
      const word = input.slice(start, index);
      let lookahead = index;
      while (lookahead < input.length && /\s/.test(input[lookahead])) lookahead += 1;

      if ((previousSignificant === '{' || previousSignificant === ',') && input[lookahead] === ':') {
        repaired += JSON.stringify(word);
        previousSignificant = '"';
      } else {
        const literal = word === 'True' ? 'true' : word === 'False' ? 'false' : word === 'None' ? 'null' : word;
        repaired += literal;
        previousSignificant = literal[literal.length - 1];
      }
      continue;
    }

    if (char === ',') {
      let lookahead = index + 1;
      while (lookahead < input.length) {
        if (/\s/.test(input[lookahead])) {
          lookahead += 1;
        } else if (input[lookahead] === '/' && input[lookahead + 1] === '/') {
          lookahead += 2;
          while (lookahead < input.length && input[lookahead] !== '\n' && input[lookahead] !== '\r') lookahead += 1;
        } else if (input[lookahead] === '/' && input[lookahead + 1] === '*') {
          lookahead += 2;
          while (lookahead < input.length && !(input[lookahead] === '*' && input[lookahead + 1] === '/')) lookahead += 1;
          lookahead = Math.min(input.length, lookahead + 2);
        } else {
          break;
        }
      }
      if (input[lookahead] === '}' || input[lookahead] === ']') {
        index += 1;
        continue;
      }
    }

    repaired += char;
    previousSignificant = char;
    index += 1;
  }

  return repaired.trim();
}

export function getJsonErrorLocation(err: unknown, source: string): { message: string; line?: number; column?: number } {
  const message = err instanceof Error ? err.message : 'Invalid JSON';
  const posMatch = message.match(/position\s+(\d+)/i);
  if (posMatch) {
    const pos = Number(posMatch[1]);
    const slice = source.slice(0, pos);
    const lines = slice.split('\n');
    return {
      message,
      line: lines.length,
      column: lines[lines.length - 1].length + 1,
    };
  }
  const lineColMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  if (lineColMatch) {
    return {
      message,
      line: Number(lineColMatch[1]),
      column: Number(lineColMatch[2]),
    };
  }
  return { message };
}

export function jsonToYaml(value: unknown, indent = 0): string {
  const pad = '  '.repeat(indent);
  if (value === null) return 'null';
  if (value === undefined) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (
      value === '' ||
      /[:#\n\r"']/.test(value) ||
      /^(true|false|null|\d+(\.\d+)?)$/i.test(value) ||
      value.trim() !== value
    ) {
      return JSON.stringify(value);
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    return value
      .map((item) => {
        if (item !== null && typeof item === 'object') {
          const nested = jsonToYaml(item, indent + 1);
          const lines = nested.split('\n');
          return `${pad}- ${lines[0].trimStart()}\n${lines.slice(1).join('\n')}`.trimEnd();
        }
        return `${pad}- ${jsonToYaml(item, indent + 1)}`;
      })
      .join('\n');
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return '{}';
  return entries
    .map(([k, v]) => {
      if (v !== null && typeof v === 'object' && ((Array.isArray(v) && v.length > 0) || (!Array.isArray(v) && Object.keys(v).length > 0))) {
        return `${pad}${k}:\n${jsonToYaml(v, indent + 1)}`;
      }
      return `${pad}${k}: ${jsonToYaml(v, indent + 1)}`;
    })
    .join('\n');
}
