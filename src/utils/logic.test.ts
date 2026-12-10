import test from 'node:test';
import assert from 'node:assert/strict';

import { detectFileKind, detectMagicSignature, formatBytes } from './fileDetect';
import {
  cleanCsvText,
  csvToJson,
  deduplicateCsv,
  jsonToCsv,
  jsonToYaml,
  parseCsv,
  repairJsonString,
  sortJsonKeys,
} from './dataTransform';
import {
  analyzeText,
  cleanTextContent,
  convertCaseText,
  deduplicateLinesText,
  matchJobKeywords,
  renderMarkdownToSafeHtml,
  sortLinesText,
} from './textTransform';
import { contrastRatio, hslToRgb, parseHex, rgbToHex, rgbToHsl } from './designMath';
import {
  calculateCompoundInterest,
  calculateDiscount,
  calculateMargin,
  convertUnit,
  simplifyAspectRatio,
} from './calcMath';
import {
  decodeJwtToken,
  generatePassphrase,
  generatePassword,
  generatePin,
  generateUuidV4,
  generateUuidV7,
} from './securityCrypto';

test('fileDetect identifies magic bytes and file extensions accurately', () => {
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(detectMagicSignature(pngBytes), 'PNG Image (89 50 4E 47)');
  assert.equal(detectFileKind('photo.png', 'image/png', pngBytes).kind, 'image');
  assert.equal(detectFileKind('report.pdf', 'application/pdf').kind, 'pdf');
  assert.equal(detectFileKind('sales.csv', 'text/csv').kind, 'csv');
  assert.equal(detectFileKind('config.json', 'application/json').kind, 'json');
  assert.equal(detectFileKind('archive.zip', 'application/zip').kind, 'zip');
  assert.equal(formatBytes(1536), '1.50 KB');
});

test('dataTransform handles CSV/JSON round-trip, repair, and key sorting', () => {
  const csv = 'name,score,active\n"Alice, A.",95,true\nBob,80,false\n';
  const rows = parseCsv(csv);
  assert.equal(rows.length, 3);
  assert.equal(rows[1][0], 'Alice, A.');

  const json = csvToJson(csv);
  assert.deepEqual(json, [
    { name: 'Alice, A.', score: 95, active: true },
    { name: 'Bob', score: 80, active: false },
  ]);

  const back = jsonToCsv([{ user: { name: 'Ada' }, role: 'admin' }]);
  assert.ok(back.headers.includes('user.name'));
  assert.ok(back.csv.includes('Ada'));

  const cleaned = cleanCsvText(' a ,  b  \n\n c , d ');
  assert.equal(cleaned.beforeRows, 3);
  assert.equal(cleaned.afterRows, 2);

  const deduped = deduplicateCsv('id,val\n1,a\n1,a\n2,b');
  assert.equal(deduped.removedCount, 1);
  assert.equal(deduped.keptCount, 2);

  const repaired = repairJsonString("{ foo: 'bar', ok: True, }");
  assert.deepEqual(JSON.parse(repaired), { foo: 'bar', ok: true });

  const sorted = sortJsonKeys({ z: 1, a: { d: 2, b: 3 } });
  assert.deepEqual(Object.keys(sorted as Record<string, unknown>), ['a', 'z']);

  const yaml = jsonToYaml({ name: 'jellyboo', count: 3, tags: ['local', 'fast'] });
  assert.ok(yaml.includes('name: jellyboo'));
  assert.ok(yaml.includes('- local'));
});

test('repairJsonString preserves comment-like text and apostrophes inside strings', () => {
  const source = String.raw`{/* remove */ url: "https://example.com/a//b", note: "don't strip // this", escapedQuote: "it\'s safe", value: 'it\'s fine', unicode: '\u0061', truth: True, enabled: False, missing: None, // remove this too
}`;
  const repaired = repairJsonString(source);

  assert.deepEqual(JSON.parse(repaired), {
    url: 'https://example.com/a//b',
    note: "don't strip // this",
    escapedQuote: "it's safe",
    value: "it's fine",
    unicode: 'a',
    truth: true,
    enabled: false,
    missing: null,
  });
});

