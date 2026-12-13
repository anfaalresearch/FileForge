/* ==========================================================================
   FileForge — Utility Functions & Shared Helpers
   High-performance, 100% client-side Web API helpers
   ========================================================================== */

const FF = window.FF || {};

// ---- File Size Formatting ----
FF.formatFileSize = function (bytes) {
    if (bytes === 0 || !bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    const size = (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : (i === 1 ? 1 : 2));
    return size + ' ' + units[i];
};

// ---- File Extension Extraction ----
FF.getFileExtension = function (filename) {
    if (!filename) return '';
    const parts = filename.split('.');
    return parts.length > 1 ? parts.pop().toLowerCase() : '';
};

// ---- Change File Extension ----
FF.changeExt = function (filename, newExt) {
    const base = filename.replace(/\.[^/.]+$/, '');
    return base + '.' + newExt.replace(/^\./, '');
};

// ---- MIME Type to Extension ----
FF.mimeToExt = function (mime) {
    const map = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/webp': 'webp',
        'image/avif': 'avif',
        'image/gif': 'gif',
        'image/bmp': 'bmp',
        'image/x-icon': 'ico',
        'image/vnd.microsoft.icon': 'ico',
        'image/svg+xml': 'svg',
        'application/pdf': 'pdf',
    };
    return map[mime] || 'png';
};

// ---- Extension to MIME Type ----
FF.extToMime = function (ext) {
    const clean = (ext || '').toLowerCase().replace(/^\./, '');
    const map = {
        'png': 'image/png',
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'webp': 'image/webp',
        'avif': 'image/avif',
        'gif': 'image/gif',
        'bmp': 'image/bmp',
        'ico': 'image/x-icon',
        'svg': 'image/svg+xml',
        'pdf': 'application/pdf',
    };
    return map[clean] || 'application/octet-stream';
};

// ---- MIME to Friendly Display Name ----
FF.mimeToFriendly = function (mime) {
    const map = {
        'image/png': 'PNG',
        'image/jpeg': 'JPEG',
        'image/jpg': 'JPEG',
        'image/webp': 'WEBP',
        'image/avif': 'AVIF',
        'image/gif': 'GIF',
        'image/bmp': 'BMP',
        'image/x-icon': 'ICO',
        'image/svg+xml': 'SVG',
        'application/pdf': 'PDF',
    };
    return map[mime] || mime || 'Unknown';
};

// ---- Toast Notifications ----
FF.toast = function (message, type = 'info') {
    let container = document.getElementById('toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }

    const icons = {
        success: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
        error: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
        warning: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
        info: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    };

    const toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.innerHTML = '<span class="toast-icon">' + (icons[type] || icons.info) + '</span><span class="toast-msg"></span>';
    toast.querySelector('.toast-msg').textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('hide');
        setTimeout(() => {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 250);
    }, 3800);
};

FF.fileKind = file => {
    if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return 'pdf';
    if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|ico|svg|avif)$/i.test(file.name)) return 'image';
    return null;
};

// ---- Load Image from File or Blob ----
FF.loadImage = function (fileOrBlob) {
    return new Promise((resolve, reject) => {
        if (!fileOrBlob) {
            reject(new Error('No image file provided'));
            return;
        }
        const img = new Image();
        const url = URL.createObjectURL(fileOrBlob);
        img.onload = () => {
            URL.revokeObjectURL(url);
            resolve(img);
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('Could not load image. The format may not be supported by this browser.'));
        };
        img.src = url;
    });
};

// ---- Direct Blob Download ----
FF.downloadBlob = function (blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
};

// ---- Download Multiple Files as ZIP ----
FF.downloadZip = async function (files, zipFilename = 'fileforge_archive.zip') {
    await FF.loadLibrary('JSZip');
    const zip = new window.JSZip();
    for (const item of files) {
        const base = item.name.replace(/\.[^/.]+$/, '');
        const suffix = item.name.slice(base.length);
        let name = item.name;
        for (let n = 2; zip.file(name); n++) name = base + ' (' + n + ')' + suffix;
        zip.file(name, item.blob || item.data);
    }
    const content = await zip.generateAsync({ type: 'blob' });
    FF.downloadBlob(content, zipFilename);
};

