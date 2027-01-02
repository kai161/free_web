// Keep the renderer, codecs, fonts and ZIP writer off the initial page load.
const pdfRender = (() => {
    const base = new URL('../../ui/pdfjs/', document.currentScript.src);
    const scripts = new Map();
    function load(name) {
        if (!scripts.has(name)) {
            const script = document.createElement('script');
            script.src = new URL(name, base).href;
            scripts.set(name, new Promise((resolve, reject) => {
                script.onload = resolve;
                script.onerror = () => {
                    scripts.delete(name);
                    script.remove();
                    reject(new Error('Could not load the component. Check your connection.'));
                };
                document.head.appendChild(script);
            }));
        }
        return scripts.get(name);
    }

    // PDF.js requests a resource by kind and filename. Only load known,
    // same-origin packs, never a URL or script supplied by the document.
    globalThis.pdfAssets = Object.create(null);
    const packs = new Map([
        ['cMapUrl', 'cmaps.js'],
        ['standardFontDataUrl', 'standard_fonts.js'],
        ['wasmUrl', 'wasm.js'],
    ]);
    class LocalData {
        async fetch({kind, filename}) {
            if (!packs.has(kind)) throw new Error('Unknown PDF resource');
            await load(packs.get(kind));
            const pack = globalThis.pdfAssets[kind];
            if (!Object.hasOwn(pack, filename)) throw new Error('Missing PDF resource');
            return Uint8Array.from(atob(pack[filename]), c => c.charCodeAt(0));
        }
    }

    async function ready() {
        await load('pdf.min.js');
        // Local files cannot start module workers. PDF.js can run the same
        // parser on the main thread when its worker script is preloaded.
        if (location.protocol === 'file:') await load('pdf.worker.min.js');
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.js', base).href;
    }

    function open(data, onPassword) {
        const task = pdfjsLib.getDocument({
            data,
            BinaryDataFactory: LocalData,
            useWorkerFetch: false,
            wasmUrl: base.href,
            useSystemFonts: true,
            stopAtErrors: true,
        });
        task.onPassword = (respond, reason) => {
            onPassword(respond, reason === pdfjsLib.PasswordResponses.INCORRECT_PASSWORD);
        };
        return task;
    }

    function encode(canvas, type, quality) {
        return new Promise((resolve, reject) => {
            canvas.toBlob(blob => {
                if (blob && blob.type === type) resolve(blob);
                else reject(new Error('Could not encode the image. Lower the resolution.'));
            }, type, quality);
        });
    }

    // Canvas exports normally carry 96 DPI. Preserve the selected physical
    // scale for print as well as the pixel dimensions, without re-encoding.
    function physicalSizeChunk(dpi) {
        const chunk = new Uint8Array(21);
        const view = new DataView(chunk.buffer);
        view.setUint32(0, 9);
        chunk.set([112, 72, 89, 115], 4); // pHYs
        const ppm = Math.round(dpi / 0.0254);
        view.setUint32(8, ppm);
        view.setUint32(12, ppm);
        chunk[16] = 1;
        let crc = -1;
        for (const byte of chunk.subarray(4, 17)) {
            crc ^= byte;
            for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
        }
        view.setUint32(17, ~crc);
        return chunk;
    }

    async function setDensity(blob, dpi) {
        const header = new Uint8Array(await blob.slice(0, 65536).arrayBuffer());
        if (blob.type === 'image/jpeg') {
            // The JFIF APP0 marker, when present, immediately follows SOI.
            const jfif = [0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 1,
                dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0];
            const hasJfif = header[2] === 0xff && header[3] === 0xe0 &&
                header[6] === 74 && header[7] === 70 && header[8] === 73 && header[9] === 70;
            if (hasJfif) {
                return new Blob([blob.slice(0, 13), new Uint8Array(jfif.slice(11, 16)), blob.slice(18)], {type: blob.type});
            }
            return new Blob([blob.slice(0, 2), new Uint8Array(jfif), blob.slice(2)], {type: blob.type});
        }
        const view = new DataView(header.buffer);
        let offset = 33; // Signature and fixed-size IHDR
        while (offset + 8 <= header.length) {
            const kind = view.getUint32(offset + 4);
            if (kind === 0x70485973) { // pHYs
                return new Blob([blob.slice(0, offset), physicalSizeChunk(dpi),
                    blob.slice(offset + 12 + view.getUint32(offset))], {type: blob.type});
            }
            if (kind === 0x49444154) break; // IDAT
            offset += view.getUint32(offset) + 12;
        }
        return new Blob([blob.slice(0, 33), physicalSizeChunk(dpi), blob.slice(33)], {type: blob.type});
    }

    function thumbnail(canvas) {
        const small = document.createElement('canvas');
        const scale = Math.min(1, 400 / Math.max(canvas.width, canvas.height));
        small.width = Math.max(1, Math.round(canvas.width * scale));
        small.height = Math.max(1, Math.round(canvas.height * scale));
        const ctx = small.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(canvas, 0, 0, small.width, small.height);
        return small;
    }

    // Only one full-size canvas is live. PDF.js handles crop boxes, user
    // units and the page's intrinsic rotation when building the viewport.
    async function render(doc, number, {cover, format, scale, signal, pdfQuality}) {
        const page = await doc.getPage(number);
        const canvas = cover || document.createElement('canvas');
        try {
            signal?.throwIfAborted();
            if (cover) {
                const size = page.getViewport({scale: 1});
                scale = 760 / Math.max(size.width, size.height);
            }
            const viewport = page.getViewport({scale});
            const width = Math.max(1, Math.round(viewport.width));
            const height = Math.max(1, Math.round(viewport.height));
            if (width * height > 16000000 || Math.max(width, height) > 8192) {
                throw new RangeError('Page too large. Lower the resolution or skip this page.');
            }
            canvas.width = width;
            canvas.height = height;
            const canvasContext = canvas.getContext('2d', {alpha: false});
            const task = page.render({canvasContext, viewport, background: '#fff'});
            const cancel = () => task.cancel();
            signal?.addEventListener('abort', cancel, {once: true});
            try {
                await task.promise;
            } finally {
                signal?.removeEventListener('abort', cancel);
            }
            if (cover) return;
            signal.throwIfAborted();
            const type = format === 'png' ? 'image/png' : 'image/jpeg';
            const encoded = await encode(canvas, type, pdfQuality ?? 0.92);
            if (pdfQuality !== undefined) {
                return {blob:encoded, width:viewport.width/scale, height:viewport.height/scale};
            }
            const blob = await setDensity(encoded, Math.round(scale * 72));
            const preview = thumbnail(canvas);
            try {
                return {width, height, blob, thumb: await encode(preview, 'image/jpeg', 0.84)};
            } finally {
                preview.width = preview.height = 0;
            }
        } finally {
            if (!cover) canvas.width = canvas.height = 0;
            page.cleanup();
        }
    }

    async function archive(files, signal, onProgress) {
        await load('zip.min.js');
        const parts = [];
        const zip = new pdfZip.Zip((error, data) => {
            if (error) throw error;
            parts.push(data);
        });
        try {
            for (const file of files) {
                signal.throwIfAborted();
                // PNG and JPEG are already compressed. Store each file once.
                const entry = new pdfZip.ZipPassThrough(file.name);
                zip.add(entry);
                entry.push(new Uint8Array(await file.blob.arrayBuffer()), true);
                onProgress();
            }
            signal.throwIfAborted();
            zip.end();
            return new Blob(parts, {type: 'application/zip'});
        } finally {
            zip.terminate();
        }
    }
    return {ready, open, render, archive};
})();
