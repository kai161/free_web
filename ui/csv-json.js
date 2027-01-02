(() => {
    const {main, byId, status, download} = toolUI;
    const t = toolUI.text;
    const separators = [',', ';', '\t'];
    const names = [t('逗号', 'Comma'), t('分号', 'Semicolon'), t('制表符', 'Tab')];
    main.innerHTML = `
        <div class="toolbar">
            <label>${t('方向','Direction')}<select id="direction">
                <option>CSV → JSON</option><option>JSON → CSV</option>
            </select></label>
            <label>${t('分隔符','Delimiter')}<select id="delimiter">
                <option>${t('自动','Auto')}</option>${names.map(name=>'<option>'+name+'</option>').join('')}
            </select></label>
            <label id="headerOption"><input id="header" type="checkbox" checked> ${t('首行为表头','First row as header')}</label>
        </div>
        <div class="split">
            <label>${t('输入','Input')}<textarea id="source" spellcheck="false"></textarea></label>
            <label>${t('结果','Result')}<textarea id="result" readonly spellcheck="false"></textarea></label>
        </div>
        <div class="toolbar">
            <input type="file" id="file" accept=".csv,.tsv,.txt,.json" hidden>
            <button id="open">${t('打开文件','Open file')}</button>
            <button id="sample">${t('示例','Example')}</button>
            <button id="reset">${t('清空','Clear')}</button>
            <button id="copy">${t('复制结果','Copy result')}</button>
            <button id="save" class="primary"></button>
        </div>
        <p id="notice" role="status"></p>
        <div id="preview" hidden tabindex="0"><table>
            <caption>${t('表格预览 · 前 10 行、20 列','Preview · First 10 rows and 20 columns')}</caption>
        </table></div>`;
    const source = byId('source'), result = byId('result'), direction = byId('direction');
    const delimiter = byId('delimiter'), header = byId('header'), file = byId('file');
    const save = byId('save'), copy = byId('copy'), preview = byId('preview');
    const table = preview.querySelector('table');
    const limit = t('请分批处理，每批最多 2 MiB、10 万个单元格。','Split the data into batches of up to 2 MiB and 100,000 cells.');
    const invalidKeys = t('列名不能为空或重复。','Use unique, nonempty column names.');
    const example = [{city:'Zürich',code:'0800'}, {city:'東京',code:'0012'}];
    const fromJSON = () => direction.selectedIndex === 1;
    let output, extension, revision = 0;

    function detect(text) {
        const counts = [0,0,0];
        let quoted = false;
        for (const ch of text) {
            if (ch === '"') quoted = !quoted;
            if (quoted) continue;
            if (ch === '\n' || ch === '\r') break;
            const index = separators.indexOf(ch);
            if (index >= 0) counts[index]++;
        }
        return counts.indexOf(Math.max(...counts));
    }

    function parseCSV(text, sep) {
        const rows = [];
        let row = [], value = '', quoted = false, closed = false, cells = 0;
        const quoteError = t('请检查字段引号，记录号 ','Check quotes at record ');
        for (let i=0; i<=text.length; i++) {
            const ch = text[i];
            if (quoted) {
                if (ch === undefined) throw Error(quoteError + (rows.length+1));
                if (ch !== '"') value += ch;
                else if (text[i+1] === '"') { value += '"'; i++; }
                else { quoted = false; closed = true; }
            } else if (ch === sep || ch === '\r' || ch === '\n' || ch === undefined) {
                if (!row.length && !value && !closed && ch !== sep) continue;
                if (++cells > 100000) throw Error(limit);
                row.push(value);
                value = '';
                closed = false;
                if (ch === sep) continue;
                if (rows.length && row.length !== rows[0].length)
                    throw Error(t('列数不一致，记录号 ','Inconsistent column count at record ') + (rows.length+1));
                rows.push(row);
                row = [];
                if (ch === '\r' && text[i+1] === '\n') i++;
            } else if (closed || (ch === '"' && value)) throw Error(quoteError + (rows.length+1));
            else if (ch === '"') quoted = true;
            else value += ch;
        }
        const keys = header.checked ? rows.shift() : rows[0].map((_,i)=>'column'+(i+1));
        if (keys.some(key=>!key.trim()) || new Set(keys).size !== keys.length) throw Error(invalidKeys);
        // Repeating long headers in every object can expand small inputs enormously.
        if (JSON.stringify(keys).length * rows.length > 8000000)
            throw Error(t('表头过长，请缩短列名或分批处理。','Shorten the column names or convert fewer rows.'));
        output = JSON.stringify(rows.map(row=>Object.fromEntries(keys.map((key,i)=>[key,row[i]]))), null, 2);
        return {keys, rows};
    }

    function parseJSON(text, sep) {
        const data = JSON.parse(text, (_, value) => {
            if (typeof value === 'number' && (!Number.isFinite(value) ||
                (Number.isInteger(value) && !Number.isSafeInteger(value)))) {
                throw Error(t('数字超出安全范围，请用双引号包住长编号。','Number out of range. Put long IDs in double quotes.'));
            }
            return value;
        });
        if (!Array.isArray(data) || !data.length || data.some(item=>!item || typeof item!=='object' || Array.isArray(item)))
            throw Error(t('请输入非空的 JSON 对象数组。','Enter a nonempty JSON array of objects.'));
        const keys = [...new Set(data.flatMap(Object.keys))];
        if (!keys.length || keys.some(key=>!key.trim())) throw Error(invalidKeys);
        if (keys.length * (data.length+1) > 100000) throw Error(limit);
        const rows = data.map(item=>keys.map(key=>{
            if (!Object.hasOwn(item,key) || item[key] == null) return '';
            const value = item[key];
            return typeof value === 'object' ? JSON.stringify(value) : String(value);
        }));
        function escape(value) {
            return !value || value.includes(sep) || /["\r\n]/.test(value)
                ? '"' + value.replaceAll('"','""') + '"' : value;
        }
        output = [keys,...rows].map(row=>row.map(escape).join(sep)).join('\r\n');
        return {keys, rows};
    }

    function convert() {
        revision++;
        const json = fromJSON();
        byId('headerOption').hidden = json;
        source.placeholder = json ? JSON.stringify(example,null,2) : 'city,code\nZürich,0800\n東京,0012';
        const text = source.value.replace(/^\uFEFF/, '');
        const index = delimiter.selectedIndex ? delimiter.selectedIndex-1 : json ? 0 : detect(text.slice(0,65536));
        extension = json ? index===2 ? 'tsv' : 'csv' : 'json';
        save.textContent = t('下载 ','Download ') + extension.toUpperCase();
        save.disabled = copy.disabled = true;
        output = result.value = '';
        preview.hidden = true;
        table.tHead?.remove();
        table.tBodies[0]?.remove();
        status('');
        if (!text.trim()) return;
        try {
            if (new Blob([text]).size > 2*1024*1024) throw Error(limit);
            const {keys, rows} = (json ? parseJSON : parseCSV)(text, separators[index]);
            const head = table.createTHead().insertRow(), body = table.createTBody();
            for (const key of keys.slice(0,20)) head.appendChild(document.createElement('th')).textContent = key;
            for (const row of rows.slice(0,10)) {
                const tr = body.insertRow();
                for (const value of row.slice(0,20)) tr.insertCell().textContent = value;
            }
            preview.hidden = false;
            result.value = output;
            save.disabled = copy.disabled = false;
            status(names[index] + ' · ' + t('行数 ','Rows ') + rows.length + ' · ' + t('列数 ','Columns ') + keys.length);
        } catch (error) {
            status(error instanceof SyntaxError ? t('JSON 语法错误，请检查输入。','Invalid JSON syntax.') : error.message,true);
        }
    }

    source.oninput = direction.onchange = delimiter.onchange = header.onchange = convert;
    byId('sample').onclick = () => {
        delimiter.selectedIndex = 0;
        header.checked = true;
        source.value = source.placeholder;
        convert();
    };
    byId('reset').onclick = () => { source.value = ''; convert(); source.focus(); };
    byId('open').onclick = () => file.click();
    file.onchange = async () => {
        const selected = file.files[0];
        file.value = '';
        if (!selected) return;
        const current = ++revision;
        if (selected.size > 2*1024*1024) return status(limit,true);
        try {
            const text = new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer());
            if (current !== revision) return;
            direction.selectedIndex = /\.json$/i.test(selected.name) ? 1 : 0;
            delimiter.selectedIndex = /\.tsv$/i.test(selected.name) ? 3 : 0;
            source.value = text;
            convert();
        } catch {
            if (current === revision) status(t('请打开 UTF-8 文件。','Open a UTF-8 file.'),true);
        }
    };
    copy.onclick = async () => {
        try { await navigator.clipboard.writeText(output); status(t('已复制','Copied')); }
        catch { result.select(); status(t('请手动复制','Copy the selected result manually.'),true); }
    };
    save.onclick = () => {
        const type = {json:'application/json',csv:'text/csv',tsv:'text/tab-separated-values'}[extension];
        download(new Blob([fromJSON() ? '\uFEFF' : '', output], {type:type+';charset=utf-8'}),'converted.'+extension);
    };
    convert();
})();
