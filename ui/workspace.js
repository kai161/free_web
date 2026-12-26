const toolUI = (() => {
    const byId = id => document.getElementById(id);
    const main = byId('work');
    const tool = document.body.dataset.page;
    function upload(accept, title, hint, multiple, onFiles) {
        main.insertAdjacentHTML('afterbegin', `
            <button class="picker" id="picker">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4"/></svg>
                <strong>${title}</strong><span>${hint}</span>
            </button>
            <input type="file" hidden id="files" accept="${accept}" ${multiple ? 'multiple' : ''}>`);
        const input = byId('files'), picker = byId('picker');
        input.onchange = () => {
            const files = Array.from(input.files);
            input.value = '';
            if (files.length) onFiles(files);
        };
        picker.onclick = () => input.click();
        picker.ondragover = e => { e.preventDefault(); picker.classList.add('over'); };
        picker.ondragleave = () => picker.classList.remove('over');
        picker.ondrop = e => {
            e.preventDefault();
            picker.classList.remove('over');
            if (!picker.disabled && e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
        };
    }
    function status(message, error = false) {
        byId('notice').textContent = message;
        byId('notice').classList.toggle('error',error);
    }
    function download(blob, name) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url),60000);
    }
    return {byId, main, tool, upload, status, download};
})();