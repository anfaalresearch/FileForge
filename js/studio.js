// Load PDF and archive engines only when the user needs them.
(() => {
    'use strict';
    const probe = document.createElement('canvas');
    probe.width = probe.height = 1;
    FF.canEncodeWebP = probe.toDataURL('image/webp').startsWith('data:image/webp');
    if (!FF.canEncodeWebP) {
        document.querySelectorAll('option[value="image/webp"]').forEach(option => option.remove());
    }
    const cdn = 'https://cdnjs.cloudflare.com/ajax/libs/';
    const libraries = {
        PDFLib: ['pdf-lib/1.17.1/pdf-lib.min.js', 'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI'],
        JSZip: ['jszip/3.10.1/jszip.min.js', 'sha384-+mbV2IY1Zk/X1p/nWllGySJSUN8uMs+gUAN10Or95UBH0fpj6GfKgPmgC5EXieXG'],
    };
    const pending = new Map();
    const pdfBase = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/';

    function load(name) {
        if (name === 'pdfjs') {
            return import(pdfBase + 'pdf.min.mjs').then(pdf => {
                pdf.GlobalWorkerOptions.workerSrc = pdfBase + 'pdf.worker.min.mjs';
                return pdf;
            });
        }
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            const [path, integrity] = libraries[name];
            script.src = cdn + path;
            script.integrity = integrity;
            script.crossOrigin = 'anonymous';
            script.onload = () => window[name] ? resolve(window[name]) : reject();
            script.onerror = reject;
            document.head.append(script);
        });
    }

    FF.loadLibrary = name => {
        if (!pending.has(name)) {
            pending.set(name, load(name).catch(() => {
                pending.delete(name);
                throw new Error('Could not load the ' + (name === 'JSZip' ? 'ZIP' : 'PDF') +
                    ' tools. Check your connection and try again.');
            }));
        }
        return pending.get(name);
    };

    FF.openPdf = async buffer => {
        const pdf = await FF.loadLibrary('pdfjs');
        const task = pdf.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false });
        try {
            return await task.promise;
        } catch (error) {
            await task.destroy();
            throw error;
        }
    };

    const dependencies = {
        pdfmerge: ['PDFLib'],
        pdfedit: ['PDFLib', 'pdfjs'],
        pdfsplit: ['PDFLib', 'pdfjs'],
        pdfcompress: ['PDFLib'],
        pdftoimg: ['pdfjs'],
    };

    // Drop, file picker and one-time home transfers use the same validation and loading path.
    FF.inputs = new Map();
    FF.setupDropZone = (zone, input, onFile) => {
        const panel = zone.closest('.tool-panel');
        const id = panel.id.slice('panel-'.length);
        const expected = id.startsWith('pdf') ? 'pdf' : 'image';
        async function receive(files) {
            if (!files.length || zone.hasAttribute('aria-busy')) return;
            if (zone.classList.contains('hidden')) {
                FF.toast('Remove the current selection before opening another file.', 'warning');
                return;
            }
            if (!input.multiple && files.length > 1) {
                FF.toast('This tool takes one file at a time.', 'warning');
                return;
            }
            if (id !== 'fileinfo' && files.some(file => FF.fileKind(file) !== expected)) {
                FF.toast(expected === 'pdf' ? 'Choose PDF files only.' : 'Choose image files only.', 'warning');
                return;
            }
            // Some pickers supply an empty MIME type for an otherwise valid image.
            files = files.map(file => {
                if (file.type || FF.fileKind(file) !== 'image') return file;
                const type = FF.extToMime(FF.getFileExtension(file.name));
                return new File([file], file.name, { type, lastModified: file.lastModified });
            });
            zone.setAttribute('aria-busy', 'true');
            try {
                if (dependencies[id]) await Promise.all(dependencies[id].map(FF.loadLibrary));
                await onFile(input.multiple ? files : files[0]);
            } catch (error) {
                FF.toast(error.message || 'Unable to open this file.', 'error');
            } finally {
                zone.removeAttribute('aria-busy');
            }
        }

        FF.inputs.set(id, receive);
        zone.tabIndex = 0;
        zone.setAttribute('role', 'button');
        zone.addEventListener('click', e => {
            if (!e.target.closest('input') && !zone.hasAttribute('aria-busy')) input.click();
        });
        zone.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                zone.click();
            }
        });
        input.addEventListener('change', () => {
            const files = Array.from(input.files);
            input.value = '';
            receive(files);
        });
    };
})();
