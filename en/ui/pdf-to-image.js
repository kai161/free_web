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
        status(incorrect ? 'Incorrect password. Try again.' : 'Enter the password to open this PDF.', incorrect);
        function finish(value) {
            password.value = '';
            passwordForm.hidden = true;
            passwordForm.onsubmit = null;
            byId('cancelPassword').onclick = null;
            status('Reading PDF…');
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
            status('Choose one PDF at a time.', true);
            return;
        }
        input.disabled = true;
        zone.hidden = true;
        status('Reading PDF…');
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
            byId('pageCount').textContent = doc.numPages + ' pages · ' + size(file.size);
            panel.hidden = false;
            settings.disabled = true;
            updateOptions();
            try {
                await pdfRender.render(doc, 1, {cover});
                cover.parentElement.hidden = false;
                status('');
            } catch {
                cover.parentElement.hidden = true;
                status('Preview unavailable. You can still select other pages.', true);
            }
            settings.disabled = false;
        } catch {
            await releaseDocument();
            zone.hidden = false;
            passwordForm.hidden = true;
            if (cancelled) status('Opening cancelled.');
            else status(loaded ? 'Unable to read the PDF. Check that the file is complete.' : 'Could not load the renderer. Reload the page.', true);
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
        convert.textContent = numbers ? 'Convert ' + numbers.length + (numbers.length === 1 ? ' page' : ' pages') : 'Start conversion';
        status(numbers ? '' : 'Enter a page number or range from 1 to ' + doc.numPages + '. Maximum 10,000 pages per batch.', !numbers);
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
        status('Stopping…');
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
        img.alt = 'Page ' + number + ' preview';
        card.querySelector('strong').textContent = 'Page ' + number;
        card.querySelector('.image-info').textContent = image.width + ' × ' + image.height + ' px · ' + size(image.blob.size);
        const link = card.querySelector('a');
        link.href = url;
        link.download = name;
        link.textContent = 'Download ' + format.toUpperCase();
        link.setAttribute('aria-label', 'Download page ' + number + ' as ' + format.toUpperCase());
        grid.append(card);
        results.hidden = false;
        byId('resultTitle').textContent = 'Created ' + files.length + (files.length === 1 ? ' image' : ' images');
    }

    convert.onclick = async () => {
        const numbers = selection();
        if (!numbers || operation) return;
        clearResults();
        const signal = start(numbers.length, 'Stop');
        const format = byId('formatSelect').value;
        const scale = Number(byId('qualitySelect').value);
        let current, total = 0;
        try {
            for (current of numbers) {
                status('Converting page ' + current + ' · Done ' + files.length + ' / ' + numbers.length);
                const image = await pdfRender.render(doc, current, {format, scale, signal});
                signal.throwIfAborted();
                total += image.blob.size;
                if (total > 256 * 1024 * 1024) {
                    status('Batch limit reached. Download these images and resume at page ' + current + '.', true);
                    return;
                }
                addImage(current, format, image);
                progress.value = files.length;
            }
            status('Converted ' + files.length + (files.length === 1 ? ' image · ' : ' images · ') + size(total));
        } catch (error) {
            if (signal.aborted) status('Stopped. Saved ' + files.length + ' images.');
            else status('Page ' + current + ' failed.' + (error instanceof RangeError ? error.message :
                'Lower the resolution or try different pages.'), true);
        } finally {
            finish();
        }
    };

    zip.onclick = async () => {
        if (operation || files.length < 2) return;
        const signal = start(files.length, 'Stop');
        status('Creating ZIP…');
        try {
            const blob = await pdfRender.archive(files, signal, () => { progress.value++; });
            download(blob, baseName + '.zip');
            status('ZIP ready · ' + files.length + (files.length === 1 ? ' image · ' : ' images · ') + size(blob.size));
        } catch {
            if (signal.aborted) status('ZIP cancelled. Individual images are still available.');
            else status('Try downloading fewer pages or individual images.', true);
        } finally {
            finish();
        }
    };
})();
