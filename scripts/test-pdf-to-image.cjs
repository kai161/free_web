// Integration test. See ui/README.md for local dependencies.
const {strict: assert} = require('node:assert');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');
const {unzipSync} = require('fflate');
const {PDFDocument, rgb, degrees} = require('../ui/pdf-lib.min.js');
const root = path.join(__dirname, '..');

async function sample() {
    const pdf = await PDFDocument.create();
    for (const [index, color] of [rgb(1,0,0), rgb(0,1,0), rgb(0,0,1)].entries()) {
        const w = 180 + index * 72;
        const page = pdf.addPage([w, 360]);
        page.drawRectangle({x: 0, y: 0, width: w, height: 300, color});
        page.drawText('Page ' + (index + 1), {x: 24, y: 320, size: 20});
        if (index === 1) page.setRotation(degrees(90));
    }
    return {name: '示例 文档.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save())};
}

function staticFiles() {
    const types = {'.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.svg':'image/svg+xml'};
    return http.createServer(async (req, res) => {
        const name = new URL(req.url, 'http://localhost').pathname.slice(1);
        if (!/^(pdf-to-image\.html|favicon\.svg|nav\.js|ui\/(pdfjs\/)?[\w.-]+)$/.test(name)) {
            res.writeHead(404).end();
            return;
        }
        try {
            const bytes = await fs.readFile(path.join(root, name));
            res.writeHead(200, {'Content-Type': types[path.extname(name)]}).end(bytes);
        } catch { res.writeHead(404).end(); }
    });
}

async function readImage(page, bytes) {
    return page.evaluate(async raw => {
        const bitmap = await createImageBitmap(new Blob([raw]));
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(bitmap, 0, 0);
        const color = [...ctx.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data];
        return [canvas.width, canvas.height, ...color];
    }, new Uint8Array(bytes));
}

async function run(browser, url, file) {
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    const errors = [], requests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
    page.on('request', req => requests.push(req));
    await page.goto(url);
    assert.equal(requests.some(r => r.url().includes('/ui/pdfjs/')), false, 'renderer loaded too early');
    const pick = data => page.setInputFiles('#fileInput', data);
    async function download(selector) {
        const [result] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
        return fs.readFile(await result.path());
    }
    await pick(file);
    await page.waitForSelector('#btnConvertAll:enabled');
    assert.match(await page.textContent('#pageCount'), /^3 页/);
    if (url.startsWith('http')) assert(page.workers().length > 0, 'missing parser worker');
    await page.click('#btnConvertAll');
    await page.waitForSelector('#downloadZip:enabled:not([hidden])');
    assert.equal(await page.locator('#imageGrid figure').count(), 3);
    const zip = unzipSync(await download('#downloadZip'));
    assert.deepEqual(Object.keys(zip), [1,2,3].map(i => '示例 文档-00' + i + '.png'));
    const [red, green, blue] = Object.values(zip);
    assert.deepEqual(await readImage(page, red), [360,720,255,0,0,255]);
    assert.deepEqual(await readImage(page, green), [720,504,0,255,0,255]);
    assert.deepEqual(await readImage(page, blue), [648,720,0,0,255,255]);
    assert.equal(Buffer.from(red).readUInt32BE(Buffer.from(red).indexOf('pHYs') + 4), 5669);
    assert.deepEqual(await download('#imageGrid a:first-of-type'), Buffer.from(red));
    await page.fill('#pages', '0,5');
    assert(await page.isDisabled('#btnConvertAll'));
    assert.equal(await page.locator('#imageGrid figure').count(), 0);
    await page.fill('#pages', '3，1-2,1');
    await page.selectOption('#formatSelect','jpg');
    await page.selectOption('#qualitySelect','1.0');
    await page.click('#btnConvertAll');
    await page.waitForSelector('#downloadZip:enabled:not([hidden])');
    assert.deepEqual(await page.locator('#imageGrid strong').allTextContents(), ['第 3 页','第 1 页','第 2 页']);
    const jpeg = await download('#imageGrid a:first-of-type');
    assert.equal(jpeg.readUInt16BE(0), 0xffd8);
    assert.equal(jpeg.readUInt16BE(14), 72);
    const [width, height, r, g, b] = await readImage(page, jpeg);
    assert(width === 324 && height === 360 && r < 5 && g < 5 && b > 250);
    for (const width of [1440, 1024, 768, 390, 320]) {
        await page.setViewportSize({width, height: 860});
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    await page.fill('#pages','2');
    await page.click('#btnConvertAll');
    await page.waitForSelector('#imageGrid a');
    assert(await page.isHidden('#downloadZip'));
    await page.evaluate(() => {
        document.getElementById('btnConvertAll').click();
        document.getElementById('stop').click();
    });
    await page.waitForSelector('#btnConvertAll:enabled');
    assert.match(await page.textContent('#notice'), /已停止/);
    await pick({...file, buffer: Buffer.from('not a PDF')});
    await page.waitForSelector('#dropZone:visible');
    assert.equal(await page.locator('#imageGrid a').count(), 0);
    assert(await page.isVisible('#notice.error'));
    await pick(file);
    await page.waitForSelector('#btnConvertAll:enabled');
    assert.equal(await page.inputValue('#pages'), '');
    assert.deepEqual(errors, []);
    assert(requests.every(req => req.method() === 'GET' &&
        /^(file:|http:\/\/127\.0\.0\.1:|blob:|data:)/.test(req.url())), 'unexpected network access');
    await page.close();
    console.log('PASS', url);
}

(async () => {
    const browser = await chromium.launch({executablePath: process.env.CHROME_PATH});
    const server = staticFiles();
    try {
        await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
        const file = await sample();
        await run(browser, 'http://127.0.0.1:' + server.address().port + '/pdf-to-image.html', file);
        await run(browser, pathToFileURL(path.join(root, 'pdf-to-image.html')).href, file);
    } finally {
        await browser.close();
        server.close();
    }
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
