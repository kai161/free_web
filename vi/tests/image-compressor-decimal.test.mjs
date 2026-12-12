import test from "node:test";
import assert from "node:assert/strict";
import { parseTargetBytes } from "../assets/js/image-compressor-core.mjs";

test("decimal KB uses exact byte arithmetic", () => {
  assert.equal(parseTargetBytes("200", "KB10"), 200_000);
  assert.equal(parseTargetBytes("200.001", "KB10"), 200_001);
  assert.equal(parseTargetBytes("145.145", "KB10"), 145_145);
  assert.equal(parseTargetBytes("10.24", "KB10"), 10_240);
  assert.equal(parseTargetBytes("31457.28", "KB10"), 31_457_280);
});

test("decimal KB rejects fractions smaller than one byte rather than round up", () => {
  for (const value of ["", "200.0009", "1e3", "-200", "0", "1".repeat(20)]) {
    assert.throws(() => parseTargetBytes(value, "KB10"), RangeError);
  }
});

test("legacy binary units still produce the same byte targets", () => {
  assert.equal(parseTargetBytes("200", "KB"), 204_800);
  assert.equal(parseTargetBytes("2", "MB"), 2_097_152);
});
