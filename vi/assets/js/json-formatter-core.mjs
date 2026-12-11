const ALLOWED_INDENTATIONS = new Set([2, 4]);
export const MAX_JSON_FILE_BYTES = 5 * 1024 * 1024;

function createSyntaxError(code) {
  const error = new SyntaxError(code);
  error.code = code;
  return error;
}

export function parseJson(source) {
  if (typeof source !== "string" || source.trim() === "") {
    throw createSyntaxError("json_empty");
  }

  return JSON.parse(source);
}

export function describeJsonType(value) {
  if (value === null) {
    return "null";
  }

  if (Array.isArray(value)) {
    return "array";
  }

  return typeof value;
}

export function countJsonNodes(value) {
  let count = 0;
  const pending = [value];
  while (pending.length) {
    const item = pending.pop();
    count += 1;
    if (item !== null && typeof item === "object") {
      for (const key of Object.keys(item)) pending.push(item[key]);
    }
  }
  return count;
}

export function positionToLineColumn(source, position) {
  const safeSource = typeof source === "string" ? source : "";
  const safePosition = Math.min(
    Math.max(Number.isFinite(position) ? Math.trunc(position) : 0, 0),
    safeSource.length,
  );
  const beforePosition = safeSource.slice(0, safePosition);
  const lines = beforePosition.split("\n");

  return {
    line: lines.length,
    column: lines.at(-1).length + 1,
  };
}

export function describeParseError(source, error) {
  if (error?.code === "json_empty" || error?.message === "json_empty") {
    return {
      code: "json_empty",
      line: null,
      column: null,
      message: "Hãy nhập hoặc tải một nội dung JSON trước.",
    };
  }

  const rawMessage = typeof error?.message === "string" ? error.message : "";
  const lineColumnMatch = rawMessage.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  let location = null;

  if (lineColumnMatch) {
    location = {
      line: Number(lineColumnMatch[1]),
      column: Number(lineColumnMatch[2]),
    };
  } else {
    const positionMatch = rawMessage.match(/position\s+(\d+)/i);
    if (positionMatch) {
      location = positionToLineColumn(source, Number(positionMatch[1]));
    }
  }

  if (location) {
    return {
      code: "json_invalid",
      ...location,
      message: `JSON không hợp lệ tại dòng ${location.line}, cột ${location.column}.`,
    };
  }

  return {
    code: "json_invalid",
    line: null,
    column: null,
    message: "JSON không hợp lệ. Hãy kiểm tra dấu ngoặc, dấu phẩy và dấu ngoặc kép.",
  };
}

export function inspectJson(source) {
  try {
    const value = parseJson(source);

    return {
      valid: true,
      rootType: describeJsonType(value),
      nodeCount: countJsonNodes(value),
      error: null,
    };
  } catch (error) {
    return {
      valid: false,
      rootType: null,
      nodeCount: 0,
      error: describeParseError(source, error),
    };
  }
}

const punctuation = "{}[],:";
const whitespace = " \t\r\n";

function* sourceTokens(source) {
  for (let end = 0; end < source.length;) {
    const start = end;
    const first = source[end++];
    if (whitespace.includes(first)) continue;
    if (first === '"') {
      while (end < source.length) {
        const ch = source[end++];
        if (ch === "\\") end += 1;
        else if (ch === '"') break;
      }
    } else if (!punctuation.includes(first)) {
      while (end < source.length && !punctuation.includes(source[end]) &&
          !whitespace.includes(source[end])) end += 1;
    }
    yield source.slice(start, end);
  }
}

// Validate with the native parser without using its numeric values for the output.
function transformWhitespace(source, indentation) {
  parseJson(source);
  const maxOutputLength = 24 * 1024 * 1024;
  const output = [];
  let chunk = "", length = 0, depth = 0, previous = "";
  const append = text => {
    length += text.length;
    if (length > maxOutputLength) throw new RangeError("json_output_too_large");
    chunk += text;
    if (chunk.length >= 16384) {
      output.push(chunk);
      chunk = "";
    }
  };
  const isOpen = token => token === "{" || token === "[";
  for (const token of sourceTokens(source)) {
    const closing = token === "}" || token === "]";
    if (closing) depth -= 1;
    if (indentation && ((closing && !isOpen(previous)) ||
        (!closing && (isOpen(previous) || previous === ",")))) {
      const spaces = depth * indentation;
      if (length + spaces >= maxOutputLength) throw new RangeError("json_output_too_large");
      append("\n" + " ".repeat(spaces));
    }
    append(token);
    if (token === ":" && indentation) append(" ");
    if (isOpen(token)) depth += 1;
    previous = token;
  }
  output.push(chunk);
  return output.join("");
}

export function formatJson(source, indentation = 2) {
  if (!ALLOWED_INDENTATIONS.has(indentation)) {
    throw new RangeError("json_indentation_invalid");
  }

  return transformWhitespace(source, indentation);
}

export function minifyJson(source) {
  return transformWhitespace(source, 0);
}

export function validateJsonFileMetadata(file) {
  if (!file) {
    return { valid: false, code: "missing_file" };
  }

  if (typeof file.name !== "string" || !file.name.toLocaleLowerCase("vi").endsWith(".json")) {
    return { valid: false, code: "unsupported_type" };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, code: "empty_file" };
  }

  if (file.size > MAX_JSON_FILE_BYTES) {
    return { valid: false, code: "file_too_large" };
  }

  return { valid: true, code: "ok" };
}
