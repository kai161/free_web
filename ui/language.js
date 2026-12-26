// Only the Chinese entry point auto-selects a language. Deep links are explicit.
(() => {
    const url = new URL(location.href);
    const override = url.searchParams.get('lang');
    let pref;
    try { pref = localStorage.getItem('squeeze_lang'); } catch {}
    const language = ['zh','en'].includes(override) ? override : pref;
    if (language === 'zh' || (language !== 'en' && /^zh(?:[-_]|$)/i.test(navigator.language || navigator.userLanguage || 'zh'))) return;
    url.searchParams.delete('lang');
    const english = new URL('en/index.html', url);
    english.search = url.search;
    english.hash = url.hash;
    location.replace(english.href);
})();
