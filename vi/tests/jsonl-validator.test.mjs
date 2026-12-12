import assert from "node:assert/strict";
import test from "node:test";
import { MAX_INPUT_UNITS, MAX_ISSUES, validateJsonLines } from "../assets/js/jsonl-validator-core.mjs";

test("each line can contain any JSON value and a final LF is not a blank row", () => {
  const input = '9007199254740993\n1e400\n{"ghi chú":"Việt Nam"}\n[1,2]\n"hi\\nthere"\ntrue\nnull\n';
  const result = validateJsonLines(input);
  assert.equal(result.state, "valid");
  assert.equal(result.lines, 7);
  assert.equal(result.valid, 7);
  assert.equal(result.invalid, 0);
});

test("CRLF preserves physical row numbers and source selection offsets", () => {
  const input = '{"ok":1}\r\n\r\n{"oops":}\r\n[]\r\n';
  const result = validateJsonLines(input);
  assert.equal(result.lines, 4);
  assert.deepEqual(result.issues.map(({line, code}) => [line, code]), [[2, "blank"], [3, "json"]]);
  assert.equal(input.slice(result.issues[1].start, result.issues[1].end), '{"oops":}');
  const tolerant = validateJsonLines(input, {ignoreBlankLines: true});
  assert.equal(tolerant.ignored, 1);
  assert.equal(tolerant.invalid, 1);
  assert.equal(tolerant.issues[0].line, 3);
});

test("empty, whitespace-only, and two trailing newlines stay distinct", () => {
  assert.equal(validateJsonLines("").state, "empty");
  assert.equal(validateJsonLines(" \t", {ignoreBlankLines: true}).state, "no_records");
  assert.equal(validateJsonLines(" \t").invalid, 1);
  const trailing = validateJsonLines("null\n\n");
  assert.equal(trailing.lines, 2);
  assert.equal(trailing.issues[0].line, 2);
  assert.equal(validateJsonLines("\u00a0", {ignoreBlankLines: true}).invalid, 1);
  assert.equal(validateJsonLines("\r\n").issues[0].code, "blank");
});

test("BOM, split objects, bare CR, adjacent records and trailing commas are invalid", () => {
  assert.equal(validateJsonLines("\ufeffnull").issues[0].code, "bom");
  assert.equal(validateJsonLines("{\n\"key\": 1\n}").invalid, 3);
  for (const input of ["{}\r","{} {}\n","[1,]\n", '{"text":"\u0000"}']) {
    assert.equal(validateJsonLines(input).state, "invalid");
  }
  assert.equal(validateJsonLines('"\ufeff"').state, "valid");
});

test("counts all errors while bounding details and oversized input", () => {
  const multiple = validateJsonLines("x\n".repeat(MAX_ISSUES + 4));
  assert.equal(multiple.issues.length, MAX_ISSUES);
  assert.equal(multiple.invalid, MAX_ISSUES + 4);
  assert.equal(validateJsonLines(" ".repeat(MAX_INPUT_UNITS + 1)).state, "too_large");
});
