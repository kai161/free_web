(() => {
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    const analytics = document.createElement('script');
    analytics.src = '/_vercel/insights/script.js';
    analytics.defer = true;
    if (location.protocol === 'https:' && !['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
        document.head.appendChild(analytics);
    }

    const page = document.body.dataset.page;
    const home = page === 'index';
    const svg = path => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + path + '"/></svg>';
    const star = svg('M12 2.8l2.9 6 6.7.9-4.8 4.7 1.1 6.6-5.9-3.1L6.1 21l1.1-6.6-4.8-4.7 6.7-.9z');
    const historyIcon = svg('M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2');
    const box = svg('M8 8V4h8v4M2 9q0-1 1-1h18q1 0 1 1v10q0 1-1 1H3q-1 0-1-1zM2 13h20M11 12h2v3h-2z');
    const nav = document.getElementById('nav-placeholder');
    const switcher = nav.querySelector('[hreflang]');
    nav.innerHTML = `<nav aria-label="Navegación principal">
        <a class="brand" href="./"><span>${box}</span>FreeTools</a>
        <a href="./" data-view="all">Catálogo</a>
        <a href="./#saved" data-view="saved">${star}Favoritos</a>
        <a href="./#recent" data-view="recent">${historyIcon}Recientes</a>
        <span class="privacy">${svg('M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-6')}Procesamiento local</span>
    </nav>`;
    const editions = [...document.querySelectorAll('link[hreflang]:not([hreflang="x-default"])')];
    if (editions.length>2) {
        const names = {'zh-CN':'\u4e2d\u6587',en:'English',es:'Español',pt:'Português'};
        const select = document.createElement('select');
        select.className = 'language';
        select.setAttribute('aria-label',{'zh-CN':'\u8bed\u8a00',en:'Language',es:'Idioma',pt:'Idioma'}[document.documentElement.lang]);
        for (const link of editions) select.add(new Option(names[link.hreflang],link.hreflang));
        select.value = document.documentElement.lang;
        select.onchange = () => {
            const code = select.value.split('-')[0];
            const prefix = document.documentElement.lang === 'zh-CN' ? './' : '../';
            const folder = code === 'zh' ? '' : code+'/';
            const target = new URL(prefix+folder+(home ? '' : page+'.html'),location.href);
            target.search = location.search;
            if (home && code==='zh') target.searchParams.set('lang','zh');
            else target.searchParams.delete('lang');
            target.hash = location.hash;
            try { localStorage.setItem('squeeze_lang',code); } catch {}
            location.assign(target);
        };
        nav.firstElementChild.append(select);
    } else if (switcher) {
        nav.firstElementChild.append(switcher);
        const language = switcher.hreflang.split('-')[0];
        if (home && language === 'zh') switcher.href += '?lang=zh';
        switcher.onclick = () => {
            try { localStorage.setItem('squeeze_lang', language); } catch {}
            switcher.hash = location.hash;
        };
    }

    const read = key => {
        try {
            const data = JSON.parse(localStorage.getItem('ft.' + key));
            if (Array.isArray(data)) return data.filter(x => typeof x === 'string');
        } catch {}
        return [];
    };
    const save = (key, items) => {
        try { localStorage.setItem('ft.' + key, JSON.stringify(items)); }
        catch { /* Storage may be unavailable in private browsing. */ }
    };
    const saved = new Set(read('saved'));
    let recent = read('recent');
    function bookmark(id, title) {
        const btn = document.createElement('button');
        btn.className = 'bookmark';
        btn.innerHTML = star;
        const update = () => {
            btn.setAttribute('aria-pressed', saved.has(id));
            btn.title = (saved.has(id) ? 'Quitar de favoritos ' : 'Guardar ') + title;
            btn.setAttribute('aria-label', btn.title);
        };
        update();
        btn.onclick = () => {
            if (saved.has(id)) saved.delete(id);
            else saved.add(id);
            save('saved', [...saved]);
            update();
            if (home) render();
        };
        return btn;
    }
    if (!home) {
        save('recent', [page, ...recent.filter(x => x !== page)].slice(0, 22));
        const title = document.querySelector('h1');
        title.append(bookmark(page, title.textContent.trim()));
        const zone = document.getElementById('dropZone');
        if (zone && zone.tagName !== 'BUTTON') {
            zone.tabIndex = 0;
            zone.setAttribute('role', 'button');
            zone.onkeydown = e => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    zone.click();
                }
            };
        }
        return;
    }
    const query = document.getElementById('query');
    const filters = [...document.querySelectorAll('.filter button')];
    const empty = document.getElementById('empty');
    const entries = [...document.querySelectorAll('.entry')];
    entries.forEach(entry => {
        entry.id = entry.querySelector('a').getAttribute('href').split('.')[0].replace(/^image-compressor$/, 'zh');
        entry.append(bookmark(entry.id, entry.querySelector('strong').textContent));
    });
    const category = document.getElementById('category');
    const catalog = document.querySelector('.catalog');
    const original = [...catalog.children];
    const headings = [...catalog.querySelectorAll('h2')];
    let group = filters[0];
    category.onchange = () => { group = filters[category.selectedIndex]; render(); };
    function render() {
        const view = ['#saved', '#recent'].includes(location.hash) ? location.hash.slice(1) : 'all';
        nav.querySelectorAll('[data-view]').forEach(a => {
            if (a.dataset.view === view) a.setAttribute('aria-current', 'page');
            else a.removeAttribute('aria-current');
        });
        filters.forEach(btn => btn.setAttribute('aria-pressed', group === btn));
        category.selectedIndex = filters.indexOf(group);
        let count = 0;
        const search = query.value.trim().toLowerCase();
        entries.forEach(entry => {
            const inView = view === 'saved' ? saved.has(entry.id) : view === 'recent' ? recent.includes(entry.id) : true;
            entry.hidden = !inView || (group !== filters[0] && entry.dataset.group !== group.textContent)
                || !(entry.textContent + entry.dataset.group + entry.dataset.tags + entry.id).toLowerCase().includes(search);
            if (!entry.hidden) count++;
        });
        const grouped = view === 'all' && !search && group === filters[0];
        headings.forEach(h => { h.hidden = !grouped; });
        if (catalog.dataset.view !== view) {
            if (view === 'recent') {
                catalog.append(...[...entries].sort((a,b) => recent.indexOf(a.id) - recent.indexOf(b.id)));
            } else {
                catalog.append(...original);
            }
            catalog.dataset.view = view;
        }
        document.getElementById('total').textContent = count + (count === 1 ? ' herramienta' : ' herramientas');
        empty.hidden = count !== 0;
        empty.querySelector('p').textContent = search || group !== filters[0] ? 'Sin resultados. Prueba otra búsqueda.'
            : view === 'saved' ? 'Pulsa la estrella para guardar una herramienta.' : 'Aquí verás las herramientas que abras.';
    }
    function reset() {
        query.value = '';
        group = filters[0];
        render();
    }
    empty.querySelector('button').onclick = () => { location.hash = ''; reset(); query.focus(); };
    filters.forEach(btn => btn.onclick = () => { group = btn; render(); });
    query.oninput = render;
    query.onkeydown = e => {
        if (e.key === 'Enter' && !e.isComposing) document.querySelector('.entry:not([hidden]) a')?.click();
    };
    document.addEventListener('keydown', e => {
        if (e.key === '/' && !e.ctrlKey && !e.metaKey && e.target !== query) {
            e.preventDefault();
            query.focus();
        }
    });
    window.addEventListener('hashchange', reset);
    window.addEventListener('pageshow', e => {
        if (!e.persisted) return;
        recent = read('recent');
        saved.clear();
        read('saved').forEach(id => saved.add(id));
        entries.forEach(entry => entry.querySelector('button').replaceWith(
            bookmark(entry.id, entry.querySelector('strong').textContent)));
        render();
    });
    render();
})();
