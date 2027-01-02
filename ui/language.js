// Only the Chinese entry point auto-selects a language. Deep links are explicit.
(() => {
    const url = new URL(location.href);
    const override = url.searchParams.get('lang');
    let pref;
    try { pref = localStorage.getItem('squeeze_lang'); } catch {}
    const supported = ['zh','en','es','pt'];
    const browser = (navigator.language || 'zh').toLowerCase().split(/[-_]/)[0];
    const language = [override,pref,browser].find(code=>supported.includes(code)) || 'en';
    if (language === 'zh') return;
    url.searchParams.delete('lang');
    const target = new URL(language+'/',url);
    target.search = url.search;
    target.hash = url.hash;
    location.replace(target.href);
})();