FF.encode = (canvas, type, quality) => new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
        if (!blob || blob.type !== type) {
            reject(new Error('This browser could not encode ' + FF.mimeToFriendly(type) + '. Try another format or a smaller image.'));
        } else resolve(blob);
    }, type, quality);
});

// A PNG frame in a standard ICO directory.
FF.createIcoBlob = async function (source) {
    const icon = document.createElement('canvas');
    icon.width = icon.height = 32;
    const ctx = icon.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, 32, 32);
    const png = await FF.encode(icon, 'image/png');
    const header = new DataView(new ArrayBuffer(22));
    header.setUint16(2, 1, true);
    header.setUint16(4, 1, true);
    header.setUint8(6, 32);
    header.setUint8(7, 32);
    header.setUint16(10, 1, true);
    header.setUint16(12, 32, true);
    header.setUint32(14, png.size, true);
    header.setUint32(18, 22, true);
    return new Blob([header, png], { type: 'image/x-icon' });
};

// Canvas does not implement BMP encoding. Write bottom-up, padded BGR rows.
FF.createBmpBlob = function (canvas) {
    const { width, height } = canvas;
    const stride = Math.ceil(width * 3 / 4) * 4;
    const bytes = new Uint8Array(54 + stride * height);
    const header = new DataView(bytes.buffer);
    header.setUint16(0, 0x4d42, true);
    header.setUint32(2, bytes.length, true);
    header.setUint32(10, 54, true);
    header.setUint32(14, 40, true);
    header.setUint32(18, width, true);
    header.setUint32(22, height, true);
    header.setUint16(26, 1, true);
    header.setUint16(28, 24, true);
    header.setUint32(34, stride * height, true);
    const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    let src = 0;
    for (let y = height - 1; y >= 0; y--) {
        let dst = 54 + y * stride;
        for (let x = 0; x < width; x++, src += 4) {
            bytes[dst++] = pixels[src + 2];
            bytes[dst++] = pixels[src + 1];
            bytes[dst++] = pixels[src];
        }
    }
    return new Blob([bytes], { type: 'image/bmp' });
};

// ---- Show / Hide DOM Helpers ----
FF.show = function (el) {
    if (el) el.classList.remove('hidden');
};

FF.hide = function (el) {
    if (el) el.classList.add('hidden');
};


FF.readFileAsArrayBuffer = file => file.arrayBuffer();

// A unique key in the URL fragment scopes each transfer to its own navigation.
// Consume it atomically and discard abandoned or legacy transfers on the next visit.
function transferFiles(id, toolId, files) {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open('FileForgeDB', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('transfer', { keyPath: 'id' });
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction('transfer', 'readwrite');
            const store = tx.objectStore('transfer');
            const cutoff = Date.now() - 120000;
            let result = null;
            const scan = store.openCursor();
            scan.onsuccess = () => {
                const cursor = scan.result;
                if (!cursor) {
                    if (files) store.add({ id, toolId, files, ts: Date.now() });
                    return;
                }
                const record = cursor.value;
                if (record.ts < cutoff || record.id === 'pending') {
                    cursor.delete();
                } else if (!files && record.id === id && record.toolId === toolId) {
                    result = record.files;
                    cursor.delete();
                }
                cursor.continue();
            };
            tx.oncomplete = () => resolve(result);
            tx.onabort = () => reject(tx.error);
            db.close();
        };
    });
}

FF.storePendingFiles = async (files, toolId) => {
    const id = crypto.getRandomValues(new Uint32Array(4)).join('-');
    try {
        await transferFiles(id, toolId, files);
    } catch (error) {
        // Private WebKit sessions can store ArrayBuffers but reject File objects.
        if (!['UnknownError', 'DataCloneError'].includes(error?.name)) throw error;
        const records = [];
        for (const file of files) {
            const { name, type, lastModified } = file;
            records.push({ name, type, lastModified, bytes: await file.arrayBuffer() });
        }
        await transferFiles(id, toolId, records);
    }
    return id;
};

FF.takePendingFiles = async (id, toolId) => {
    const records = await transferFiles(id, toolId);
    return records?.map(item => item instanceof File ? item :
        new File([item.bytes], item.name, { type: item.type, lastModified: item.lastModified }));
};

window.FF = FF;
