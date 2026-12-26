(() => {
    const {byId,main,tool,upload,status,download,pageList} = toolUI;
    const images = tool === 'image-to-pdf', split = tool === 'pdf-split';
    const files = [];
    const action = images ? 'Create PDF' : split ? 'Extract pages' : 'Merge PDF';
    main.innerHTML = `<ol id="queue"></ol>
        ${split ? '<label id="rangeLabel" hidden>Pages to extract<input type="text" id="pages" placeholder="Example: 1,3-5,8"></label>' : ''}
        <div class="toolbar"><p id="notice" role="status"></p>
        <button id="create" class="primary" disabled>${action}</button></div>`;
    const create = byId('create'), queue = byId('queue');
    let library, source;
    function loadLibrary() {
        if (!library) library = new Promise((resolve,reject) => {
            const script = document.createElement('script');
            script.src='../ui/pdf-lib.min.js';
            script.onload=()=>resolve(window.PDFLib.PDFDocument);
            script.onerror=()=>{ library=null; reject(new Error('Could not load the PDF library. Try again.')); };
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
                control('Up',i===0,-1);
                control('Down',i===files.length-1,1);
            }
            control('Remove',false,0);
            queue.append(item);
        });
        if (split) byId('rangeLabel').hidden=!source;
        status(split && source ? 'Total: '+source.getPageCount()+' pages' :
            files.length ? 'Added '+files.length+' files' : '');
        busy(false);
    }
    upload(images?'image/png,image/jpeg':'application/pdf',images?'Add images':'Choose PDF',
        images?'Drop JPG or PNG files here':split?'Drop a PDF and select the pages to keep':'Add at least two PDFs, together or separately',!split,
        async selected=>{
            if (selected.some(file=>images?!/^image\/(png|jpeg)$/.test(file.type):!file.name.toLowerCase().endsWith('.pdf'))) {
                return status('Choose a supported file type.',true);
            }
            if (!split) {
                files.push(...selected);
                render();
                return;
            }
            if (selected.length!==1) return status('Choose one PDF at a time.',true);
            busy(true);
            status('Reading PDF…');
            try {
                const PDF=await loadLibrary();
                source=await PDF.load(await selected[0].arrayBuffer());
                files.splice(0,files.length,selected[0]);
                byId('pages').value='1-'+source.getPageCount();
                render();
            } catch { status('Select a valid, unencrypted PDF.',true); }
            finally { busy(false); }
        });
    create.onclick=async()=>{
        const indices=split && pageList(byId('pages').value,source.getPageCount());
        if (split&&!indices) return status('Check the page range. Maximum 10,000 pages per batch.',true);
        busy(true);
        try {
            const PDF=await loadLibrary(), out=await PDF.create();
            for (let i=0;i<files.length;i++) {
                status('Processing '+(i+1)+' / '+files.length);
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
            status('Created '+out.getPageCount()+' page PDF · '+(result.size/1000).toFixed(1)+' KB');
        } catch {
            status(images?'Check your images or try fewer files.':'Check that the PDFs are readable and unencrypted.',true);
        } finally { busy(false); }
    };
})();
