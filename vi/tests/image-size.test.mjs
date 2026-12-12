import test from "node:test";
import assert from "node:assert/strict";
import { integer, gcd, compareDimensions, signatureMime } from "../assets/js/image-size-core.mjs";

test("strict positive pixel integers", () => {
  for (const raw of ["", "0", "-1", "2.5", "1e3", "100001", "1,920", "240px"]) assert.equal(integer(raw), null);
  assert.equal(integer(" 1920 "), 1920);
  assert.equal(integer("100000"), 100000);
  assert.equal(integer("10001", 10000), null);
});

test("exact dimensions and reducible ratios", () => {
  assert.equal(gcd(1200, 630), 30);
  const r = compareDimensions(1920, 1080, 32, 18);
  assert.deepEqual(r, { exact: true, matches: true, deviationPercent: 0, direction: 0, crop: [1920, 1080] });
});

test("strict mismatch and inclusive 1% boundary", () => {
  assert.equal(compareDimensions(101, 100, 1, 1).matches, false);
  for (const w of [99, 101]) {
    const r = compareDimensions(w, 100, 1, 1, 1);
    assert.equal(r.matches, true);
    assert.equal(r.exact, false);
    assert.equal(r.deviationPercent, 1);
  }
  assert.equal(compareDimensions(102, 100, 1, 1, 1).matches, false);
});

test("largest exact crop without upscaling, horizontal and vertical", () => {
  assert.deepEqual(compareDimensions(1200, 630, 16, 9).crop, [1120, 630]);
  assert.deepEqual(compareDimensions(1200, 630, 9, 16).crop, [351, 624]);
  assert.equal(compareDimensions(8, 8, 16, 9).crop, null);
  assert.equal(compareDimensions(1200, 630, 9, 16).direction, 1);
  assert.equal(compareDimensions(100, 200, 16, 9).direction, -1);
  assert.deepEqual(compareDimensions(100000, 100000, 100000, 100000).crop, [100000, 100000]);
});

test("invalid dimensions cannot produce match", () => {
  assert.throws(() => compareDimensions(0, 10, 16, 9), RangeError);
  assert.throws(() => compareDimensions(10, 20, 16, 9, 0.5), RangeError);
  assert.throws(() => compareDimensions(10, 10, Infinity, 1), RangeError);
});

test("local file signature uses actual PNG, JPG and WebP bytes, not a suffix", () => {
  assert.equal(signatureMime(Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)), "image/png");
  assert.equal(signatureMime(Uint8Array.of(255, 216, 255)), "image/jpeg");
  assert.equal(signatureMime(Uint8Array.of(82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80)), "image/webp");
  assert.equal(signatureMime(new TextEncoder().encode("<svg/>")), null);
  assert.equal(signatureMime(Uint8Array.of(137, 80, 78)), null);
});

test("a 1140 × 640 wide example is near 16:9 but only passes optional tolerance", () => {
  const exact = compareDimensions(1140, 640, 16, 9);
  assert.equal(exact.exact, false);
  assert.equal(exact.matches, false);
  assert.equal(exact.deviationPercent, 0.1953125);
  assert.deepEqual(exact.crop, [1136, 639]);
  assert.equal(compareDimensions(1140, 640, 16, 9, 1).matches, true);
});

test("16:9 suggestions use whole pixels and do not exceed either source dimension", () => {
  assert.deepEqual(compareDimensions(1000, 1000, 16, 9).crop, [992, 558]);
  assert.equal(compareDimensions(15, 8, 16, 9).crop, null);
});
