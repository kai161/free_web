(() => {
    const {main, tool, byId, upload, status, download, text:t} = toolUI;
    const remove = tool === 'background-remover';
    const formats = [[413,531],[600,600],[354,472],[295,413]];
    const slider = (id,label,min,max,value) => `<label>${label} <output id="${id}Value"></output>
        <input type="range" id="${id}" min="${min}" max="${max}" value="${value}"></label>`;
    main.innerHTML = `<div id="editor" hidden>
        <div class="stage"><canvas id="photo" aria-label="${t('预览','Preview')}"></canvas></div>
        <div class="settings">
        ${remove ? `<p>${t('点击预览中的背景取色。','Click the background in the preview to sample a color.')}</p>
            <label>${t('背景颜色','Background color')} <input type="color" id="color" value="#ffffff"></label>
            ${slider('tolerance',t('容差','Tolerance'),0,180,35)}
            <label><input id="connected" type="checkbox" checked> ${t('仅移除与边缘相连的区域','Only remove areas connected to the edges')}</label>` :
        `<label>${t('照片尺寸','Photo size')}<select id="size"><option>35 × 45 mm</option><option>2 × 2 in</option>
            <option>30 × 40 mm</option><option>25 × 35 mm</option></select></label>
            ${slider('zoom',t('缩放','Zoom'),100,400,100)}
            ${slider('x',t('水平位置','Horizontal position'),0,100,50)}
            ${slider('y',t('垂直位置','Vertical position'),0,100,50)}`}
        <button id="reset">${t('重置','Reset')}</button>
        <button class="primary" id="export">${t('下载 ','Download ')}${remove?'PNG':'JPG'}</button>
        </div></div><p id="notice" role="status"></p>`;
    const canvas=byId('photo'), ctx=canvas.getContext('2d',{willReadFrequently:remove});
    let image, pixels, queue, frame;
    function sample(index) {
        byId('color').value='#'+Array.from(pixels.data.slice(index,index+3),n=>n.toString(16).padStart(2,'0')).join('');
    }
    function cutout() {
        const {width:w,height:h,data}=pixels;
        const [r,g,b]=byId('color').value.slice(1).match(/../g).map(s=>parseInt(s,16));
        const limit=Number(byId('tolerance').value)**2;
        const output=new ImageData(data.slice(),w,h);
        const mask=output.data;
        // The queue holds each matching pixel once. Use a separate visited
        // map so transparent pixels in the source can also be traversed.
        const visited=new Uint8Array(w*h);
        let tail=0;
        function visit(i) {
            if (visited[i]) return;
            visited[i]=1;
            const j=i*4;
            if (data[j+3] && (data[j]-r)**2+(data[j+1]-g)**2+(data[j+2]-b)**2>limit) return;
            mask[j+3]=0;
            queue[tail++]=i;
        }
        if (byId('connected').checked) {
            for (let x=0;x<w;x++) { visit(x); visit((h-1)*w+x); }
            for (let y=0;y<h;y++) { visit(y*w); visit(y*w+w-1); }
            for (let head=0;head<tail;head++) {
                const i=queue[head];
                if (i%w) visit(i-1);
                if (i%w<w-1) visit(i+1);
                if (i>=w) visit(i-w);
                if (i+w<w*h) visit(i+w);
            }
        } else {
            for (let i=0;i<w*h;i++) visit(i);
        }
        ctx.putImageData(output,0,0);
    }
    function render() {
        if (!image) return;
        for (const input of main.querySelectorAll('[type=range]')) {
            byId(input.id+'Value').value=input.value+(input.id==='tolerance'?'':'%');
        }
        if (remove) cutout();
        else {
            const [w,h]=formats[byId('size').selectedIndex];
            canvas.width=w;
            canvas.height=h;
            const scale=Math.max(w/image.width,h/image.height)*byId('zoom').value/100;
            const width=image.width*scale, height=image.height*scale;
            ctx.fillStyle='white';
            ctx.fillRect(0,0,w,h);
            ctx.imageSmoothingQuality='high';
            ctx.drawImage(image,(w-width)*byId('x').value/100,(h-height)*byId('y').value/100,width,height);
        }
        byId('export').disabled=false;
        status(canvas.width+' × '+canvas.height+' px');
    }
    function reset() {
        for (const input of main.querySelectorAll('[type=range]')) input.value=input.defaultValue;
        if (remove) {
            sample(0);
            byId('connected').checked=true;
        }
        render();
    }
    if (remove) canvas.onclick=e=>{
        const rect=canvas.getBoundingClientRect();
        const x=Math.floor((e.clientX-rect.left)*canvas.width/rect.width);
        const y=Math.floor((e.clientY-rect.top)*canvas.height/rect.height);
        sample(4*(y*canvas.width+x));
        render();
    };
    byId('reset').onclick=reset;
    byId('editor').oninput=()=>{
        cancelAnimationFrame(frame);
        byId('export').disabled=true;
        frame=requestAnimationFrame(render);
    };
    upload('image/jpeg,image/png,image/webp',t('选择图片','Choose image'),'JPG / PNG / WebP',false,async files=>{
        if (files.length!==1 || !/^image\/(jpeg|png|webp)$/.test(files[0].type))
            return status(t('请选择一张图片。','Choose one image.'),true);
        byId('picker').disabled=true;
        try {
            const next=await createImageBitmap(files[0]);
            if (remove && (next.width*next.height>16000000 || Math.max(next.width,next.height)>8192)) {
                next.close();
                return status(t('请先缩小到 1600 万像素以内，单边不超过 8192。','Resize to 16 MP or less, up to 8192 pixels per side.'),true);
            }
            image?.close();
            image=next;
            if (remove) {
                canvas.width=image.width;
                canvas.height=image.height;
                ctx.drawImage(image,0,0);
                pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
                queue=new Uint32Array(canvas.width*canvas.height);
                image.close();
            }
            byId('editor').hidden=false;
            byId('picker').classList.add('compact');
            reset();
        } catch { status(t('无法打开图片，请检查文件。','Could not open the image. Check the file.'),true); }
        finally { byId('picker').disabled=false; }
    });
    byId('export').onclick=()=>canvas.toBlob(blob=>{
        if (blob) download(blob,remove?'transparent.png':'id-photo.jpg');
        else status(t('导出失败，请缩小图片。','Export failed. Reduce the image size.'),true);
    },remove?'image/png':'image/jpeg',.95);
})();
