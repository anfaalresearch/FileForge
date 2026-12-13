// Run against a local static server. See README for development dependencies.
import { chromium, webkit } from 'playwright';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const site = process.env.SITE || 'http://127.0.0.1:8080/';
const browser = process.env.BROWSER === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.setDefaultTimeout(15000);
const errors = [];
const requests = [];
page.on('pageerror', error => errors.push(error.message));
page.on('request', request => {
    if (request.url().startsWith('http')) requests.push(request);
});
const by = id => page.locator('#' + id);
const click = id => by(id).click();
const show = id => by(id).waitFor({ state: 'visible' });
const upload = (id, files) => by(id).setInputFiles(files);

async function open(tool) {
    await page.goto(site + (tool ? 'tools.html?tool=' + tool : ''));
    if (tool) await show('panel-' + tool);
}
async function checkWidth() {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'Horizontal overflow at ' + page.url());
}
async function download(id) {
    const [file] = await Promise.all([page.waitForEvent('download'), click(id)]);
    return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}
async function pdfFrom(id) {
    return PDFDocument.load((await download(id)).bytes);
}
async function dimensions(bytes) {
    return page.evaluate(async data => {
        const image = await createImageBitmap(new Blob([Uint8Array.from(data)]));
        return [image.width, image.height];
    }, Array.from(bytes));
}
async function imageFixture() {
    const data = await page.evaluate(async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 321;
        canvas.height = 180;
        const ctx = canvas.getContext('2d');
        const pixels = ctx.createImageData(321, 180);
        for (let i = 0; i < pixels.data.length; i += 4) {
            pixels.data.set([i % 253, (i >> 3) % 239, i % 231, 255], i);
        }
        ctx.putImageData(pixels, 0, 0);
        return canvas.toDataURL().split(',')[1];
    });
    return { name: 'sample.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}
async function pdfFixture(image) {
    const pdf = await PDFDocument.create();
    pdf.addPage([144, 200]).drawText('first');
    const photo = await pdf.embedPng(image.buffer);
    pdf.addPage([321, 180]).drawImage(photo, { width: 321, height: 180 });
    pdf.addPage([120, 140]).drawText('last');
    return { name: 'test.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) };
}

try {
    await open();
    const image = await imageFixture();
    const pdf = await pdfFixture(image);
    await checkWidth();
    await by('compare').press('ArrowRight');
    assert.equal(await by('compare').inputValue(), '51');
    await page.locator('.browse').click();
    await page.waitForFunction(() => {
        const heading = document.querySelector('.section-heading').getBoundingClientRect();
        const nav = document.querySelector('.home-nav').getBoundingClientRect();
        return nav.top <= 12 && nav.bottom < heading.top && heading.top < 115;
    });
    await page.locator('.back-top.visible').click();
    await page.waitForFunction(() => scrollY === 0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await page.locator('html').evaluate(el => getComputedStyle(el).scrollBehavior), 'auto');
    await page.locator('.browse').click();
    assert.ok(await page.evaluate(() => scrollY > 0));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.locator('[data-category="pdf"]').click();
    assert.equal(await page.locator('.tool-card:visible').count(), 5);
    await click('themeToggle');
    await upload('quickFileInput', [image, pdf]);
    assert.equal(await by('quickDropActionCard').isVisible(), false);
    await upload('quickFileInput', image);
    await click('quickDropCancel');
    await upload('quickFileInput', image);
    await page.locator('#quickDropActions button').filter({ hasText: 'Image Converter' }).click();
    await show('converterControls');
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    await click('themeToggle');
    assert.equal(await by('converterFileName').innerText(), image.name);
    assert.equal(page.url(), site + 'tools.html?tool=converter');
    await checkWidth();
    await by('converterFormat').selectOption('image/bmp');
    await click('converterConvert');
    const bmp = await download('converterDownload');
    assert.equal(bmp.bytes.toString('ascii', 0, 2), 'BM');
    assert.deepEqual(await dimensions(bmp.bytes), [321, 180]);
    assert.ok(requests.every(req => req.url().startsWith(site)), 'Image tools must not require a CDN');
    console.log('PASS home, theme, file transfer, native BMP output and lazy dependencies');

    await click('converterReset');
    const same = { ...image, name: '<b>photo.png' };
    await page.evaluate(({ name, base64 }) => {
        const files = new DataTransfer();
        const pixels = Uint8Array.from(atob(base64), ch => ch.charCodeAt(0));
        for (let i = 0; i < 2; i++) files.items.add(new File([pixels], name, { type: 'image/png' }));
        document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: files, bubbles: true, cancelable: true }));
    }, { name: same.name, base64: same.buffer.toString('base64') });
    assert.equal(await page.locator('.batch-item-name b').count(), 0);
    await click('converterConvert');
    await show('converterDownloadZip');
    assert.equal(await by('converterOutInfo').isVisible(), false);
    const batch = await JSZip.loadAsync((await download('converterDownloadZip')).bytes);
    assert.equal(Object.keys(batch.files).length, 2);
    await checkWidth();
    console.log('PASS batch, literal filenames and duplicate ZIP entries');

    await click('mobileMenuBtn');
    await page.locator('.cat-pill[data-category="image"]').click();
    await by('toolSearch').fill('resiz');
    assert.equal(await page.locator('.sidebar-link:visible').count(), 1);
    await page.locator('[data-tool="resizer"]').click();
    await upload('resizerFileInput', image);
    await page.locator('#resizerControls [data-ratio="1:1"]').click();
    await by('resizerWidth').fill('100');
    assert.equal(await by('resizerHeight').inputValue(), '100');
    await checkWidth();
    await click('resizerResize');
    assert.deepEqual(await dimensions((await download('resizerDownload')).bytes), [100, 100]);
    await page.goBack();
    await show('converterDownloadZip');
    await page.goForward();
    await show('resizerDownload');
    console.log('PASS mobile drawer, routing, history and resize ratio lock');

    await open('cropper');
    await upload('cropperFileInput', image);
    await page.locator('#cropperControls [data-ratio="1:1"]').click();
    await click('cropperRotate');
    await by('cropperZoom').fill('200');
    await checkWidth();
    await click('cropperCrop');
    assert.deepEqual(await dimensions((await download('cropperDownload')).bytes), [72, 72]);
    await open('reducer');
    await upload('reducerFileInput', image);
    await by('reducerTargetSlider').fill('10');
    assert.equal(await by('reducerTargetSize').inputValue(), '10');
    await by('reducerTargetUnit').selectOption('mb');
    assert.equal(Number(await by('reducerTargetSize').inputValue()) * 1024, 10);
    await by('reducerTargetUnit').selectOption('kb');
    await by('reducerTargetSize').fill('0');
    assert.ok(await by('reducerCompress').isDisabled());
    await by('reducerTargetSize').fill('5');
    assert.equal(await by('reducerTargetSlider').inputValue(), '5');
    await checkWidth();
    await click('reducerCompress');
    const reduced = await download('reducerDownload');
    assert.ok(reduced.bytes.length <= 5120);
    assert.match(reduced.name, /\.jpg$/);
    await open('compressor');
    await upload('compressorFileInput', image);
    await by('compressorQuality').fill('91');
    await by('compressorQuality').fill('45');
    await page.locator('#compressorEstimate strong').waitFor();
    const measured = await by('compressorEstimate').innerText();
    await click('compressorCompress');
    const compressed = await download('compressorDownload');
    const actual = await page.evaluate(bytes => FF.formatFileSize(bytes), compressed.bytes.length);
    assert.ok(measured.includes('Output ' + actual));
    if (compressed.name.endsWith('.webp')) assert.equal(compressed.bytes.toString('ascii', 8, 12), 'WEBP');
    else assert.equal(compressed.bytes.readUInt16BE(0), 0xffd8);
    await checkWidth();
    await click('compressorAdjust');
    await click('compressorTargetMode');
    await by('compressorTargetSize').fill('0.01');
    await page.locator('#compressorEstimate.size-error').waitFor();
    assert.ok(await by('compressorCompress').isDisabled());
    await page.locator('#compressorTarget .preset-btn').first().click();
    await by('compressorTargetSlider').fill('7');
    await click('compressorCompress');
    const targeted = await download('compressorDownload');
    assert.ok(targeted.bytes.length <= 7 * 1024);
    await click('compressorAdjust');
    await by('compressorFormat').selectOption('image/png');
    await by('compressorTargetSize').fill('3');
    await click('compressorCompress');
    const resized = await download('compressorDownload');
    assert.ok(resized.bytes.length <= 3 * 1024);
    assert.ok((await dimensions(resized.bytes))[0] < 321);
    await click('compressorAdjust');
    await by('compressorTargetSize').fill('1000');
    await click('compressorCompress');
    assert.deepEqual((await download('compressorDownload')).bytes, image.buffer);
    await click('compressorRemove');
    await show('compressorUpload');
    console.log('PASS sliders, size preview, format changes, limits, original retention and retries');
    await open('fileinfo');
    await upload('infoFileInput', image);
    await show('infoDimsRow');
    assert.deepEqual(await dimensions((await download('infoStripExif')).bytes), [321, 180]);
    await checkWidth();
    console.log('PASS crop, rotate, zoom, size reduction, compression and metadata export');

    await open('imagepdf');
    await upload('pdfFileInput', [image, image]);
    await by('pdfPageSize').selectOption('fit');
    await by('pdfMargin').selectOption('0');
    await checkWidth();
    await click('pdfGenerate');
    assert.deepEqual((await pdfFrom('pdfDownload')).getPages().map(p => p.getWidth()), [321, 321]);
    await open('pdfmerge');
    await upload('pdfMergeFileInput', [pdf, pdf]);
    await show('pdfMergeBtn');
    await checkWidth();
    await click('pdfMergeBtn');
    assert.equal((await pdfFrom('pdfMergeDownload')).getPageCount(), 6);
    console.log('PASS multi-image PDF generation and merging');

    await open('pdfcompress');
    await upload('pdfCompressFileInput', pdf);
    await by('pdfCompressMode').selectOption('scanned');
    await by('pdfCompressRange').fill('2-9');
    await click('pdfCompressBtn');
    await page.locator('.toast.error').filter({ hasText: 'between 1 and 3' }).waitFor();
    await by('pdfCompressRange').fill('2');
    await checkWidth();
    await click('pdfCompressBtn');
    const result = await download('pdfCompressDownload');
    assert.ok(result.bytes.length < pdf.buffer.length, 'Test should downsample, not return original');
    const document = await PDFDocument.load(result.bytes);
    assert.deepEqual(document.getPages().map(p => p.getWidth()), [144, 321, 120]);
    console.log('PASS selective PDF compression preserves page count and order');

    await click('pdfCompressAdjust');
    await by('pdfCompressMode').selectOption('target');
    await by('pdfCompressTargetSize').fill('1');
    await click('pdfCompressBtn');
    await page.locator('.toast.error').filter({ hasText: 'larger size limit' }).waitFor();
    await by('pdfCompressTargetSlider').fill('16');
    await checkWidth();
    await click('pdfCompressBtn');
    const limitedPdf = await download('pdfCompressDownload');
    assert.ok(limitedPdf.bytes.length <= 16 * 1024 && limitedPdf.bytes.length < pdf.buffer.length);
    const reducedPdf = await PDFDocument.load(limitedPdf.bytes);
    assert.deepEqual(reducedPdf.getPages().map(p => p.getWidth()), [144, 321, 120]);
    await click('pdfCompressAdjust');
    await by('pdfCompressTargetSize').fill('1024');
    await click('pdfCompressBtn');
    assert.deepEqual((await download('pdfCompressDownload')).bytes, pdf.buffer);
    console.log('PASS PDF target size, page dimensions, impossible limits and original retention');

    await open('pdfsplit');
    await upload('pdfSplitFileInput', pdf);
    await page.locator('[data-page="3"]').waitFor();
    await by('pdfSplitRange').fill('1, 3');
    await checkWidth();
    await click('pdfSplitExtractBtn');
    assert.deepEqual((await pdfFrom('pdfSplitDownload')).getPages().map(p => p.getWidth()), [144, 120]);
    await open('pdfedit');
    await upload('pdfEditFileInput', pdf);
    await show('pdfEditControls');
    await by('pdfEditWmRotation').selectOption('0');
    await click('pdfEditApplyWm');
    await click('pdfEditTabSignature');
    await show('pdfEditSigCanvas');
    await by('pdfEditSigCanvas').scrollIntoViewIfNeeded();
    const pad = await by('pdfEditSigCanvas').boundingBox();
    await page.mouse.move(pad.x + 10, pad.y + 15);
    await page.mouse.down();
    await page.mouse.move(pad.x + 150, pad.y + 35, { steps: 8 });
    await page.mouse.up();
    await click('pdfEditSigPlace');
    await page.locator('.toast.success').filter({ hasText: 'Signature stamped' }).waitFor();
    await checkWidth();
    await click('pdfEditExport');
    assert.equal((await pdfFrom('pdfEditDownload')).getPageCount(), 3);
    await open('pdftoimg');
    await upload('pdfToImgFileInput', pdf);
    await click('pdfToImgConvertBtn');
    const archive = await JSZip.loadAsync((await download('pdfToImgDownloadZip')).bytes);
    assert.equal(Object.keys(archive.files).length, 3);
    assert.equal((await dimensions(await archive.file('page_1.png').async('nodebuffer')))[0], 300);
    await checkWidth();
    await open();
    const transfers = await page.evaluate(async () => {
        const save = name => FF.storePendingFiles([new File(['x'], name)], 'converter');
        const [a, b] = await Promise.all([save('a.png'), save('b.png')]);
        const read = async token => (await FF.takePendingFiles(token, 'converter'))?.[0].name || null;
        return [await read(b), await read(a), await read(b)];
    });
    assert.deepEqual(transfers, ['b.png', 'a.png', null]);
    assert.deepEqual(errors, []);
    assert.ok(requests.every(req => req.method() === 'GET'));
    console.log('PASS page extraction, PDF editor, page rasterization at 150 DPI and ZIP');
} catch (error) {
    console.error({ errors, url: page.url(), visible: await page.locator('body').innerText() });
    throw error;
} finally {
    await browser.close();
}
