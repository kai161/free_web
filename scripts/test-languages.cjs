const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

async function pageFor(browser, locale) {
    const page = await browser.newPage({locale});
    page.setDefaultTimeout(5000);
    await page.route('http://localhost/**', route => {
        const url = new URL(route.request().url());
        const file = path.resolve(root, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : ''));
        return file.startsWith(root + path.sep) && fs.existsSync(file)
            ? route.fulfill({path: file}) : route.fulfill({status: 404});
    });
    return page;
}

async function visit(page, target) {
    await page.goto('http://localhost/' + target, {waitUntil: 'commit'});
    await page.waitForSelector('nav .language');
    return page.getAttribute('html', 'lang');
}

(async () => {
    const browser = await chromium.launch();
    try {
        for (const [locale, stored, expected] of [
            ['zh-TW', null, 'zh-CN'], ['zh-HK', 'en', 'en'], ['en-US', 'zh', 'zh-CN'],
            ['de-DE', null, 'en'], ['zh-CN', 'blocked', 'zh-CN'], ['en-US', 'blocked', 'en']
        ]) {
            const page = await pageFor(browser, locale);
            await page.addInitScript(value => {
                if (value === 'blocked') Object.defineProperty(window, 'localStorage', {
                    get() { throw new Error('Blocked'); }
                });
                else if (value) localStorage.setItem('squeeze_lang', value);
            }, stored);
            assert.equal(await visit(page, '?utm_source=sample#recent'), expected);
            assert(page.url().endsWith('?utm_source=sample#recent'));
            await page.click('nav .language');
            await page.waitForSelector('nav .language');
            assert.notEqual(await page.getAttribute('html', 'lang'), expected);
            await page.close();
        }
        for (const locale of ['zh-CN','en-US']) {
            const page = await pageFor(browser, locale);
            const errors = [];
            page.on('pageerror', err => errors.push(err.message));
            page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
            const dir = locale === 'en-US' ? 'en/' : '';
            const expected = dir ? 'en' : 'zh-CN';
            await visit(page, 'index.html');
            await page.click('nav .language');
            await page.waitForSelector('nav .language');
            assert.notEqual(await visit(page, ''), expected);
            await page.evaluate(() => localStorage.clear());
            for (const file of fs.readdirSync(path.join(root,dir)).filter(x => x.endsWith('.html'))) {
                assert.equal(await visit(page, dir + file), expected);
                await page.evaluate(() => document.fonts.ready);
                for (const width of [320,390,1440]) {
                    await page.setViewportSize({width, height:880});
                    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, file);
                }
                if (file === 'index.html') {
                    assert.equal(await page.locator('.entry:visible').count(),26);
                    await page.fill('#query','uuid');
                    assert.equal(await page.locator('.entry:visible').count(),1);
                }
                if (file === 'date-difference.html') {
                    await page.fill('#start','2024-02-28');
                    await page.fill('#end','2024-03-01');
                    assert.match(await page.textContent('#answer'), /^2 /);
                    await page.check('#inclusive');
                    assert.match(await page.textContent('#answer'), /^3 /);
                }
                if (file === 'unit-converter.html') {
                    await page.selectOption('#kind',{index:2});
                    await page.fill('#value','0');
                    assert.equal(await page.textContent('#answer'),'32 °F');
                }
                if (file === 'case-converter.html') {
                    await page.fill('#source','ab CD中文');
                    assert.equal(await page.inputValue('#answer'),'AB CD中文');
                }
                if (file === 'uuid-generator.html') {
                    await page.fill('#count','10');
                    const ids = await page.inputValue('#answer');
                    assert.equal(new Set(ids.split('\n')).size,10);
                    await page.check('#upper');
                    assert.equal(await page.inputValue('#answer'),ids.toUpperCase());
                }
            }
            assert.deepEqual(errors, []);
            await page.close();
        }
        console.log('Language routing, 54 page layouts and new tools passed.');
    } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode=1; });