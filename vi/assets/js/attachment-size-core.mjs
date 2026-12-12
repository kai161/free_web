const units = new Map([["B", 0], ["KB", 3], ["MB", 6]]);

export function limitBytes(text, unit) {
  const value = text.trim();
  if (!value) return null;
  const scale = units.get(unit);
  const match = /^([0-9]{1,15})(?:[.,]([0-9]{1,6}))?$/.exec(value);
  if (scale === undefined || !match || (match[2]?.length || 0) > scale) {
    throw new RangeError("invalid_limit");
  }
  const fraction = (match[2] || "").padEnd(scale, "0");
  const bytes = BigInt(match[1]) * 10n ** BigInt(scale) + BigInt(fraction || "0");
  if (bytes <= 0n) throw new RangeError("invalid_limit");
  return bytes;
}

export function countLimit(text) {
  const value = text.trim();
  if (!value) return null;
  const n = Number(value);
  if (!/^[0-9]{1,3}$/.test(value) || n < 1 || n > 100) throw new RangeError("invalid_count");
  return n;
}

export function summarize(sizes, perFile, totalCap, maxCount = null) {
  const bytes = sizes.map(n => {
    if (!Number.isSafeInteger(n) || n < 0) throw new RangeError("invalid_size");
    return BigInt(n);
  });
  const total = bytes.reduce((acc, n) => acc + n, 0n);
  const over = bytes.map(n => perFile !== null && n > perFile ? n - perFile : 0n);
  const overCount = over.filter(n => n > 0n).length;
  const countOver = maxCount === null ? 0 : Math.max(0, bytes.length - maxCount);
  const totalOver = totalCap !== null && total > totalCap ? total - totalCap : 0n;
  const replacement = bytes.map((size, i) => {
    if (countOver) return {reason:"count"};
    if (!totalOver && !overCount) return null;
    if (overCount > (over[i] > 0n ? 1 : 0)) return {reason:"other-file"};
    const remaining = totalCap === null ? null : totalCap - (total - size);
    if (remaining !== null && remaining <= 0n) return {reason:"no-space"};
    const maximum = remaining === null || (perFile !== null && perFile < remaining) ? perFile : remaining;
    return {maximum};
  });
  return {
    total, over, overCount, countOver, replacement,
    emptyCount: bytes.filter(n => n === 0n).length, totalOver,
  };
}
