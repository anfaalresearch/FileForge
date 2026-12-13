// Studio navigation and file routing
(() => {
    'use strict';
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const menu = document.getElementById('mobileMenuBtn');
    const close = document.getElementById('drawerClose');
    const links = [...sidebar.querySelectorAll('[data-tool]')];
    const tabs = document.querySelectorAll('.navbar [data-category]');
    const panels = document.querySelectorAll('.tool-panel');
    const search = document.getElementById('toolSearch');
    const filters = sidebar.querySelectorAll('[data-category]');
    const mobile = matchMedia('(max-width: 768px)');
    let category = 'all';
    let current;

    function setDrawer(open) {
        sidebar.classList.toggle('open', open);
        overlay.classList.toggle('active', open);
        menu.setAttribute('aria-expanded', open);
        document.body.style.overflow = open ? 'hidden' : '';
        document.getElementById('mainContent').inert = open;
        document.getElementById('navbar').inert = open;
        if (open) close.focus();
        else if (mobile.matches && sidebar.contains(document.activeElement)) menu.focus();
    }

    menu.addEventListener('click', () => setDrawer(true));
    close.addEventListener('click', () => setDrawer(false));
    overlay.addEventListener('click', () => setDrawer(false));
    mobile.addEventListener('change', () => setDrawer(false));
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && sidebar.classList.contains('open')) setDrawer(false);
    });

    function filterTools() {
        const query = search.value.toLowerCase().trim();
        filters.forEach(filter => {
            const active = filter.dataset.category === category;
            filter.setAttribute('aria-pressed', active);
            filter.classList.toggle('active', active);
        });
        links.forEach(link => {
            link.hidden = (category !== 'all' && category !== link.dataset.cat) ||
                !link.textContent.toLowerCase().includes(query);
        });
        sidebar.querySelectorAll('.sidebar-section').forEach(section => {
            section.hidden = !section.querySelector('.sidebar-link:not([hidden])');
        });
        document.getElementById('noTools').hidden = links.some(link => !link.hidden);
    }
    filters.forEach(filter => filter.addEventListener('click', () => {
        category = filter.dataset.category;
        filterTools();
    }));
    search.addEventListener('input', filterTools);

    function showTool(id) {
        const active = links.find(link => link.dataset.tool === id) || links[0];
        current = active.dataset.tool;
        const title = active.textContent.trim();
        document.title = title + ' — FileForge';
        document.getElementById('breadcrumbTool').textContent = title;
        links.forEach(link => {
            link.classList.toggle('active', link === active);
            if (link === active) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });
        tabs.forEach(tab => {
            const selected = tab.dataset.category === active.dataset.cat;
            tab.classList.toggle('active', selected);
            if (selected) tab.setAttribute('aria-current', 'true');
            else tab.removeAttribute('aria-current');
        });
        panels.forEach(panel => panel.classList.toggle('active', panel.id === 'panel-' + current));
        if (active.hidden) {
            search.value = '';
            category = 'all';
            filterTools();
        }
        setDrawer(false);
    }

    function navigate(id) {
        if (current !== id) {
            const url = new URL(location.href);
            url.searchParams.set('tool', id);
            history.pushState(null, '', url);
            window.scrollTo({ top: 0, behavior: 'instant' });
        }
        showTool(id);
    }
    for (const link of [...links, ...tabs]) {
        link.addEventListener('click', e => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            navigate(new URL(link.href).searchParams.get('tool'));
        });
    }

    function readRoute() {
        const id = new URLSearchParams(location.search).get('tool');
        const aliases = { pdf: 'imagepdf', merge: 'pdfmerge', split: 'pdfsplit', edit: 'pdfedit' };
        showTool(aliases[id] || id);
    }
    filterTools();
    readRoute();
    window.addEventListener('popstate', readRoute);

    const token = new URLSearchParams(location.hash.slice(1)).get('transfer');
    const initial = current;
    if (token) history.replaceState(null, '', location.pathname + location.search);
    FF.takePendingFiles(token, initial).catch(() => null).then(files => {
        if (files) FF.inputs.get(initial)(files);
        else if (token) FF.toast('Choose your files again to continue.', 'warning');
    });

    const zone = () => document.querySelector('.tool-panel.active .dropzone');
    window.addEventListener('dragover', e => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        zone().classList.add('drag-over');
    });
    window.addEventListener('dragleave', e => {
        if (!e.relatedTarget) zone().classList.remove('drag-over');
    });
    window.addEventListener('drop', e => {
        e.preventDefault();
        zone().classList.remove('drag-over');
        const files = Array.from(e.dataTransfer.files);
        if (!files.length) return;
        const kind = FF.fileKind(files[0]);
        if (current !== 'fileinfo' && !e.target.closest('.dropzone') && kind &&
            (current.startsWith('pdf') !== (kind === 'pdf') ||
             (files.length > 1 && !zone().querySelector('input').multiple))) {
            navigate(kind === 'pdf' ? 'pdfmerge' : 'converter');
        }
        FF.inputs.get(current)(files);
    });
})();
