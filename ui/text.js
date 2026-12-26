(() => {
    const {byId, main, tool, status} = toolUI;
    const count = tool === 'word-count';
    const dedupe = tool === 'remove-duplicates';
    const options = count ? '' : dedupe ? `
        <label><input type="checkbox" id="trim" checked> 忽略首尾空格</label>
        <label><input type="checkbox" id="ignore"> 忽略大小写</label>
        <label><input type="checkbox" id="blank" checked> 过滤空行</label>` :
        '<label>转换方式 <select id="mode"><option value="encode">编码</option><option value="decode">解码</option></select></label><button id="swap">交换输入和结果</button>';
    main.innerHTML = `<div class="toolbar">${options}<button id="clear">清空</button></div>
        <div class="split">
        <label>输入文本<textarea id="source" spellcheck="false" placeholder="在这里输入或粘贴文本"></textarea></label>
        ${count ? '<dl id="counts" aria-live="polite"></dl>' :
        '<label>处理结果<textarea id="output" readonly placeholder="结果将自动显示在这里"></textarea></label>'}
        </div>
        <div class="toolbar"><p id="notice" role="status"></p><button class="primary" id="copy">复制${count?'统计':'结果'}</button></div>`;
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
                '字符总数': Array.from(text).length,
                '不含空白': Array.from(text.replace(/\s/g,'')).length,
                '汉字': (text.match(/\p{Script=Han}/gu)||[]).length,
                '英文单词': (text.match(/[a-z]+(?:['’][a-z]+)*/gi)||[]).length,
                '行数': text ? text.split('\n').length : 0,
                'UTF-8 字节': encoder.encode(text).length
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
            status('保留 ' + kept.length + ' 行，移除 ' + (lines.length-kept.length) + ' 行');
        } else {
            try { output.value = transform(text); }
            catch {
                output.value = '';
                status('无法转换，请检查编码方式与输入内容。',true);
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
            status('已复制');
        } catch {
            if (output) output.select();
            status('浏览器没有授予剪贴板权限，请手动复制。', true);
        }
    };
    update();
})();