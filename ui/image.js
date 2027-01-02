(() => {
    const {byId,main,tool,upload,status,download} = toolUI;
    const resize = tool === 'image-resize', crop = tool === 'image-crop';
    const heic = tool === 'heic-to-jpg';
    let heif;
    async function decodeHeic(file) {
        await toolUI.loadScript('libheif-bundle.js');
        heif ??= window.libheif();
        const decoder = new heif.HeifDecoder();
        let frames = [];
        try {
            frames = decoder.decode(new Uint8Array(await file.arrayBuffer()));
            const frame = frames[0];
            const width = frame.get_width(), height = frame.get_height();
            if (width*height>50000000 || Math.max(width,height)>16384) throw new RangeError();
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            const data = ctx.createImageData(width,height);
            await new Promise((resolve,reject)=>frame.display(data, pixels=>pixels ? resolve() : reject()));
            ctx.putImageData(data,0,0);
            return canvas;
        } finally {
            frames.forEach(frame=>frame.free());
            if (decoder.decoder) heif.heif_context_free(decoder.decoder);
        }
    }
    const controls = resize ? `
        <label>宽度（px）<input id="w" type="number" min="1" max="16384"></label>
        <label>高度（px）<input id="h" type="number" min="1" max="16384"></label>
        <label><input type="checkbox" id="lock" checked> 锁定比例</label>` : crop ? `
        <label>裁剪比例<select id="ratio"><option>1:1</option><option>4:3</option><option>16:9</option><option>9:16</option></select></label>
        <label>缩放<input id="zoom" type="range" min="100" max="400" value="100"></label>
        <label>水平位置<input id="x" type="range" value="50"></label>
        <label>垂直位置<input id="y" type="range" value="50"></label>` : `
        <label>输出格式<select id="format"><option value="jpeg">JPG</option><option value="png">PNG</option><option value="webp">WebP</option></select></label>
        <label id="qualityLabel">画质 <output id="qualityValue">90%</output><input id="quality" type="range" min="1" max="100" value="90"></label>`;
    main.innerHTML = `<div id="editor" hidden>
        <div class="stage"><img id="result" alt="导出效果预览"></div>
        <div class="settings"><p id="original"></p>${controls}
            <button class="primary" id="export">下载图片</button>
        </div></div><p id="notice" role="status"></p>`;
    const button = byId('export'), preview = byId('result');
    let original, fileName, blob, sequence=0, previewURL, timeout;
    if (heic) byId('format').parentElement.hidden = true;
    upload(heic?'.heic,.heif,image/heic,image/heif':'image/jpeg,image/png,image/webp','选择图片',
        heic?'HEIC / HEIF · 32 MiB':'或拖入 JPG、PNG、WebP 文件',false,async files => {
        const file = files[0];
        if (heic && (files.length!==1 || !/\.hei[cf]$/i.test(file.name) || file.size>32*1024*1024))
            return status('HEIC / HEIF · 1 × ≤ 32 MiB',true);
        if (!heic && !/^image\/(png|jpeg|webp)$/.test(file.type)) return status('请选择 JPG、PNG 或 WebP 图片。',true);
        const url = heic ? null : URL.createObjectURL(file);
        const image = new Image();
        if (url) image.src = url;
        byId('picker').disabled = true;
        try {
            if (heic) {
                status('正在更新预览…');
                original = await decodeHeic(file);
            } else {
                await image.decode();
                original = image;
            }
            fileName = file.name.replace(/\.[^.]+$/,'');
            byId('original').textContent = '原图 ' + original.width + ' × ' + original.height + ' px';
            if (resize) {
                byId('w').value = image.width;
                byId('h').value = image.height;
            }
            byId('editor').hidden = false;
            byId('picker').querySelector('strong').textContent = '更换图片';
            byId('picker').classList.add('compact');
            refresh();
        } catch { status('无法打开图片，请检查文件。',true); }
        finally { if (url) URL.revokeObjectURL(url); byId('picker').disabled = false; }
    });
    function refresh(event) {
        const id = ++sequence;
        const {width:W,height:H} = original;
        let x=0,y=0,w=W,h=H,format='png',quality=1;
        button.disabled = true;
        clearTimeout(timeout);
        if (resize) {
            const width=byId('w'),height=byId('h');
            if (byId('lock').checked) {
                if (event?.target===height) width.value = height.value ? Math.max(1,Math.round(height.value*W/H)) : '';
                else height.value = width.value ? Math.max(1,Math.round(width.value*H/W)) : '';
            }
            w=Number(width.value);
            h=Number(height.value);
        } else if (crop) {
            const [a,b] = byId('ratio').value.split(':').map(Number);
            const step = Math.floor(Math.min(W/a,H/b)*100/byId('zoom').value);
            w=step*a;
            h=step*b;
            x=Math.round((W-w)*byId('x').value/100);
            y=Math.round((H-h)*byId('y').value/100);
        } else {
            format=byId('format').value;
            quality=byId('quality').value/100;
            byId('qualityLabel').hidden = format==='png';
            byId('qualityValue').value=byId('quality').value+'%';
        }
        if (![w,h].every(v=>Number.isInteger(v)&&v>0&&v<=16384) || w*h>(heic?50000000:32000000)) {
            status('请调整尺寸，每边 1 至 16384 像素，总像素不超过 3200 万。',true);
            return;
        }
        status('正在更新预览…');
        timeout=setTimeout(()=>{
            const canvas=document.createElement('canvas');
            canvas.width=w;
            canvas.height=h;
            const ctx=canvas.getContext('2d');
            if (format==='jpeg') {
                ctx.fillStyle='white';
                ctx.fillRect(0,0,w,h);
            }
            ctx.imageSmoothingQuality='high';
            ctx.drawImage(original,x,y,crop?w:W,crop?h:H,0,0,w,h);
            canvas.toBlob(result=>{
                if (id!==sequence) return;
                if (!result || result.type!=='image/'+format) return status('浏览器无法导出该格式，请调整尺寸或格式。',true);
                blob=result;
                if (previewURL) URL.revokeObjectURL(previewURL);
                preview.src=previewURL=URL.createObjectURL(blob);
                status('输出 '+w+' × '+h+' px · '+(blob.size/1000).toFixed(1)+' KB');
                button.disabled=false;
                const ext=format==='jpeg'?'jpg':format;
                button.textContent='下载 '+ext.toUpperCase();
                button.onclick=()=>download(blob,fileName+'-'+tool+'.'+ext);
            },'image/'+format,quality);
        },100);
    }
    byId('editor').oninput=refresh;
})();