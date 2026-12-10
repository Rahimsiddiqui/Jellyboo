const WORDLIST = [
  'amber', 'anchor', 'apricot', 'atlas', 'aurora', 'bamboo', 'beacon', 'bison',
  'blossom', 'boulder', 'breeze', 'bridge', 'canyon', 'cedar', 'cinder', 'citadel',
  'clover', 'cobalt', 'compass', 'copper', 'coral', 'cosmos', 'crater', 'crimson',
  'crystal', 'cypress', 'dawn', 'delta', 'dolphin', 'dune', 'echo', 'emerald',
  'falcon', 'fern', 'fjord', 'flint', 'forest', 'fossil', 'frost', 'galaxy',
  'garden', 'garnet', 'geyser', 'glacier', 'granite', 'harbor', 'harvest', 'hazel',
  'horizon', 'indigo', 'island', 'ivory', 'jasper', 'juniper', 'kestrel', 'lagoon',
  'lantern', 'lapis', 'laurel', 'lemon', 'lichen', 'linden', 'lotus', 'lunar',
  'maple', 'marble', 'meadow', 'mercury', 'mesa', 'meteor', 'mint', 'mist',
  'monarch', 'monolith', 'moss', 'nectar', 'nebula', 'north', 'oak', 'obsidian',
  'ochre', 'olive', 'onyx', 'opal', 'orbit', 'orchid', 'osprey', 'otter',
  'pebble', 'pelican', 'pepper', 'petal', 'phoenix', 'pine', 'planet', 'plover',
  'polar', 'poplar', 'prairie', 'prism', 'quartz', 'quiver', 'raven', 'redwood',
  'reef', 'ridge', 'ripple', 'river', 'robin', 'saffron', 'sage', 'salmon',
  'sandstone', 'sapphire', 'sequoia', 'shadow', 'sierra', 'silver', 'slate', 'solar',
  'solstice', 'sparrow', 'spruce', 'starlight', 'stone', 'summit', 'sunbeam', 'sycamore',
  'tamarind', 'thistle', 'thunder', 'timber', 'topaz', 'torrent', 'trillium', 'tundra',
  'umber', 'valley', 'velvet', 'verbena', 'vertex', 'violet', 'walnut', 'waterfall',
  'whisper', 'willow', 'wind', 'wren', 'zenith', 'zephyr',
];

function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 0) return 0;
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let val = 0;
  do {
    globalThis.crypto.getRandomValues(buf);
    val = buf[0];
  } while (val >= limit);
  return val % maxExclusive;
}

export interface PasswordOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous?: boolean;
}

export function generatePassword(opts: PasswordOptions): { value: string; entropyBits: number } {
  const clean = (s: string) => (opts.excludeAmbiguous ? s.replace(/[Il1O0o]/g, '') : s);
  const pools: string[] = [];
  if (opts.lowercase) pools.push(clean('abcdefghijklmnopqrstuvwxyz'));
  if (opts.uppercase) pools.push(clean('ABCDEFGHIJKLMNOPQRSTUVWXYZ'));
  if (opts.numbers) pools.push(clean('0123456789'));
  if (opts.symbols) pools.push('!@#$%^&*-_=+?');

  if (pools.length === 0) pools.push('abcdefghijklmnopqrstuvwxyz');

  const combined = pools.join('');
  const len = Math.max(4, Math.min(128, opts.length));
  const chars: string[] = [];

  // Guarantee at least one char from each selected pool when length allows
  for (let i = 0; i < Math.min(len, pools.length); i++) {
    const p = pools[i];
    chars.push(p[secureRandomInt(p.length)]);
  }
  while (chars.length < len) {
    chars.push(combined[secureRandomInt(combined.length)]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  const entropyBits = Math.round(len * Math.log2(combined.length));
  return { value: chars.join(''), entropyBits };
}

export function generatePassphrase(options: {
  wordCount: number;
  separator: string;
  capitalize?: boolean;
  includeNumber?: boolean;
}): { value: string; entropyBits: number } {
  const count = Math.max(3, Math.min(12, options.wordCount));
  const words: string[] = [];
  for (let i = 0; i < count; i++) {
    let w = WORDLIST[secureRandomInt(WORDLIST.length)];
    if (options.capitalize) {
      w = w.charAt(0).toUpperCase() + w.slice(1);
    }
    words.push(w);
  }
  if (options.includeNumber && words.length > 0) {
    const idx = secureRandomInt(words.length);
    words[idx] = `${words[idx]}${secureRandomInt(100)}`;
  }
  const entropyBits = Math.round(count * Math.log2(WORDLIST.length) + (options.includeNumber ? 7 : 0));
  return { value: words.join(options.separator), entropyBits };
}

export function generatePin(length: number, noRepeatingAdjacent = true): string {
  const len = Math.max(3, Math.min(16, length));
  let out = '';
  for (let i = 0; i < len; i++) {
    let digit = String(secureRandomInt(10));
    if (noRepeatingAdjacent && i > 0) {
      while (digit === out[i - 1]) {
        digit = String(secureRandomInt(10));
      }
    }
    out += digit;
  }
  return out;
}

export function generateRandomBytesHex(byteLength: number): string {
  const bytes = new Uint8Array(Math.max(4, Math.min(128, byteLength)));
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateRandomBytesBase64(byteLength: number, urlSafe = false): string {
  const bytes = new Uint8Array(Math.max(4, Math.min(128, byteLength)));
  globalThis.crypto.getRandomValues(bytes);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  const b64 = btoa(binary);
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

export function generateUuidV4(): string {
  if (typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0'));
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
}

export function generateUuidV7(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  const ts = BigInt(Date.now());
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0'));
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  isExpired: boolean | null;
  expiresAt: string | null;
}

export function decodeJwtToken(token: string): DecodedJwt {
  const parts = token.trim().split('.');
  if (parts.length < 2) {
    throw new Error('JWT must contain at least header and payload segments separated by "."');
  }
  const decodePart = (segment: string) => {
    const b64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const binary = atob(b64 + pad);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const jsonStr = new TextDecoder().decode(bytes);
    return JSON.parse(jsonStr) as Record<string, unknown>;
  };

  const header = decodePart(parts[0]);
  const payload = decodePart(parts[1]);
  const exp = typeof payload.exp === 'number' ? payload.exp : null;
  const expiresAt = exp !== null ? new Date(exp * 1000).toISOString() : null;
  const isExpired = exp !== null ? Date.now() > exp * 1000 : null;

  return {
    header,
    payload,
    signature: parts[2] ?? '',
    isExpired,
    expiresAt,
  };
}

export async function digestBufferHex(
  data: ArrayBuffer,
  algorithm: 'SHA-256' | 'SHA-384' | 'SHA-512' | 'SHA-1' = 'SHA-256'
): Promise<string> {
  const hashBuffer = await globalThis.crypto.subtle.digest(algorithm, data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
