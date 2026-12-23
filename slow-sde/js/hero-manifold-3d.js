/**
 * Hero Interactive 3D Player (#hero-manifold-3d)
 *
 * Drives window.SlowSdeHeroData (real 12.8M-step 5-optimizer S² dataset) and
 * window.SlowSdeHeroRenderer (Prox-v10 architectural matte-vellum 3D renderer).
 *
 * Editorial UX:
 *  - Pure #FFFFFF light-editorial chrome harmonized with styles/blog.css
 *  - Clickable 5-optimizer legend (hide/isolate/reset), 3-act scrubber & pills
 *  - RMSProp 1 - beta_2 ablation toggle (4 eta^2 vs 12 eta) with live angular gaps
 *  - Raw Iterates vs Smoothed Projection toggle + Overview jump + Fullscreen
 *  - Smooth 360-deg pointer orbit, Shift+drag pan, pinch zoom, keyboard nav
 *  - Intentionally NEVER binds 'wheel' so page scroll remains 100% smooth
 */
(function () {
  'use strict';

  const MOUNT_ID = 'hero-manifold-3d';
  const STYLE_ID = 'hero-manifold-3d-styles';

  const ICONS = {
    play: '<path d="M7.5 4.8L18.8 12 7.5 19.2z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M8 5.2v13.6M16 5.2v13.6" stroke-width="2.6"/>',
    replay: '<path d="M4.2 12a7.8 7.8 0 1 1 2.1 5.3M4.2 5.4v5.2h5.2"/>',
    minus: '<path d="M5.5 12h13"/>',
    plus: '<path d="M5.5 12h13M12 5.5v13"/>',
    reset: '<path d="M4.2 12a7.8 7.8 0 1 1 2.1 5.3M4.2 5.4v5.2h5.2"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    expand: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
    close: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
  };

  function iconSvg(name, size) {
    const s = size || 16;
    return (
      '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (ICONS[name] || '') +
      '</svg>'
    );
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.hs3d-root{position:relative;display:flex;flex-direction:column;background:var(--bg,#FFFFFF);color:var(--ink,#11151C);font-family:var(--sans,"Inter",system-ui,-apple-system,sans-serif);font-size:13px;line-height:1.4;}',
      '.hs3d-root *{box-sizing:border-box;}',
      '.hs3d-root button{font:inherit;color:inherit;background:transparent;border:1px solid transparent;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:background .14s ease,border-color .14s ease,color .14s ease,opacity .14s ease;white-space:nowrap;}',
      '.hs3d-root button:focus-visible,.hs3d-root input:focus-visible,.hs3d-stage:focus-visible{outline:2px solid var(--pink,#D85E90);outline-offset:1px;}',

      /* Top legend strip */
      '.hs3d-top{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px 12px;padding:8px 12px;background:#FFFFFF;border-bottom:1px solid #ECEEF2;}',
      '.hs3d-legend{display:flex;align-items:center;flex-wrap:wrap;gap:2px 6px;}',
      '.hs3d-leg-btn{padding:4px 8px;font-size:12.5px;font-weight:500;color:#1F242D;border-radius:999px;border:1px solid transparent;}',
      '.hs3d-leg-btn:hover{background:#F6F7FA;border-color:#E5E7EB;}',
      '.hs3d-leg-btn[aria-pressed="false"]{color:#9AA0AA;text-decoration:line-through;opacity:.62;}',
      '.hs3d-leg-btn[aria-pressed="false"] .hs3d-swatch{filter:grayscale(1);opacity:.32;}',
      '.hs3d-swatch{position:relative;display:inline-block;width:18px;height:2.5px;border-radius:2px;background:var(--c);flex-shrink:0;}',
      '.hs3d-swatch.is-dashed{background:repeating-linear-gradient(to right,var(--c) 0 5px,transparent 5px 8px);}',
      '.hs3d-swatch::after{content:"";position:absolute;top:50%;left:50%;width:7px;height:7px;border-radius:50%;background:var(--c);border:1.4px solid #FFFFFF;transform:translate(-50%,-50%);}',
      '.hs3d-top-right{display:flex;align-items:center;gap:6px;margin-left:auto;}',
      '.hs3d-hint{font-size:11.5px;color:#6C7380;letter-spacing:.01em;padding-right:2px;}',
      '.hs3d-icon-btn{width:28px;height:28px;padding:0;color:#4B5260;border:1px solid #E8EAEF;background:#FFFFFF;border-radius:6px;}',
      '.hs3d-icon-btn:hover{background:#F5F6F9;color:#11151C;border-color:#D5D9E2;}',

      /* Pure white 3D canvas stage */
      '.hs3d-stage{position:relative;width:100%;aspect-ratio:16/9;background:#FFFFFF;overflow:hidden;cursor:grab;user-select:none;touch-action:pan-y;}',
      '.hs3d-stage.is-compact{aspect-ratio:1/1;}',
      '.hs3d-stage.is-dragging{cursor:grabbing;touch-action:none;}',
      '.hs3d-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;}',
      '.hs3d-orbit-pill{position:absolute;right:12px;bottom:10px;display:inline-flex;align-items:center;gap:8px;padding:4px 10px;background:rgba(255,255,255,0.92);border:1px solid #E5E7EB;border-radius:999px;font-size:11.5px;color:#4B5260;box-shadow:0 2px 8px rgba(17,21,28,0.05);opacity:0;pointer-events:none;transform:translateY(4px);transition:opacity .18s ease,transform .18s ease;}',
      '.hs3d-orbit-pill.is-visible{opacity:1;pointer-events:auto;transform:translateY(0);}',
      '.hs3d-orbit-reset{padding:1px 6px !important;font-size:11px !important;font-weight:600;color:var(--pink-dark,#B83B70) !important;border-radius:999px !important;}',
      '.hs3d-orbit-reset:hover{background:#FDF2F7 !important;}',

      /* Primary timeline & act bar */
      '.hs3d-bar{display:flex;align-items:center;flex-wrap:wrap;gap:8px 10px;padding:8px 12px;background:#FAFAFC;border-top:1px solid #ECEEF2;}',
      '.hs3d-play{width:32px;height:32px;padding:0 !important;border-radius:50% !important;background:#11151C !important;color:#FFFFFF !important;flex-shrink:0;}',
      '.hs3d-play:hover{background:#2B313D !important;}',
      '.hs3d-time{font-size:12px;font-variant-numeric:tabular-nums;color:#5A606B;min-width:68px;}',
      '.hs3d-seek-wrap{position:relative;flex:1 1 150px;min-width:110px;display:flex;align-items:center;height:26px;}',
      '.hs3d-seek{width:100%;margin:0;height:4px;cursor:pointer;accent-color:var(--pink,#D85E90);position:relative;z-index:2;}',
      '.hs3d-ticks{position:absolute;left:7px;right:7px;top:50%;height:12px;transform:translateY(-50%);pointer-events:none;z-index:1;}',
      '.hs3d-tick{position:absolute;top:0;width:1.5px;height:12px;background:#D5D9E2;border-radius:1px;transform:translateX(-50%);}',
      '.hs3d-acts{display:inline-flex;align-items:center;gap:3px;background:#FFFFFF;border:1px solid #E8EAEF;border-radius:7px;padding:2px;}',
      '.hs3d-act-btn{padding:3px 8px;font-size:12px;color:#5A606B;border-radius:5px;}',
      '.hs3d-act-btn:hover{color:#11151C;background:#F4F5F8;}',
      '.hs3d-act-btn[aria-current="step"]{background:#FDF2F7;color:#B83B70;font-weight:600;border-color:#F2C6DA;}',
      '.hs3d-act-num{font-variant-numeric:tabular-nums;font-size:11px;opacity:.75;}',
      '.hs3d-pill-btn{padding:4px 9px;font-size:12px;font-weight:500;color:#2E3440;background:#FFFFFF;border:1px solid #E0E3EA;border-radius:6px;}',
      '.hs3d-pill-btn:hover{background:#F4F5F8;border-color:#CFD4DF;}',
      '.hs3d-pill-btn[aria-pressed="true"]{background:#11151C;color:#FFFFFF;border-color:#11151C;}',
      '.hs3d-pill-btn:disabled{opacity:.48;cursor:default;}',

      /* Bottom ablation & telemetry strip */
      '.hs3d-meta{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 14px;padding:8px 12px;background:#FFFFFF;border-top:1px solid #ECEEF2;font-size:12px;color:#5A606B;font-variant-numeric:tabular-nums;}',
      '.hs3d-ablation{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;}',
      '.hs3d-ablation-lbl{font-weight:600;color:#237F70;letter-spacing:.005em;}',
      '.hs3d-seg{display:inline-flex;align-items:center;background:#F5F6F9;border:1px solid #E5E7EB;border-radius:7px;padding:2px;gap:2px;}',
      '.hs3d-seg-btn{padding:3px 8px;font-size:11.8px;color:#4B5260;border-radius:5px;font-weight:500;}',
      '.hs3d-seg-btn:hover{color:#11151C;}',
      '.hs3d-seg-btn[aria-pressed="true"]{background:#FFFFFF;color:#11151C;font-weight:600;border-color:#D9DDE6;box-shadow:0 1px 2px rgba(17,21,28,0.05);}',
      '.hs3d-gaps{display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap;}',
      '.hs3d-gap-val{color:#11151C;font-weight:600;}',
      '.hs3d-right-tools{display:inline-flex;align-items:center;gap:8px;margin-left:auto;}',
      '.hs3d-step{font-size:11.8px;color:#4B5260;font-variant-numeric:tabular-nums;}',
      '.hs3d-zoom-grp{display:inline-flex;align-items:center;gap:3px;}',

      /* Fullscreen / wide fallback */
      '.hs3d-root.is-fullscreen,.hs3d-root:fullscreen{position:fixed;inset:0;z-index:9999;background:#FFFFFF;padding:12px;justify-content:center;align-items:center;}',
      '.hs3d-root.is-fullscreen .hs3d-frame,.hs3d-root:fullscreen .hs3d-frame{width:min(100%,calc((100dvh - 156px)*16/9));border:1px solid #E5E7EB;border-radius:10px;overflow:hidden;background:#FFFFFF;}',
      '.hs3d-frame{display:flex;flex-direction:column;width:100%;}',

      /* Responsive mobile polish (down to 375px) */
      '@media (max-width:740px){',
      '  .hs3d-hint{display:none;}',
      '  .hs3d-acts{order:3;width:100%;justify-content:space-between;}',
      '  .hs3d-act-btn{flex:1;padding:4px 4px;font-size:11.5px;}',
      '  .hs3d-meta{justify-content:flex-start;}',
      '  .hs3d-right-tools{margin-left:0;width:100%;justify-content:space-between;padding-top:4px;border-top:1px solid #F1F2F6;}',
      '}',
      '@media (max-width:460px){',
      '  .hs3d-leg-btn{font-size:11.5px;padding:3px 6px;}',
      '  .hs3d-top,.hs3d-bar,.hs3d-meta{padding:7px 8px;}',
      '  .hs3d-time{min-width:58px;font-size:11px;}',
      '}',
    ].join('\n');
    document.head.appendChild(style);
  }

  function formatTime(sec, total) {
    const s = Math.max(0, Math.min(total, Math.floor(sec)));
    return '0:' + String(s).padStart(2, '0') + ' / 0:' + String(total).padStart(2, '0');
  }

  function mountPlayer(container) {
    if (!container || container.dataset.hs3dMounted === '1') return;
    const data = window.SlowSdeHeroData;
    const renderer = window.SlowSdeHeroRenderer;
    if (!data || !renderer) return;

    container.dataset.hs3dMounted = '1';
    injectStyles();

    const { COLORS, LABELS, duration, chapters, camera, rotate, add, scale, clamp } = renderer;
    const eta = (data.config && data.config.eta) || 0.0025;
    const etaSq = eta * eta;
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const actDefs = [
      { num: '01', label: 'Mixing', t: chapters[0] },
      { num: '02', label: 'Oscillations', t: chapters[1] },
      { num: '03', label: 'Slow Drift', t: chapters[2] },
    ];

    container.innerHTML =
      '<div class="hs3d-root">' +
      '  <div class="hs3d-frame">' +
      '    <div class="hs3d-top">' +
      '      <div class="hs3d-legend" role="group" aria-label="Toggle optimizer trajectories">' +
      LABELS.map(function (lbl, i) {
        const dashed = i === 3 ? ' is-dashed' : '';
        return (
          '<button type="button" class="hs3d-leg-btn" data-idx="' + i + '" aria-pressed="true" title="Show or hide ' + lbl + '">' +
          '<span class="hs3d-swatch' + dashed + '" style="--c:' + COLORS[i] + '"></span>' +
          '<span>' + lbl + '</span>' +
          '</button>'
        );
      }).join('') +
      '      </div>' +
      '      <div class="hs3d-top-right">' +
      '        <span class="hs3d-hint">Drag to orbit 360° · Click legend to filter</span>' +
      '        <button type="button" class="hs3d-icon-btn hs3d-expand" title="Fullscreen" aria-label="Toggle fullscreen">' +
      iconSvg('expand', 15) +
      '        </button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="hs3d-stage" tabindex="0" role="group" aria-label="Interactive 3D unit-sphere Slow SDE animation. Drag to orbit, Shift+drag to pan, Space to play or pause, arrow keys to rotate, plus or minus to zoom, Home to reset view.">' +
      '      <canvas class="hs3d-canvas" width="1600" height="900"></canvas>' +
      '      <div class="hs3d-orbit-pill" aria-live="polite">' +
      '        <span>Free orbit</span>' +
      '        <button type="button" class="hs3d-orbit-reset">Reset camera</button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="hs3d-bar">' +
      '      <button type="button" class="hs3d-play" title="Play" aria-label="Play">' + iconSvg('play', 15) + '</button>' +
      '      <span class="hs3d-time">0:00 / 0:' + duration + '</span>' +
      '      <div class="hs3d-seek-wrap">' +
      '        <div class="hs3d-ticks" aria-hidden="true">' +
      chapters.slice(1).map(function (ct) {
        const pct = ((ct / duration) * 100).toFixed(2);
        return '<span class="hs3d-tick" style="left:' + pct + '%"></span>';
      }).join('') +
      '        </div>' +
      '        <input type="range" class="hs3d-seek" min="0" max="' + duration + '" step="0.02" value="0" aria-label="Animation timeline">' +
      '      </div>' +
      '      <div class="hs3d-acts" role="group" aria-label="Jump to act">' +
      actDefs.map(function (a, i) {
        return (
          '<button type="button" class="hs3d-act-btn" data-act="' + i + '" aria-current="' + (i === 0 ? 'step' : 'false') + '">' +
          '<span class="hs3d-act-num">' + a.num + '</span> ' + a.label +
          '</button>'
        );
      }).join('') +
      '      </div>' +
      '      <button type="button" class="hs3d-pill-btn hs3d-overview" title="Jump to panoramic overview (k = 12.8M)">Overview</button>' +
      '      <button type="button" class="hs3d-pill-btn hs3d-raw" aria-pressed="false" title="Toggle unsmoothed raw discrete iterates">Raw Iterates</button>' +
      '    </div>' +
      '    <div class="hs3d-meta">' +
      '      <div class="hs3d-ablation" role="group" aria-label="RMSProp second-moment decay rate">' +
      '        <span class="hs3d-ablation-lbl">RMSProp 1−β₂</span>' +
      '        <div class="hs3d-seg">' +
      '          <button type="button" class="hs3d-seg-btn hs3d-rms-matched" aria-pressed="true" title="2-scheme matched to Adam 2 (4η²)">4η² · 2-scheme</button>' +
      '          <button type="button" class="hs3d-seg-btn hs3d-rms-prev" aria-pressed="false" title="1-scheme comparison (12η)">12η · 1-scheme</button>' +
      '        </div>' +
      '      </div>' +
      '      <div class="hs3d-gaps" aria-live="polite">' +
      '        <span>Final gap:</span>' +
      '        <span>∠ Adam 2 <span class="hs3d-gap-val hs3d-gap-adam">0.003°</span></span>' +
      '        <span>∠ SGD <span class="hs3d-gap-val hs3d-gap-sgd">34.00°</span></span>' +
      '      </div>' +
      '      <div class="hs3d-right-tools">' +
      '        <span class="hs3d-step">k = 0 · T = 0.00</span>' +
      '        <div class="hs3d-zoom-grp">' +
      '          <button type="button" class="hs3d-icon-btn hs3d-zoom-out" title="Zoom out (−)" aria-label="Zoom out">' + iconSvg('minus', 14) + '</button>' +
      '          <button type="button" class="hs3d-icon-btn hs3d-zoom-in" title="Zoom in (+)" aria-label="Zoom in">' + iconSvg('plus', 14) + '</button>' +
      '          <button type="button" class="hs3d-icon-btn hs3d-reset-cam" title="Reset camera (Home)" aria-label="Reset camera">' + iconSvg('reset', 14) + '</button>' +
      '        </div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    const rootEl = container.querySelector('.hs3d-root');
    const stageEl = container.querySelector('.hs3d-stage');
    const canvas = container.querySelector('.hs3d-canvas');
    const playBtn = container.querySelector('.hs3d-play');
    const timeEl = container.querySelector('.hs3d-time');
    const seekEl = container.querySelector('.hs3d-seek');
    const actBtns = Array.prototype.slice.call(container.querySelectorAll('.hs3d-act-btn'));
    const legBtns = Array.prototype.slice.call(container.querySelectorAll('.hs3d-leg-btn'));
    const overviewBtn = container.querySelector('.hs3d-overview');
    const rawBtn = container.querySelector('.hs3d-raw');
    const rmsMatchedBtn = container.querySelector('.hs3d-rms-matched');
    const rmsPrevBtn = container.querySelector('.hs3d-rms-prev');
    const gapAdamEl = container.querySelector('.hs3d-gap-adam');
    const gapSgdEl = container.querySelector('.hs3d-gap-sgd');
    const stepEl = container.querySelector('.hs3d-step');
    const zoomOutBtn = container.querySelector('.hs3d-zoom-out');
    const zoomInBtn = container.querySelector('.hs3d-zoom-in');
    const resetCamBtn = container.querySelector('.hs3d-reset-cam');
    const expandBtn = container.querySelector('.hs3d-expand');
    const orbitPill = container.querySelector('.hs3d-orbit-pill');
    const orbitResetBtn = container.querySelector('.hs3d-orbit-reset');

    // Initialize ALL state BEFORE registering observers or event listeners
    const scene = renderer.create(canvas, data);
    const state = {
      t: reducedMotion ? duration : 0,
      view: camera(reducedMotion ? duration : 0),
      enabled: COLORS.map(function () { return true; }),
      raw: false,
      free: false,
      previous: false,
      playing: false,
      userPaused: reducedMotion,
      visible: true,
      rafId: null,
      lastTs: 0,
    };

    function syncCanvasSize() {
      const rect = stageEl.getBoundingClientRect();
      const cssW = Math.max(280, Math.round(rect.width || 880));
      const compact = cssW < 560 && !(rootEl.classList.contains('is-fullscreen') || document.fullscreenElement === rootEl);
      stageEl.classList.toggle('is-compact', compact);
      const nextRect = stageEl.getBoundingClientRect();
      const w = Math.max(280, Math.round(nextRect.width || cssW));
      const h = Math.max(220, Math.round(nextRect.height || (compact ? w : (w * 9) / 16)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2.25);
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
    }

    function updateGapTelemetry() {
      const gaps = scene.endGaps(state.previous);
      gapAdamEl.textContent = gaps.adam.toFixed(gaps.adam < 0.1 ? 3 : 2) + '°';
      gapSgdEl.textContent = gaps.sgd.toFixed(2) + '°';
      rmsMatchedBtn.setAttribute('aria-pressed', String(!state.previous));
      rmsPrevBtn.setAttribute('aria-pressed', String(state.previous));
    }

    function updateControlsUI() {
      const k = scene.stepAt(state.t);
      const done = state.t >= duration - 1e-4;
      const slowT = k * etaSq;

      seekEl.value = state.t.toFixed(2);
      timeEl.textContent = formatTime(state.t, duration);
      stepEl.textContent =
        'k = ' + k.toLocaleString('en-US') + ' · T = ' + (slowT < 1 ? slowT.toFixed(3) : slowT.toFixed(1));

      const actIdx = state.t < chapters[1] ? 0 : state.t < chapters[2] ? 1 : 2;
      actBtns.forEach(function (btn, i) {
        btn.setAttribute('aria-current', i === actIdx ? 'step' : 'false');
      });

      overviewBtn.disabled = done && !state.free;
      rawBtn.setAttribute('aria-pressed', String(state.raw));
      orbitPill.classList.toggle('is-visible', state.free);

      const iconName = state.playing ? 'pause' : done ? 'replay' : 'play';
      const titleText = state.playing ? 'Pause' : done ? 'Replay' : 'Play';
      if (playBtn.dataset.icon !== iconName) {
        playBtn.innerHTML = iconSvg(iconName, 15);
        playBtn.dataset.icon = iconName;
        playBtn.title = titleText;
        playBtn.setAttribute('aria-label', titleText);
      }
    }

    function render() {
      scene.draw(state.t, state.view, state.enabled, state.raw, state.free, state.previous);
      updateControlsUI();
    }

    function stopLoop() {
      if (state.rafId !== null) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      state.lastTs = 0;
    }

    function pause(byUser) {
      stopLoop();
      state.playing = false;
      if (byUser) state.userPaused = true;
      updateControlsUI();
    }

    function seek(nextT) {
      stopLoop();
      state.playing = false;
      state.free = false;
      state.t = clamp(nextT, 0, duration);
      state.view = camera(state.t);
      render();
    }

    function tick(now) {
      state.rafId = null;
      if (!state.playing || !state.visible) return;
      if (state.lastTs) {
        const dt = Math.min(0.06, Math.max(0, (now - state.lastTs) / 1000));
        state.t += dt;
      }
      state.lastTs = now;
      if (state.t >= duration) {
        state.t = duration;
        state.view = camera(duration);
        state.playing = false;
        state.userPaused = true;
        render();
        return;
      }
      state.view = camera(state.t);
      render();
      state.rafId = window.requestAnimationFrame(tick);
    }

    function play() {
      if (state.playing) return;
      if (state.t >= duration - 1e-4) {
        state.t = 0;
      }
      state.free = false;
      state.playing = true;
      state.userPaused = false;
      state.view = camera(state.t);
      state.lastTs = 0;
      render();
      if (state.visible && state.rafId === null) {
        state.rafId = window.requestAnimationFrame(tick);
      }
    }

    function togglePlay() {
      if (state.playing) pause(true);
      else play();
    }

    function zoomBy(factor, nx, ny) {
      pause(true);
      const cx = nx == null ? 0.5 : nx;
      const cy = ny == null ? 0.5 : ny;
      const nextZoom = clamp(state.view.zoom * factor, 0.18, 7.5);
      state.free = true;
      const aspect = canvas.width / Math.max(1, canvas.height);
      const compactScale = stageEl.classList.contains('is-compact') ? 0.846 : 1;
      const delta = (1 / state.view.zoom - 1 / nextZoom) / compactScale;
      state.view.focus = add(
        state.view.focus,
        add(
          scale(state.view.right, (cx - 0.5) * delta * aspect),
          scale(state.view.up, (0.5 - cy) * delta)
        )
      );
      state.view.zoom = nextZoom;
      render();
    }

    // Wire buttons & controls
    playBtn.addEventListener('click', togglePlay);
    seekEl.addEventListener('input', function (e) {
      state.userPaused = true;
      seek(Number(e.target.value));
    });
    overviewBtn.addEventListener('click', function () {
      state.userPaused = true;
      seek(duration);
    });
    rawBtn.addEventListener('click', function () {
      state.raw = !state.raw;
      render();
    });

    actBtns.forEach(function (btn, idx) {
      btn.addEventListener('click', function () {
        seek(chapters[idx]);
        play();
      });
    });

    legBtns.forEach(function (btn, idx) {
      btn.addEventListener('click', function () {
        const activeCount = state.enabled.filter(Boolean).length;
        if (state.enabled[idx] && activeCount === 1) {
          state.enabled = state.enabled.map(function () { return true; });
        } else {
          state.enabled[idx] = !state.enabled[idx];
        }
        legBtns.forEach(function (b, j) {
          b.setAttribute('aria-pressed', String(state.enabled[j]));
        });
        render();
      });
    });

    rmsMatchedBtn.addEventListener('click', function () {
      state.previous = false;
      state.enabled[1] = true;
      legBtns[1].setAttribute('aria-pressed', 'true');
      updateGapTelemetry();
      render();
    });
    rmsPrevBtn.addEventListener('click', function () {
      state.previous = true;
      state.enabled[1] = true;
      legBtns[1].setAttribute('aria-pressed', 'true');
      updateGapTelemetry();
      render();
    });

    zoomOutBtn.addEventListener('click', function () { zoomBy(0.8); });
    zoomInBtn.addEventListener('click', function () { zoomBy(1.25); });
    resetCamBtn.addEventListener('click', function () { seek(state.t); });
    orbitResetBtn.addEventListener('click', function () { seek(state.t); });

    // Fullscreen button
    function syncFullscreenUI() {
      const full = rootEl.classList.contains('is-fullscreen') || document.fullscreenElement === rootEl;
      expandBtn.innerHTML = iconSvg(full ? 'close' : 'expand', 15);
      expandBtn.title = full ? 'Exit fullscreen' : 'Fullscreen';
      expandBtn.setAttribute('aria-label', full ? 'Exit fullscreen' : 'Fullscreen');
      syncCanvasSize();
      render();
    }
    expandBtn.addEventListener('click', function () {
      if (document.fullscreenElement === rootEl) {
        if (document.exitFullscreen) document.exitFullscreen().catch(function () {});
      } else if (rootEl.classList.contains('is-fullscreen')) {
        rootEl.classList.remove('is-fullscreen');
        syncFullscreenUI();
      } else if (rootEl.requestFullscreen) {
        rootEl.requestFullscreen().catch(function () {
          rootEl.classList.add('is-fullscreen');
          syncFullscreenUI();
        });
      } else {
        rootEl.classList.add('is-fullscreen');
        syncFullscreenUI();
      }
    });
    document.addEventListener('fullscreenchange', syncFullscreenUI);

    // Pointer 360-deg orbit + Shift-pan + two-finger pinch zoom (NO wheel hijacking!)
    const pointers = new Map();
    function pinchDist() {
      const vals = Array.from(pointers.values());
      if (vals.length < 2) return 0;
      return Math.hypot(vals[0].x - vals[1].x, vals[0].y - vals[1].y);
    }

    stageEl.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      pause(true);
      stageEl.classList.add('is-dragging');
      if (stageEl.setPointerCapture) {
        try { stageEl.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });

    stageEl.addEventListener('pointermove', function (e) {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const prevDist = pointers.size === 2 ? pinchDist() : 0;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (prevDist > 1) {
        const nextDist = pinchDist();
        if (nextDist > 1) zoomBy(nextDist / prevDist);
        return;
      }
      state.free = true;
      const hCss = Math.max(220, stageEl.clientHeight || 480);
      if (e.shiftKey) {
        state.view.focus = add(
          state.view.focus,
          scale(
            add(scale(state.view.right, -dx), scale(state.view.up, dy)),
            1 / (hCss * state.view.zoom)
          )
        );
      } else {
        rotate(state.view, (dx * 2.8) / hCss, (dy * 2.8) / hCss);
      }
      render();
    });

    function endPointer(e) {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) stageEl.classList.remove('is-dragging');
    }
    stageEl.addEventListener('pointerup', endPointer);
    stageEl.addEventListener('pointercancel', endPointer);
    stageEl.addEventListener('lostpointercapture', endPointer);

    stageEl.addEventListener('dblclick', function (e) {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      seek(state.t);
    });

    // Keyboard controls when stage is focused
    stageEl.addEventListener('keydown', function (e) {
      const dirs = {
        ArrowLeft: [-0.12, 0],
        ArrowRight: [0.12, 0],
        ArrowUp: [0, -0.12],
        ArrowDown: [0, 0.12],
      };
      if (dirs[e.key]) {
        pause(true);
        state.free = true;
        rotate(state.view, dirs[e.key][0], dirs[e.key][1]);
        render();
      } else if (e.key === '+' || e.key === '=') {
        zoomBy(1.25);
      } else if (e.key === '-') {
        zoomBy(0.8);
      } else if (e.key === 'Home') {
        seek(state.t);
      } else if (e.key === ' ') {
        togglePlay();
      } else if (e.key === 'Escape' && rootEl.classList.contains('is-fullscreen')) {
        rootEl.classList.remove('is-fullscreen');
        syncFullscreenUI();
      } else {
        return;
      }
      e.preventDefault();
    });

    // Initial layout, telemetry, and first frame BEFORE attaching observers
    syncCanvasSize();
    updateGapTelemetry();
    render();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(function () {
        syncCanvasSize();
        if (!state.playing) render();
      });
      ro.observe(stageEl);
    } else {
      window.addEventListener('resize', function () {
        syncCanvasSize();
        if (!state.playing) render();
      });
    }

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        function (entries) {
          for (let i = 0; i < entries.length; ++i) {
            state.visible = entries[i].isIntersecting;
          }
          if (state.visible) {
            if (state.playing && state.rafId === null) {
              state.lastTs = 0;
              state.rafId = window.requestAnimationFrame(tick);
            } else if (!state.userPaused && !reducedMotion && state.t < duration - 1e-4) {
              play();
            }
          } else {
            stopLoop();
          }
        },
        { threshold: 0.08 }
      );
      io.observe(rootEl);
    }

    if (!reducedMotion) {
      play();
    }
  }

  function boot() {
    const el = document.getElementById(MOUNT_ID);
    if (!el) return;
    mountPlayer(el);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
  window.addEventListener('load', boot, { once: true });
})();
