// Apply the preference before the first paint, including on file:// pages.
(() => {
    const root = document.documentElement;
    const key = 'ff-theme-v3';
    try {
        if (localStorage.getItem(key) === 'light') root.dataset.theme = 'light';
    } catch { /* Storage is optional. */ }

    document.addEventListener('DOMContentLoaded', () => {
        const toggle = document.getElementById('themeToggle');
        function updateLabel() {
            const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
            toggle.setAttribute('aria-label', 'Switch to ' + next + ' theme');
        }
        updateLabel();
        toggle.addEventListener('click', () => {
            root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
            updateLabel();
            try { localStorage.setItem(key, root.dataset.theme); } catch { /* Session only. */ }
        });
    });
})();
