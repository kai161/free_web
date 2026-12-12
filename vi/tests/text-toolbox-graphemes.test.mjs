import assert from "node:assert/strict";
import test from "node:test";
import { analyzeGraphemes, analyzeText } from "../assets/js/text-toolbox-core.mjs";

test("Vietnamese composed and decomposed letters have the same grapheme count", () => {
  const composed = analyzeText("Tiếng Việt");
  const decomposed = analyzeText("Tiếng Việt".normalize("NFD"));
  assert.equal(analyzeGraphemes("Tiếng Việt").graphemes, 10);
  assert.equal(analyzeGraphemes("Tiếng Việt".normalize("NFD")).graphemes, 10);
  assert.ok(decomposed.characters > composed.characters);
  assert.ok(decomposed.bytes > composed.bytes);
});

test("emoji families, flags and skin tones each count as one grapheme", () => {
  const sample = analyzeText("👨‍👩‍👧‍👦🇻🇳👍🏽");
  assert.equal(analyzeGraphemes("👨‍👩‍👧‍👦🇻🇳👍🏽").graphemes, 3);
  assert.equal(sample.characters, 11);
  assert.equal(sample.charactersNoWhitespace, 11);
});

test("whitespace remains part of the grapheme metric, without changing legacy totals", () => {
  const stats = analyzeText("a\r\n b\t");
  assert.equal(analyzeGraphemes("a\r\n b\t").graphemes, 5);
  assert.equal(stats.characters, 6);
  assert.equal(stats.charactersNoWhitespace, 2);
  assert.equal(stats.words, 2);
  assert.equal(stats.lines, 2);
  assert.equal(stats.bytes, 6);
});

test("empty text has zero graphemes; large inputs keep normal counts", () => {
  assert.equal(analyzeGraphemes("").graphemes, 0);
  assert.equal(analyzeGraphemes("a".repeat(20000)).graphemes, 20000);
  const stats = analyzeText("a".repeat(20001));
  assert.equal(stats.characters, 20001);
  assert.deepEqual(analyzeGraphemes("a".repeat(20001)), { graphemes: null, graphemeStatus: "too_long" });
});

test("browser without Intl.Segmenter shows unavailable, never a guessed count", async () => {
  const original = Intl.Segmenter;
  try {
    Intl.Segmenter = undefined;
    const { analyzeGraphemes: legacy, analyzeText: legacyText } = await import("../assets/js/text-toolbox-core.mjs?without-segmenter");
    const stats = legacy("i\u0301");
    assert.equal(legacyText("i\u0301").characters, 2);
    assert.equal(stats.graphemes, null);
    assert.equal(stats.graphemeStatus, "unsupported");
    assert.equal(legacy("").graphemes, 0);
  } finally {
    Intl.Segmenter = original;
  }
});
