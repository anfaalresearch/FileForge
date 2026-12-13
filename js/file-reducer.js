/* ==========================================================================
   FileForge — Image File Size Reducer (Target Size Reducer)
   Compresses images to an exact target file size (e.g. 100KB, 200KB, 500KB)
   using binary search optimization across quality and canvas resolution.
   ========================================================================== */

(function () {
    'use strict';

    const $ = (sel) => document.querySelector(sel);

    const upload = $('#reducerUpload');
    const fileInput = $('#reducerFileInput');
    const fileCard = $('#reducerFileCard');
    const preview = $('#reducerPreview');
    const fileName = $('#reducerFileName');
    const fileSize = $('#reducerFileSize');
    const fileType = $('#reducerFileType');
    const removeBtn = $('#reducerRemove');
    const controls = $('#reducerControls');

    const targetUnit = $('#reducerTargetUnit');
    const targetInput = $('#reducerTargetSize');
    const compressBtn = $('#reducerCompress');
    const processing = $('#reducerProcessing');
    const progressText = $('#reducerProgressText');
    const result = $('#reducerResult');
    const resultPreview = $('#reducerResultPreview');
    const origInfo = $('#reducerOrigInfo');
    const outInfo = $('#reducerOutInfo');
    const savedInfo = $('#reducerSavedInfo');
    const downloadBtn = $('#reducerDownload');
    const resetBtn = $('#reducerReset');

    let currentFile = null;
    let loadedImage = null;
    let resultBlob = null;

    FF.setupDropZone(upload, fileInput, handleFile);

    // Preset pills (e.g. 50KB, 100KB, 200KB, 500KB, 1MB)
    document.querySelectorAll('#reducerControls .target-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const kb = btn.getAttribute('data-kb');
            if (kb && targetInput) {
                targetInput.value = kb;
                if (targetUnit) targetUnit.value = 'kb';
            }
        });
    });

    if (removeBtn) removeBtn.addEventListener('click', resetTool);
    if (resetBtn) resetBtn.addEventListener('click', resetTool);
    if (compressBtn) compressBtn.addEventListener('click', reduceToTargetSize);

    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            if (!resultBlob || !currentFile) return;
            const ext = resultBlob === currentFile ? FF.getFileExtension(currentFile.name) : FF.mimeToExt(resultBlob.type);
            const newName = FF.changeExt(currentFile.name, 'reduced.' + ext);
            FF.downloadBlob(resultBlob, newName);
            FF.toast('Reduced file downloaded!', 'success');
        });
    }

    async function handleFile(file) {
        if (!file || !file.type.startsWith('image/')) {
            FF.toast('Please upload an image file.', 'error');
            return;
        }

        try {
            currentFile = file;
            loadedImage = await FF.loadImage(file);

            fileName.textContent = file.name;
            fileSize.textContent = FF.formatFileSize(file.size);
            fileType.textContent = (FF.getFileExtension(file.name) || 'IMG').toUpperCase();

            preview.src = URL.createObjectURL(file);

            // Default target size to roughly 40% of original or 200KB
            const defaultTargetKb = Math.max(Math.round((file.size * 0.4) / 1024), 50);
            targetInput.value = defaultTargetKb;
            targetUnit.value = 'kb';

            FF.hide(upload);
            FF.show(fileCard);
            FF.show(controls);
            FF.hide(result);
            FF.hide(processing);
            resultBlob = null;
        } catch (err) {
            FF.toast(err.message || 'Failed to read image.', 'error');
        }
    }

    async function reduceToTargetSize() {
        if (!currentFile || !loadedImage) {
            FF.toast('No file selected.', 'error');
            return;
        }

        const unit = targetUnit ? targetUnit.value : 'kb';
        const num = parseFloat(targetInput ? targetInput.value : 100);
        if (!num || num <= 0) {
            FF.toast('Please enter a valid target size.', 'warning');
            return;
        }

        const targetBytes = (unit === 'mb') ? num * 1024 * 1024 : num * 1024;

        if (targetBytes >= currentFile.size) {
            FF.toast(`Target size is larger than or equal to current file size (${FF.formatFileSize(currentFile.size)}).`, 'info');
        }

        FF.hide(controls);
        FF.show(processing);
        if (progressText) progressText.textContent = 'Optimizing image quality and dimensions...';

        try {
            const format = FF.canEncodeWebP && currentFile.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
            const canvas = document.createElement('canvas');
            let bestBlob = currentFile.size <= targetBytes ? currentFile : null;
            let scale = 1;

            // Test the quality floor before searching. Skip six unnecessary encodes
            // when even the smallest result at this resolution exceeds the limit.
            for (let attempt = 0; !bestBlob && attempt < 12; attempt++) {
                canvas.width = Math.max(1, Math.round(loadedImage.naturalWidth * scale));
                canvas.height = Math.max(1, Math.round(loadedImage.naturalHeight * scale));
                const ctx = canvas.getContext('2d');
                ctx.imageSmoothingQuality = 'high';
                if (format === 'image/jpeg') {
                    ctx.fillStyle = '#fff';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                }
                ctx.drawImage(loadedImage, 0, 0, canvas.width, canvas.height);
                let low = 0.06;
                let high = 0.96;
                const floor = await FF.encode(canvas, format, low);
                if (floor.size > targetBytes) {
                    if (canvas.width === 1 && canvas.height === 1) break;
                    scale *= Math.min(.8, Math.sqrt(targetBytes / floor.size));
                    continue;
                }
                bestBlob = floor;
                for (let step = 0; step < 6; step++) {
                    const mid = (low + high) / 2;
                    const candidate = await FF.encode(canvas, format, mid);
                    if (candidate.size <= targetBytes) {
                        bestBlob = candidate;
                        low = mid;
                    } else high = mid;
                }
            }
            if (!bestBlob) throw new Error('This target is too small. Try a larger file size.');

            resultBlob = bestBlob;

            FF.hide(processing);
            FF.show(result);

            if (resultPreview) resultPreview.src = URL.createObjectURL(bestBlob);
            if (origInfo) origInfo.textContent = FF.formatFileSize(currentFile.size);
            if (outInfo) outInfo.textContent = FF.formatFileSize(bestBlob.size);

            const saved = currentFile.size - bestBlob.size;
            const pct = Math.round((saved / currentFile.size) * 100);
            if (savedInfo) {
                savedInfo.textContent = saved > 0
                    ? `Reduced by ${pct}% (saved ${FF.formatFileSize(saved)})`
                    : `Achieved ${FF.formatFileSize(bestBlob.size)}`;
            }

            FF.toast(`Target achieved: ${FF.formatFileSize(bestBlob.size)}`, 'success');
        } catch (err) {
            FF.hide(processing);
            FF.show(controls);
            FF.toast(err.message || 'Failed to compress to target size.', 'error');
        }
    }

    function resetTool() {
        currentFile = null;
        loadedImage = null;
        resultBlob = null;
        fileInput.value = '';

        FF.hide(fileCard);
        FF.hide(controls);
        FF.hide(processing);
        FF.hide(result);
        FF.show(upload);

        if (preview && preview.src) URL.revokeObjectURL(preview.src);
        if (resultPreview && resultPreview.src) URL.revokeObjectURL(resultPreview.src);
    }
})();
