/* ==========================================================================
   FileForge — PDF Compressor & Size Reducer
   Smart dual-engine compression:
   1. Smart Vector & Stream Optimizer (Lossless text, fast, prevents ballooning)
   2. Scanned / Photo Downsampling (DPI & quality reduction with page ranges)
   Includes size protection guarantee to prevent generating larger files.
   ========================================================================== */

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
    const resetBtn = $('#pdfCompressReset');

    let currentFile = null;
    let source = null;
    let pdfDoc = null;
    let compressedPdfBlob = null;
    let isCancelled = false;

    FF.setupDropZone(upload, fileInput, handleFile);

    if (modeSelect) {
        modeSelect.addEventListener('change', () => {
            const isScanned = modeSelect.value === 'scanned';
            if (scannedControls) {
                if (isScanned) FF.show(scannedControls);
                else FF.hide(scannedControls);
            }
            if (modeHelp) {
                modeHelp.textContent = isScanned
                    ? 'Turns the selected pages into images. Text on those pages will no longer be searchable.'
                    : 'Preserves text clarity, vector graphics, and fonts while compressing cross-references and stream objects.';
            }
        });
    }

    if (qualitySlider && qualityVal) {
        qualitySlider.addEventListener('input', () => {
            qualityVal.textContent = qualitySlider.value + '%';
        });
    }

    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
            isCancelled = true;
            cancelBtn.disabled = true;
            progressText.textContent = 'Cancelling…';
        });
    }

    if (removeBtn) removeBtn.addEventListener('click', resetTool);
    if (resetBtn) resetBtn.addEventListener('click', resetTool);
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

            if (modeSelect) {
                modeSelect.value = 'vector';
                modeSelect.dispatchEvent(new Event('change'));
            }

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

        const mode = modeSelect ? modeSelect.value : 'vector';

        try {
            if (mode === 'vector') {
                if (progressText) progressText.textContent = 'Optimizing PDF streams and object tables...';
                if (progressFill) progressFill.style.width = '50%';

                const vectorBlob = await compressVectorStreams();
                if (progressFill) progressFill.style.width = '100%';

                evaluateResult(vectorBlob, 'vector');
            } else {
                // Scanned / Downsample Mode
                await compressScannedPages();
            }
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

    // Engine 2: Scanned Document Raster Downsampling
    async function compressScannedPages() {
        const totalPages = source.getPageCount();
        const pages = parsePageRange(rangeInput.value.trim(), totalPages);
        const scale = { low: 72, balanced: 100, high: 150 }[profileSelect.value] / 72;
        progressText.textContent = 'Preparing pages…';
        if (!pdfDoc) pdfDoc = await FF.openPdf(await currentFile.arrayBuffer());

        const quality = (parseInt(qualitySlider ? qualitySlider.value : '65', 10) || 65) / 100;

        const newPdfDoc = await PDFLib.PDFDocument.create();

        // Keep all unselected pages, including their original text and graphics.
        // Copy them together so shared resources are embedded only once.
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
            progressFill.style.width = Math.round(pageNum / totalPages * 100) + '%';

            const page = await pdfDoc.getPage(pageNum);
            const viewport = page.getViewport({ scale });

            const canvas = document.createElement('canvas');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            await page.render({ canvasContext: ctx, viewport }).promise;

            const jpgBlob = await FF.encode(canvas, 'image/jpeg', quality);
            canvas.width = 0;
            page.cleanup();
            const jpgBuffer = await FF.readFileAsArrayBuffer(jpgBlob);
            const jpgImage = await newPdfDoc.embedJpg(jpgBuffer);

            const origViewport = page.getViewport({ scale: 1.0 });
            const newPage = newPdfDoc.addPage([origViewport.width, origViewport.height]);
            newPage.drawImage(jpgImage, {
                x: 0,
                y: 0,
                width: origViewport.width,
                height: origViewport.height,
            });
        }

        if (isCancelled) return;

        const bytes = await newPdfDoc.save({ useObjectStreams: true });
        const scannedBlob = new Blob([bytes], { type: 'application/pdf' });

        if (isCancelled) return;
        if (scannedBlob.size >= currentFile.size) {
            if (progressText) progressText.textContent = 'Trying lossless compression…';
            const vectorFallback = await compressVectorStreams();

            if (vectorFallback.size < scannedBlob.size) {
                evaluateResult(vectorFallback, 'fallback');
                return;
            }
        }

        evaluateResult(scannedBlob, 'scanned');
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
            // Legitimate size reduction!
            if (resultTitle) resultTitle.textContent = 'PDF Compressed Successfully!';
            if (resultMsg) {
                resultMsg.textContent = engineUsed === 'fallback'
                    ? 'Preserving text and graphics produced a smaller PDF than downsampling.'
                    : 'Your document size was reduced while maintaining layout and readability.';
            }
            if (reductionBadge) {
                reductionBadge.textContent = `Reduced by ${pct}% (Saved ${FF.formatFileSize(savedBytes)})`;
                reductionBadge.className = 'badge badge-success';
            }
            FF.toast(`Reduced by ${pct}% (${FF.formatFileSize(savedBytes)} saved)`, 'success');
        } else {
            if (resultTitle) resultTitle.textContent = 'No size reduction';
            if (resultMsg) {
                resultMsg.textContent = 'These settings did not make the PDF smaller. You can download the original file.';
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
