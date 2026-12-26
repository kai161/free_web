(() => {
    const {byId,main,tool,upload,status,download} = toolUI;
    const resize = tool === 'image-resize', crop = tool === 'image-crop';
    const controls = resize ? `
        <label>Width (px)<input id="w" type="number" min="1" max="16384"></label>
        <label>Height (px)<input id="h" type="number" min="1" max="16384"></label>
        <label><input type="checkbox" id="lock" checked> Lock aspect ratio</label>` : crop ? `
        <label>Aspect ratio<select id="ratio"><option>1:1</option><option>4:3</option><option>16:9</option><option>9:16</option></select></label>
        <label>Zoom<input id="zoom" type="range" min="100" max="400" value="100"></label>
        <label>Horizontal position<input id="x" type="range" value="50"></label>
        <label>Vertical position<input id="y" type="range" value="50"></label>` : `
        <label>Output format<select id="format"><option value="jpeg">JPG</option><option value="png">PNG</option><option value="webp">WebP</option></select></label>
        <label id="qualityLabel">Quality <output id="qualityValue">90%</output><input id="quality" type="range" min="1" max="100" value="90"></label>`;
    main.innerHTML = `<div id="editor" hidden>
        <div class="stage"><img id="result" alt="Output preview"></div>
        <div class="settings"><p id="original"></p>${controls}
            <button class="primary" id="export">Download image</button>
        </div></div><p id="notice" role="status"></p>`;
    const button = byId('export'), preview = byId('result');
    let original, fileName, blob, sequence=0, previewURL, timeout;
    upload('image/jpeg,image/png,image/webp','Choose image','or drop a JPG, PNG or WebP file here',false,async files => {
        const file = files[0];
        if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return status('Choose a JPG, PNG or WebP file.',true);
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.src = url;
        byId('picker').disabled = true;
        try {
            await image.decode();
            original = image;
            fileName = file.name.replace(/\.[^.]+$/,'');
            byId('original').textContent = 'Original ' + image.width + ' × ' + image.height + ' px';
            if (resize) {
                byId('w').value = image.width;
                byId('h').value = image.height;
            }
            byId('editor').hidden = false;
            byId('picker').querySelector('strong').textContent = 'Change image';
            byId('picker').classList.add('compact');
            refresh();
        } catch { status('Could not open the image. Check the file.',true); }
        finally { URL.revokeObjectURL(url); byId('picker').disabled = false; }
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
        if (![w,h].every(v=>Number.isInteger(v)&&v>0&&v<=16384) || w*h>32000000) {
            status('Use 1–16,384 pixels per side and up to 32 megapixels.',true);
            return;
        }
        status('Updating preview…');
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
                if (!result || result.type!=='image/'+format) return status('Try a smaller size or a different format.',true);
                blob=result;
                if (previewURL) URL.revokeObjectURL(previewURL);
                preview.src=previewURL=URL.createObjectURL(blob);
                status('Output '+w+' × '+h+' px · '+(blob.size/1000).toFixed(1)+' KB');
                button.disabled=false;
                const ext=format==='jpeg'?'jpg':format;
                button.textContent='Download '+ext.toUpperCase();
                button.onclick=()=>download(blob,fileName+'-'+tool+'.'+ext);
            },'image/'+format,quality);
        },100);
    }
    byId('editor').oninput=refresh;
})();