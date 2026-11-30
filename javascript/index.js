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
        icon.textContent = theme === 'day' ? '☀' : '☾';
        metaTheme.setAttribute('content', theme === 'day' ? '#f3f2ed' : '#0c0c0e');
        toggle.setAttribute('aria-label', theme === 'day' ? 'Switch to dark mode' : 'Switch to light mode');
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
    document.querySelectorAll('.card').forEach(function (card) {
        card.addEventListener('pointermove', function (e) {
            var rect = card.getBoundingClientRect();
            card.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
            card.style.setProperty('--my', (e.clientY - rect.top) + 'px');
        });
    });

    /* ---------- Painter Gen card: 16x16 pixel art that repaints itself ---------- */
    var canvas = document.getElementById('paintCanvas');
    if (canvas && canvas.getContext) {
        var ctx = canvas.getContext('2d');
        /* a tiny flower on grass, 16x16; . = sky */
        var art = [
            '................','................','......rr........','.....rYYr.......',
            '......rr........','.......g........','.......g..g.....','....g..g.g......',
            '.....g.gg.......','......gg........','GGGGGGGGGGGGGGGG','GgGGGgGGGGgGGgGG',
            'DDDdDDDDDDdDDDDD','DdDDDDdDDDDDDdDD','DDDDdDDDDdDDDDDD','DDdDDDDDDDDDdDDD'
        ];
        var pal = { '.': '#9fd6f5', r: '#e0483e', Y: '#f6c445', g: '#3f9a24', G: '#7bd35a', D: '#8a5a34', d: '#6b4426' };
        var cells = [];
        for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) cells.push([x, y]);
        function draw(n) {
            ctx.fillStyle = '#1b1b1f';
            ctx.fillRect(0, 0, 16, 16);
            for (var i = 0; i < n; i++) {
                var c = cells[i];
                ctx.fillStyle = pal[art[c[1]][c[0]]];
                ctx.fillRect(c[0], c[1], 1, 1);
            }
        }
        if (reduceMotion) {
            draw(cells.length);
        } else {
            var shown = 0;
            var paint = function () {
                shown = Math.min(cells.length, shown + 6);
                draw(shown);
                if (shown < cells.length) setTimeout(paint, 30);
            };
            var start = function () { shown = 0; paint(); };
            draw(cells.length); shown = cells.length; /* full picture until it scrolls into view */
            if (canObserve) {
                var po = new IntersectionObserver(function (es) {
                    if (es[0].isIntersecting) { start(); po.disconnect(); }
                }, { threshold: 0.4 });
                po.observe(canvas);
            } else { start(); }
            canvas.closest('.card').addEventListener('pointerenter', function () {
                if (shown >= cells.length) start();
            });
        }
    }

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
