(() => {
    const {byId,main,tool,upload,status,download} = toolUI;
    const images = tool === 'image-to-pdf', split = tool === 'pdf-split';
    const files = [];
    const action = images ? '生成 PDF' : split ? '提取页面' : '合并 PDF';
    main.innerHTML = `<ol id="queue"></ol>
        ${split ? '<label id="rangeLabel" hidden>需要提取的页码<input type="text" id="pages" placeholder="例如 1,3-5,8"></label>' : ''}
        <div class="toolbar"><p id="notice" role="status"></p>
        <button id="create" class="primary" disabled>${action}</button></div>`;
    const create = byId('create'), queue = byId('queue');
    let library, source;
    function loadLibrary() {
        if (!library) library = new Promise((resolve,reject) => {
            const script = document.createElement('script');
            script.src='ui/pdf-lib.min.js';
            script.onload=()=>resolve(window.PDFLib.PDFDocument);
            script.onerror=()=>{ library=null; reject(new Error('PDF 组件加载失败，请重试。')); };
            document.head.appendChild(script);
        });
        return library;
    }
    function busy(value) {
        byId('picker').disabled=value;
        create.disabled=value || files.length < (images||split?1:2) || (split&&!source);
        queue.inert=value;
        if (split) byId('pages').disabled=value;
    }
    function render() {
        queue.replaceChildren();
        files.forEach((file,i)=>{
            const item=document.createElement('li');
            const name=document.createElement('span');
            name.textContent=(i+1)+'. '+file.name;
            item.append(name);
            function control(label,disabled,move) {
                const button=document.createElement('button');
                button.textContent=label;
                button.setAttribute('aria-label', label+' '+file.name);
                button.disabled=disabled;
                button.onclick=()=>{
                    files.splice(i,1);
                    if (move) files.splice(i+move,0,file);
                    else source=null;
                    render();
                };
                item.append(button);
            }
            if (!split) {
                control('上移',i===0,-1);
                control('下移',i===files.length-1,1);
            }
            control('移除',false,0);
            queue.append(item);
        });
        if (split) byId('rangeLabel').hidden=!source;
        status(split && source ? '共 '+source.getPageCount()+' 页' :
            files.length ? '已添加 '+files.length+' 个文件' : '');
        busy(false);
    }
    upload(images?'image/png,image/jpeg':'application/pdf',images?'添加图片':'选择 PDF',
        images?'可拖入多张 JPG 或 PNG':split?'拖入一份 PDF，选择要保留的页码':'可分次添加，至少需要两份 PDF',!split,
        async selected=>{
            if (selected.some(file=>images?!/^image\/(png|jpeg)$/.test(file.type):!file.name.toLowerCase().endsWith('.pdf'))) {
                return status('文件格式不符合要求，请重新选择。',true);
            }
            if (!split) {
                files.push(...selected);
                render();
                return;
            }
            if (selected.length!==1) return status('请一次选择一份 PDF。',true);
            busy(true);
            status('正在读取 PDF…');
            try {
                const PDF=await loadLibrary();
                source=await PDF.load(await selected[0].arrayBuffer());
                files.splice(0,files.length,selected[0]);
                byId('pages').value='1-'+source.getPageCount();
                render();
            } catch { status('无法打开文件，请选择未加密的有效 PDF。',true); }
            finally { busy(false); }
        });
    function pageList(text,total) {
        const pages=[];
        for (const part of text.split(/[,，]/)) {
            const match=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
            if (!match) return null;
            const from=Number(match[1]),to=Number(match[2]||match[1]);
            if (from<1 || from>to || to>total || pages.length+to-from+1>10000) return null;
            for (let i=from;i<=to;i++) pages.push(i-1);
        }
        return pages;
    }
    create.onclick=async()=>{
        const indices=split && pageList(byId('pages').value,source.getPageCount());
        if (split&&!indices) return status('请检查页码和范围，单次最多提取 10000 页。',true);
        busy(true);
        try {
            const PDF=await loadLibrary(), out=await PDF.create();
            for (let i=0;i<files.length;i++) {
                status('正在处理 '+(i+1)+' / '+files.length);
                const file=files[i];
                if (images) {
                    const bytes=await file.arrayBuffer();
                    const image=file.type==='image/png'?await out.embedPng(bytes):await out.embedJpg(bytes);
                    const {width,height}=image.scale(Math.min(0.75,14400/Math.max(image.width,image.height)));
                    out.addPage([width,height]).drawImage(image,{x:0,y:0,width,height});
                } else {
                    const doc=source || await PDF.load(await file.arrayBuffer());
                    const pages=await out.copyPages(doc,indices||doc.getPageIndices());
                    pages.forEach(page=>out.addPage(page));
                }
            }
            const result=new Blob([await out.save()],{type:'application/pdf'});
            download(result,tool+'.pdf');
            status('已生成 '+out.getPageCount()+' 页 PDF · '+(result.size/1000).toFixed(1)+' KB');
        } catch {
            status(images?'请检查图片格式或减少文件数量。':'处理失败，请确认所有 PDF 均可打开且未加密。',true);
        } finally { busy(false); }
    };
})();