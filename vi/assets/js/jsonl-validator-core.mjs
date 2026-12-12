export const MAX_INPUT_UNITS = 1_000_000;
export const MAX_ISSUES = 100;

// Only the whitespace defined by JSON counts for optional blank-line handling.
const blankLine = /^[\t ]*$/u;

export function validateJsonLines(text, {ignoreBlankLines = false} = {}) {
  const result = {state: "empty", lines: 0, valid: 0, invalid: 0, ignored: 0, issues: []};
  if (text.length > MAX_INPUT_UNITS) {
    result.state = "too_large";
    return result;
  }
  if (!text.length) return result;

  let start = 0;
  while (start < text.length) {
    const lf = text.indexOf("\n", start);
    // Remove CR only as part of a CRLF separator, not lone raw CR.
    const end = lf === -1 ? text.length : lf - Number(lf > start && text[lf - 1] === "\r");
    const record = text.slice(start, end);
    const line = ++result.lines;
    let code;
    if (start === 0 && record.startsWith("\uFEFF")) {
      code = "bom";
    } else if (blankLine.test(record)) {
      if (ignoreBlankLines) result.ignored++;
      else code = "blank";
    } else if (record.includes("\r")) {
      code = "line_ending";
    } else {
      try {
        // Inspect syntax only. The parsed value is discarded, never serialized.
        JSON.parse(record);
        result.valid++;
      } catch {
        code = "json";
      }
    }
    if (code) {
      result.invalid++;
      if (result.issues.length < MAX_ISSUES) result.issues.push({line, code, start, end});
    }
    start = lf === -1 ? text.length : lf + 1;
  }
  result.state = result.invalid ? "invalid" : result.valid ? "valid" : "no_records";
  return result;
}
