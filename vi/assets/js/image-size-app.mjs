import { integer, gcd, compareDimensions, signatureMime, MAX_FILE_BYTES } from "./image-size-core.mjs";

const get = id => document.getElementById(id);
const picker = get("imageFile"), status = get("imageStatus"), preset = get("ratioPreset");
const format = value => value.toLocaleString("vi-VN");
const pixels = (width, height) => format(width) + " × " + format(height) + " px";
const formats = { "image/jpeg": "JPG", "image/png": "PNG", "image/webp": "WebP" };
let current = null, generation = 0, previewUrl = null;

function announce(message, state = "") {
  status.textContent = message;
  status.dataset.state = state;
}

function releasePreview() {
  get("imagePreview").hidden = true;
  get("imagePreview").removeAttribute("src");
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
}

function begin() {
  ++generation;
  current = null;
  releasePreview();
  get("measurement").hidden = true;
  get("clearImage").hidden = false;
  return generation;
}

function render() {
  get("customRatio").hidden = preset.value !== "custom";
  if (!current) return;
  const { width, height, formatName, name, example } = current;
  const divisor = gcd(width, height);
  get("imageName").textContent = name;
  get("dimensions").textContent = pixels(width, height);
  get("actualRatio").textContent = format(width / divisor) + ":" + format(height / divisor);
  get("imageFormat").textContent = formatName;
  get("measurement").hidden = false;

  let [ratioW, ratioH] = preset.value.split(":").map(Number);
  if (preset.value === "custom") {
    ratioW = integer(get("ratioWidth").value, 10000);
    ratioH = integer(get("ratioHeight").value, 10000);
  }
  const ratioCheck = get("ratioCheck"), crop = get("cropHint");
  crop.hidden = true;
  if (!ratioW || !ratioH) {
    ratioCheck.textContent = "Nhập hai số nguyên từ 1 đến 10.000 cho tỷ lệ tùy chỉnh.";
    ratioCheck.dataset.state = "error";
  } else {
    const tolerance = Number(get("ratioTolerance").value);
    const check = compareDimensions(width, height, ratioW, ratioH, tolerance);
    const label = format(ratioW) + ":" + format(ratioH);
    ratioCheck.dataset.state = check.matches ? "success" : "error";
    if (check.exact) {
      ratioCheck.textContent = "Khớp chính xác tỷ lệ " + label + ".";
    } else {
      const deviation = check.deviationPercent.toLocaleString("vi-VN", { maximumFractionDigits: 3 });
      const direction = check.direction > 0 ? "Rộng hơn" : "Hẹp hơn";
      const suffix = check.matches ? " Nằm trong mức cho phép 1%, nhưng không khớp tuyệt đối." : " Không khớp theo mức đã chọn.";
      ratioCheck.textContent = direction + " tỷ lệ " + label + " khoảng " + (deviation === "0" ? "dưới 0,001" : deviation) + "%." + suffix;
      if (check.crop) {
        crop.textContent = "Kích thước cắt lớn nhất đúng tỷ lệ, không phóng to: " + pixels(...check.crop) + ". Công cụ không cắt hoặc sửa ảnh.";
      } else {
        crop.textContent = "Ảnh quá nhỏ để cắt ra tỷ lệ này theo số pixel nguyên mà không phóng to.";
      }
      crop.hidden = false;
    }
  }

  const expectedWidth = get("expectedWidth").value.trim(), expectedHeight = get("expectedHeight").value.trim();
  const widthTarget = expectedWidth ? integer(expectedWidth) : null, heightTarget = expectedHeight ? integer(expectedHeight) : null;
  const sizeCheck = get("sizeCheck");
  sizeCheck.hidden = !expectedWidth && !expectedHeight;
  if (!sizeCheck.hidden) {
    if ((expectedWidth && !widthTarget) || (expectedHeight && !heightTarget)) {
      sizeCheck.textContent = "Mỗi kích thước cần là số nguyên từ 1 đến 100.000 px.";
      sizeCheck.dataset.state = "error";
    } else {
      const wrong = [];
      if (widthTarget !== null && width !== widthTarget) wrong.push("rộng " + format(widthTarget) + " px");
      if (heightTarget !== null && height !== heightTarget) wrong.push("cao " + format(heightTarget) + " px");
      sizeCheck.textContent = wrong.length ? "Chưa đúng kích thước yêu cầu: " + wrong.join(", ") + "." : "Khớp các kích thước pixel đã nhập.";
      sizeCheck.dataset.state = wrong.length ? "error" : "success";
    }
  }
  announce(example ? "Đang xem số đo mẫu 1.200 × 630 px." : "Đã đọc ảnh trên thiết bị.", "success");
}

function decode(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve([image.naturalWidth, image.naturalHeight]);
    image.onerror = reject;
    image.src = url;
  });
}

picker.addEventListener("change", async () => {
  const file = picker.files?.[0];
  if (!file) return;
  const ticket = begin();
  if (file.size > MAX_FILE_BYTES) {
    announce("Ảnh lớn hơn 16 MiB. Hãy chọn tệp nhỏ hơn.", "error");
    return;
  }
  announce("Đang đọc ảnh…");
  let url;
  try {
    const mime = signatureMime(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
    if (ticket !== generation) return;
    if (!mime) {
      announce("Không nhận ra tệp JPG, PNG hoặc WebP. Hãy chọn ảnh đúng định dạng.", "error");
      return;
    }

    url = URL.createObjectURL(file.slice(0, file.size, mime));
    previewUrl = url;
    const [width, height] = await decode(url);
    if (ticket !== generation) return;
    if (!integer(width) || !integer(height)) throw new RangeError("dimension");
    current = { width, height, formatName: formats[mime], name: file.name };
    get("imagePreview").src = url;
    get("imagePreview").hidden = false;
    render();
  } catch {
    if (ticket === generation) {
      releasePreview();
      announce("Không đọc được kích thước ảnh. Tệp có thể hỏng hoặc vượt giới hạn trình duyệt.", "error");
    }
  }
});

get("sampleImage").addEventListener("click", () => {
  begin();
  picker.value = "";
  current = { width: 1200, height: 630, formatName: "Dữ liệu mẫu", name: "Ảnh bìa mẫu", example: true };
  render();
});
get("clearImage").addEventListener("click", () => {
  begin();
  picker.value = "";
  get("clearImage").hidden = true;
  announce("Chọn ảnh hoặc thử số đo mẫu.");
  picker.focus();
});
for (const id of ["ratioPreset", "ratioTolerance", "ratioWidth", "ratioHeight", "expectedWidth", "expectedHeight"]) {
  get(id).addEventListener("input", render);
}
render();
