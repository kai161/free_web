const LIMIT = 100000;
export const MAX_FILE_BYTES = 16 * 1024 * 1024;

export function integer(raw, max = LIMIT) {
  const value = String(raw).trim();
  if (!/^\d{1,6}$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 && n <= max ? n : null;
}

export function gcd(a, b) {
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

export function compareDimensions(width, height, ratioWidth, ratioHeight, tolerance = 0) {
  const dims = [width, height, ratioWidth, ratioHeight];
  if (!dims.every(n => Number.isInteger(n) && n >= 1 && n <= LIMIT) || ![0, 1].includes(tolerance)) {
    throw new RangeError("invalid dimensions, ratio or tolerance");
  }
  const difference = Math.abs(width * ratioHeight - height * ratioWidth);
  const target = height * ratioWidth;
  const exact = difference === 0;
  const divisor = gcd(ratioWidth, ratioHeight);
  const rw = ratioWidth / divisor, rh = ratioHeight / divisor;
  const factor = Math.min(Math.floor(width / rw), Math.floor(height / rh));
  return {
    exact,
    matches: difference * 100 <= target * tolerance,
    deviationPercent: difference / target * 100,
    direction: Math.sign(width * ratioHeight - target),
    crop: factor > 0 ? [rw * factor, rh * factor] : null,
  };
}

export function signatureMime(bytes) {
  const has = (signature, offset = 0) => signature.every((byte, i) => bytes[offset + i] === byte);
  if (has([137, 80, 78, 71, 13, 10, 26, 10])) return "image/png";
  if (has([255, 216, 255])) return "image/jpeg";
  if (has([82, 73, 70, 70]) && has([87, 69, 66, 80], 8)) return "image/webp";
  return null;
}
