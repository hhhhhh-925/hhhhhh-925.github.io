/* ==========================================================================
   Slow SDEs Near a Minimizer Manifold — Core Editorial UX Engine
   KaTeX auto-render + macros · Equation Dissector · Progress-Rail TOC ·
   Right-Margin Sidenotes · Expand-to-Anchor · Copy Buttons · Back-to-Top
   ========================================================================== */

(function () {
  'use strict';

  /* 1. Shared KaTeX macros & safe renderer (callable by dynamic widgets) */
  var BLOG_MACROS = {
    '\\R': '\\mathbb{R}',
    '\\E': '\\mathbb{E}',
    '\\P': '\\mathbb{P}',
    '\\tr': '\\operatorname{tr}',
    '\\Tr': '\\operatorname{Tr}',
    '\\Diag': '\\operatorname{Diag}',
    '\\diag': '\\operatorname{diag}',
    '\\vtheta': '\\boldsymbol{\\theta}',
    '\\vzeta': '\\boldsymbol{\\zeta}',
    '\\vv': '\\mathbf{v}',
    '\\vm': '\\mathbf{m}',
    '\\vg': '\\mathbf{g}',
    '\\vH': '\\mathbf{H}',
    '\\vS': '\\mathbf{S}',
    '\\vSigma': '\\boldsymbol{\\Sigma}',
    '\\cL': '\\mathcal{L}',
    '\\cO': '\\mathcal{O}',
    '\\cR': '\\mathcal{R}',
    '\\cM': '\\mathcal{M}'
  };
  window.BLOG_KATEX_MACROS = BLOG_MACROS;

  var KATEX_OPTS = {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
      { left: '\\[', right: '\\]', display: true },
      { left: '\\(', right: '\\)', display: false }
    ],
    macros: BLOG_MACROS,
    throwOnError: false
  };

  window.renderBlogMath = function (el) {
    if (!el || typeof window.renderMathInElement !== 'function') return false;
    try {
      window.renderMathInElement(el, KATEX_OPTS);
      return true;
    } catch (e) {
      return false;
    }
  };

  /* Helper: escape minimal HTML only when text is raw plain string */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /* 2. Interactive Equation Dissector (.eq-dissector) */
  function initEqDissectors() {
    var dissectors = document.querySelectorAll('.eq-dissector');
    dissectors.forEach(function (box) {
      var terms = Array.prototype.slice.call(box.querySelectorAll('.eq-term'));
      var bar = box.querySelector('.eq-bar');
      if (!terms.length || !bar) return;

      function activate(term) {
        terms.forEach(function (t) {
          var isMe = (t === term);
          t.classList.toggle('is-active', isMe);
          t.setAttribute('aria-pressed', String(isMe));
        });
        var title = term.getAttribute('data-title') || term.getAttribute('data-term-title') || 'Term';
        var scale = term.getAttribute('data-scale') || '';
        var desc = term.getAttribute('data-desc') || term.getAttribute('data-tip') || '';
        var color = term.getAttribute('data-color') || '';

        if (color) bar.setAttribute('data-active-color', color);
        else bar.removeAttribute('data-active-color');

        var html = '<div class="eq-bar-head"><span class="eq-bar-title">' + title + '</span>';
        if (scale) {
          html += '<span class="eq-scale-badge">' + escapeHtml(scale) + '</span>';
        }
        html += '</div><div class="eq-bar-desc">' + desc + '</div>';
        bar.innerHTML = html;
        window.renderBlogMath(bar);
      }

      terms.forEach(function (term) {
        if (!term.hasAttribute('role')) term.setAttribute('role', 'button');
        if (!term.hasAttribute('tabindex')) term.setAttribute('tabindex', '0');

        term.addEventListener('mouseenter', function () { activate(term); });
        term.addEventListener('focus', function () { activate(term); });
        term.addEventListener('click', function (ev) {
          ev.preventDefault();
          activate(term);
        });
        term.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            activate(term);
          }
        });
      });

      var initial = box.querySelector('.eq-term.is-active');
      if (initial) activate(initial);
    });
  }

  /* 3. Inline eq-tip tooltips (learningmechanics.pub style, viewport-safe) */
  function initEqTips() {
    var tips = document.querySelectorAll('span.eq-tip[data-eq]');
    if (!tips.length) return;

    tips.forEach(function (span) {
      span.setAttribute('tabindex', '0');
      var eqLatex = span.getAttribute('data-eq') || '';
      var tipRaw = span.getAttribute('data-tip') || '';
      var mathEl = document.createElement('span');
      if (typeof window.katex !== 'undefined') {
        try {
          mathEl.innerHTML = window.katex.renderToString(eqLatex, {
            throwOnError: false,
            macros: BLOG_MACROS,
            displayMode: span.classList.contains('eq-tip--display')
          });
        } catch (e) {
          mathEl.textContent = '$' + eqLatex + '$';
        }
      } else {
        mathEl.textContent = '$' + eqLatex + '$';
      }
      span.appendChild(mathEl);

      if (tipRaw) {
        var pop = document.createElement('span');
        pop.className = 'eq-tip-tooltip';
        tipRaw.split('\\n').forEach(function (line) {
          var clean = line.trim();
          if (!clean) return;
          var row = document.createElement('span');
          row.className = 'eq-tip-entry';
          var m = clean.match(/^\$((?:[^$\\]|\\.)*)\$([\s\S]*)$/);
          if (m && typeof window.katex !== 'undefined') {
            var s = document.createElement('span');
            s.innerHTML = window.katex.renderToString(m[1], { throwOnError: false, macros: BLOG_MACROS });
            var d = document.createElement('span');
            d.textContent = m[2].replace(/^:\s*/, '').trim();
            window.renderBlogMath(d);
            row.appendChild(s);
            row.appendChild(d);
          } else {
            row.style.gridColumn = '1 / -1';
            row.textContent = clean;
            window.renderBlogMath(row);
          }
          pop.appendChild(row);
        });
        span.appendChild(pop);
      }

      span.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var open = span.classList.toggle('eq-tip--open');
        if (open) {
          document.querySelectorAll('span.eq-tip.eq-tip--open').forEach(function (other) {
            if (other !== span) other.classList.remove('eq-tip--open');
          });
        }
      });
    });

    document.addEventListener('click', function () {
      document.querySelectorAll('span.eq-tip.eq-tip--open').forEach(function (s) {
        s.classList.remove('eq-tip--open');
      });
    });
  }

  /* 4. Auto-expand ancestor <details> when jumping to internal #anchors */
  function expandToAnchor(hash) {
    if (!hash || hash.length < 2) return;
    var id = hash.charAt(0) === '#' ? hash.slice(1) : hash;
    var target = document.getElementById(id);
    if (!target) return;
    var el = target;
    while (el) {
      if (el.tagName === 'DETAILS') el.open = true;
      el = el.parentElement;
    }
  }

  /* 5. Left Sticky Progress-Rail TOC Scrollspy */
  var tocList = null;
  var tocTargets = [];

  function initToc() {
    tocList = document.querySelector('.toc > ol');
    var links = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
    tocTargets = links.map(function (a) {
      return { a: a, el: document.getElementById(a.getAttribute('href').slice(1)) };
    }).filter(function (x) { return x.el; });
  }

  function updateToc() {
    if (!tocList || !tocTargets.length) return;
    var activeIdx = 0;
    for (var i = 0; i < tocTargets.length; i++) {
      if (tocTargets[i].el.getBoundingClientRect().top <= 140) activeIdx = i;
    }
    tocTargets.forEach(function (t, i) {
      t.a.classList.toggle('active', i === activeIdx);
      t.a.classList.toggle('read', i < activeIdx);
    });
    var cur = tocTargets[activeIdx].a;
    tocList.style.setProperty('--p0', cur.offsetTop + 'px');
    tocList.style.setProperty('--p1', cur.offsetHeight + 'px');
  }

  /* 6. Right-Margin Sidenotes with Wide-Figure Avoidance & Mobile Tap Toggle */
  var sidenoteItems = [];

  function initSidenotes() {
    var fnRefs = Array.prototype.slice.call(document.querySelectorAll('sup.fnref > a[href^="#fn-"]'));
    sidenoteItems = fnRefs.map(function (a) {
      var id = a.getAttribute('href').slice(1);
      var li = document.getElementById(id);
      if (!li) return null;
      var bodySpan = li.querySelector('span');
      var bodyHtml = bodySpan ? bodySpan.innerHTML : li.innerHTML;

      var aside = document.createElement('aside');
      aside.className = 'sidenote';
      aside.setAttribute('data-fn', id);
      aside.innerHTML = '<span class="sn-num">' + escapeHtml(a.textContent) + '</span>' + bodyHtml;
      document.body.appendChild(aside);

      var inline = document.createElement('span');
      inline.className = 'sn-inline';
      inline.innerHTML = aside.innerHTML;
      var host = a.closest('p, li, .theorem-box, .intuition-box, .callout-open') || a.parentNode;
      host.insertAdjacentElement('afterend', inline);

      window.renderBlogMath(aside);
      window.renderBlogMath(inline);

      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        if (document.body.classList.contains('sidenotes-on')) {
          aside.classList.remove('sn-flash');
          void aside.offsetWidth;
          aside.classList.add('sn-flash');
          setTimeout(function () { aside.classList.remove('sn-flash'); }, 900);
        } else {
          inline.classList.toggle('open');
        }
      });

      return { a: a, aside: aside, inline: inline };
    }).filter(Boolean);
  }

  function layoutSidenotes() {
    var col = document.querySelector('main.col');
    if (!col || !sidenoteItems.length) return;
    var colRect = col.getBoundingClientRect();
    var rightSpace = window.innerWidth - colRect.right;
    var enable = window.innerWidth >= 1320 && rightSpace >= 235;
    document.body.classList.toggle('sidenotes-on', enable);
    if (!enable) return;

    var leftX = Math.round(colRect.right + 30);
    var width = Math.min(228, Math.floor(rightSpace - 46));
    var wideEls = document.querySelectorAll('figure.wide, .tldr, .two-col, #synthesis .tablewrap');
    var wideRects = Array.prototype.slice.call(wideEls).map(function (el) {
      var r = el.getBoundingClientRect();
      return { top: r.top + window.scrollY, bottom: r.bottom + window.scrollY, right: r.right };
    }).filter(function (r) { return r.right + 14 > leftX; });

    var cursorY = 0;
    sidenoteItems.forEach(function (n) {
      var refRect = n.a.getBoundingClientRect();
      if (!refRect.width && !refRect.height) {
        n.aside.style.display = 'none';
        return;
      }
      n.aside.style.display = '';
      n.aside.style.left = leftX + 'px';
      n.aside.style.width = width + 'px';
      var y = Math.max(refRect.top + window.scrollY - 4, cursorY);
      var h = n.aside.offsetHeight || 48;
      for (var i = 0; i < wideRects.length; i++) {
        var wr = wideRects[i];
        if (y < wr.bottom + 10 && y + h > wr.top - 10) {
          y = wr.bottom + 14;
        }
      }
      n.aside.style.top = Math.round(y) + 'px';
      cursorY = y + h + 14;
    });
  }
  window._layoutSidenotes = layoutSidenotes;

  /* 7. Copy Buttons (BibTeX & Code) */
  function initCopyButtons() {
    document.querySelectorAll('.copy-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var sel = btn.getAttribute('data-copy');
        var target = (sel && document.querySelector(sel)) || btn.parentElement;
        var code = target.querySelector('code');
        var txt = (code ? code.textContent : target.textContent).trim();
        var orig = btn.textContent;

        function markCopied() {
          btn.textContent = 'Copied \u2713';
          setTimeout(function () { btn.textContent = orig; }, 1600);
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(markCopied).catch(function () {});
        } else {
          var ta = document.createElement('textarea');
          ta.value = txt;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); markCopied(); } catch (e) {}
          document.body.removeChild(ta);
        }
      });
    });
  }

  /* 8. Cross-Panel SVG Series Hover (optional data-series hook) */
  function initSvgSeriesHover() {
    document.querySelectorAll('svg').forEach(function (svg) {
      var items = svg.querySelectorAll('[data-series]');
      if (!items.length) return;
      items.forEach(function (el) {
        el.addEventListener('mouseenter', function () {
          var key = el.getAttribute('data-series');
          svg.classList.add('is-hovering');
          items.forEach(function (other) {
            other.classList.toggle('is-active', other.getAttribute('data-series') === key);
          });
        });
        el.addEventListener('mouseleave', function () {
          svg.classList.remove('is-hovering');
          items.forEach(function (other) { other.classList.remove('is-active'); });
        });
      });
    });
  }

  /* 9. Bootstrap */
  var btt = null;
  function onScroll() {
    updateToc();
    if (btt) btt.classList.toggle('show', window.scrollY > 560);
  }

  function boot() {
    window.renderBlogMath(document.body);
    initEqDissectors();
    initEqTips();
    initToc();
    initSidenotes();
    initCopyButtons();
    initSvgSeriesHover();

    expandToAnchor(window.location.hash);
    window.addEventListener('hashchange', function () {
      expandToAnchor(window.location.hash);
      setTimeout(layoutSidenotes, 80);
    });
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('a[href^="#"]');
      if (a) expandToAnchor(a.getAttribute('href'));
    });

    /* Re-layout sidenotes whenever any <details> toggles */
    document.querySelectorAll('details').forEach(function (d) {
      d.addEventListener('toggle', function () { setTimeout(layoutSidenotes, 40); });
    });

    btt = document.getElementById('btt');
    if (btt) {
      btt.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () {
      updateToc();
      layoutSidenotes();
    });

    onScroll();
    setTimeout(layoutSidenotes, 120);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.addEventListener('load', function () {
    /* Catch deferred KaTeX if it loaded after DOMContentLoaded */
    window.renderBlogMath(document.body);
    document.querySelectorAll('.sidenote, .sn-inline, .eq-bar').forEach(function (el) {
      window.renderBlogMath(el);
    });
    updateToc();
    layoutSidenotes();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        updateToc();
        layoutSidenotes();
      });
    }
  });
})();
