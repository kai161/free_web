(() => {
    const {byId, status, download, pageList} = toolUI;
    const input = byId('fileInput'), zone = byId('dropZone');
    const panel = byId('controlPanel'), settings = byId('settings');
    const cover = byId('cover'), pages = byId('pages');
    const convert = byId('btnConvertAll'), stop = byId('stop');
    const progress = byId('convertStatus'), grid = byId('imageGrid');
    const zip = byId('downloadZip'), results = byId('results');
    const passwordForm = byId('passwordForm'), password = byId('pdfPassword');
    const files = [];
    let task, doc, baseName, operation;
    const size = bytes => bytes < 1000000 ? (bytes / 1000).toFixed(1) + ' KB' : (bytes / 1000000).toFixed(1) + ' MB';

    function clearResults() {
        for (const file of files) {
            URL.revokeObjectURL(file.url);
            URL.revokeObjectURL(file.preview);
        }
        files.length = 0;
        grid.replaceChildren();
        results.hidden = zip.hidden = progress.hidden = true;
    }

    async function releaseDocument() {
        clearResults();
        doc = null;
        pages.value = '';
        cover.width = cover.height = 0;
        panel.hidden = true;
        if (task) {
            const previous = task;
            task = null;
            await previous.destroy();
        }
    }

    function requestPassword(respond, incorrect, cancel) {
        passwordForm.hidden = false;
        password.focus();
        status(incorrect ? '密码不正确，请重新输入。' : '这份 PDF 需要打开密码。', incorrect);
        function finish(value) {
            password.value = '';
            passwordForm.hidden = true;
            passwordForm.onsubmit = null;
            byId('cancelPassword').onclick = null;
            status('正在读取 PDF…');
            respond(value);
        }
        passwordForm.onsubmit = event => {
            event.preventDefault();
            finish(password.value);
        };
        byId('cancelPassword').onclick = () => {
            cancel();
            finish(new Error('Cancelled'));
        };
    }

    async function select(selected) {
        if (!selected.length || input.disabled) return;
        const [file] = selected;
        if (selected.length !== 1 || (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf')) {
            status('请一次选择一份 PDF 文件。', true);
            return;
        }
        input.disabled = true;
        zone.hidden = true;
        status('正在读取 PDF…');
        let loaded = false, cancelled = false;
        try {
            await releaseDocument();
            await pdfRender.ready();
            loaded = true;
            task = pdfRender.open(new Uint8Array(await file.arrayBuffer()), (respond, incorrect) => {
                requestPassword(respond, incorrect, () => { cancelled = true; });
            });
            doc = await task.promise;
            if (!doc.numPages) throw new Error('Empty document');
            baseName = file.name.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 100) || 'PDF';
            byId('fileName').textContent = file.name;
            byId('pageCount').textContent = doc.numPages + ' 页 · ' + size(file.size);
            panel.hidden = false;
            settings.disabled = true;
            updateOptions();
            try {
                await pdfRender.render(doc, 1, {cover});
                cover.parentElement.hidden = false;
                status('');
            } catch {
                cover.parentElement.hidden = true;
                status('首页预览不可用，仍可指定其他页码转换。', true);
            }
            settings.disabled = false;
        } catch {
            await releaseDocument();
            zone.hidden = false;
            passwordForm.hidden = true;
            if (cancelled) status('已取消打开文档。');
            else status(loaded ? '无法读取 PDF，请确认文件完整且格式正确。' : '渲染组件加载失败，请刷新页面后重试。', true);
        } finally {
            input.disabled = false;
        }
    }

    zone.onclick = byId('changeFile').onclick = () => input.click();
    input.onchange = () => {
        const selected = [...input.files];
        input.value = '';
        select(selected);
    };
    const work = byId('work');
    work.ondragover = event => {
        event.preventDefault();
        if (!input.disabled) zone.classList.add('over');
    };
    work.ondragleave = () => zone.classList.remove('over');
    work.ondrop = event => {
        event.preventDefault();
        zone.classList.remove('over');
        select([...event.dataTransfer.files]);
    };

    function selection() {
        const text = pages.value.trim() || '1-' + doc.numPages;
        const indices = pageList(text, doc.numPages);
        // Keep the requested order and avoid duplicate filenames in ZIPs.
        return indices && [...new Set(indices)].map(index => index + 1);
    }

    function updateOptions() {
        clearResults();
        const numbers = selection();
        pages.setAttribute('aria-invalid', !numbers);
        convert.disabled = !numbers;
        convert.textContent = numbers ? '转换 ' + numbers.length + ' 页' : '开始转换';
        status(numbers ? '' : '请输入 1 至 ' + doc.numPages + ' 之间的页码或范围，每批最多 10000 页。', !numbers);
    }
    settings.oninput = updateOptions;

    function start(count, stopLabel) {
        operation = new AbortController();
        input.disabled = settings.disabled = zip.disabled = true;
        progress.max = count;
        progress.value = 0;
        progress.hidden = stop.hidden = stop.disabled = false;
        stop.textContent = stopLabel;
        return operation.signal;
    }

    stop.onclick = () => {
        stop.disabled = true;
        operation.abort();
        status('正在停止…');
    };

    function finish() {
        operation = null;
        settings.disabled = input.disabled = zip.disabled = false;
        stop.hidden = progress.hidden = true;
        zip.hidden = files.length < 2;
    }

    function addImage(number, format, image) {
        const name = baseName + '-' + String(number).padStart(Math.max(3, String(doc.numPages).length), '0') + '.' + format;
        const url = URL.createObjectURL(image.blob);
        const preview = URL.createObjectURL(image.thumb);
        files.push({name, url, preview, blob:image.blob});
        const card = document.createElement('figure');
        card.innerHTML = '<img loading="lazy"><figcaption><strong></strong><span class="image-info"></span></figcaption><a></a>';
        const img = card.querySelector('img');
        img.src = preview;
        img.alt = '第 ' + number + ' 页缩略图';
        card.querySelector('strong').textContent = '第 ' + number + ' 页';
        card.querySelector('.image-info').textContent = image.width + ' × ' + image.height + ' px · ' + size(image.blob.size);
        const link = card.querySelector('a');
        link.href = url;
        link.download = name;
        link.textContent = '下载 ' + format.toUpperCase();
        link.setAttribute('aria-label', '下载第 ' + number + ' 页 ' + format.toUpperCase());
        grid.append(card);
        results.hidden = false;
        byId('resultTitle').textContent = '已生成 ' + files.length + ' 张图片';
    }

    convert.onclick = async () => {
        const numbers = selection();
        if (!numbers || operation) return;
        clearResults();
        const signal = start(numbers.length, '停止转换');
        const format = byId('formatSelect').value;
        const scale = Number(byId('qualitySelect').value);
        let current, total = 0;
        try {
            for (current of numbers) {
                status('正在转换第 ' + current + ' 页，已完成 ' + files.length + ' / ' + numbers.length);
                const image = await pdfRender.render(doc, current, {format, scale, signal});
                signal.throwIfAborted();
                total += image.blob.size;
                if (total > 256 * 1024 * 1024) {
                    status('本批图片已达容量上限，请先下载已生成的图片，再从第 ' + current + ' 页分批转换。', true);
                    return;
                }
                addImage(current, format, image);
                progress.value = files.length;
            }
            status('转换完成，共 ' + files.length + ' 张 · ' + size(total));
        } catch (error) {
            if (signal.aborted) status('已停止转换，保留已生成的 ' + files.length + ' 张图片。');
            else status('第 ' + current + ' 页转换失败。' + (error instanceof RangeError ? error.message :
                '请降低分辨率，或指定其他页面重试。'), true);
        } finally {
            finish();
        }
    };

    zip.onclick = async () => {
        if (operation || files.length < 2) return;
        const signal = start(files.length, '停止打包');
        status('正在打包图片…');
        try {
            const blob = await pdfRender.archive(files, signal, () => { progress.value++; });
            download(blob, baseName + '.zip');
            status('ZIP 已生成，共 ' + files.length + ' 张图片 · ' + size(blob.size));
        } catch {
            if (signal.aborted) status('已停止打包，可以继续逐张下载。');
            else status('打包失败，请逐张下载，或分批转换更少的页面。', true);
        } finally {
            finish();
        }
    };
})();
