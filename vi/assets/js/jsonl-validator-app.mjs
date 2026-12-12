import {validateJsonLines} from "./jsonl-validator-core.mjs";

const byId = id => document.getElementById(id);
const source = byId("jsonlSource");
const ignore = byId("jsonlIgnoreBlank");
const status = byId("jsonlStatus");
const issues = byId("jsonlIssues");
const metrics = byId("jsonlMetrics");
const truncated = byId("jsonlTruncated");
const sample = '{"id":1,"ten":"Hà Nội"}\n{"id":2,}\n{"id":9007199254740993,"ten":"Đà Nẵng"}\n';
const explanation = {
  blank: "Dòng trống. Hãy xóa dòng hoặc chọn bỏ qua dòng trống.",
  bom: "Có ký tự BOM ở đầu nội dung. Hãy xóa ký tự này.",
  line_ending: "Dấu xuống dòng CR không đi kèm LF.",
  json: "Không phải một giá trị JSON hợp lệ. Hãy kiểm tra dấu ngoặc, dấu phẩy và dấu ngoặc kép.",
};

function reset(message = "Dán dữ liệu rồi chọn Kiểm tra.") {
  metrics.hidden = issues.hidden = truncated.hidden = true;
  issues.replaceChildren();
  status.dataset.state = "idle";
  if (status.textContent !== message) status.textContent = message;
}

function run() {
  const result = validateJsonLines(source.value, {ignoreBlankLines: ignore.checked});
  reset(result.state === "empty" ? "Chưa có dữ liệu để kiểm tra." : "");
  if (result.state === "empty") return;
  if (result.state === "too_large") {
    status.dataset.state = "error";
    status.textContent = "Nội dung vượt giới hạn. Hãy chia nhỏ ở vị trí xuống dòng rồi thử lại.";
    return;
  }

  for (const [id, value] of [
    ["jsonlLineCount", result.lines],
    ["jsonlValidCount", result.valid],
    ["jsonlInvalidCount", result.invalid],
    ["jsonlIgnoredCount", result.ignored],
  ]) byId(id).textContent = String(value);
  metrics.hidden = false;

  if (result.state === "valid") {
    status.dataset.state = "success";
    status.textContent = result.ignored ? "Mọi dòng không trống đều hợp lệ." : "Mọi dòng đều hợp lệ.";
    return;
  }
  if (result.state === "no_records") {
    status.textContent = "Chỉ có dòng trống đã bỏ qua; không có bản ghi JSON.";
    return;
  }

  status.dataset.state = "error";
  status.textContent = "Có " + result.invalid + " dòng lỗi. Chọn một dòng để sửa.";
  const entries = document.createDocumentFragment();
  for (const issue of result.issues) {
    const row = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "text-button";
    button.textContent = "Dòng " + issue.line;
    button.addEventListener("click", () => {
      source.focus();
      source.setSelectionRange(issue.start, issue.end);
      const lineHeight = Number.parseFloat(getComputedStyle(source).lineHeight);
      if (Number.isFinite(lineHeight)) source.scrollTop = Math.max(0, (issue.line - 2) * lineHeight);
    });
    const detail = document.createElement("span");
    detail.textContent = explanation[issue.code];
    row.append(button, detail);
    entries.append(row);
  }
  issues.replaceChildren(entries);
  issues.hidden = false;
  if (result.issues.length < result.invalid) {
    truncated.textContent = "Hiển thị " + result.issues.length + " dòng lỗi đầu tiên.";
    truncated.hidden = false;
  }
}

const changed = () => reset(source.value ? "Nội dung hoặc tùy chọn đã đổi. Hãy chọn Kiểm tra để cập nhật." : undefined);
source.addEventListener("input", changed);
ignore.addEventListener("change", changed);
byId("jsonlCheck").addEventListener("click", run);
byId("jsonlSample").addEventListener("click", () => {
  source.value = sample;
  ignore.checked = false;
  run();
});
byId("jsonlClear").addEventListener("click", () => {
  source.value = "";
  reset();
  source.focus();
});
