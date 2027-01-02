const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

const {PDFDocument}=require('../ui/pdf-lib.min.js');
const {unzipSync}=require('fflate');

async function downloadBytes(page,selector) {
    await page.waitForSelector(selector,{timeout:15000});
    const pending=page.waitForEvent('download');
    await page.click(selector);
    return fs.readFileSync(await (await pending).path());
}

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
    const browser = await chromium.launch({executablePath: process.env.CHROME_PATH});
    try {
        for (const [locale, stored, expected] of [
            ['zh-TW', null, 'zh-CN'], ['zh-HK', 'en', 'en'], ['en-US', 'zh', 'zh-CN'],
            ['es-MX', null, 'es'], ['pt-BR',null,'pt'], ['de-DE', null, 'en'], ['zh-CN', 'blocked', 'zh-CN'], ['en-US', 'blocked', 'en']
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
            await Promise.all([page.waitForNavigation(),page.selectOption('nav .language',expected==='en'?'zh-CN':'en')]);
            await page.waitForSelector('nav .language');
            assert.notEqual(await page.getAttribute('html', 'lang'), expected);
            await page.close();
        }
        for (const locale of ['es-ES','pt-BR','zh-CN','en-US']) {
            const page = await pageFor(browser, locale);
            const errors = [];
            page.on('pageerror', err => errors.push(err.message));
            page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
            const dir = locale === 'zh-CN' ? '' : locale.slice(0,2)+'/';
            const expected = dir ? locale.slice(0,2) : 'zh-CN';
            await visit(page, 'index.html');
            await Promise.all([page.waitForNavigation(),page.selectOption('nav .language',expected==='en'?'zh-CN':'en')]);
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
                    assert.equal(await page.locator('.entry:visible').count(),['es','pt'].includes(expected)?10:36);
                    await page.fill('#query','json to csv');
                    assert.equal(await page.locator('.entry:visible a').getAttribute('href'),'csv-json.html');
                    await page.fill('#query', ['es','pt'].includes(expected)?'markdown':'uuid');
                    assert.equal(await page.locator('.entry:visible').count(),1);
                }
                if (file === 'markdown-editor.html') {
                    await page.fill('#source','# Test\n\n**bold**\n\n<script>alert(1)</script>\n\n![remote](https://example.org/photo.jpg)');
                    assert.equal(await page.textContent('#rendered strong'),'bold');
                    assert.equal(await page.locator('#rendered img,#rendered script').count(),0);
                    const html=(await downloadBytes(page,'#html')).toString();
                    assert(html.includes('<h1>Test</h1>') && !html.includes('<script>'));
                    assert.equal((await downloadBytes(page,'#md')).toString(),await page.inputValue('#source'));
                }
                if (file === 'background-remover.html' || file === 'id-photo.html') {
                    const sample=await page.evaluate(()=>{
                        const canvas=document.createElement('canvas');
                        canvas.width=canvas.height=100;
                        const ctx=canvas.getContext('2d');
                        ctx.fillStyle='white';
                        ctx.fillRect(0,0,100,100);
                        ctx.fillStyle='red';
                        ctx.fillRect(10,10,80,80);
                        ctx.fillStyle='white';
                        ctx.fillRect(30,30,40,40);
                        return canvas.toDataURL().split(',')[1];
                    });
                    await page.setInputFiles('#files',{name:'ring.png',mimeType:'image/png',buffer:Buffer.from(sample,'base64')});
                    await page.waitForSelector('#photo');
                    if (file==='id-photo.html') {
                        const size=()=>page.evaluate(()=>[document.querySelector('#photo').width,document.querySelector('#photo').height]);
                        assert.deepEqual(await size(),[413,531]);
                        await page.selectOption('#size',{index:1});
                        await page.waitForSelector('#export:enabled');
                        assert.deepEqual(await size(),[600,600]);
                        assert.equal((await downloadBytes(page,'#export')).readUInt16BE(),0xffd8);
                    } else {
                        const alpha=()=>page.evaluate(()=>{
                            const ctx=document.querySelector('#photo').getContext('2d');
                            return [0,20,50].map(x=>ctx.getImageData(x,x,1,1).data[3]);
                        });
                        assert.deepEqual(await alpha(),[0,255,255]);
                        await page.uncheck('#connected');
                        await page.waitForSelector('#export:enabled');
                        assert.deepEqual(await alpha(),[0,255,0]);
                        assert.equal((await downloadBytes(page,'#export')).readUInt32BE(),0x89504e47);
                    }
                    await page.setViewportSize({width:320,height:880});
                    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320,file);
                }
                if (file === 'time-zone-converter.html') {
                    await page.selectOption('#from','America/New_York');
                    await page.selectOption('#to','UTC');
                    await page.fill('#when','2026-03-08T02:30');
                    assert(await page.isDisabled('#copy'));
                    await page.fill('#when','2026-11-01T01:30');
                    assert.match(await page.textContent('#answer'),/05:30/);
                    await page.selectOption('#occurrence',{index:1});
                    assert.match(await page.textContent('#answer'),/06:30/);
                    await page.click('#swap');
                    assert.match(await page.textContent('#answer'),/01:30.*UTC-05:00/);
                    await page.selectOption('#to','Asia/Kolkata');
                    assert.match(await page.textContent('#answer'),/12:00.*UTC\+05:30/);
                }
                if (file === 'random-name-picker.html') {
                    await page.fill('#source',' A \nB\nA\n');
                    await page.fill('#count','3');
                    assert(await page.isDisabled('#draw'));
                    await page.fill('#count','2');
                    await page.click('#draw');
                    assert.deepEqual((await page.inputValue('#result')).split('\n').sort(),['A','B']);
                }
                if (file === 'json-to-yaml.html') {
                    await page.fill('#source','{"key":["001",true]}');
                    assert.match(await page.inputValue('#result'),/key:.*001.*true/s);
                    await page.fill('#source','{');
                    assert(await page.isDisabled('#save'));
                }
                if (file === 'heic-to-jpg.html') {
                    await page.setInputFiles('#files',path.join(__dirname,'fixtures/red.heic'));
                    await page.waitForSelector('#export:enabled');
                    const jpg=await downloadBytes(page,'#export');
                    assert.equal(jpg.readUInt16BE(),0xffd8);
                    const pixel=await page.evaluate(async()=>{
                        const img=document.querySelector('#result');
                        await img.decode();
                        const ctx=document.createElement('canvas').getContext('2d');
                        ctx.drawImage(img,0,0);
                        return [img.naturalWidth,img.naturalHeight,...ctx.getImageData(1,1,1,1).data];
                    });
                    assert.deepEqual(pixel.slice(0,2),[64,48]);
                    assert(pixel[2]>230 && pixel[3]<20 && pixel[4]<20);
                }
                if (file === 'bulk-image-compressor.html') {
                    const png=await page.evaluate(()=>{
                        const canvas=document.createElement('canvas');
                        return canvas.toDataURL().split(',')[1];
                    });
                    const sample={name:'test.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')};
                    await page.setInputFiles('#files',[sample,sample]);
                    await page.selectOption('#format','jpeg');
                    await page.click('#run');
                    const zip=unzipSync(await downloadBytes(page,'#save'));
                    assert.deepEqual(Object.keys(zip),['001-test.jpg','002-test.jpg']);
                    assert.equal(Buffer.from(zip['001-test.jpg']).readUInt16BE(),0xffd8);
                }
                if (file === 'pdf-compress.html') {
                    const doc=await PDFDocument.create();
                    // Simulate a scan with small text on lightly textured paper.
                    const scan=await page.evaluate(()=>{
                        const canvas=document.createElement('canvas');
                        canvas.width=1000;
                        canvas.height=500;
                        const ctx=canvas.getContext('2d');
                        const data=ctx.createImageData(1000,500);
                        let seed=1;
                        for (let i=0;i<data.data.length;i+=4) {
                            seed=(seed*16807)%2147483647;
                            data.data[i]=data.data[i+1]=data.data[i+2]=235+seed%20;
                            data.data[i+3]=255;
                        }
                        ctx.putImageData(data,0,0);
                        ctx.font='28px sans-serif';
                        for (let y=40;y<500;y+=40) ctx.fillText('Document sample – FreeTools',20,y);
                        return canvas.toDataURL('image/jpeg',.95).split(',')[1];
                    });
                    const image=await doc.embedJpg(Buffer.from(scan,'base64'));
                    doc.addPage([240,120]).drawImage(image,{width:240,height:120});
                    doc.addPage([160,240]);
                    const input={name:'doc.pdf',mimeType:'application/pdf',buffer:Buffer.from(await doc.save())};
                    await page.setInputFiles('#files',input);
                    await page.click('#run');
                    const compressed=await downloadBytes(page,'#save');
                    assert(compressed.length<input.buffer.length);
                    console.log('Sample PDF (bytes)',input.buffer.length,'->',compressed.length);
                    const pdf=await PDFDocument.load(compressed);
                    assert.deepEqual(pdf.getPages().map(p=>p.getSize()),[{width:240,height:120},{width:160,height:240}]);
                }
                if (file === 'csv-json.html') {
                    await page.setViewportSize({width:320,height:880});
                    await page.fill('#source','name;code;note\nZürich;001;"a;""b""\nc"');
                    const records = async () => JSON.parse(await page.inputValue('#result'));
                    assert.deepEqual(await records(),[{name:'Zürich',code:'001',note:'a;"b"\nc'}]);
                    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
                    for (const bad of ['a,a\n1,2','a,b\n1','a,b\n"1,2']) {
                        await page.fill('#source',bad);
                        assert(await page.isDisabled('#save'));
                        assert.equal(await page.inputValue('#result'),'');
                    }
                    await page.fill('#source','001\t東京\n002\tParis');
                    await page.uncheck('#header');
                    assert.equal((await records())[0].column1,'001');
                    await page.setInputFiles('#file',{name:'data.json',mimeType:'application/json',
                        buffer:Buffer.from('[{"city":"東京","id":"001"},{"city":"A,B","extra":true}]')});
                    await page.waitForFunction(()=>document.querySelector('#result').value.startsWith('city,id'));
                    const pending = page.waitForEvent('download');
                    await page.click('#save');
                    const download = await pending;
                    assert.equal(download.suggestedFilename(),'converted.csv');
                    assert.equal(fs.readFileSync(await download.path(),'utf8'),'\uFEFFcity,id,extra\r\n東京,001,""\r\n"A,B","",true');
                    await page.selectOption('#delimiter',{index:3});
                    assert.match(await page.inputValue('#result'),/^city\tid\textra/);
                    await page.fill('#source','[{"id":9007199254740993}]');
                    assert(await page.isDisabled('#save'));
                    await page.click('#reset');
                    assert(await page.isDisabled('#copy'));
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
        console.log('Language routing, 96 page layouts and new tools passed.');
    } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode=1; });