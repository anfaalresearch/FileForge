// Shared size controls and bounded image encoding for images and PDF pages.
(() => {
    'use strict';

    FF.paintSlider = slider => {
        const fraction = (slider.valueAsNumber - +slider.min) / (+slider.max - +slider.min);
        slider.style.setProperty('--fill', (fraction * 100) + '%');
    };

    FF.sizePicker = (prefix, onChange) => {
        const panel = document.getElementById(prefix + 'Target');
        panel.append(document.getElementById('targetSizePicker').content.cloneNode(true));
        const number = panel.querySelector('input[type=number]');
        const unit = panel.querySelector('select');
        const slider = panel.querySelector('input[type=range]');
        const presets = panel.querySelector('.preset-group');
        const note = panel.querySelector('p');
        const scale = panel.querySelector('.slider-scale');
        number.id = prefix + 'TargetSize';
        unit.id = prefix + 'TargetUnit';
        slider.id = prefix + 'TargetSlider';
        panel.querySelector('label').htmlFor = number.id;
        note.id = prefix + 'TargetNote';
        number.setAttribute('aria-describedby', note.id);

        let original, bytes;
        const factor = () => unit.value === 'mb' ? 1048576 : 1024;
        function update() {
            bytes = Math.floor(number.valueAsNumber * factor());
            if (!Number.isSafeInteger(bytes) || bytes < 1) bytes = 0;
            number.setAttribute('aria-invalid', !bytes);
            slider.value = bytes / 1024;
            slider.setAttribute('aria-valuetext', FF.formatFileSize(slider.valueAsNumber * 1024));
            FF.paintSlider(slider);
            for (const button of presets.children) {
                button.setAttribute('aria-pressed', Number(button.dataset.kb) * 1024 === bytes);
            }
            note.textContent = !bytes ? 'Enter a positive file size of at least 1 byte.'
                : bytes >= original ? 'The original file already fits this limit.'
                : bytes / original < 0.01 ? 'Target is under 1% of the original size.'
                : 'Target is ' + Math.floor((1 - bytes / original) * 100) + '% smaller than the original.';
            onChange();
        }
        function setKB(kb) {
            unit.value = kb >= 1024 && kb % 1024 === 0 ? 'mb' : 'kb';
            number.value = kb * 1024 / factor();
            update();
        }
        number.addEventListener('input', update);
        unit.addEventListener('change', () => {
            if (bytes) number.value = bytes / factor();
            update();
        });
        slider.addEventListener('input', () => setKB(slider.valueAsNumber));
        return {
            get bytes() { return bytes; },
            init(fileSize) {
                original = fileSize;
                const small = original < 10 * 1024;
                slider.min = slider.step = small ? '0.1' : '1';
                slider.max = Math.max(1, Math.ceil(original / 1024));
                scale.firstElementChild.textContent = slider.min + ' KB';
                scale.lastElementChild.textContent = FF.formatFileSize(slider.max * 1024);
                presets.replaceChildren();
                const options = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1024, 2048, 5120, 10240, 20480];
                for (const kb of options.filter(kb => kb * 1024 < original).slice(-5)) {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.className = 'preset-btn';
                    button.dataset.kb = kb;
                    button.textContent = kb >= 1024 ? kb / 1024 + ' MB' : kb + ' KB';
                    button.addEventListener('click', () => setKB(kb));
                    presets.append(button);
                }
                setKB(Math.max(0.1, Number((original / 2048).toFixed(small ? 1 : 0))));
            },
        };
    };

    // Encode from the original pixels at each resolution. Always verify actual
    // bytes, since quality settings and file sizes vary between browser codecs.
    FF.compressImage = async (source, type, { limit, quality, cancelled }) => {
        const width = source.naturalWidth || source.width;
        const height = source.naturalHeight || source.height;
        const canvas = document.createElement('canvas');
        let pixels = canvas;
        const encode = async q => {
            const blob = await FF.encode(pixels, type, q);
            if (cancelled()) throw new DOMException('Cancelled', 'AbortError');
            return { blob, width: pixels.width, height: pixels.height };
        };
        try {
            let scale = 1;
            for (let attempt = 0; attempt < 12; attempt++) {
                // A rendered PDF page can be encoded directly at its initial size.
                if (attempt === 0 && source instanceof HTMLCanvasElement) {
                    pixels = source;
                } else {
                    pixels = canvas;
                    canvas.width = Math.max(1, Math.round(width * scale));
                    canvas.height = Math.max(1, Math.round(height * scale));
                    const ctx = canvas.getContext('2d');
                    ctx.imageSmoothingEnabled = true;
                    ctx.imageSmoothingQuality = 'high';
                    if (type === 'image/jpeg') {
                        ctx.fillStyle = '#fff';
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                    }
                    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
                }
                if (!limit) return await encode(quality);
                let low = 0.32, high = 0.96;
                if (pixels === source) {
                    const full = await encode(high);
                    if (full.blob.size <= limit) return full;
                }
                let best = await encode(low);
                if (best.blob.size <= limit) {
                    if (type === 'image/png') return best;
                    for (let i = 0; i < 6 && best.blob.size < limit * 0.99; i++) {
                        const q = (low + high) / 2;
                        const candidate = await encode(q);
                        if (candidate.blob.size <= limit) {
                            best = candidate;
                            low = q;
                        } else {
                            high = q;
                        }
                    }
                    return best;
                }
                if (pixels.width === 1 && pixels.height === 1) break;
                scale *= Math.min(0.9, 0.95 * Math.sqrt(limit / best.blob.size));
            }
            throw new Error('This target is too small. Increase the size limit and try again.');
        } finally {
            canvas.width = 0;
        }
    };
})();
