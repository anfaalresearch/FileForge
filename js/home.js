(() => {
    'use strict';

    const nav = document.querySelector('.home-nav');
    const backTop = document.querySelector('.back-top');
    const ring = backTop.querySelector('circle');
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    let scheduled = false;
    function updateScroll() {
        scheduled = false;
        const y = Math.max(0, window.scrollY);
        const distance = Math.max(1, document.documentElement.scrollHeight - innerHeight);
        nav.classList.toggle('scrolled', y > 36);
        backTop.classList.toggle('visible', y > Math.min(480, innerHeight * 0.55));
        ring.style.strokeDashoffset = 100 - Math.min(100, 100 * y / distance);
    }
    function scheduleScroll() {
        if (!scheduled) requestAnimationFrame(updateScroll);
        scheduled = true;
    }
    window.addEventListener('scroll', scheduleScroll, { passive: true });
    window.addEventListener('resize', scheduleScroll);
    window.addEventListener('pageshow', scheduleScroll);
    if ('ResizeObserver' in window) new ResizeObserver(scheduleScroll).observe(document.body);
    updateScroll();

    // Content stays visible with scripting or motion turned off.
    if (motion.matches && 'IntersectionObserver' in window) {
        const observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                entry.target.classList.add('revealed');
                observer.unobserve(entry.target);
            }
        }, { rootMargin: '0px 0px 12px' });
        document.querySelectorAll('.section-heading, .tool-card, #how h2, #how li').forEach(item => observer.observe(item));
    }

    const compare = document.getElementById('compare');
    function updateComparison() {
        compare.parentElement.style.setProperty('--position', compare.value + '%');
        compare.setAttribute('aria-valuetext', compare.value + '% original');
    }
    compare.addEventListener('input', updateComparison);
    updateComparison();

    const cards = [...document.querySelectorAll('.tool-card')];
    const filters = document.querySelectorAll('[data-category]');
    function filterTools(category) {
        for (const filter of filters) {
            filter.setAttribute('aria-pressed', filter.dataset.category === category);
        }
        for (const card of cards) card.hidden = category !== 'all' && card.dataset.cat !== category;
        document.getElementById('tools-title').textContent =
            { all: 'All tools', image: 'Image tools', pdf: 'PDF tools' }[category];
    }

    filters.forEach(filter => filter.addEventListener('click', () => filterTools(filter.dataset.category)));
    document.querySelectorAll('a[href="#tools"]').forEach(link => {
        link.addEventListener('click', () => filterTools('all'));
    });
    // Keep links to the previous category sections working.
    function followHash() {
        const target = { '#image-suite': 'image', '#pdf-suite': 'pdf' }[location.hash];
        if (target) {
            filterTools(target);
            document.getElementById('tools').scrollIntoView();
        } else if (location.hash === '#privacy') {
            document.getElementById('how').scrollIntoView();
        }
    }
    window.addEventListener('hashchange', followHash);
    followHash();

    const input = document.getElementById('quickFileInput');
    const dialog = document.getElementById('quickDropActionCard');
    const actions = document.getElementById('quickDropActions');
    const note = dialog.querySelector('.transfer-note');
    const cancel = document.getElementById('quickDropCancel');
    const multiple = new Set(['converter', 'imagepdf', 'pdfmerge']);
    let opening = false;

    document.getElementById('chooseFiles').addEventListener('click', () => input.click());
    input.addEventListener('change', () => {
        chooseTool(Array.from(input.files));
        input.value = '';
    });
    cancel.addEventListener('click', () => dialog.close());
    dialog.addEventListener('cancel', event => {
        if (opening) event.preventDefault();
    });
    dialog.addEventListener('close', () => { if (!dialog.open) actions.replaceChildren(); });

    function chooseTool(files) {
        if (!files.length || opening) return;
        const category = FF.fileKind(files[0]);
        if (!category || files.some(file => FF.fileKind(file) !== category)) {
            FF.toast('Choose images or PDFs separately.', 'warning');
            return;
        }
        const name = files.length === 1 ? files[0].name : files.length + ' files';
        const bytes = files.reduce((sum, file) => sum + file.size, 0);
        document.getElementById('quickDropFileName').textContent = name + ' · ' + FF.formatFileSize(bytes);
        actions.replaceChildren();
        note.textContent = 'Your files stay on this device.';
        for (const card of cards) {
            const id = new URL(card.href).searchParams.get('tool');
            if (card.dataset.cat !== category || (files.length > 1 && !multiple.has(id))) continue;
            const button = document.createElement('button');
            button.className = 'btn btn-outline';
            button.textContent = card.querySelector('h3').textContent;
            button.append(card.querySelector('.arrow').cloneNode(true));
            button.addEventListener('click', async () => {
                if (opening) return;
                opening = true;
                cancel.disabled = true;
                note.textContent = 'Opening Studio…';
                try {
                    const token = await FF.storePendingFiles(files, id);
                    location.assign(card.href + '#transfer=' + token);
                } catch {
                    note.textContent = 'Local storage is unavailable. Open the tool and choose your files there.';
                    const link = document.createElement('a');
                    link.href = card.href;
                    link.textContent = 'Open ' + card.querySelector('h3').textContent;
                    link.className = 'btn btn-key';
                    actions.replaceChildren(link);
                    link.focus();
                } finally {
                    opening = false;
                    cancel.disabled = false;
                }
            });
            actions.append(button);
        }
        dialog.showModal();
        actions.firstElementChild.focus();
    }

    window.addEventListener('dragover', event => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        if (!dialog.open) document.body.classList.add('dragging');
    });
    window.addEventListener('dragleave', event => {
        if (!event.relatedTarget) document.body.classList.remove('dragging');
    });
    window.addEventListener('drop', event => {
        event.preventDefault();
        document.body.classList.remove('dragging');
        if (!dialog.open) chooseTool(Array.from(event.dataTransfer.files));
    });
    window.addEventListener('pagehide', () => dialog.close());
})();
