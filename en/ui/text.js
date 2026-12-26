(() => {
    const {byId, main, tool, status} = toolUI;
    const count = tool === 'word-count';
    const dedupe = tool === 'remove-duplicates';
    const options = count ? '' : dedupe ? `
        <label><input type="checkbox" id="trim" checked> Ignore outer spaces</label>
        <label><input type="checkbox" id="ignore"> Ignore case</label>
        <label><input type="checkbox" id="blank" checked> Skip blank lines</label>` :
        '<label>Mode <select id="mode"><option value="encode">Encode</option><option value="decode">Decode</option></select></label><button id="swap">Swap input and output</button>';
    main.innerHTML = `<div class="toolbar">${options}<button id="clear">Clear</button></div>
        <div class="split">
        <label>Input<textarea id="source" spellcheck="false" placeholder="Type or paste text here"></textarea></label>
        ${count ? '<dl id="counts" aria-live="polite"></dl>' :
        '<label>Output<textarea id="output" readonly placeholder="Results appear here"></textarea></label>'}
        </div>
        <div class="toolbar"><p id="notice" role="status"></p><button class="primary" id="copy">Copy ${count?'counts':'result'}</button></div>`;
    const source = byId('source'), output = byId('output'), mode = byId('mode');
    const encoder = new TextEncoder();
    function transform(text) {
        const encode = mode.value === 'encode';
        if (tool === 'url-encode') return encode ? encodeURIComponent(text) : decodeURIComponent(text);
        if (!encode) {
            const bytes = Uint8Array.from(atob(text), c => c.charCodeAt(0));
            return new TextDecoder('utf-8',{fatal:true, ignoreBOM:true}).decode(bytes);
        }
        const bytes = encoder.encode(text);
        let binary = '';
        for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
        return btoa(binary);
    }
    function update() {
        const text = source.value;
        status('');
        if (count) {
            const values = {
                'Characters': Array.from(text).length,
                'Without whitespace': Array.from(text.replace(/\s/g,'')).length,
                'Han characters': (text.match(/\p{Script=Han}/gu)||[]).length,
                'English words': (text.match(/[a-z]+(?:['’][a-z]+)*/gi)||[]).length,
                'Lines': text ? text.split('\n').length : 0,
                'UTF-8 bytes': encoder.encode(text).length
            };
            byId('counts').innerHTML = Object.entries(values).map(([k,v]) =>
                '<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('');
        } else if (dedupe) {
            const seen = new Set();
            const lines = text ? text.split('\n') : [];
            const kept = lines.filter(line => {
                if (byId('blank').checked && !line.trim()) return false;
                let key = byId('trim').checked ? line.trim() : line;
                if (byId('ignore').checked) key = key.toLowerCase();
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });
            output.value = kept.join('\n');
            status('Kept ' + kept.length + ' lines. Removed ' + (lines.length-kept.length) + ' lines');
        } else {
            try { output.value = transform(text); }
            catch {
                output.value = '';
                status('Check the encoding and input text.',true);
            }
            byId('swap').disabled = !output.value;
        }
        byId('copy').disabled = count ? !text : !output.value;
    }
    main.oninput = update;
    byId('clear').onclick = () => { source.value = ''; update(); source.focus(); };
    if (mode) byId('swap').onclick = () => {
        source.value = output.value;
        mode.value = mode.value === 'encode' ? 'decode' : 'encode';
        update();
    };
    byId('copy').onclick = async () => {
        try {
            await navigator.clipboard.writeText(count ? byId('counts').innerText : output.value);
            status('Copied');
        } catch {
            if (output) output.select();
            status('Clipboard unavailable. Select the result and copy it manually.', true);
        }
    };
    update();
})();