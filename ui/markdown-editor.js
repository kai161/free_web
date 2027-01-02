(() => {
    const {main, byId, status, download, text:t}=toolUI;
    const parser=markdownit({html:false}).disable('image');
    main.innerHTML=`<div class="toolbar">
        <button id="open">${t('打开文件','Open file')}</button><input type="file" id="file" accept=".md,.markdown,.txt" hidden>
        <button id="example">${t('示例','Example')}</button><button id="reset">${t('清空','Clear')}</button>
        </div><div class="split">
        <label>Markdown<textarea id="source" spellcheck="false"></textarea></label>
        <div><strong>${t('预览','Preview')}</strong><div id="rendered" tabindex="0"></div></div></div>
        <div class="toolbar"><button id="md">${t('下载 ','Download ')}.md</button>
        <button id="html" class="primary">${t('下载 ','Download ')}HTML</button></div>
        <p id="notice" role="status"></p>`;
    const input=byId('source'), file=byId('file'), rendered=byId('rendered');
    const sample='# '+t('笔记','Notes')+'\n\n**Markdown**\n\n- JPG\n- PNG\n\n```js\nconst n = 42;\n```';
    input.placeholder=sample;
    let version=0;
    function update() {
        version++;
        const large=input.value.length>200000;
        byId('md').disabled=byId('html').disabled=large || !input.value;
        rendered.innerHTML=large?'':parser.render(input.value);
        for (const link of rendered.querySelectorAll('a')) {
            if (!/^(https?:\/\/|mailto:|#)/i.test(link.getAttribute('href'))) link.removeAttribute('href');
            link.target='_blank';
            link.rel='noopener noreferrer';
        }
        status(large?t('最多 20 万字符。','Limit: 200,000 characters.'):'',large);
    }
    input.oninput=update;
    byId('example').onclick=()=>{ input.value=sample; update(); };
    byId('reset').onclick=()=>{ input.value=''; update(); input.focus(); };
    byId('open').onclick=()=>file.click();
    file.onchange=async()=>{
        const selected=file.files[0];
        file.value='';
        if (!selected) return;
        const current=++version;
        try {
            if (selected.size>800000) throw Error();
            const content=new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer());
            if (current!==version) return;
            input.value=content;
            update();
        } catch { status(t('请使用较小的 UTF-8 文件。','Use a smaller UTF-8 file.'),true); }
    };
    byId('md').onclick=()=>download(new Blob([input.value],{type:'text/markdown;charset=utf-8'}),'notes.md');
    byId('html').onclick=()=>{
        const html='<!doctype html><html lang="'+document.documentElement.lang+'"><meta charset="utf-8">'+
            '<meta name="viewport" content="width=device-width, initial-scale=1"><title>Markdown</title>'+
            '<style>body{max-width:48rem;margin:auto;padding:2rem;font:1rem/1.6 system-ui;overflow-wrap:anywhere}pre{overflow:auto}td,th{padding:.4rem;border:1px solid #ddd}</style>'+
            '<body>'+rendered.innerHTML+'</body></html>';
        download(new Blob([html],{type:'text/html;charset=utf-8'}),'notes.html');
    };
    update();
})();
