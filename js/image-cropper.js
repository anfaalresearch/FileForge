/* ==========================================
   FileForge — Image Cropper
   ========================================== */

(function () {
    'use strict';

    const $ = (sel) => document.querySelector(sel);

    const upload    = $('#cropperUpload');
    const fileInput = $('#cropperFileInput');
    const fileCard  = $('#cropperFileCard');
    const preview   = $('#cropperPreview');
    const fileName  = $('#cropperFileName');
    const fileSize  = $('#cropperFileSize');
    const fileType  = $('#cropperFileType');
    const removeBtn = $('#cropperRemove');
    const controls  = $('#cropperControls');
    const zoomSlider = $('#cropperZoom');
    const zoomValue  = $('#cropperZoomValue');
    const rotateBtn  = $('#cropperRotate');
    const resetCropBtn = $('#cropperResetCrop');
    const cropBtn    = $('#cropperCrop');
    const canvasWrap = $('#cropperCanvasWrap');
    const canvas     = $('#cropperCanvas');
    const cropOverlay = $('#cropOverlay');
    const cropBox    = $('#cropBox');
    const processing = $('#cropperProcessing');
    const result     = $('#cropperResult');
    const resultPreview = $('#cropperResultPreview');
    const origInfo   = $('#cropperOrigInfo');
    const outInfo    = $('#cropperOutInfo');
    const sizeInfo   = $('#cropperSizeInfo');
    const downloadBtn = $('#cropperDownload');
    const resetAllBtn = $('#cropperResetAll');

    let currentFile = null;
    let resultBlob  = null;
    let img = null;
    let rotation = 0;
    let zoom = 1;
    let aspectRatio = null; // null = free
    let cropRect = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 }; // relative to canvas (0-1)
    let drag = null; // { type: 'move'|handle, startX, startY, startRect }

    FF.setupDropZone(upload, fileInput, handleFile);

    // Aspect ratio preset buttons
    document.querySelectorAll('#cropperControls .preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#cropperControls .preset-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const val = btn.getAttribute('data-ratio');
            if (val === 'free') {
                aspectRatio = null;
            } else {
                const [aw, ah] = val.split(':').map(Number);
                aspectRatio = aw / ah;
                if (img) enforceCropAspect();
            }
            if (img) drawCanvas();
        });
    });

    // Zoom slider
    if (zoomSlider) {
        zoomSlider.addEventListener('input', () => {
            zoom = parseInt(zoomSlider.value) / 100;
            zoomValue.textContent = zoomSlider.value;
            if (img) drawCanvas();
        });
    }

    // Rotate
    if (rotateBtn) {
        rotateBtn.addEventListener('click', () => {
            rotation = (rotation + 90) % 360;
            if (img) enforceCropAspect();
            if (img) drawCanvas();
        });
    }

    // Reset crop
    function resetCrop() {
        cropRect = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
        rotation = 0;
        zoom = 1;
        if (img) enforceCropAspect();
        zoomSlider.value = 100;
        zoomValue.textContent = '100';
        if (img) drawCanvas();
    }
    resetCropBtn.addEventListener('click', resetCrop);

    if (removeBtn) removeBtn.addEventListener('click', resetTool);
    if (cropBtn) cropBtn.addEventListener('click', cropImage);
    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            if (!resultBlob || !currentFile) return;
            const ext = FF.mimeToExt(resultBlob.type);
            const newName = currentFile.name.replace(/\.[^/.]+$/, '') + '-cropped.' + ext;
            FF.downloadBlob(resultBlob, newName);
            FF.toast('Cropped image downloaded!', 'success');
        });
    }
    if (resetAllBtn) resetAllBtn.addEventListener('click', resetTool);

    // ---- Drag handling on crop overlay ----
    cropOverlay.addEventListener('pointerdown', startDrag);
    cropOverlay.addEventListener('pointermove', event => {
        if (drag && cropOverlay.hasPointerCapture(event.pointerId)) applyDrag(event.clientX, event.clientY);
    });
    cropOverlay.addEventListener('lostpointercapture', () => { drag = null; });

    function startDrag(event) {
        if (event.button !== 0) return;
        event.preventDefault();
        cropOverlay.setPointerCapture(event.pointerId);
        drag = {
            type: event.target.dataset.handle || 'move',
            startX: event.clientX,
            startY: event.clientY,
            startRect: { ...cropRect },
        };
    }

    function applyDrag(clientX, clientY) {
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const cw = rect.width;
        const ch = rect.height;
        const dx = (clientX - drag.startX) / cw;
        const dy = (clientY - drag.startY) / ch;
        const sr = drag.startRect;

        if (drag.type === 'move') {
            let nx = sr.x + dx;
            let ny = sr.y + dy;
            nx = Math.max(0, Math.min(1 - sr.w, nx));
            ny = Math.max(0, Math.min(1 - sr.h, ny));
            cropRect.x = nx;
            cropRect.y = ny;
        } else {
            // Anchor the opposite corner and clamp in normalized coordinates.
            const west = drag.type.includes('w');
            const north = drag.type.includes('n');
            const anchorX = west ? sr.x + sr.w : sr.x;
            const anchorY = north ? sr.y + sr.h : sr.y;
            const maxW = west ? anchorX : 1 - anchorX;
            const maxH = north ? anchorY : 1 - anchorY;
            let w = Math.min(maxW, Math.max(.03, sr.w + (west ? -dx : dx)));
            let h = Math.min(maxH, Math.max(.03, sr.h + (north ? -dy : dy)));
            if (aspectRatio) {
                const ratio = normalizedRatio();
                w = Math.min(maxW, maxH * ratio, Math.abs(dx) > Math.abs(dy) ? w : h * ratio);
                h = w / ratio;
            }
            cropRect = { x: west ? anchorX - w : anchorX, y: north ? anchorY - h : anchorY, w, h };
        }
        updateCropBox();
    }

    function normalizedRatio() {
        const ratio = img.naturalWidth / img.naturalHeight;
        return rotation % 180 ? aspectRatio * ratio : aspectRatio / ratio;
    }

    function enforceCropAspect() {
        if (!aspectRatio) return;
        const ratio = normalizedRatio();
        const w = .8 * Math.min(1, ratio);
        const h = w / ratio;
        cropRect = { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
    }

    async function handleFile(file) {
        if (!file || !file.type.startsWith('image/')) {
            FF.toast('Please upload an image file.', 'error');
            return;
        }
        if (file.size > 100 * 1024 * 1024) {
            FF.toast('File is too large. Maximum size is 100MB.', 'error');
            return;
        }

        img = await FF.loadImage(file);
        currentFile = file;
        fileName.textContent = file.name;
        fileSize.textContent = FF.formatFileSize(file.size);
        fileType.textContent = FF.mimeToExt(file.type).toUpperCase();

        const url = URL.createObjectURL(file);
        preview.src = url;

        FF.hide(upload);
        FF.show(fileCard);
        FF.show(controls);
        FF.show(canvasWrap);
        FF.hide(result);
        FF.hide(processing);
        resultBlob = null;

        resetCrop();
    }

    function drawCanvas() {
        if (!img || !canvas) return;
        const isRotated90 = rotation === 90 || rotation === 270;
        const displayW = isRotated90 ? img.naturalHeight : img.naturalWidth;
        const displayH = isRotated90 ? img.naturalWidth  : img.naturalHeight;

        const maxW = canvasWrap.parentElement.clientWidth || 600;
        const maxH = 400;
        const scale = Math.min(maxW / displayW, maxH / displayH, 1);
        canvas.width  = Math.round(displayW * scale);
        canvas.height = Math.round(displayH * scale);

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.scale(zoom, zoom);
        ctx.drawImage(img, -img.naturalWidth * scale / 2, -img.naturalHeight * scale / 2, img.naturalWidth * scale, img.naturalHeight * scale);
        ctx.restore();

        updateCropBox();
    }

    function updateCropBox() {
        if (!canvas || !cropBox || !cropOverlay) return;
        cropBox.style.left   = (cropRect.x * 100) + '%';
        cropBox.style.top    = (cropRect.y * 100) + '%';
        cropBox.style.width  = (cropRect.w * 100) + '%';
        cropBox.style.height = (cropRect.h * 100) + '%';
        // Overlay shadows the non-crop area via CSS
    }

    async function cropImage() {
        if (!img || !currentFile) {
            FF.toast('No file selected.', 'error');
            return;
        }

        FF.hide(controls);
        FF.hide(canvasWrap);
        FF.show(processing);

        try {
            const isRotated90 = rotation === 90 || rotation === 270;
            const srcW = isRotated90 ? img.naturalHeight : img.naturalWidth;
            const srcH = isRotated90 ? img.naturalWidth  : img.naturalHeight;

            // Draw just the selected region at source resolution, matching the
            // rotation and center zoom used by the preview.
            const sx = ((cropRect.x - .5) / zoom + .5) * srcW;
            const sy = ((cropRect.y - .5) / zoom + .5) * srcH;
            const sw = Math.max(1, Math.round(cropRect.w * srcW / zoom));
            const sh = Math.max(1, Math.round(cropRect.h * srcH / zoom));
            const out = document.createElement('canvas');
            out.width = sw;
            out.height = sh;
            const ctx = out.getContext('2d');
            ctx.translate(srcW / 2 - sx, srcH / 2 - sy);
            ctx.rotate(rotation * Math.PI / 180);
            ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
            const mime = currentFile.type === 'image/jpeg' || (currentFile.type === 'image/webp' && FF.canEncodeWebP)
                ? currentFile.type : 'image/png';
            const blob = await FF.encode(out, mime, .92);

            resultBlob = blob;
            FF.hide(processing);
            FF.show(result);

            resultPreview.src = URL.createObjectURL(blob);
            origInfo.textContent = img.naturalWidth + '×' + img.naturalHeight + ' — ' + FF.formatFileSize(currentFile.size);
            outInfo.textContent  = sw + '×' + sh + ' — ' + FF.mimeToExt(mime).toUpperCase();
            sizeInfo.textContent = FF.formatFileSize(blob.size);

            FF.toast('Image cropped!', 'success');
        } catch (err) {
            FF.hide(processing);
            FF.show(controls);
            FF.show(canvasWrap);
            FF.toast(err.message || 'Crop failed.', 'error');
        }
    }

    function resetTool() {
        currentFile = null;
        resultBlob  = null;
        img = null;
        rotation = 0;
        zoom = 1;
        fileInput.value = '';

        FF.hide(fileCard);
        FF.hide(controls);
        FF.hide(canvasWrap);
        FF.hide(processing);
        FF.hide(result);
        FF.show(upload);

        if (preview.src) URL.revokeObjectURL(preview.src);
        if (resultPreview && resultPreview.src) URL.revokeObjectURL(resultPreview.src);
        if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }

})();