test('textTransform analyzes, sorts, deduplicates, converts cases, and sanitizes markdown', () => {
  const stats = analyzeText('Hello world! Hello Jellyboo.\n\nSecond paragraph here.');
  assert.equal(stats.words, 7);
  assert.equal(stats.paragraphs, 2);
  assert.equal(stats.topKeywords[0].word, 'hello');

  assert.equal(sortLinesText('banana\napple\ncherry', 'az'), 'apple\nbanana\ncherry');
  assert.equal(sortLinesText('10\n2\n30', 'numeric-asc'), '2\n10\n30');

  const dedup = deduplicateLinesText('Alpha\nalpha\nBeta', { ignoreCase: true });
  assert.equal(dedup.removedCount, 1);

  assert.equal(convertCaseText('hello world', 'camel'), 'helloWorld');
  assert.equal(convertCaseText('helloWorld', 'snake'), 'hello_world');

  const cleaned = cleanTextContent('<b>Hi</b>   https://example.com  ', {
    stripHtml: true,
    stripUrls: true,
    collapseSpaces: true,
    trimLines: true,
  });
  assert.equal(cleaned, 'Hi');

  const html = renderMarkdownToSafeHtml('# Title\n\n- Item **bold**\n\n<script>alert(1)</script>');
  assert.ok(html.includes('<h1>Title</h1>'));
  assert.ok(html.includes('<strong>bold</strong>'));
  assert.ok(!html.includes('<script>'));

  const kw = matchJobKeywords('Experienced TypeScript and React engineer', 'Looking for React TypeScript Node engineer');
  assert.ok(kw.matched.includes('react'));
  assert.ok(kw.missing.includes('node'));
});

test('designMath converts colors and computes WCAG contrast ratios', () => {
  const rgb = parseHex('#2563EB');
  assert.deepEqual(rgb, { r: 37, g: 99, b: 235 });
  assert.equal(rgbToHex(rgb!), '#2563EB');

  const hsl = rgbToHsl(rgb!);
  const roundtrip = hslToRgb(hsl);
  assert.ok(Math.abs(roundtrip.r - 37) <= 3);

  assert.equal(contrastRatio('#000000', '#FFFFFF'), 21);
  assert.ok(contrastRatio('#1D4ED8', '#FFFFFF') >= 4.5);
});

test('calcMath computes unit conversions, ratios, compound interest, discount, and margin', () => {
  assert.ok(Math.abs(convertUnit('temperature', 100, 'c', 'f') - 212) < 0.001);
  assert.ok(Math.abs(convertUnit('length', 1, 'km', 'm') - 1000) < 0.001);

  const ratio = simplifyAspectRatio(1920, 1080);
  assert.equal(ratio.rw, 16);
  assert.equal(ratio.rh, 9);

  const ci = calculateCompoundInterest({
    principal: 1000,
    monthlyContribution: 0,
    annualRatePct: 12,
    years: 1,
    compoundsPerYear: 1,
  });
  assert.equal(ci.finalBalance, 1120);

  const disc = calculateDiscount(200, 25, 10);
  assert.equal(disc.savings, 50);
  assert.equal(disc.finalPrice, 165);

  const margin = calculateMargin(60, 100);
  assert.equal(margin.profit, 40);
  assert.equal(margin.marginPct, 40);
});

test('securityCrypto generates valid passwords, passphrases, pins, UUIDs, and decodes JWTs', () => {
  const pw = generatePassword({ length: 16, uppercase: true, lowercase: true, numbers: true, symbols: true });
  assert.equal(pw.value.length, 16);
  assert.ok(pw.entropyBits > 80);

  const pp = generatePassphrase({ wordCount: 5, separator: '-', capitalize: true });
  assert.equal(pp.value.split('-').length, 5);

  const pin = generatePin(6);
  assert.match(pin, /^\d{6}$/);

  const u4 = generateUuidV4();
  assert.match(u4, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

  const u7 = generateUuidV7();
  assert.match(u7, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).replace(/=/g, '');
  const payload = btoa(JSON.stringify({ sub: '123', exp: 4102444800 })).replace(/=/g, '');
  const jwt = decodeJwtToken(`${header}.${payload}.sig`);
  assert.equal(jwt.payload.sub, '123');
  assert.equal(jwt.isExpired, false);
});
