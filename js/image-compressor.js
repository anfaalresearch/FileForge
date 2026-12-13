// The compressor and reducer share one measured output per set of controls.
(() => {
    'use strict';

    function setup(prefix) {
        const get = suffix => document.getElementById(prefix + suffix);
        const reducer = prefix === 'reducer';
        const quality = get('Quality');
        const format = get('Format');
        const submit = get('Compress');
        const estimate = get('Estimate');
        const output = get(reducer ? 'ResultPreview' : 'CompImg');
        const target = FF.sizePicker(prefix, refresh);
        let file, image, result, pending, timer;
        let revision = 0;
        let bySize = reducer;

        FF.setupDropZone(get('Upload'), get('FileInput'), async input => {
            image = await FF.loadImage(input);
            file = input;
            get('FileName').textContent = file.name;
            get('FileSize').textContent = FF.formatFileSize(file.size);
            get('FileType').textContent = (FF.getFileExtension(file.name) || 'IMG').toUpperCase();
            get('Preview').src = URL.createObjectURL(file);
            if (!reducer) {
                get('Dims').textContent = image.naturalWidth + ' × ' + image.naturalHeight + ' px';
                const supportsAlpha = ['image/png', 'image/webp'].includes(file.type);
                format.value = supportsAlpha && FF.canEncodeWebP ? 'image/webp' : 'image/jpeg';
                get('OrigImg').src = get('Preview').src;
            }
            FF.hide(get('Upload'));
            FF.show(get('FileCard'));
            FF.show(get('Controls'));
            target.init(file.size);
        });

        if (!reducer) {
            get('QualityMode').addEventListener('click', () => { bySize = false; refresh(); });
            get('TargetMode').addEventListener('click', () => { bySize = true; refresh(); });
            quality.addEventListener('input', refresh);
            format.addEventListener('change', refresh);
        }

        function invalidate() {
            clearTimeout(timer);
            revision++;
            pending = null;
            result = null;
        }

        function refresh() {
            invalidate();
            get('Target').hidden = !bySize;
            if (!reducer) {
                get('QualityMode').setAttribute('aria-pressed', !bySize);
                get('TargetMode').setAttribute('aria-pressed', bySize);
                get('QualityControls').hidden = bySize || format.value === 'image/png';
                get('PngNote').hidden = bySize || format.value !== 'image/png';
                get('QualityValue').textContent = quality.value + '%';
                FF.paintSlider(quality);
            }
            submit.disabled = bySize && !target.bytes;
            estimate.textContent = submit.disabled ? '' : 'Calculating size…';
            estimate.classList.remove('size-error');
            if (!submit.disabled) timer = setTimeout(measure, 220);
        }

        function savings(blob) {
            const delta = Math.round((file.size - blob.size) * 100 / file.size);
            if (blob === file) return 'Original kept';
            if (delta === 0) return 'Similar size';
            return delta > 0 ? delta + '% smaller' : -delta + '% larger';
        }

        async function encode(id) {
            const type = reducer
                ? (file.type === 'image/webp' && FF.canEncodeWebP ? 'image/webp' : 'image/jpeg')
                : format.value;
            if (bySize && file.size <= target.bytes && (reducer || file.type === type)) {
                return { blob: file, width: image.naturalWidth, height: image.naturalHeight };
            }
            const encoded = await FF.compressImage(image, type, {
                limit: bySize ? target.bytes : null,
                quality: quality?.valueAsNumber / 100,
                cancelled: () => id !== revision,
            });
            if (bySize && file.type === type && encoded.blob.size >= file.size) {
                return { blob: file, width: image.naturalWidth, height: image.naturalHeight };
            }
            return encoded;
        }

        function measure() {
            if (pending) return pending;
            const id = revision;
            pending = encode(id).then(encoded => {
                if (id !== revision) return;
                result = encoded.blob;
                const label = document.createElement('strong');
                label.textContent = 'Output ' + FF.formatFileSize(result.size);
                const info = document.createElement('span');
                info.textContent = [savings(result), encoded.width + ' × ' + encoded.height + ' px',
                    FF.mimeToFriendly(result.type)].join(' · ');
                estimate.replaceChildren(label, info);
            }).catch(error => {
                if (id !== revision) return;
                estimate.textContent = error.message;
                estimate.classList.add('size-error');
                submit.disabled = true;
            });
            return pending;
        }

        submit.addEventListener('click', async () => {
            if (!file || submit.disabled) return;
            clearTimeout(timer);
            FF.hide(get('Controls'));
            FF.show(get('Processing'));
            await measure();
            FF.hide(get('Processing'));
            if (!result) {
                FF.show(get('Controls'));
                return;
            }
            output.src = URL.createObjectURL(result);
            get(reducer ? 'OrigInfo' : 'OrigSize').textContent = FF.formatFileSize(file.size);
            get(reducer ? 'OutInfo' : 'CompSize').textContent = FF.formatFileSize(result.size);
            const label = get(reducer ? 'SavedInfo' : 'Reduction');
            label.textContent = savings(result);
            label.style.color = result.size < file.size ? 'var(--success)' : 'var(--text-main)';
            FF.show(get('Result'));
            get('Download').focus({ preventScroll: true });
        });

        get('Download').addEventListener('click', () => {
            if (!result) return;
            const name = result === file ? file.name
                : file.name.replace(/\.[^/.]+$/, '') + '-min.' + FF.mimeToExt(result.type);
            FF.downloadBlob(result, name);
        });

        function clearOutput() {
            if (output.src) URL.revokeObjectURL(output.src);
            output.removeAttribute('src');
            FF.hide(get('Result'));
        }
        get('Adjust').addEventListener('click', () => {
            clearOutput();
            FF.show(get('Controls'));
            get(bySize ? 'TargetSize' : 'QualityMode').focus({ preventScroll: true });
        });
        get('Remove').addEventListener('click', () => {
            invalidate();
            clearOutput();
            URL.revokeObjectURL(get('Preview').src);
            get('Preview').removeAttribute('src');
            get('OrigImg')?.removeAttribute('src');
            file = image = null;
            get('FileInput').value = '';
            FF.hide(get('FileCard'));
            FF.hide(get('Controls'));
            FF.show(get('Upload'));
        });
    }

    setup('compressor');
    setup('reducer');
})();
