/**
 * Widget #3: Live 2D Tilted Noisy Ellipse (SGD vs. Adam vs. AdamE-λ)
 * Mounts into #widget-ellipse-adam
 * Paper 1 (Li, Wen, Lyu, NeurIPS 2025, arXiv:2511.02773, Fig. 1)
 */
(function () {
  'use strict';

  const MOUNT_ID = 'widget-ellipse-adam';
  const STYLE_ID = 'wea-scoped-styles';

  // Exact analytical ellipse constants matching Paper 1
  const A = 1.65;
  const B = 0.72;
  const DELTA_MAG = 0.45; // delta_k ~ Unif{-0.45, +0.45}
  const DEFAULT_PHI_DEG = 45;
  const DEFAULT_LAMBDA = 0.50;
  const DEFAULT_PSI0_DEG = 56;
  const DEFAULT_R0 = 1.30;
  const MAX_STEPS = 18000;
  const REDUCED_PRECOMPUTE_STEPS = 4600;

  // Semantic palette (CONTRACT.md)
  const C = {
    bg: '#FFFFFF',
    ink: '#11151C',
    text: '#2B313B',
    muted: '#5C6470',
    faint: '#949CA8',
    rule: '#E4E7EC',
    rule2: '#CDD3DC',
    panel: '#F6F7F9',
    panelWarm: '#FAF8F5',
    pink: '#D85E90',
    pinkDark: '#B54172',
    pinkHalo: '#F8D7E5',
    blue: '#146CA7',
    blueDark: '#0E507D',
    blueWash: '#EEF5FB',
    blueTint: '#B9D8EE',
    teal: '#2E9E8B',
    tealDark: '#1E7566',
    tealWash: '#EDF8F5',
    coral: '#D6654B',
    violet: '#6C58A6'
  };

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .wea-root {
        font-family: var(--font-sans, "Inter", -apple-system, BlinkMacSystemFont, sans-serif);
        color: var(--text, #2B313B);
        background: var(--bg, #FFFFFF);
        border: 1px solid var(--rule, #E4E7EC);
        border-radius: 10px;
        overflow: hidden;
        box-shadow: 0 1px 3px rgba(17, 21, 28, 0.04);
      }
      .wea-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px 18px;
        padding: 12px 16px;
        background: var(--panel, #F6F7F9);
        border-bottom: 1px solid var(--rule, #E4E7EC);
      }
      .wea-btn-group {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .wea-btn {
        appearance: none;
        border: 1px solid var(--rule-2, #CDD3DC);
        background: var(--bg, #FFFFFF);
        color: var(--ink, #11151C);
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 500;
        line-height: 1;
        padding: 7px 12px;
        border-radius: 6px;
        cursor: pointer;
        transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .wea-btn:hover {
        border-color: var(--blue, #146CA7);
        color: var(--blue-dark, #0E507D);
      }
      .wea-btn:focus-visible {
        outline: 2px solid var(--blue, #146CA7);
        outline-offset: 2px;
      }
      .wea-btn-primary {
        background: var(--ink, #11151C);
        border-color: var(--ink, #11151C);
        color: #FFFFFF;
      }
      .wea-btn-primary:hover {
        background: var(--blue-dark, #0E507D);
        border-color: var(--blue-dark, #0E507D);
        color: #FFFFFF;
      }
      .wea-hint {
        font-size: 11.5px;
        color: var(--muted, #5C6470);
        margin-left: 2px;
      }
      .wea-controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px 20px;
        padding: 11px 16px;
        background: var(--bg, #FFFFFF);
        border-bottom: 1px solid var(--rule, #E4E7EC);
      }
      .wea-slider-block {
        display: flex;
        align-items: center;
        gap: 10px;
        flex: 1 1 220px;
        min-width: 210px;
      }
      .wea-slider-label {
        font-size: 12.5px;
        font-weight: 500;
        color: var(--ink, #11151C);
        white-space: nowrap;
      }
      .wea-slider-val {
        font-family: var(--font-mono, "JetBrains Mono", ui-monospace, monospace);
        font-size: 12px;
        font-weight: 600;
        color: var(--blue-dark, #0E507D);
        min-width: 44px;
        text-align: right;
      }
      .wea-slider-val.is-teal {
        color: var(--teal-dark, #1E7566);
      }
      .wea-range {
        -webkit-appearance: none;
        appearance: none;
        flex: 1 1 auto;
        height: 4px;
        border-radius: 999px;
        background: var(--rule-2, #CDD3DC);
        outline: none;
        cursor: pointer;
      }
      .wea-range::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 15px;
        height: 15px;
        border-radius: 50%;
        background: var(--blue, #146CA7);
        border: 2px solid #FFFFFF;
        box-shadow: 0 1px 3px rgba(17, 21, 28, 0.25);
        cursor: pointer;
        transition: transform 120ms ease;
      }
      .wea-range::-webkit-slider-thumb:hover { transform: scale(1.12); }
      .wea-range.is-teal::-webkit-slider-thumb { background: var(--teal, #2E9E8B); }
      .wea-range::-moz-range-thumb {
        width: 15px;
        height: 15px;
        border-radius: 50%;
        background: var(--blue, #146CA7);
        border: 2px solid #FFFFFF;
        box-shadow: 0 1px 3px rgba(17, 21, 28, 0.25);
        cursor: pointer;
      }
      .wea-range.is-teal::-moz-range-thumb { background: var(--teal, #2E9E8B); }
      .wea-pills {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .wea-pill {
        appearance: none;
        border: 1px solid var(--rule-2, #CDD3DC);
        background: var(--panel, #F6F7F9);
        color: var(--muted, #5C6470);
        font-family: var(--font-mono, "JetBrains Mono", ui-monospace, monospace);
        font-size: 11.5px;
        font-weight: 500;
        padding: 4px 9px;
        border-radius: 999px;
        cursor: pointer;
        transition: all 140ms ease;
      }
      .wea-pill:hover {
        border-color: var(--teal, #2E9E8B);
        color: var(--teal-dark, #1E7566);
        background: var(--teal-wash, #EDF8F5);
      }
      .wea-pill.is-active {
        background: var(--teal-wash, #EDF8F5);
        border-color: var(--teal, #2E9E8B);
        color: var(--teal-dark, #1E7566);
        font-weight: 600;
      }
      .wea-pill.is-blue.is-active {
        background: var(--blue-wash, #EEF5FB);
        border-color: var(--blue, #146CA7);
        color: var(--blue-dark, #0E507D);
      }
      .wea-grid {
        display: grid;
        grid-template-columns: 1.12fr 1fr;
        background: var(--bg, #FFFFFF);
      }
      .wea-panel {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .wea-panel + .wea-panel {
        border-left: 1px solid var(--rule, #E4E7EC);
      }
      .wea-panel-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 6px 10px;
        padding: 10px 14px 6px;
        background: var(--bg, #FFFFFF);
      }
      .wea-panel-title {
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.01em;
        color: var(--ink, #11151C);
      }
      .wea-legend {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        font-size: 11px;
        color: var(--muted, #5C6470);
      }
      .wea-leg-item {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        white-space: nowrap;
      }
      .wea-swatch {
        width: 12px;
        height: 2.5px;
        border-radius: 2px;
        display: inline-block;
      }
      .wea-swatch.dashed {
        background: none !important;
        border-top: 2px dashed currentColor;
        height: 0;
      }
      .wea-canvas-wrap {
        position: relative;
        width: 100%;
        height: 340px;
        background: var(--bg, #FFFFFF);
      }
      .wea-canvas-wrap canvas {
        display: block;
        width: 100%;
        height: 100%;
      }
      .wea-canvas-wrap.is-interactive canvas {
        cursor: crosshair;
      }
      .wea-telemetry {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        border-top: 1px solid var(--rule, #E4E7EC);
        background: var(--panel, #F6F7F9);
      }
      .wea-metric {
        padding: 9px 14px;
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .wea-metric + .wea-metric {
        border-left: 1px solid var(--rule, #E4E7EC);
      }
      .wea-metric-k {
        font-size: 10.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--muted, #5C6470);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .wea-metric-v {
        font-family: var(--font-mono, "JetBrains Mono", ui-monospace, monospace);
        font-size: 13.5px;
        font-weight: 600;
        color: var(--ink, #11151C);
        white-space: nowrap;
      }
      .wea-metric-sub {
        font-family: var(--font-mono, "JetBrains Mono", ui-monospace, monospace);
        font-size: 10.5px;
        font-weight: 400;
        color: var(--muted, #5C6470);
        margin-left: 4px;
      }
      @media (max-width: 760px) {
        .wea-grid {
          grid-template-columns: 1fr;
        }
        .wea-panel + .wea-panel {
          border-left: none;
          border-top: 1px solid var(--rule, #E4E7EC);
        }
        .wea-canvas-wrap {
          height: 285px;
        }
        .wea-telemetry {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .wea-metric:nth-child(3) {
          border-left: none;
        }
        .wea-metric:nth-child(n+3) {
          border-top: 1px solid var(--rule, #E4E7EC);
        }
      }
    `;
    document.head.appendChild(style);
  }

  // Deterministic LCG for crisp reproducible noise realizations
  function makeRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Analytical geometry on the tilted ellipse
  function gradG(x, y, cPhi, sPhi) {
    const u = x * cPhi + y * sPhi;
    const w = -x * sPhi + y * cPhi;
    const g = (u * u) / (A * A) + (w * w) / (B * B) - 1;
    const gu = (2 * u) / (A * A);
    const gw = (2 * w) / (B * B);
    return {
      g: g,
      gx: gu * cPhi - gw * sPhi,
      gy: gu * sPhi + gw * cPhi
    };
  }

  function ellipsePoint(psi, cPhi, sPhi, scale) {
    const r = scale === undefined ? 1 : scale;
    const u = r * A * Math.cos(psi);
    const w = r * B * Math.sin(psi);
    return {
      x: u * cPhi - w * sPhi,
      y: u * sPhi + w * cPhi
    };
  }

  function gradOnGamma(psi, cPhi, sPhi) {
    const gu = (2 / A) * Math.cos(psi);
    const gw = (2 / B) * Math.sin(psi);
    return {
      gx: gu * cPhi - gw * sPhi,
      gy: gu * sPhi + gw * cPhi
    };
  }

  function regSGD(psi, cPhi, sPhi) {
    const gr = gradOnGamma(psi, cPhi, sPhi);
    return gr.gx * gr.gx + gr.gy * gr.gy;
  }

  function regAdamE(psi, cPhi, sPhi, lam) {
    const gr = gradOnGamma(psi, cPhi, sPhi);
    const p = 2 * (1 - lam);
    return Math.pow(Math.abs(gr.gx), p) + Math.pow(Math.abs(gr.gy), p);
  }

  function pointToPsi(x, y, cPhi, sPhi) {
    const u = x * cPhi + y * sPhi;
    const w = -x * sPhi + y * cPhi;
    let psi = Math.atan2(w / B, u / A);
    if (psi < 0) psi += 2 * Math.PI;
    return psi;
  }

  function modPi(psi) {
    let r = psi % Math.PI;
    if (r < 0) r += Math.PI;
    return r;
  }

  function angularDiffModPi(psi1, psi2) {
    const d = Math.abs(modPi(psi1) - modPi(psi2));
    return Math.min(d, Math.PI - d);
  }

  // Exact global minima of R_lambda(psi) on [0, pi)
  function computeProfileAndMinima(phiRad, lam) {
    const cPhi = Math.cos(phiRad);
    const sPhi = Math.sin(phiRad);
    const N = 720;
    const psis = new Float64Array(N + 1);
    const sgdVals = new Float64Array(N + 1);
    const adamVals = new Float64Array(N + 1);

    let sgdMin = Infinity, sgdMax = -Infinity;
    let adamMin = Infinity, adamMax = -Infinity;

    for (let i = 0; i <= N; i++) {
      const psi = (i / N) * Math.PI;
      psis[i] = psi;
      const sv = regSGD(psi, cPhi, sPhi);
      const av = regAdamE(psi, cPhi, sPhi, lam);
      sgdVals[i] = sv;
      adamVals[i] = av;
      if (sv < sgdMin) sgdMin = sv;
      if (sv > sgdMax) sgdMax = sv;
      if (av < adamMin) adamMin = av;
      if (av > adamMax) adamMax = av;
    }

    // Exact analytic candidate cusps where gx=0 or gy=0, plus 0
    const psiGx0 = modPi(Math.atan2(B * cPhi, A * sPhi));
    const psiGy0 = modPi(Math.atan2(-B * sPhi, A * cPhi));
    const exactCandidates = [0, psiGx0, psiGy0];

    // Refine local minima from grid + exact cusps
    const rawMins = [];
    for (let i = 0; i < N; i++) {
      const prev = adamVals[(i - 1 + N) % N];
      const cur = adamVals[i];
      const next = adamVals[(i + 1) % N];
      if (cur <= prev && cur <= next) {
        // Golden-section search in [psi - d, psi + d]
        const step = Math.PI / N;
        let lo = psis[i] - step;
        let hi = psis[i] + step;
        const gr = 0.6180339887498949;
        for (let iter = 0; iter < 22; iter++) {
          const m1 = hi - gr * (hi - lo);
          const m2 = lo + gr * (hi - lo);
          if (regAdamE(m1, cPhi, sPhi, lam) < regAdamE(m2, cPhi, sPhi, lam)) {
            hi = m2;
          } else {
            lo = m1;
          }
        }
        const pStar = modPi(0.5 * (lo + hi));
        rawMins.push({ psi: pStar, val: regAdamE(pStar, cPhi, sPhi, lam) });
      }
    }
    for (const pc of exactCandidates) {
      rawMins.push({ psi: pc, val: regAdamE(pc, cPhi, sPhi, lam) });
    }

    let globalMinVal = Infinity;
    for (const m of rawMins) {
      if (m.val < globalMinVal) globalMinVal = m.val;
    }
    if (globalMinVal < adamMin) adamMin = globalMinVal;

    // Deduplicate all global minima within relative tolerance 5e-4
    const tol = Math.max(5e-4, 5e-4 * (adamMax - adamMin));
    const adamMinPsis = [];
    for (const m of rawMins) {
      if (m.val <= globalMinVal + tol) {
        let dup = false;
        for (const existing of adamMinPsis) {
          if (angularDiffModPi(existing, m.psi) < 0.03) {
            dup = true;
            break;
          }
        }
        if (!dup) adamMinPsis.push(m.psi);
      }
    }
    if (adamMinPsis.length === 0) adamMinPsis.push(0);

    // Theoretical separation between SGD minimum (psi = 0) and AdamE minimum
    let theoSep = 0;
    for (const p of adamMinPsis) {
      const d = angularDiffModPi(0, p);
      if (d > theoSep) theoSep = d;
    }

    return {
      psis: psis,
      sgdVals: sgdVals,
      adamVals: adamVals,
      sgdMin: sgdMin,
      sgdMax: sgdMax,
      adamMin: adamMin,
      adamMax: adamMax,
      adamMinPsis: adamMinPsis,
      psiGx0: psiGx0,
      psiGy0: psiGy0,
      theoSepRad: theoSep
    };
  }

  function drawStar(ctx, cx, cy, outerR, innerR, points) {
    ctx.beginPath();
    const step = Math.PI / points;
    let angle = -Math.PI / 2;
    for (let i = 0; i < 2 * points; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      angle += step;
    }
    ctx.closePath();
  }

  function mountWidget(container) {
    injectStyles();

    // Preserve any <noscript> fallback while clearing placeholder text
    const children = Array.from(container.children);
    for (const ch of children) {
      if (ch.tagName.toLowerCase() !== 'noscript') {
        ch.remove();
      }
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Build DOM
    const root = document.createElement('div');
    root.className = 'wea-root';
    root.innerHTML = `
      <div class="wea-toolbar">
        <div class="wea-btn-group">
          <button type="button" class="wea-btn wea-btn-primary" data-role="play-btn" aria-label="Play or pause simulation">
            <span data-role="play-icon">❚❚</span>
            <span data-role="play-label">Pause</span>
          </button>
          <button type="button" class="wea-btn" data-role="reset-btn">↺ Reset</button>
          <span class="wea-hint">Click anywhere on the ellipse landscape to drop a new start point θ₀</span>
        </div>
        <div class="wea-pills" role="group" aria-label="AdamE exponent presets">
          <button type="button" class="wea-pill is-blue" data-lam="0">λ = 0 (SGD)</button>
          <button type="button" class="wea-pill is-active" data-lam="0.5">λ = 0.5 (Adam)</button>
          <button type="button" class="wea-pill" data-lam="0.75">λ = 0.75</button>
        </div>
      </div>

      <div class="wea-controls">
        <label class="wea-slider-block">
          <span class="wea-slider-label">Tilt angle φ</span>
          <input type="range" class="wea-range" data-role="phi-slider" min="0" max="90" step="1" value="${DEFAULT_PHI_DEG}" aria-label="Ellipse tilt angle in degrees">
          <span class="wea-slider-val" data-role="phi-val">${DEFAULT_PHI_DEG}°</span>
        </label>
        <label class="wea-slider-block">
          <span class="wea-slider-label">AdamE exponent λ</span>
          <input type="range" class="wea-range is-teal" data-role="lam-slider" min="0" max="0.75" step="0.01" value="${DEFAULT_LAMBDA}" aria-label="AdamE preconditioner exponent lambda">
          <span class="wea-slider-val is-teal" data-role="lam-val">${DEFAULT_LAMBDA.toFixed(2)}</span>
        </label>
      </div>

      <div class="wea-grid">
        <div class="wea-panel">
          <div class="wea-panel-head">
            <span class="wea-panel-title">A · 2D Landscape &amp; Live Trajectories</span>
            <div class="wea-legend">
              <span class="wea-leg-item"><span class="wea-swatch" style="background:${C.pink}"></span>Γ</span>
              <span class="wea-leg-item"><span class="wea-swatch" style="background:${C.blue}"></span>SGD</span>
              <span class="wea-leg-item"><span class="wea-swatch" style="background:${C.teal}"></span><span data-role="adam-leg-name">Adam</span></span>
              <span class="wea-leg-item" style="color:${C.muted}">★ Theory min</span>
            </div>
          </div>
          <div class="wea-canvas-wrap is-interactive" data-role="wrap-a">
            <canvas data-role="canvas-a" aria-label="2D tilted ellipse showing SGD and AdamE-lambda trajectories"></canvas>
          </div>
        </div>
        <div class="wea-panel">
          <div class="wea-panel-head">
            <span class="wea-panel-title">B · Regularizer Along Γ (ψ ∈ [0, π])</span>
            <div class="wea-legend">
              <span class="wea-leg-item" style="color:${C.blue}"><span class="wea-swatch dashed"></span>tr(H)</span>
              <span class="wea-leg-item" style="color:${C.teal}"><span class="wea-swatch dashed"></span><span data-role="reg-leg-name">Σ√H<sub>ii</sub></span></span>
            </div>
          </div>
          <div class="wea-canvas-wrap" data-role="wrap-b">
            <canvas data-role="canvas-b" aria-label="Sharpness regularizer profiles along the minimizer ellipse"></canvas>
          </div>
        </div>
      </div>

      <div class="wea-telemetry">
        <div class="wea-metric">
          <span class="wea-metric-k">Step k</span>
          <span class="wea-metric-v" data-role="m-step">0</span>
        </div>
        <div class="wea-metric">
          <span class="wea-metric-k">Angular separation Δψ</span>
          <span class="wea-metric-v" data-role="m-sep">0.0°<span class="wea-metric-sub" data-role="m-sep-th">(★ 23.6°)</span></span>
        </div>
        <div class="wea-metric">
          <span class="wea-metric-k" style="color:${C.blueDark}">SGD tr(H)</span>
          <span class="wea-metric-v" style="color:${C.blueDark}" data-role="m-sgd">0.000</span>
        </div>
        <div class="wea-metric">
          <span class="wea-metric-k" style="color:${C.tealDark}" data-role="m-adam-k">Adam Σ√H<sub>ii</sub></span>
          <span class="wea-metric-v" style="color:${C.tealDark}" data-role="m-adam">0.000</span>
        </div>
      </div>
    `;
    container.appendChild(root);

    // Query DOM refs
    const playBtn = root.querySelector('[data-role="play-btn"]');
    const playIcon = root.querySelector('[data-role="play-icon"]');
    const playLabel = root.querySelector('[data-role="play-label"]');
    const resetBtn = root.querySelector('[data-role="reset-btn"]');
    const phiSlider = root.querySelector('[data-role="phi-slider"]');
    const phiVal = root.querySelector('[data-role="phi-val"]');
    const lamSlider = root.querySelector('[data-role="lam-slider"]');
    const lamVal = root.querySelector('[data-role="lam-val"]');
    const pillBtns = Array.from(root.querySelectorAll('.wea-pill'));
    const adamLegName = root.querySelector('[data-role="adam-leg-name"]');
    const regLegName = root.querySelector('[data-role="reg-leg-name"]');

    const wrapA = root.querySelector('[data-role="wrap-a"]');
    const wrapB = root.querySelector('[data-role="wrap-b"]');
    const canvasA = root.querySelector('[data-role="canvas-a"]');
    const canvasB = root.querySelector('[data-role="canvas-b"]');
    const ctxA = canvasA.getContext('2d');
    const ctxB = canvasB.getContext('2d');

    const mStep = root.querySelector('[data-role="m-step"]');
    const mSep = root.querySelector('[data-role="m-sep"]');
    const mSepTh = root.querySelector('[data-role="m-sep-th"]');
    const mSgd = root.querySelector('[data-role="m-sgd"]');
    const mAdamK = root.querySelector('[data-role="m-adam-k"]');
    const mAdam = root.querySelector('[data-role="m-adam"]');

    // Simulation state
    const state = {
      phiDeg: DEFAULT_PHI_DEG,
      phiRad: (DEFAULT_PHI_DEG * Math.PI) / 180,
      lam: DEFAULT_LAMBDA,
      playing: !reducedMotion,
      userPaused: reducedMotion,
      visible: true,
      step: 0,
      customStart: null, // null -> use canonical relative ellipse start (psi0, r0)
      startPt: { x: 0, y: 0 },
      sgd: { x: 0, y: 0, smX: 0, smY: 0, raw: [], smooth: [] },
      adam: { x: 0, y: 0, mx: 0, my: 0, vx: 0.25, vy: 0.25, smX: 0, smY: 0, raw: [], smooth: [] },
      rng: makeRng(4242),
      profile: null,
      viewA: { w: 400, h: 340, cx: 200, cy: 170, scale: 88 },
      viewB: { w: 360, h: 340 },
      hoverA: null,
      rafId: null
    };

    function updateDynamicLabels() {
      phiVal.textContent = state.phiDeg + '°';
      lamVal.textContent = state.lam.toFixed(2);
      if (Math.abs(state.lam) < 0.005) {
        adamLegName.textContent = 'AdamE (λ=0)';
        regLegName.textContent = 'tr(H)';
        mAdamK.textContent = 'AdamE tr(H)';
      } else if (Math.abs(state.lam - 0.5) < 0.005) {
        adamLegName.textContent = 'Adam (λ=0.5)';
        regLegName.innerHTML = 'Σ√H<sub>ii</sub>';
        mAdamK.innerHTML = 'Adam Σ√H<sub>ii</sub>';
      } else {
        adamLegName.textContent = 'AdamE (' + state.lam.toFixed(2) + ')';
        regLegName.innerHTML = 'Σ H<sub>ii</sub><sup>' + (1 - state.lam).toFixed(2) + '</sup>';
        mAdamK.innerHTML = 'AdamE R<sub>λ</sub>';
      }

      for (const p of pillBtns) {
        const v = parseFloat(p.getAttribute('data-lam'));
        p.classList.toggle('is-active', Math.abs(v - state.lam) < 0.006);
      }
    }

    function updatePlayButton() {
      if (state.playing) {
        playIcon.textContent = '❚❚';
        playLabel.textContent = 'Pause';
      } else {
        playIcon.textContent = '▶';
        playLabel.textContent = state.step >= MAX_STEPS ? 'Replay' : 'Play';
      }
    }

    function initStartPoint() {
      const cPhi = Math.cos(state.phiRad);
      const sPhi = Math.sin(state.phiRad);
      if (state.customStart) {
        state.startPt = { x: state.customStart.x, y: state.customStart.y };
      } else {
        const pt = ellipsePoint((DEFAULT_PSI0_DEG * Math.PI) / 180, cPhi, sPhi, DEFAULT_R0);
        state.startPt = { x: pt.x, y: pt.y };
      }
    }

    function resetSimulation(precomputeIfReduced) {
      state.phiRad = (state.phiDeg * Math.PI) / 180;
      state.profile = computeProfileAndMinima(state.phiRad, state.lam);
      initStartPoint();
      state.step = 0;
      state.rng = makeRng(4242);

      const x0 = state.startPt.x;
      const y0 = state.startPt.y;
      state.sgd = {
        x: x0,
        y: y0,
        smX: x0,
        smY: y0,
        raw: [{ x: x0, y: y0 }],
        smooth: [{ x: x0, y: y0 }]
      };
      state.adam = {
        x: x0,
        y: y0,
        mx: 0,
        my: 0,
        vx: 0.25,
        vy: 0.25,
        smX: x0,
        smY: y0,
        raw: [{ x: x0, y: y0 }],
        smooth: [{ x: x0, y: y0 }]
      };

      if (precomputeIfReduced && reducedMotion) {
        advanceSteps(REDUCED_PRECOMPUTE_STEPS);
      }

      updateDynamicLabels();
      updateTelemetry();
      renderAll();
    }

    function clampStep(dx, dy, maxStep) {
      const n = Math.hypot(dx, dy);
      if (n > maxStep) {
        const f = maxStep / n;
        return [dx * f, dy * f];
      }
      return [dx, dy];
    }

    function advanceSteps(count) {
      const cPhi = Math.cos(state.phiRad);
      const sPhi = Math.sin(state.phiRad);
      const lam = state.lam;
      const etaSgd = 0.045;
      const etaAdam = 0.022 * Math.pow(0.32, lam - 0.5);
      const b1 = 0.5;
      const b2 = 0.996;
      const eps = 0.0025;

      const sgd = state.sgd;
      const adam = state.adam;
      const rng = state.rng;

      for (let i = 0; i < count; i++) {
        if (state.step >= MAX_STEPS) break;
        state.step++;
        const delta = rng() < 0.5 ? -DELTA_MAG : DELTA_MAG;

        // 1. SGD update on tilde L_k = 0.5 (g(x,y) - delta_k)^2
        const sg = gradG(sgd.x, sgd.y, cPhi, sPhi);
        const sf = sg.g - delta;
        const [sdx, sdy] = clampStep(-etaSgd * sf * sg.gx, -etaSgd * sf * sg.gy, 0.20);
        sgd.x += sdx;
        sgd.y += sdy;

        // 2. AdamE-lambda update on the exact same noisy loss
        const ag = gradG(adam.x, adam.y, cPhi, sPhi);
        const af = ag.g - delta;
        const gx = af * ag.gx;
        const gy = af * ag.gy;
        adam.mx = b1 * adam.mx + (1 - b1) * gx;
        adam.my = b1 * adam.my + (1 - b1) * gy;
        adam.vx = b2 * adam.vx + (1 - b2) * gx * gx;
        adam.vy = b2 * adam.vy + (1 - b2) * gy * gy;
        const preX = 1 / (Math.pow(adam.vx, lam) + eps);
        const preY = 1 / (Math.pow(adam.vy, lam) + eps);
        const [adx, ady] = clampStep(-etaAdam * adam.mx * preX, -etaAdam * adam.my * preY, 0.20);
        adam.x += adx;
        adam.y += ady;

        // Running smoothed position for crisp Slow-SDE backbone curve
        const smAlpha = state.step < 60 ? 0.35 : 0.07;
        sgd.smX += smAlpha * (sgd.x - sgd.smX);
        sgd.smY += smAlpha * (sgd.y - sgd.smY);
        adam.smX += smAlpha * (adam.x - adam.smX);
        adam.smY += smAlpha * (adam.y - adam.smY);

        // Record sparse trajectory history without unbounded growth
        const recordRaw = state.step < 120 ? state.step % 2 === 0 : state.step % 6 === 0;
        if (recordRaw) {
          sgd.raw.push({ x: sgd.x, y: sgd.y });
          adam.raw.push({ x: adam.x, y: adam.y });
          if (sgd.raw.length > 520) sgd.raw.shift();
          if (adam.raw.length > 520) adam.raw.shift();
        }
        const recordSmooth =
          state.step < 80
            ? state.step % 2 === 0
            : state.step < 1200
            ? state.step % 8 === 0
            : state.step % 22 === 0;
        if (recordSmooth) {
          sgd.smooth.push({ x: sgd.smX, y: sgd.smY });
          adam.smooth.push({ x: adam.smX, y: adam.smY });
          if (sgd.smooth.length > 420) {
            // Keep first 35 plunge points + recent tail so initial plunge stays visible
            sgd.smooth.splice(35, 1);
            adam.smooth.splice(35, 1);
          }
        }
      }
    }

    function updateTelemetry() {
      const cPhi = Math.cos(state.phiRad);
      const sPhi = Math.sin(state.phiRad);
      const psiS = pointToPsi(state.sgd.smX, state.sgd.smY, cPhi, sPhi);
      const psiA = pointToPsi(state.adam.smX, state.adam.smY, cPhi, sPhi);
      const sepDeg = (angularDiffModPi(psiS, psiA) * 180) / Math.PI;
      const thDeg = (state.profile.theoSepRad * 180) / Math.PI;

      const trH = regSGD(psiS, cPhi, sPhi);
      const rLam = regAdamE(psiA, cPhi, sPhi, state.lam);

      mStep.textContent = state.step.toLocaleString();
      mSep.firstChild.nodeValue = sepDeg.toFixed(1) + '°';
      mSepTh.textContent = '(★ ' + thDeg.toFixed(1) + '°)';
      mSgd.textContent = trH.toFixed(3);
      mAdam.textContent = rLam.toFixed(3);
    }

    // Coordinate transforms for Panel A
    function worldToScreenA(x, y) {
      const v = state.viewA;
      return {
        x: v.cx + x * v.scale,
        y: v.cy - y * v.scale
      };
    }

    function screenToWorldA(px, py) {
      const v = state.viewA;
      return {
        x: (px - v.cx) / v.scale,
        y: (v.cy - py) / v.scale
      };
    }

    function renderPanelA() {
      const ctx = ctxA;
      const v = state.viewA;
      const w = v.w;
      const h = v.h;
      const cPhi = Math.cos(state.phiRad);
      const sPhi = Math.sin(state.phiRad);

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, w, h);

      // 1. Concentric analytical iso-loss contours of L(x,y) = 0.5 g(x,y)^2
      ctx.save();
      ctx.translate(v.cx, v.cy);
      ctx.rotate(-state.phiRad);

      const outerLevels = [2.6, 1.8, 1.15, 0.62, 0.26];
      const outerFills = [
        'rgba(244, 246, 250, 0.42)',
        'rgba(246, 247, 250, 0.50)',
        'rgba(248, 249, 251, 0.58)',
        'rgba(250, 248, 245, 0.65)',
        'rgba(253, 244, 248, 0.45)'
      ];
      for (let i = 0; i < outerLevels.length; i++) {
        const m = Math.sqrt(1 + outerLevels[i]);
        ctx.beginPath();
        ctx.ellipse(0, 0, A * m * v.scale, B * m * v.scale, 0, 0, Math.PI * 2);
        ctx.fillStyle = outerFills[i];
        ctx.fill();
        ctx.strokeStyle = 'rgba(205, 211, 220, 0.65)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // Inner depression back to pure white near Gamma then soft slate inside
      ctx.beginPath();
      ctx.ellipse(0, 0, A * v.scale, B * v.scale, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      const innerLevels = [-0.24, -0.52, -0.78];
      for (let i = 0; i < innerLevels.length; i++) {
        const m = Math.sqrt(1 + innerLevels[i]);
        ctx.beginPath();
        ctx.ellipse(0, 0, A * m * v.scale, B * m * v.scale, 0, 0, Math.PI * 2);
        ctx.fillStyle = i === 0 ? 'rgba(250, 248, 245, 0.45)' : 'rgba(244, 246, 250, 0.45)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(205, 211, 220, 0.55)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }

      // Faint major-axis reference line (shows tilt angle phi)
      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.moveTo(-A * 1.18 * v.scale, 0);
      ctx.lineTo(A * 1.18 * v.scale, 0);
      ctx.strokeStyle = 'rgba(20, 108, 167, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);

      // Minimizer ellipse Gamma with soft pink halo
      ctx.beginPath();
      ctx.ellipse(0, 0, A * v.scale, B * v.scale, 0, 0, Math.PI * 2);
      ctx.strokeStyle = C.pinkHalo;
      ctx.lineWidth = 7.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, A * v.scale, B * v.scale, 0, 0, Math.PI * 2);
      ctx.strokeStyle = C.pink;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();

      // 2. Crisp Cartesian coordinate axes
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 156, 168, 0.50)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(16, v.cy);
      ctx.lineTo(w - 14, v.cy);
      ctx.moveTo(v.cx, h - 14);
      ctx.lineTo(v.cx, 16);
      ctx.stroke();

      // Axis arrow tips & labels
      ctx.fillStyle = C.muted;
      ctx.font = 'italic 12px "Source Serif 4", Georgia, serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('x', w - 14, v.cy - 5);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('y', v.cx + 6, 14);

      // Subtle tilt angle arc near origin if phi > 3 deg
      if (state.phiDeg >= 4 && state.phiDeg <= 86) {
        const arcR = 26;
        ctx.beginPath();
        ctx.arc(v.cx, v.cy, arcR, 0, -state.phiRad, true);
        ctx.strokeStyle = 'rgba(20, 108, 167, 0.45)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        const midA = -state.phiRad * 0.5;
        ctx.fillStyle = C.blueDark;
        ctx.font = '500 10.5px "Inter", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('φ', v.cx + Math.cos(midA) * (arcR + 7), v.cy + Math.sin(midA) * (arcR + 7));
      }
      ctx.restore();

      // Gamma manifold label on bottom-left arc
      const gLabW = ellipsePoint((225 * Math.PI) / 180, cPhi, sPhi, 1.16);
      const gLabS = worldToScreenA(gLabW.x, gLabW.y);
      ctx.save();
      ctx.font = '600 13px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = C.pinkDark;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Γ', gLabS.x, gLabS.y);
      ctx.restore();

      // 3. Coordinate-axis tangent hairlines at AdamE global minima (illustrating gx=0 or gy=0!)
      const prof = state.profile;
      if (state.lam >= 0.42 && state.phiDeg > 3 && state.phiDeg < 87) {
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(46, 158, 139, 0.34)';
        ctx.lineWidth = 1;
        for (const pMin of prof.adamMinPsis) {
          const isGx0 = angularDiffModPi(pMin, prof.psiGx0) < 0.08;
          const isGy0 = angularDiffModPi(pMin, prof.psiGy0) < 0.08;
          for (const offset of [0, Math.PI]) {
            const ptW = ellipsePoint(pMin + offset, cPhi, sPhi, 1);
            const ptS = worldToScreenA(ptW.x, ptW.y);
            ctx.beginPath();
            if (isGx0) {
              ctx.moveTo(ptS.x - 24, ptS.y);
              ctx.lineTo(ptS.x + 24, ptS.y);
            } else if (isGy0) {
              ctx.moveTo(ptS.x, ptS.y - 24);
              ctx.lineTo(ptS.x, ptS.y + 24);
            }
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 4. Theoretical minima markers (hollow stars/rings at psi* and psi* + pi)
      ctx.save();
      // SGD theoretical minima at psi = 0 and psi = pi
      for (const pSgd of [0, Math.PI]) {
        const ptW = ellipsePoint(pSgd, cPhi, sPhi, 1);
        const ptS = worldToScreenA(ptW.x, ptW.y);
        ctx.beginPath();
        ctx.arc(ptS.x, ptS.y, 9.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(20, 108, 167, 0.32)';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        drawStar(ctx, ptS.x, ptS.y, 7.2, 3.2, 5);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = C.blue;
        ctx.lineWidth = 1.7;
        ctx.stroke();
      }

      // AdamE-lambda theoretical minima
      for (const pMin of prof.adamMinPsis) {
        for (const offset of [0, Math.PI]) {
          const ptW = ellipsePoint(pMin + offset, cPhi, sPhi, 1);
          const ptS = worldToScreenA(ptW.x, ptW.y);
          ctx.beginPath();
          ctx.arc(ptS.x, ptS.y, 9.5, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(46, 158, 139, 0.34)';
          ctx.lineWidth = 1.25;
          ctx.stroke();

          drawStar(ctx, ptS.x, ptS.y, 7.2, 3.2, 5);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.strokeStyle = C.teal;
          ctx.lineWidth = 1.7;
          ctx.stroke();
        }
      }
      ctx.restore();

      // 5. Raw stochastic jitter ribbons (subtle authentic Katzenberger excursions)
      function drawTrail(pts, color, lw, alpha) {
        if (pts.length < 2) return;
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const p = worldToScreenA(pts[i].x, pts[i].y);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      drawTrail(state.sgd.raw, C.blue, 1.0, 0.22);
      drawTrail(state.adam.raw, C.teal, 1.0, 0.24);

      // 6. Crisp smoothed trajectory curves
      drawTrail(state.sgd.smooth, C.blue, 2.2, 0.92);
      drawTrail(state.adam.smooth, C.teal, 2.2, 0.94);

      // 7. Start marker theta_0
      const stS = worldToScreenA(state.startPt.x, state.startPt.y);
      ctx.save();
      ctx.beginPath();
      ctx.arc(stS.x, stS.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = '600 11px "Inter", sans-serif';
      ctx.fillStyle = C.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('θ₀', stS.x + 7, stS.y - 4);
      ctx.restore();

      // 8. Live current optimizer positions
      function drawLiveDot(x, y, fill, halo, label, dx, dy) {
        const p = worldToScreenA(x, y);
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = halo;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        if (label) {
          ctx.font = '600 10.5px "Inter", sans-serif';
          ctx.fillStyle = fill;
          ctx.textAlign = dx >= 0 ? 'left' : 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, p.x + dx, p.y + dy);
        }
        ctx.restore();
      }

      const pS = worldToScreenA(state.sgd.x, state.sgd.y);
      const pA = worldToScreenA(state.adam.x, state.adam.y);
      const dotsClose = Math.hypot(pS.x - pA.x, pS.y - pA.y) < 28;
      drawLiveDot(state.sgd.x, state.sgd.y, C.blue, 'rgba(20,108,167,0.18)', 'SGD', 9, dotsClose ? 11 : 0);
      drawLiveDot(
        state.adam.x,
        state.adam.y,
        C.teal,
        'rgba(46,158,139,0.20)',
        Math.abs(state.lam - 0.5) < 0.005 ? 'Adam' : 'AdamE',
        9,
        dotsClose ? -11 : 0
      );

      // Subtle click hover crosshair
      if (state.hoverA) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(state.hoverA.x, state.hoverA.y, 5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(17, 21, 28, 0.30)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        ctx.stroke();
        ctx.restore();
      }
    }

    function renderPanelB() {
      const ctx = ctxB;
      const v = state.viewB;
      const w = v.w;
      const h = v.h;
      const prof = state.profile;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, w, h);

      const padL = 44;
      const padR = 20;
      const padT = 26;
      const padB = 46;
      const pw = Math.max(40, w - padL - padR);
      const ph = Math.max(40, h - padT - padB);

      const xOfPsi = (psi) => padL + (modPi(psi) / Math.PI) * pw;
      const yOfNorm = (u) => padT + ph - u * ph;

      const sgdSpan = Math.max(1e-9, prof.sgdMax - prof.sgdMin);
      const adamSpan = Math.max(1e-9, prof.adamMax - prof.adamMin);

      // 1. Subtle horizontal gridlines
      ctx.save();
      ctx.font = '500 10.5px "JetBrains Mono", monospace';
      ctx.fillStyle = C.faint;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (const gy of [0, 0.5, 1]) {
        const py = yOfNorm(gy);
        ctx.beginPath();
        ctx.moveTo(padL, py);
        ctx.lineTo(padL + pw, py);
        ctx.strokeStyle = gy === 0 ? C.rule2 : 'rgba(228, 231, 236, 0.85)';
        ctx.lineWidth = gy === 0 ? 1.1 : 0.9;
        ctx.stroke();
        ctx.fillText(gy.toFixed(1), padL - 7, py);
      }

      // Vertical ticks at 0, pi/4, pi/2, 3pi/4, pi
      const xTicks = [
        { p: 0, lab: '0' },
        { p: Math.PI * 0.25, lab: 'π/4' },
        { p: Math.PI * 0.5, lab: 'π/2' },
        { p: Math.PI * 0.75, lab: '3π/4' },
        { p: Math.PI, lab: 'π' }
      ];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const tk of xTicks) {
        const px = padL + (tk.p / Math.PI) * pw;
        ctx.beginPath();
        ctx.moveTo(px, padT);
        ctx.lineTo(px, padT + ph + 4);
        ctx.strokeStyle = 'rgba(228, 231, 236, 0.75)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.fillStyle = C.muted;
        ctx.font = '500 11px "Inter", sans-serif';
        ctx.fillText(tk.lab, px, padT + ph + 7);
      }

      // Axis captions
      ctx.fillStyle = C.muted;
      ctx.font = '500 11px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Manifold angle ψ along Γ (mod π)', padL + pw * 0.5, h - 6);

      ctx.save();
      ctx.translate(13, padT + ph * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '500 10.5px "Inter", sans-serif';
      ctx.fillStyle = C.muted;
      ctx.fillText('Normalized sharpness', 0, 0);
      ctx.restore();
      ctx.restore();

      // Left axis spine
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(padL, padT - 4);
      ctx.lineTo(padL, padT + ph);
      ctx.lineTo(padL + pw, padT + ph);
      ctx.strokeStyle = C.rule2;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();

      // 2. Plot SGD normalized tr(H(psi)) — dashed blue
      const N = prof.psis.length - 1;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const px = padL + (i / N) * pw;
        const py = yOfNorm((prof.sgdVals[i] - prof.sgdMin) / sgdSpan);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = C.blue;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();

      // 3. Plot AdamE-lambda normalized R_lambda(psi) — dashed teal (crisp cusps!)
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const px = padL + (i / N) * pw;
        const py = yOfNorm((prof.adamVals[i] - prof.adamMin) / adamSpan);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = C.teal;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 3]);
      ctx.stroke();
      ctx.restore();

      // 4. Theoretical valley stars on Panel B
      ctx.save();
      // SGD valleys at 0 and pi
      for (const pEnd of [0, Math.PI]) {
        const px = padL + (pEnd / Math.PI) * pw;
        const py = yOfNorm(0);
        drawStar(ctx, px, py, 6.2, 2.8, 5);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = C.blue;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      // AdamE valleys
      for (const pMin of prof.adamMinPsis) {
        const px = xOfPsi(pMin);
        const py = yOfNorm(0);
        drawStar(ctx, px, py, 6.4, 2.9, 5);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = C.teal;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // If minimum is right at 0, mirror at pi too
        if (pMin < 0.015 || Math.PI - pMin < 0.015) {
          const px2 = pMin < 0.015 ? padL + pw : padL;
          drawStar(ctx, px2, py, 6.4, 2.9, 5);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.strokeStyle = C.teal;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }
      ctx.restore();

      // 5. Live moving dots for current SGD and AdamE manifold angles
      const cPhi = Math.cos(state.phiRad);
      const sPhi = Math.sin(state.phiRad);
      const psiS = modPi(pointToPsi(state.sgd.smX, state.sgd.smY, cPhi, sPhi));
      const psiA = modPi(pointToPsi(state.adam.smX, state.adam.smY, cPhi, sPhi));

      const normS = Math.max(0, Math.min(1, (regSGD(psiS, cPhi, sPhi) - prof.sgdMin) / sgdSpan));
      const normA = Math.max(
        0,
        Math.min(1, (regAdamE(psiA, cPhi, sPhi, state.lam) - prof.adamMin) / adamSpan)
      );

      const xS = xOfPsi(psiS);
      const yS = yOfNorm(normS);
      const xA = xOfPsi(psiA);
      const yA = yOfNorm(normA);

      // Vertical drop lines from dots to axis
      ctx.save();
      ctx.setLineDash([2.5, 2.5]);
      ctx.lineWidth = 1.15;
      ctx.strokeStyle = 'rgba(20, 108, 167, 0.45)';
      ctx.beginPath();
      ctx.moveTo(xS, yS);
      ctx.lineTo(xS, padT + ph);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(46, 158, 139, 0.50)';
      ctx.beginPath();
      ctx.moveTo(xA, yA);
      ctx.lineTo(xA, padT + ph);
      ctx.stroke();
      ctx.restore();

      // Separation highlight bar along baseline when cleanly separated (non-wrapped)
      const rawDistPx = Math.abs(xA - xS);
      const sepDeg = (angularDiffModPi(psiS, psiA) * 180) / Math.PI;
      if (sepDeg > 2.5) {
        ctx.save();
        ctx.strokeStyle = C.pink;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        if (rawDistPx <= pw * 0.5) {
          ctx.beginPath();
          ctx.moveTo(xS, padT + ph);
          ctx.lineTo(xA, padT + ph);
          ctx.stroke();
          // Small Δψ tag above the bracket
          const midX = 0.5 * (xS + xA);
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.fillStyle = C.pinkDark;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText('Δψ ' + sepDeg.toFixed(0) + '°', midX, padT + ph - 5);
        } else {
          // Wrapped across 0 ≡ pi boundary
          const loX = Math.min(xS, xA);
          const hiX = Math.max(xS, xA);
          ctx.beginPath();
          ctx.moveTo(padL, padT + ph);
          ctx.lineTo(loX, padT + ph);
          ctx.moveTo(hiX, padT + ph);
          ctx.lineTo(padL + pw, padT + ph);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw live beads
      function drawBead(px, py, color, halo, tag, alignUp) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fillStyle = halo;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Compact floating tag
        ctx.font = '600 10px "Inter", sans-serif';
        const tw = ctx.measureText(tag).width + 10;
        const th = 16;
        let bx = px - tw * 0.5;
        bx = Math.max(padL + 2, Math.min(padL + pw - tw - 2, bx));
        let by = alignUp ? py - 24 : py + 10;
        if (by < 4) by = py + 10;
        if (by + th > padT + ph - 2) by = py - 24;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx, by, tw, th, 4) : ctx.rect(bx, by, tw, th);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, bx + tw * 0.5, by + th * 0.5 + 0.5);
        ctx.restore();
      }

      const overlap = Math.abs(xS - xA) < 42 && Math.abs(yS - yA) < 28;
      drawBead(xS, yS, C.blue, 'rgba(20,108,167,0.18)', 'SGD', true);
      drawBead(
        xA,
        yA,
        C.teal,
        'rgba(46,158,139,0.20)',
        Math.abs(state.lam - 0.5) < 0.005 ? 'Adam' : 'AdamE',
        !overlap
      );
    }

    function renderAll() {
      renderPanelA();
      renderPanelB();
    }

    // DPR-aware ResizeObserver
    function resizeCanvases() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const rA = wrapA.getBoundingClientRect();
      const rB = wrapB.getBoundingClientRect();
      const wA = Math.max(200, Math.round(rA.width));
      const hA = Math.max(200, Math.round(rA.height));
      const wB = Math.max(200, Math.round(rB.width));
      const hB = Math.max(200, Math.round(rB.height));

      canvasA.width = Math.round(wA * dpr);
      canvasA.height = Math.round(hA * dpr);
      ctxA.setTransform(dpr, 0, 0, dpr, 0, 0);

      canvasB.width = Math.round(wB * dpr);
      canvasB.height = Math.round(hB * dpr);
      ctxB.setTransform(dpr, 0, 0, dpr, 0, 0);

      const minDim = Math.min(wA, hA);
      state.viewA = {
        w: wA,
        h: hA,
        cx: wA * 0.5,
        cy: hA * 0.5,
        scale: minDim / 4.75
      };
      state.viewB = { w: wB, h: hB };
      renderAll();
    }

    // RAF loop (automatically paused offscreen via IntersectionObserver)
    function tick() {
      state.rafId = null;
      if (!state.playing || !state.visible) return;
      if (state.step >= MAX_STEPS) {
        state.playing = false;
        updatePlayButton();
        renderAll();
        return;
      }
      // Show initial fast plunge vividly, then glide smoothly along Gamma
      const batch = state.step < 48 ? 2 : state.step < 260 ? 6 : 16;
      advanceSteps(batch);
      updateTelemetry();
      renderAll();
      state.rafId = window.requestAnimationFrame(tick);
    }

    function ensureLoop() {
      if (state.playing && state.visible && state.rafId === null) {
        state.rafId = window.requestAnimationFrame(tick);
      }
    }

    function stopLoop() {
      if (state.rafId !== null) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
    }

    // Event wiring
    playBtn.addEventListener('click', function () {
      if (!state.playing && state.step >= MAX_STEPS) {
        resetSimulation(false);
      }
      state.playing = !state.playing;
      state.userPaused = !state.playing;
      updatePlayButton();
      if (state.playing) ensureLoop();
      else stopLoop();
    });

    resetBtn.addEventListener('click', function () {
      state.customStart = null;
      resetSimulation(true);
      if (!reducedMotion) {
        state.playing = true;
        state.userPaused = false;
        updatePlayButton();
        ensureLoop();
      }
    });

    phiSlider.addEventListener('input', function () {
      state.phiDeg = parseInt(phiSlider.value, 10);
      state.customStart = null;
      resetSimulation(true);
      if (!state.userPaused && !reducedMotion) {
        state.playing = true;
        updatePlayButton();
        ensureLoop();
      }
    });

    lamSlider.addEventListener('input', function () {
      state.lam = parseFloat(lamSlider.value);
      resetSimulation(true);
      if (!state.userPaused && !reducedMotion) {
        state.playing = true;
        updatePlayButton();
        ensureLoop();
      }
    });

    for (const pill of pillBtns) {
      pill.addEventListener('click', function () {
        const v = parseFloat(pill.getAttribute('data-lam'));
        state.lam = v;
        lamSlider.value = String(v);
        resetSimulation(true);
        if (!state.userPaused && !reducedMotion) {
          state.playing = true;
          updatePlayButton();
          ensureLoop();
        }
      });
    }

    // Click on Panel A to drop a custom start point theta_0
    canvasA.addEventListener('click', function (ev) {
      const rect = canvasA.getBoundingClientRect();
      const px = ev.clientX - rect.left;
      const py = ev.clientY - rect.top;
      const pt = screenToWorldA(px, py);
      // Avoid the unstable origin saddle inside the ellipse
      const cPhi = Math.cos(state.phiRad);
      const sPhi = Math.sin(state.phiRad);
      const u = pt.x * cPhi + pt.y * sPhi;
      const w = -pt.x * sPhi + pt.y * cPhi;
      const rSq = (u * u) / (A * A) + (w * w) / (B * B);
      if (rSq < 0.22) {
        const scale = Math.sqrt(0.30 / Math.max(1e-4, rSq));
        pt.x *= scale;
        pt.y *= scale;
      }
      state.customStart = { x: pt.x, y: pt.y };
      resetSimulation(true);
      if (!reducedMotion) {
        state.playing = true;
        state.userPaused = false;
        updatePlayButton();
        ensureLoop();
      }
    });

    canvasA.addEventListener('mousemove', function (ev) {
      const rect = canvasA.getBoundingClientRect();
      state.hoverA = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
      if (!state.playing) renderPanelA();
    });

    canvasA.addEventListener('mouseleave', function () {
      state.hoverA = null;
      if (!state.playing) renderPanelA();
    });

    // Boot state BEFORE registering observers so early IO/RO callbacks never see uninitialized profile
    updatePlayButton();
    resetSimulation(true);
    resizeCanvases();

    // ResizeObserver & IntersectionObserver
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(resizeCanvases);
      ro.observe(root);
    } else {
      window.addEventListener('resize', resizeCanvases);
    }

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        function (entries) {
          for (const e of entries) {
            state.visible = e.isIntersecting;
            if (state.visible && state.playing) ensureLoop();
            else if (!state.visible) stopLoop();
          }
        },
        { threshold: 0.05 }
      );
      io.observe(root);
    }

    ensureLoop();
  }

  function init() {
    const el = document.getElementById(MOUNT_ID);
    if (!el) return;
    mountWidget(el);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
