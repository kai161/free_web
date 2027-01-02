(() => {
    const {main, tool, byId, upload, status, download, loadScript}=toolUI;
    const pdf=tool==='pdf-compress';
    const t = toolUI.text;
    const bytes=n=>n<1000000?(n/1000).toFixed(1)+' KB':(n/1000000).toFixed(2)+' MB';
    const limit=128*1024*1024;
    main.innerHTML=`<p id="selection"></p><fieldset id="settings" class="split">
        ${pdf ? `<label>${t('压缩级别','Compression')}<select id="level">
            <option>${t('较小文件','Smaller file')} · 72 DPI</option>
            <option selected>${t('均衡','Balanced')} · 120 DPI</option>
            <option>${t('高清','High detail')} · 180 DPI</option></select></label>` :
        `<label>${t('输出格式','Format')}<select id="format"><option value="webp">WebP</option><option value="jpeg">JPG</option></select></label>
        <label>${t('最长边（像素）','Longest side (px)')}<input type="number" id="edge" required min="1" max="8192" value="2048"></label>
        <label>${t('画质','Quality')} <output id="percent">80%</output><input type="range" id="quality" min="1" max="100" value="80"></label>`}
        </fieldset>
        <div class="toolbar"><button id="run" class="primary" disabled>${t('开始压缩','Compress')}</button>
        <button id="stop" hidden>${t('取消','Cancel')}</button>
        <button id="save" hidden>${t('下载 ','Download ')}${pdf?'PDF':'ZIP'}</button></div>
        <p id="notice" role="status"></p>`;
    const run=byId('run'), stop=byId('stop'), settings=byId('settings'), save=byId('save');
    let files=[], size=0, result;
    function reset() {
        save.hidden=true;
        result=null;
        status('');
        run.disabled=!files.length || (!pdf && !byId('edge').validity.valid);
        if (!pdf) byId('percent').value=byId('quality').value+'%';
    }
    settings.oninput=reset;
    upload(pdf?'application/pdf':'image/png,image/jpeg,image/webp',
        pdf?t('选择 PDF','Choose PDF'):t('选择图片','Choose images'),
        pdf?t('未加密 PDF · 最大 128 MiB','Unencrypted PDF · Up to 128 MiB'):'JPG / PNG / WebP · ≤ 100 · ≤ 128 MiB',
        !pdf, selected=>{
            if (pdf ? selected.length!==1 || !/\.pdf$/i.test(selected[0].name) :
                selected.length>100 || selected.some(file=>!/^image\/(jpeg|png|webp)$/.test(file.type)))
                return status(t('请检查文件类型和数量。','Check the file types and count.'),true);
            const total=selected.reduce((n,f)=>n+f.size,0);
            if (total>limit) return status(t('文件总大小超过 128 MiB。','Files exceed 128 MiB.'),true);
            files=selected;
            size=total;
            byId('selection').textContent=(pdf?files[0].name:t('图片数量 ','Images: ')+files.length)+' · '+bytes(total);
            reset();
        });
    function progress(i,n) { status(t('正在处理 ','Processing ')+i+' / '+n); }
    async function compressPDF(signal) {
        await Promise.all([pdfRender.ready(),loadScript('pdf-lib.min.js')]);
        signal.throwIfAborted();
        const data=new Uint8Array(await files[0].arrayBuffer());
        const task=pdfRender.open(data,()=>task.destroy());
        try {
            const doc=await task.promise;
            const [dpi,pdfQuality]=[[72,.5],[120,.72],[180,.85]][byId('level').selectedIndex];
            const out=await PDFLib.PDFDocument.create();
            let total=0;
            for (let i=1;i<=doc.numPages;i++) {
                signal.throwIfAborted();
                progress(i,doc.numPages);
                const {blob,width,height}=await pdfRender.render(doc,i,{signal,scale:dpi/72,pdfQuality});
                total+=blob.size;
                if (total>limit) throw new RangeError();
                const image=await out.embedJpg(await blob.arrayBuffer());
                out.addPage([width,height]).drawImage(image,{x:0,y:0,width,height});
            }
            signal.throwIfAborted();
            return new Blob([await out.save()],{type:'application/pdf'});
        } finally { await task.destroy(); }
    }
    async function compressImages(signal) {
        const format=byId('format').value, edge=byId('edge').valueAsNumber;
        const quality=byId('quality').value/100;
        let total=0;
        const items=[];
        for (const file of files) {
            signal.throwIfAborted();
            progress(items.length+1,files.length);
            const image=await createImageBitmap(file);
            const canvas=document.createElement('canvas');
            try {
                const scale=Math.min(1,edge/Math.max(image.width,image.height));
                canvas.width=Math.max(1,Math.round(image.width*scale));
                canvas.height=Math.max(1,Math.round(image.height*scale));
                if (canvas.width*canvas.height>32000000) throw new RangeError();
                const ctx=canvas.getContext('2d');
                if (format==='jpeg') {
                    ctx.fillStyle='white';
                    ctx.fillRect(0,0,canvas.width,canvas.height);
                }
                ctx.imageSmoothingQuality='high';
                ctx.drawImage(image,0,0,canvas.width,canvas.height);
                const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/'+format,quality));
                if (!blob || blob.type!=='image/'+format) throw Error();
                total+=blob.size;
                if (total>limit) throw new RangeError();
                const name=file.name.replace(/\.[^.]+$/,'').replace(/[\\/:*?"<>|]/g,'_').slice(0,100);
                items.push({blob,name:String(items.length+1).padStart(3,'0')+'-'+name+'.'+(format==='jpeg'?'jpg':format)});
            } finally {
                image.close();
                canvas.width=canvas.height=0;
            }
        }
        status(t('正在生成 ZIP…','Creating ZIP…'));
        return pdfRender.archive(items,signal,()=>{});
    }
    run.onclick=async()=>{
        reset();
        const controller=new AbortController();
        const {signal}=controller;
        stop.onclick=()=>controller.abort();
        byId('picker').disabled=run.disabled=settings.disabled=true;
        stop.hidden=false;
        status(t('正在读取…','Reading…'));
        try {
            const blob=await (pdf?compressPDF:compressImages)(signal);
            signal.throwIfAborted();
            result=blob;
            save.hidden=false;
            status(bytes(size)+' → '+bytes(blob.size)+' · '+(size>blob.size ?
                t('减少 ','Saved ')+((1-blob.size/size)*100).toFixed(1)+'%' :
                t('文件未变小，建议保留原件。','No size reduction. Keep the original.')));
        } catch (error) {
            if (signal.aborted) status(t('已取消。','Cancelled.'));
            else if (error instanceof RangeError) status(t('超出尺寸或容量限制，请降低分辨率或分批处理。','Lower the resolution or use smaller batches.'),true);
            else status(pdf?t('请检查 PDF 是否完整且未加密。','Check that your PDF is valid and unencrypted.'):
                t('请检查图片格式或降低尺寸。','Check the images or lower the size limit.'),true);
        } finally {
            stop.hidden=true;
            byId('picker').disabled=run.disabled=settings.disabled=false;
        }
    };
    save.onclick=()=>download(result,pdf?files[0].name.replace(/\.pdf$/i,'-compressed.pdf'):'images.zip');
})();
