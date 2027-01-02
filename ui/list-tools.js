(() => {
    const {main, tool, byId, status, download} = toolUI;
    const yaml = tool === 'json-to-yaml';
    const t = toolUI.text;
    main.innerHTML = `
        <div class="toolbar">
        ${yaml ? `<label>${t('缩进','Indent')}<select id="indent"><option>2</option><option>4</option></select></label>
            <button id="example">${t('示例','Example')}</button>` :
            `<label>${t('抽取人数','Winners')}<input id="count" type="number" min="1" value="1" required></label>
            <button class="primary" id="draw">${t('随机抽取','Draw names')}</button>`}
        </div>
        <div class="split">
            <label>${yaml?'JSON':t('名单 · 每行一人','Names · One per line')}<textarea id="source" spellcheck="false"></textarea></label>
            <label>${yaml?'YAML':t('抽签结果','Winners')}<textarea id="result" readonly></textarea></label>
        </div>
        <div class="toolbar"><button id="reset">${t('清空','Clear')}</button>
        <button id="copy">${t('复制结果','Copy result')}</button>
        ${yaml?'<button id="save" class="primary">'+t('下载 YAML','Download YAML')+'</button>':''}</div>
        <p id="notice" role="status"></p>`;
    const source=byId('source'), result=byId('result'), copy=byId('copy');
    function show(text, message='', error=false) {
        result.value=text;
        copy.disabled=!text;
        if (yaml) byId('save').disabled=!text;
        status(message,error);
    }
    copy.onclick=async()=>{
        try { await navigator.clipboard.writeText(result.value); status(t('已复制','Copied')); }
        catch { result.select(); status(t('请手动复制','Copy the selected text manually.')); }
    };
    byId('reset').onclick=()=>{ source.value=''; source.oninput(); source.focus(); };
    if (yaml) {
        source.placeholder='{"name":"FreeTools","languages":["zh","en"]}';
        byId('example').onclick=()=>{ source.value=source.placeholder; source.oninput(); };
        byId('save').onclick=()=>download(new Blob([result.value],{type:'application/yaml'}),'converted.yaml');
        source.oninput=byId('indent').onchange=()=>{
            if (!source.value.trim()) return show('');
            if (source.value.length>500000) return show('',t('最多 50 万字符。','Limit: 500,000 characters.'),true);
            try {
                const value=JSON.parse(source.value,(_,v)=>{
                    if (typeof v==='number' && (!Number.isFinite(v) || (Number.isInteger(v) && !Number.isSafeInteger(v))))
                        throw new RangeError();
                    return v;
                });
                // Bound the indentation growth of deeply nested input.
                function checkDepth(v,depth) {
                    if (depth>64) throw new RangeError();
                    if (v && typeof v==='object') for (const child of Object.values(v)) checkDepth(child,depth+1);
                }
                checkDepth(value,0);
                show(jsyaml.dump(value,{indent:Number(byId('indent').value),lineWidth:-1,forceQuotes:true}));
            } catch (error) {
                show('',error instanceof RangeError ? t('嵌套过深或数字超出安全范围。','Nesting or numeric range exceeded.') :
                    t('请检查 JSON 语法。','Check the JSON syntax.'),true);
            }
        };
    } else {
        const count=byId('count'), draw=byId('draw');
        let names;
        source.placeholder='Alex\nSam\nTaylor';
        source.oninput=count.oninput=()=>{
            names=[...new Set(source.value.split('\n').map(s=>s.trim()).filter(Boolean))];
            count.max=names.length;
            draw.disabled=!count.validity.valid;
            show('',t('去重后人数 ','Unique entries: ')+names.length);
        };
        draw.onclick=()=>{
            const pool=names.slice(), selected=[], word=new Uint32Array(1);
            while (selected.length<count.valueAsNumber) {
                const n=pool.length;
                do { crypto.getRandomValues(word); } while (word[0]>=Math.floor(2**32/n)*n);
                const i=word[0]%n;
                selected.push(pool[i]);
                pool[i]=pool[n-1];
                pool.pop();
            }
            show(selected.join('\n'),t('已抽取 ','Drawn: ')+selected.length+' / '+names.length);
        };
    }
    source.oninput();
})();
