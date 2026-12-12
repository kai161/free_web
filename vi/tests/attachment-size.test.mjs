import test from "node:test";
import assert from "node:assert/strict";
import { limitBytes, countLimit, summarize } from "../assets/js/attachment-size-core.mjs";

test("limits use exact decimal bytes", () => {
  assert.equal(limitBytes("0,25", "MB"), 250_000n);
  assert.equal(limitBytes("200.001", "KB"), 200_001n);
  assert.equal(limitBytes("200000", "B"), 200_000n);
  assert.equal(limitBytes("", "B"), null);
  for (const value of ["0", "-1", "1e2", "2,000.5", "0.0001", "7x"]) {
    assert.throws(() => limitBytes(value, "KB"), RangeError);
  }
});
test("passing each limit does not imply the combined limit passes", () => {
  const result = summarize([5, 5, 4], 5n, 13n);
  assert.equal(result.total,14n);
  assert.equal(result.totalOver,1n);
  assert.equal(result.overCount,0);
});
test("an individual limit can fail when total passes, and equality passes", () => {
  const result = summarize([9, 8, 0], 8n, 17n);
  assert.equal(result.totalOver,0n);
  assert.deepEqual(result.over,[1n,0n,0n]);
  assert.equal(result.emptyCount,1);
});
test("use only safe browser byte lengths, with an exact aggregate", () => {
  const result = summarize([Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER], null, null);
  assert.equal(result.total, 18_014_398_509_481_982n);
  assert.throws(() => summarize([NaN],null,null), RangeError);
});

test("count is independent of both size caps", () => {
  const a = summarize([7e6,7e6,7e6],8_000_000n,20_000_000n,5);
  assert.deepEqual([a.overCount,a.totalOver,a.countOver],[0,1_000_000n,0]);
  const b = summarize([8e6,8e6,4e6],8_000_000n,20_000_000n,5);
  assert.deepEqual([b.overCount,b.totalOver,b.countOver],[0,0n,0]);
  const c = summarize([1e6,1e6,1e6,1e6,1e6,1e6],8_000_000n,20_000_000n,5);
  assert.deepEqual([c.overCount,c.totalOver,c.countOver],[0,0n,1]);
  assert.equal(summarize([1_500_000,2_000_001],null,limitBytes("3,5","MB")).totalOver,1n);
});
test("empty count disables the limit; fractional and out-of-range counts fail", () => {
  assert.equal(countLimit(""),null);
  assert.equal(countLimit("5"),5);
  for(const n of ["0","5.5","-1","101","1e2"])assert.throws(()=>countLimit(n),RangeError);
});

test("replacement budget is exact for total-only and combined limits", () => {
  assert.deepEqual(summarize([1_800_000,1_100_000,900_000], null, limitBytes("3,5","MB")).replacement[2], {maximum:600_000n});
  assert.deepEqual(summarize([8e6,8e6,4.5e6], 8_000_000n, 20_000_000n).replacement[2], {maximum:4_000_000n});
  assert.deepEqual(summarize([9e6,1e6], 8_000_000n, null).replacement[0], {maximum:8_000_000n});
  assert.deepEqual(summarize([9e6,1e6], 8_000_000n, 15_000_000n).replacement[0], {maximum:8_000_000n});
});
test("does not propose a replacement if another file, the total or count still blocks it", () => {
  assert.deepEqual(summarize([9e6,7.5e6,3e6],8_000_000n,20_000_000n).replacement[2], {reason:"other-file"});
  assert.deepEqual(summarize([2e6,1.5e6,9e5],null,3_500_000n).replacement[2], {reason:"no-space"});
  assert.deepEqual(summarize([2e6,1.8e6,9e5],null,3_500_000n).replacement[2], {reason:"no-space"});
  assert.deepEqual(summarize([1e6,1.5e6],null,1_000_000n,1).replacement[1], {reason:"count"});
  assert.deepEqual(summarize([2e6,1.5e6],2_000_000n,3_500_000n).replacement,[null,null]);
});
