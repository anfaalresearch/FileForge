// PDF compression with text-preserving, target size and manual scan modes.
(function () {
    'use strict';

    const $ = (sel) => document.querySelector(sel);

    const upload = $('#pdfCompressUpload');
    const fileInput = $('#pdfCompressFileInput');
    const fileCard = $('#pdfCompressFileCard');
    const fileName = $('#pdfCompressFileName');
    const fileSize = $('#pdfCompressFileSize');
    const pageCountEl = $('#pdfCompressPageCount');
    const removeBtn = $('#pdfCompressRemove');
    const controls = $('#pdfCompressControls');

    const modeSelect = $('#pdfCompressMode');
    const modeHelp = $('#pdfCompressModeHelp');
    const scannedControls = $('#pdfCompressScannedControls');
    const profileSelect = $('#pdfCompressProfile');
    const rangeInput = $('#pdfCompressRange');
    const qualitySlider = $('#pdfCompressQuality');
    const qualityVal = $('#pdfCompressQualityVal');
    const compressBtn = $('#pdfCompressBtn');

    const processing = $('#pdfCompressProcessing');
    const progressFill = $('#pdfCompressProgressFill');
    const progressText = $('#pdfCompressProgressText');
    const cancelBtn = $('#pdfCompressCancel');

    const result = $('#pdfCompressResult');
    const resultTitle = $('#pdfCompressResultTitle');
    const resultMsg = $('#pdfCompressResultMsg');
    const origSizeEl = $('#pdfCompressOrigSize');
    const compSizeEl = $('#pdfCompressCompSize');
    const reductionBadge = $('#pdfCompressReduction');
    const downloadBtn = $('#pdfCompressDownload');
    const picker = FF.sizePicker('pdfCompress', syncMode);

    let currentFile = null;
    let source = null;
    let pdfDoc = null;
    let compressedPdfBlob = null;
    let isCancelled = false;

    FF.setupDropZone(upload, fileInput, handleFile);

    function syncMode() {
        const mode = modeSelect.value;
        scannedControls.classList.toggle('hidden', mode !== 'scanned');
        $('#pdfCompressTarget').hidden = mode !== 'target';
        compressBtn.disabled = mode === 'target' && !picker.bytes;
        modeHelp.textContent = {
            scanned: 'Selected pages become images. Text, links and forms on those pages are flattened.',
            vector: 'Preserves text, fonts and graphics while optimizing the PDF structure.',
            target: 'Tries to preserve text first. If needed, all pages become images, losing searchable text, links and forms. Small limits can reduce readability.',
        }[mode];
    }

    modeSelect.addEventListener('change', syncMode);
    function syncQuality() {
        qualityVal.textContent = qualitySlider.value + '%';
        FF.paintSlider(qualitySlider);
    }
    qualitySlider.addEventListener('input', syncQuality);
    syncQuality();

    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
            isCancelled = true;
            cancelBtn.disabled = true;
            progressText.textContent = 'Cancelling…';
        });
    }

    if (removeBtn) removeBtn.addEventListener('click', resetTool);
    $('#pdfCompressAdjust').addEventListener('click', () => {
        compressedPdfBlob = null;
        FF.hide(result);
        FF.show(controls);
        modeSelect.focus({ preventScroll: true });
    });
    if (compressBtn) compressBtn.addEventListener('click', runCompression);

    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            if (!compressedPdfBlob || !currentFile) return;
            const base = currentFile.name.replace(/\.[^/.]+$/, '');
            FF.downloadBlob(compressedPdfBlob, `${base}-optimized.pdf`);
            FF.toast('Optimized PDF downloaded!', 'success');
        });
    }

    async function handleFile(file) {
        if (!file || (!file.type.includes('pdf') && !file.name.toLowerCase().endsWith('.pdf'))) {
            FF.toast('Please select a valid PDF file.', 'error');
            return;
        }

        try {
            currentFile = file;
            source = await PDFLib.PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
            const count = source.getPageCount();
            rangeInput.value = '';

            fileName.textContent = file.name;
            fileSize.textContent = FF.formatFileSize(file.size);
            if (pageCountEl) pageCountEl.textContent = `${count} Page${count > 1 ? 's' : ''}`;

            modeSelect.value = 'vector';
            picker.init(file.size);

            FF.hide(upload);
            FF.show(fileCard);
            FF.show(controls);
            FF.hide(result);
            FF.hide(processing);
            compressedPdfBlob = null;
        } catch (err) {
            FF.toast('Failed to load PDF. It may be password-protected or corrupted.', 'error');
        }
    }

    async function runCompression() {
        if (!currentFile || !source) {
            FF.toast('No PDF document loaded.', 'error');
            return;
        }

        isCancelled = false;
        progressFill.style.width = '0%';
        cancelBtn.disabled = false;
        removeBtn.disabled = true;
        FF.hide(controls);
        FF.show(processing);

        const mode = modeSelect.value;
        try {
            if (mode === 'scanned') {
                await compressScannedPages();
                return;
            }
            const limit = mode === 'target' ? picker.bytes : null;
            if (limit && currentFile.size <= limit) {
                evaluateResult(currentFile, 'original');
                return;
            }
            progressText.textContent = 'Optimizing the PDF structure…';
            const vectorBlob = await compressVectorStreams();
            if (isCancelled) return;
            if (!limit || vectorBlob.size <= limit) {
                evaluateResult(vectorBlob, 'vector');
                return;
            }
            await compressScannedPages(limit);
        } catch (err) {
            FF.hide(processing);
            FF.show(controls);
            if (!isCancelled) FF.toast(err.message || 'Compression failed.', 'error');
        } finally {
            removeBtn.disabled = false;
            if (isCancelled) {
                FF.hide(processing);
                FF.show(controls);
                FF.toast('Compression cancelled.', 'info');
            }
        }
    }

    // Engine 1: Lossless Stream and Object Optimization
    async function compressVectorStreams() {
        const compressedBytes = await source.save({
            useObjectStreams: true,
            addDefaultPage: false,
            objectsPerTick: 50
        });

        return new Blob([compressedBytes], { type: 'application/pdf' });
    }

    // The document has its own page, image and cross-reference overhead.
    // Reserve room for it, share any savings with later pages, then verify
    // the complete serialized PDF before offering a download.
    async function compressScannedPages(limit) {
        const totalPages = source.getPageCount();
        const pages = parsePageRange(limit ? '' : rangeInput.value.trim(), totalPages);
        const dpi = limit ? 150 : { low: 72, balanced: 100, high: 150 }[profileSelect.value];
        const tooSmall = 'This PDF needs a larger size limit. Increase the target and try again.';
        let remaining = limit ? limit - 1000 - 700 * totalPages : null;
        if (limit && remaining < 600 * totalPages) throw new Error(tooSmall);

        progressText.textContent = 'Preparing pages…';
        if (!pdfDoc) pdfDoc = await FF.openPdf(await currentFile.arrayBuffer());
        const newPdfDoc = await PDFLib.PDFDocument.create();
        const untouched = source.getPageIndices().filter(index => !pages.has(index + 1));
        const copies = await newPdfDoc.copyPages(source, untouched);
        let nextCopy = 0;
        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
            if (isCancelled) return;
            if (!pages.has(pageNum)) {
                newPdfDoc.addPage(copies[nextCopy++]);
                continue;
            }
            progressText.textContent = `Optimizing page ${pageNum} of ${totalPages}…`;
            progressFill.style.width = Math.round((pageNum - 1) / totalPages * 100) + '%';

            const page = await pdfDoc.getPage(pageNum);
            const canvas = document.createElement('canvas');
            try {
                const { width, height } = page.getViewport({ scale: 1 });
                const scale = Math.min(dpi / 72, Math.sqrt(12e6 / (width * height)), 8192 / Math.max(width, height));
                const viewport = page.getViewport({ scale });
                canvas.width = Math.ceil(viewport.width);
                canvas.height = Math.ceil(viewport.height);
                await page.render({ canvasContext: canvas.getContext('2d'), viewport, background: '#fff' }).promise;
                if (isCancelled) return;
                const budget = limit ? Math.floor(remaining / (totalPages - pageNum + 1)) : null;
                const jpg = limit
                    ? (await FF.compressImage(canvas, 'image/jpeg', { limit: budget, cancelled: () => isCancelled })).blob
                    : await FF.encode(canvas, 'image/jpeg', qualitySlider.valueAsNumber / 100);
                if (limit) remaining -= jpg.size;
                const image = await newPdfDoc.embedJpg(await jpg.arrayBuffer());
                newPdfDoc.addPage([width, height]).drawImage(image, { width, height });
            } finally {
                canvas.width = 0;
                page.cleanup();
            }
        }

        if (isCancelled) return;
        const bytes = await newPdfDoc.save({ useObjectStreams: true });
        if (isCancelled) return;
        const scannedBlob = new Blob([bytes], { type: 'application/pdf' });
        if (limit && scannedBlob.size > limit) throw new Error(tooSmall);
        if (scannedBlob.size >= currentFile.size) {
            progressText.textContent = 'Trying lossless compression…';
            evaluateResult(await compressVectorStreams(), 'fallback');
        } else {
            evaluateResult(scannedBlob, limit ? 'target' : 'scanned');
        }
    }

    function evaluateResult(blob, engineUsed) {
        if (isCancelled) return;
        compressedPdfBlob = blob;

        FF.hide(processing);
        FF.show(result);

        if (origSizeEl) origSizeEl.textContent = FF.formatFileSize(currentFile.size);
        if (compSizeEl) compSizeEl.textContent = FF.formatFileSize(blob.size);

        const savedBytes = currentFile.size - blob.size;
        const pct = Math.round((savedBytes / currentFile.size) * 100);

        if (savedBytes > 0) {
            if (resultTitle) resultTitle.textContent = 'PDF Compressed Successfully!';
            if (resultMsg) {
                resultMsg.textContent = {
                    fallback: 'Preserving text and graphics produced a smaller PDF than downsampling.',
                    vector: 'Text and graphics were preserved.',
                    target: 'All pages were converted to images to fit your limit. Check readability before sharing.',
                    scanned: 'Selected pages were converted to images. Check readability before sharing.',
                }[engineUsed];
            }
            if (reductionBadge) {
                reductionBadge.textContent = `Reduced by ${pct}% (Saved ${FF.formatFileSize(savedBytes)})`;
                reductionBadge.className = 'badge badge-success';
            }
            FF.toast(`Reduced by ${pct}% (${FF.formatFileSize(savedBytes)} saved)`, 'success');
        } else {
            if (resultTitle) resultTitle.textContent = engineUsed === 'original' ? 'Already within your limit' : 'No size reduction';
            if (resultMsg) {
                resultMsg.textContent = 'The original is the smallest available version with these settings.';
            }
            if (reductionBadge) {
                reductionBadge.textContent = 'Original preserved';
                reductionBadge.className = 'badge badge-neutral';
            }
            // Use the original file blob so user never gets a bloated file
            compressedPdfBlob = currentFile;
            if (compSizeEl) compSizeEl.textContent = FF.formatFileSize(currentFile.size);
            FF.toast('Kept the smaller original PDF.', 'info');
        }
    }

    function parsePageRange(text, maxPages) {
        const pages = new Set();
        for (const part of (text || '1-' + maxPages).split(',')) {
            const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
            const start = Number(match?.[1]);
            const end = Number(match?.[2] ?? start);
            if (!match || start < 1 || start > end || end > maxPages) {
                throw new Error('Enter page numbers or ranges between 1 and ' + maxPages + '.');
            }
            for (let i = start; i <= end; i++) pages.add(i);
        }
        return pages;
    }

    function resetTool() {
        currentFile = null;
        source = null;
        pdfDoc?.destroy();
        pdfDoc = null;
        compressedPdfBlob = null;
        isCancelled = false;
        fileInput.value = '';

        FF.hide(fileCard);
        FF.hide(controls);
        FF.hide(processing);
        FF.hide(result);
        FF.show(upload);
    }
})();
