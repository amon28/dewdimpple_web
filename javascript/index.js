/* ============================================
   Dewdimpple Addon Hub — home page behaviour
   ============================================ */
(function () {
    document.getElementById('year').textContent = new Date().getFullYear();

    var root = document.documentElement;

    /* ---------- Motion preference ---------- */
    var reduceMotion = false;
    try {
        reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
        reduceMotion = false;
    }
    var canObserve = typeof window.IntersectionObserver === 'function';

    /* ---------- Theme (day / night) ---------- */
    var toggle = document.getElementById('themeToggle');
    var icon = toggle.querySelector('.theme-icon');
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    var THEME_KEY = 'dewdimpple-theme';

    function applyTheme(theme) {
        root.setAttribute('data-theme', theme);
        icon.textContent = theme === 'day' ? '☀️' : '🌙';
        metaTheme.setAttribute('content', theme === 'day' ? '#7ec8f0' : '#0b1026');
        /* aria-pressed reflects day mode (pressed = day) */
        toggle.setAttribute('aria-pressed', theme === 'day' ? 'true' : 'false');
    }

    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
    applyTheme(saved === 'day' || saved === 'night' ? saved : 'night');

    toggle.addEventListener('click', function () {
        var next = root.getAttribute('data-theme') === 'day' ? 'night' : 'day';
        applyTheme(next);
        try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    });

    /* ---------- Achievement toasts (once per browser session) ---------- */
    var stack = document.getElementById('toastStack');

    function alreadyToasted(key) {
        try { return sessionStorage.getItem(key) === '1'; } catch (e) { return false; }
    }
    function markToasted(key) {
        try { sessionStorage.setItem(key, '1'); } catch (e) {}
    }

    function achievement(title, sub, icon, key) {
        if (!stack) return;
        if (key) {
            if (alreadyToasted(key)) return;
            markToasted(key);
        }
        var toast = document.createElement('div');
        toast.className = 'toast';
        toast.innerHTML =
            '<span class="toast-icon">' + icon + '</span>' +
            '<span class="toast-text"><strong>' + title + '</strong><small>' + sub + '</small></span>';
        stack.appendChild(toast);
        toast.addEventListener('click', function () { dismiss(toast); });
        requestAnimationFrame(function () { toast.classList.add('show'); });
        setTimeout(function () { dismiss(toast); }, 4600);
        function dismiss(el) {
            if (!el.parentNode) return;
            el.classList.remove('show');
            setTimeout(function () { el.remove(); }, 400);
        }
    }

    setTimeout(function () {
        achievement('Achievement Get!', 'Welcome, Crafter', '⛏', 'dewdimpple-toast-welcome');
    }, 900);

    var toolsUnlocked = false;
    var toolsSection = document.getElementById('tools');

    function unlockTools() {
        if (toolsUnlocked) return;
        toolsUnlocked = true;
        achievement('Achievement Get!', 'Diamonds! You found the Toolbox', '💎', 'dewdimpple-toast-tools');
    }

    if (canObserve && toolsSection) {
        var toolsObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    unlockTools();
                    toolsObserver.disconnect();
                }
            });
        }, { threshold: 0.4 });
        toolsObserver.observe(toolsSection);
    } else if (toolsSection) {
        unlockTools();
    }

    /* ---------- Staggered entrance animations ---------- */
    function revealAll() {
        document.querySelectorAll('[data-reveal]').forEach(function (el) {
            el.classList.add('revealed');
        });
    }

    var revealObserver = null;
    if (canObserve && !reduceMotion) {
        revealObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('revealed');
                    revealObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.15 });
    }

    document.querySelectorAll('[data-reveal]').forEach(function (el) {
        el.style.setProperty('--delay', el.style.getPropertyValue('--delay') || '0ms');
        if (revealObserver) {
            revealObserver.observe(el);
        } else {
            /* reduced motion, or no IntersectionObserver support: no waiting */
            el.classList.add('revealed');
        }
    });

    if (!revealObserver) revealAll();

    /* ---------- Cursor-follow glow on tool cards ---------- */
    document.querySelectorAll('.tool-card').forEach(function (card) {
        card.addEventListener('pointermove', function (e) {
            var rect = card.getBoundingClientRect();
            card.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
            card.style.setProperty('--my', (e.clientY - rect.top) + 'px');
        });
    });

    /* ---------- Anchor scrolling ---------- */
    var scrollBehavior = reduceMotion ? 'auto' : 'smooth';
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
        a.addEventListener('click', function (e) {
            var href = a.getAttribute('href');
            if (!href || href === '#') return;
            /* the skip link must keep native fragment behaviour so focus moves */
            if (a.classList.contains('skip-link')) return;
            var target = document.querySelector(href);
            if (target) {
                e.preventDefault();
                target.scrollIntoView({ behavior: scrollBehavior });
            }
        });
    });
})();
