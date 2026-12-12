export function parseKB(input) {
  const text = String(input).trim();
  const match = /^(\d{1,5})(?:[,.](\d{1,3}))?$/.exec(text);
  if (!match) return null;
  return Number(match[1]) * 1000 + Number((match[2] ?? '').padEnd(3,'0'));
}

export function checkRange(bytes, lower, upper) {
  const min = parseKB(lower), max = parseKB(upper);
  if (min === null || max === null || max === 0 || max < min) return 'invalid';
  if (bytes < min) return 'below';
  if (bytes > max) return 'above';
  return 'in-range';
}
