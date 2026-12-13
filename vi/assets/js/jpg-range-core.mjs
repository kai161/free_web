import { MIN_TARGET_BYTES, MAX_TARGET_BYTES } from './image-compressor-core.mjs';

export function parseKB(input) {
  const text = String(input).trim();
  const match = /^(\d{1,5})(?:[,.](\d{1,3}))?$/.exec(text);
  if (!match) return null;
  return Number(match[1]) * 1000 + Number((match[2] ?? '').padEnd(3,'0'));
}

export function parseRange(lower, upper) {
  const min = parseKB(lower), max = parseKB(upper);
  if (min === null || max === null || max === 0 || max < min) return null;
  return { min, max };
}

export function checkRange(bytes, lower, upper) {
  const range = parseRange(lower, upper);
  if (!range) return 'invalid';
  const { min, max } = range;
  if (bytes < min) return 'below';
  if (bytes > max) return 'above';
  return 'in-range';
}

// Carry limits only. A URL fragment is not sent with the page request.
export function compressionFragment(lower, upper) {
  const range = parseRange(lower, upper);
  if (!range || range.max < MIN_TARGET_BYTES || range.max > MAX_TARGET_BYTES) return null;
  return '#jpg-range=' + range.min + ',' + range.max;
}

export function readCompressionFragment(fragment) {
  const match = /^#jpg-range=(\d{1,8}),(\d{1,8})$/.exec(fragment);
  if (!match) return null;
  const low = String(Number(match[1]) / 1000);
  const high = String(Number(match[2]) / 1000);
  return compressionFragment(low, high) ? {low, high} : null;
}
