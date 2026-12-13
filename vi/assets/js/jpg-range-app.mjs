import {signatureMime, MAX_FILE_BYTES} from './image-size-core.mjs';
import {checkRange, parseRange, compressionFragment, readCompressionFragment} from './jpg-range-core.mjs';

const $ = id => document.getElementById(id);
const low = $('minKB'), high = $('maxKB');
const fmt = new Intl.NumberFormat('vi-VN');
let measurement = null;
let revision = 0;
const initialRange = readCompressionFragment(location.hash);
if (initialRange) { low.value = initialRange.low; high.value = initialRange.high; }
const action = $('compressionAction');
const actionLink = $('compressionLink');

function status(text, state = '') {
  action.hidden = true;
  actionLink.removeAttribute('href');
  $('status').textContent = text;
  $('status').dataset.state = state;
}
function render() {
  const range = parseRange(low.value, high.value);
  const preview = $('effectiveLimits');
  const summary = range
    ? `Khoảng áp dụng: ${fmt.format(range.min)}–${fmt.format(range.max)} byte.`
    : 'Chưa có khoảng dung lượng hợp lệ.';
  if (preview.textContent !== summary) preview.textContent = summary;
  if (!measurement) return;
  const { bytes, width, height } = measurement;
  $('fileSize').textContent = fmt.format(bytes) + ' byte';
  $('dimensions').textContent = width + ' × ' + height + ' px';
  $('measurement').hidden = false;
  const result = checkRange(bytes, low.value, high.value);
  if (result === 'invalid') status('Nhập khoảng KB hợp lệ, với mức tối đa lớn hơn 0 và không nhỏ hơn mức tối thiểu.', 'error');
  if (result === 'below') status('JPG đọc được, nhưng dung lượng dưới mức tối thiểu. Chọn bản gốc có chất lượng cao hơn thay vì nén tiếp.', 'error');
  if (result === 'above') {
    const fragment = compressionFragment(low.value, high.value);
    status(fragment
      ? 'JPG đọc được, nhưng dung lượng vượt mức tối đa.'
      : 'JPG vượt mức tối đa. Mức đã nhập nằm ngoài khoảng mục tiêu của công cụ nén.', 'error');
    if (fragment) {
      actionLink.href = 'nen-anh.html' + fragment;
      action.hidden = false;
    }
  }
  if (result === 'in-range') status('JPG đọc được và nằm trong khoảng dung lượng. Kết quả này không xác nhận ảnh đạt toàn bộ yêu cầu hồ sơ.', 'success');
}
async function choose(file) {
  const token = ++revision;
  measurement = null;
  $('measurement').hidden = true;
  $('clear').hidden = !file;
  if (!file) return status('Chọn một tệp JPG để bắt đầu.');
  if (file.size > MAX_FILE_BYTES) return status('Tệp lớn hơn giới hạn đọc 16 MiB của công cụ.', 'error');
  status('Đang kiểm tra trên thiết bị…');
  let url;
  try {
    const bytes = new Uint8Array(await file.slice(0,8).arrayBuffer());
    if (token !== revision) return;
    if (signatureMime(bytes) !== 'image/jpeg') return status('Dữ liệu tệp không phải JPG. Chỉ đổi đuôi tên tệp không chuyển được định dạng.', 'error');
    // Force JPEG MIME for loading; the tested signature, not the filename or supplied type, is authoritative.
    url = URL.createObjectURL(file.slice(0,file.size,'image/jpeg'));
    const image = new Image();
    image.src = url;
    await image.decode();
    if (token !== revision) return;
    measurement = { bytes:file.size, width:image.naturalWidth, height:image.naturalHeight };
    render();
  } catch {
    if (token === revision) status('Không đọc được ảnh JPG này. Hãy chọn một bản JPG khác.', 'error');
  } finally { if (url) URL.revokeObjectURL(url); }
}
$('file').addEventListener('change', e => choose(e.currentTarget.files[0]));
$('clear').addEventListener('click', () => { $('file').value = ''; choose(); $('file').focus(); });
$('hskPreset').addEventListener('click', () => { low.value='20'; high.value='500'; render(); });
for (const field of [low,high]) field.addEventListener('input',render);

render();
