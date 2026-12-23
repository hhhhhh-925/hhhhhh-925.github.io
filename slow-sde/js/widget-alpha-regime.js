/**
 * Widget #4: Adam α-Scheme 3-Clock Phase Diagram & Live EMA Filter
 * Mounts into #widget-alpha-regime
 * Paper 2 (Zhang, Wen, Li, Lyu, 2026, arXiv:2612.00236, Figs. 1–3 & physical_picture_merged.tex)
 */
(function () {
  'use strict';

  const MOUNT_ID = 'widget-alpha-regime';
  const STYLE_ID = 'war-scoped-styles';

  const ETA = 1e-3; // Concrete reference step size η = 1e-3 (PyTorch default)
  const DEFAULT_ALPHA = 1.50;
  const N_SAMPLES = 320;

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
    pinkWash: '#FDF2F7',
    pinkHalo: '#F8D7E5',
    blue: '#146CA7',
    blueDark: '#0E507D',
    blueWash: '#EEF5FB',
    blueTint: '#B9D8EE',
    coral: '#D6654B',
    coralDark: '#B34B33',
    coralWash: '#FDF3F0',
    violet: '#6C58A6',
    violetDark: '#54418C',
    violetWash: '#F4F1FA',
    teal: '#2E9E8B',
    tealDark: '#1E7566',
    tealWash: '#EDF8F5',
    amber: '#C97A2B',
    amberWash: '#FDF7EE'
  };

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .war-root {
        font-family: var(--font-sans, "Inter", -apple-system, BlinkMacSystemFont, sans-serif);
        color: var(--text, #2B313B);
        background: var(--bg, #FFFFFF);
        border: 1px solid var(--rule, #E4E7EC);
        border-radius: 10px;
        overflow: hidden;
        box-shadow: 0 1px 3px rgba(17, 21, 28, 0.04);
      }
      .war-root sub,
      .war-root sup {
        font-size: 0.72em;
        line-height: 0;
        position: relative;
        vertical-align: baseline;
      }
      .war-root sup { top: -0.4em; }
      .war-root sub { bottom: -0.22em; }
      .war-hero {
        padding: 14px 16px 13px;
        background: var(--panel, #F6F7F9);
        border-bottom: 1px solid var(--rule, #E4E7EC);
        display: flex;
        flex-direction: column;
        gap: 11px;
      }
      .war-hero-top {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 6px 16px;
      }
      .war-alpha-readout {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 6px 12px;
      }
      .war-alpha-big {
        font-family: var(--font-mono, "JetBrains Mono", ui-monospace, monospace);
        font-size: 18px;
        font-weight: 700;
        color: var(--ink, #11151C);
        letter-spacing: -0.02em;
      }
      .war-alpha-eq {
        font-family: var(--font-mono, "JetBrains Mono", ui-monospace, monospace);
        font-size: 12px;
        color: var(--muted, #5C6470);
      }
      .war-alpha-eq strong {
        color: var(--teal-dark, #1E7566);
        font-weight: 600;
      }
      .war-slider-row {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .war-endcap {
        font-family: var(--font-mono, "JetBrains Mono", ui-monospace, monospace);
        font-size: 11.5px;
        font-weight: 600;
        color: var(--muted, #5C6470);
        white-space: nowrap;
      }
      .war-range {
        -webkit-appearance: none;
        appearance: none;
        flex: 1 1 auto;
        height: 6px;
        border-radius: 999px;
        background: linear-gradient(90deg, #146CA7 0%, #2E9E8B 50%, #D85E90 100%);
        outline: none;
        cursor: pointer;
      }
      .war-range::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 19px;
        height: 19px;
        border-radius: 50%;
        background: #FFFFFF;
        border: 3px solid var(--teal-dark, #1E7566);
        box-shadow: 0 1px 4px rgba(17, 21, 28, 0.25);
        cursor: pointer;
        transition: transform 120ms ease, border-color 150ms ease;
      }
      .war-range::-webkit-slider-thumb:hover { transform: scale(1.1); }
      .war-range::-moz-range-thumb {
        width: 19px;
        height: 19px;
        border-radius: 50%;
        background: #FFFFFF;
        border: 3px solid var(--teal-dark, #1E7566);
        box-shadow: 0 1px 4px rgba(17, 21, 28, 0.25);
        cursor: pointer;
      }
      .war-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
      }
      .war-pill {
        appearance: none;
        border: 1px solid var(--rule-2, #CDD3DC);
        background: var(--bg, #FFFFFF);
        color: var(--text, #2B313B);
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 500;
        padding: 5px 10px;
        border-radius: 999px;
        cursor: pointer;
        transition: all 140ms ease;
      }
      .war-pill:hover {
        border-color: var(--ink, #11151C);
      }
      .war-pill:focus-visible {
        outline: 2px solid var(--blue, #146CA7);
        outline-offset: 2px;
      }
      .war-pill[data-snap="1"].is-active {
        background: var(--blue-wash, #EEF5FB);
        border-color: var(--blue, #146CA7);
        color: var(--blue-dark, #0E507D);
        font-weight: 600;
      }
      .war-pill[data-snap="1.5"].is-active {
        background: var(--teal-wash, #EDF8F5);
        border-color: var(--teal, #2E9E8B);
        color: var(--teal-dark, #1E7566);
        font-weight: 600;
      }
      .war-pill[data-snap="2"].is-active {
        background: var(--pink-wash, #FDF2F7);
        border-color: var(--pink, #D85E90);
        color: var(--pink-dark, #B54172);
        font-weight: 600;
      }

      /* Area 1: 3-Clock Ruler */
      .war-section {
        border-bottom: 1px solid var(--rule, #E4E7EC);
        background: var(--bg, #FFFFFF);
      }
      .war-sec-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 12px;
        padding: 10px 16px 4px;
      }
      .war-sec-title {
        font-size: 11.5px;
        font-weight: 600;
        letter-spacing: 0.02em;
        text-transform: uppercase;
        color: var(--muted, #5C6470);
      }
      .war-status-chip {
        font-size: 11.5px;
        font-weight: 600;
        padding: 3px 10px;
        border-radius: 999px;
        border: 1px solid transparent;
        line-height: 1.35;
      }
      .war-status-chip.is-alpha1 {
        background: var(--blue-wash, #EEF5FB);
        border-color: var(--blue-tint, #B9D8EE);
        color: var(--blue-dark, #0E507D);
      }
      .war-status-chip.is-mid {
        background: var(--teal-wash, #EDF8F5);
        border-color: rgba(46, 158, 139, 0.35);
        color: var(--teal-dark, #1E7566);
      }
      .war-status-chip.is-alpha2 {
        background: var(--pink-wash, #FDF2F7);
        border-color: var(--pink-halo, #F8D7E5);
        color: var(--pink-dark, #B54172);
      }
      .war-ruler-wrap {
        width: 100%;
        height: 124px;
        position: relative;
      }
      .war-ruler-wrap canvas {
        display: block;
        width: 100%;
        height: 100%;
      }

      /* Area 2: v-Space EMA Canvas */
      .war-vlegend {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 14px;
        font-size: 11px;
        color: var(--muted, #5C6470);
      }
      .war-vleg-item {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        white-space: nowrap;
      }
      .war-line-sw {
        width: 16px;
        height: 2.5px;
        border-radius: 2px;
        display: inline-block;
      }
      .war-line-sw.dashed {
        background: none !important;
        border-top: 2px dashed currentColor;
        height: 0;
      }
      .war-ema-wrap {
        width: 100%;
        height: 244px;
        position: relative;
      }
      .war-ema-wrap canvas {
        display: block;
        width: 100%;
        height: 100%;
      }

      /* Area 3: Bottom 2-Col Phase Transition Strip */
      .war-bottom {
        display: grid;
        grid-template-columns: 1.06fr 1fr;
        background: var(--bg, #FFFFFF);
      }
      .war-card {
        padding: 13px 16px 14px;
        display: flex;
        flex-direction: column;
        gap: 9px;
        min-width: 0;
      }
      .war-card + .war-card {
        border-left: 1px solid var(--rule, #E4E7EC);
        background: var(--panel-warm, #FAF8F5);
      }
      .war-card-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }
      .war-card-title {
        font-size: 12px;
        font-weight: 600;
        color: var(--ink, #11151C);
      }
      .war-kv-list {
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .war-kv {
        display: grid;
        grid-template-columns: 104px 1fr;
        gap: 8px;
        font-size: 12px;
        line-height: 1.44;
        align-items: baseline;
      }
      .war-kv-k {
        font-size: 11px;
        font-weight: 600;
        color: var(--muted, #5C6470);
        text-transform: uppercase;
        letter-spacing: 0.03em;
      }
      .war-kv-v {
        color: var(--ink, #11151C);
      }
      .war-fp-box {
        margin-top: 2px;
        padding: 8px 11px;
        border-radius: 6px;
        border-left: 3px solid var(--teal, #2E9E8B);
        background: var(--teal-wash, #EDF8F5);
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .war-fp-box.is-alpha1 {
        border-left-color: var(--blue, #146CA7);
        background: var(--blue-wash, #EEF5FB);
      }
      .war-fp-box.is-alpha2 {
        border-left-color: var(--pink, #D85E90);
        background: var(--pink-wash, #FDF2F7);
      }
      .war-fp-label {
        font-size: 10.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: var(--muted, #5C6470);
      }
      .war-fp-eq {
        font-family: var(--font-mono, "JetBrains Mono", ui-monospace, monospace);
        font-size: 13px;
        font-weight: 700;
        color: var(--ink, #11151C);
      }
      .war-fp-note {
        font-size: 11.5px;
        color: var(--text, #2B313B);
        line-height: 1.4;
      }

      /* Right Mini-Canvas Area */
      .war-mini-btn {
        appearance: none;
        border: 1px solid var(--rule-2, #CDD3DC);
        background: var(--bg, #FFFFFF);
        color: var(--ink, #11151C);
        font-family: inherit;
        font-size: 11px;
        font-weight: 500;
        padding: 3px 9px;
        border-radius: 5px;
        cursor: pointer;
      }
      .war-mini-btn:hover {
        border-color: var(--blue, #146CA7);
        color: var(--blue-dark, #0E507D);
      }
      .war-meter-row {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .war-meter-top {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        font-size: 11.5px;
      }
      .war-meter-label {
        color: var(--muted, #5C6470);
      }
      .war-meter-val {
        font-family: var(--font-mono, "JetBrains Mono", ui-monospace, monospace);
        font-weight: 700;
        color: var(--ink, #11151C);
      }
      .war-meter-track {
        height: 7px;
        border-radius: 999px;
        background: rgba(205, 211, 220, 0.55);
        overflow: hidden;
      }
      .war-meter-fill {
        height: 100%;
        border-radius: 999px;
        width: 10%;
        background: var(--teal, #2E9E8B);
        transition: width 80ms linear, background-color 140ms ease;
      }
      .war-mini-wrap {
        width: 100%;
        height: 162px;
        background: var(--bg, #FFFFFF);
        border: 1px solid var(--rule, #E4E7EC);
        border-radius: 7px;
        overflow: hidden;
      }
      .war-mini-wrap canvas {
        display: block;
        width: 100%;
        height: 100%;
      }

      @media (max-width: 740px) {
        .war-bottom {
          grid-template-columns: 1fr;
        }
        .war-card + .war-card {
          border-left: none;
          border-top: 1px solid var(--rule, #E4E7EC);
        }
        .war-ruler-wrap {
          height: 128px;
        }
        .war-ema-wrap {
          height: 215px;
        }
        .war-kv {
          grid-template-columns: 92px 1fr;
        }
      }
    `;
    document.head.appendChild(style);
  }

  // Crisp Canvas rich-text renderer supporting real typographic sub/sup spans
  // Token format: string | { sub: string } | { sup: string }
  function measureRichText(ctx, tokens, baseSize, weight, family) {
    const baseFont = weight + ' ' + baseSize + 'px ' + family;
    const scriptFont = weight + ' ' + Math.max(7.5, baseSize * 0.72).toFixed(1) + 'px ' + family;
    let total = 0;
    for (let i = 0; i < tokens.length; i++) {
      const tk = tokens[i];
      if (typeof tk === 'string') {
        ctx.font = baseFont;
        total += ctx.measureText(tk).width;
      } else {
        ctx.font = scriptFont;
        total += ctx.measureText(tk.sub || tk.sup || '').width;
      }
    }
    return total;
  }

  function drawRichText(ctx, tokens, x, y, opts) {
    const baseSize = opts.size || 11;
    const weight = opts.weight || '600';
    const family = opts.family || '"Inter", sans-serif';
    const align = opts.align || 'left';
    const baseline = opts.baseline || 'alphabetic';
    const baseFont = weight + ' ' + baseSize + 'px ' + family;
    const scriptFont = weight + ' ' + Math.max(7.5, baseSize * 0.72).toFixed(1) + 'px ' + family;

    const totalW = measureRichText(ctx, tokens, baseSize, weight, family);
    let cx = x;
    if (align === 'center') cx = x - totalW * 0.5;
    else if (align === 'right') cx = x - totalW;

    ctx.textAlign = 'left';
    ctx.textBaseline = baseline;
    for (let i = 0; i < tokens.length; i++) {
      const tk = tokens[i];
      if (typeof tk === 'string') {
        ctx.font = baseFont;
        ctx.fillText(tk, cx, y);
        cx += ctx.measureText(tk).width;
      } else if (tk.sub) {
        ctx.font = scriptFont;
        ctx.fillText(tk.sub, cx, y + baseSize * 0.28);
        cx += ctx.measureText(tk.sub).width;
      } else if (tk.sup) {
        ctx.font = scriptFont;
        ctx.fillText(tk.sup, cx, y - baseSize * 0.34);
        cx += ctx.measureText(tk.sup).width;
      }
    }
    return totalW;
  }

  // Deterministic seeded PRNG for consistent signal across alpha sweeps
  function makeRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Smooth target U(zeta_k) matching Haodong's physical_picture_merged.tex
  function smoothU(s) {
    return 2.55 + 0.36 * s + 0.59 * s * s;
  }

  // Build deterministic organic fast-oscillating local target U_bar(theta_k)
  function buildSignal() {
    const uSmooth = new Float64Array(N_SAMPLES + 1);
    const uBar = new Float64Array(N_SAMPLES + 1);
    const rng = makeRng(26120236);

    const K = 44;
    const offsets = new Float64Array(K + 1);
    for (let j = 0; j <= K; j++) {
      const sign = j % 2 === 0 ? 1 : -1;
      const amp = 0.16 + 0.17 * rng();
      const driftBias = 0.025 * Math.sin(j * 0.65);
      offsets[j] = sign * amp + driftBias;
    }
    offsets[0] = 0.28;
    offsets[1] = -0.22;
    offsets[2] = 0.26;

    for (let i = 0; i <= N_SAMPLES; i++) {
      const s = i / N_SAMPLES;
      const us = smoothU(s);
      uSmooth[i] = us;

      const t = s * K;
      const idx = Math.min(Math.floor(t), K - 1);
      const frac = t - idx;
      const mu = 0.5 * (1 - Math.cos(Math.PI * frac));
      const jit = offsets[idx] * (1 - mu) + offsets[idx + 1] * mu;
      const fine = 0.045 * Math.sin(2 * Math.PI * 33 * s + 0.7);
      uBar[i] = us + jit + fine;
    }

    return { uSmooth: uSmooth, uBar: uBar };
  }

  // Live EMA filter of U_bar parameterized smoothly by alpha in [1, 2]
  function computeEmaCurve(uBar, alpha) {
    const ds = 1 / N_SAMPLES;
    const tauEma = 0.0065 * Math.pow(68, alpha - 1);
    const w = 1 - Math.exp(-ds / tauEma);
    const v = new Float64Array(N_SAMPLES + 1);
    v[0] = 2.15;
    for (let i = 1; i <= N_SAMPLES; i++) {
      v[i] = (1 - w) * v[i - 1] + w * uBar[i];
    }
    return { v: v, tauEma: tauEma };
  }

  // Visual horizontal spacing for T_v markers on Area 2 (normalized s in [0, 1])
  function visualTvFraction(alpha) {
    return 0.08 + 0.37 * Math.pow(Math.max(0, alpha - 1), 1.28);
  }

  function formatSciHtml(val) {
    if (val >= 0.1) return val.toFixed(3);
    const exp = Math.floor(Math.log10(val));
    const mant = val / Math.pow(10, exp);
    return mant.toFixed(2) + '×10<sup>' + exp + '</sup>';
  }

  function regimeInfo(alpha) {
    if (alpha <= 1.03) {
      return {
        key: 'alpha1',
        cls: 'is-alpha1',
        badge: '1-Scheme (α = 1) · PyTorch Default',
        rulerStatusHtml: 'T<sub>v</sub> = T<sub>θ,⊥</sub> — Coupled Fast Clock!',
        stateSpaceHtml: 'Autonomous ζ(t) ∈ Γ on coupled manifold ℳ = {(ζ, U(ζ))}',
        proofEngineHtml: 'Coupled-Flow Katzenberger + Momentum Reduction (Paper 2)',
        fpEqHtml: '∇<sub>Γ</sub> ℛ<sub>ε,τ</sub>(ζ*) = d<sub>ε,τ</sub>(ζ*) ≠ 0',
        fpNoteHtml:
          'Same-step gradient–preconditioner correlation survives at O(1), shifting fixed points via third moments E[g<sub>i</sub> g<sub>j</sub><sup>2</sup>].'
      };
    }
    if (alpha >= 1.97) {
      return {
        key: 'alpha2',
        cls: 'is-alpha2',
        badge: '2-Scheme (α = 2) · Li–Wen–Lyu 2025',
        rulerStatusHtml: 'T<sub>v</sub> = T<sub>∥</sub> — Slow Coupled ODE (Preconditioner Frozen Inside Giant Step)',
        stateSpaceHtml: 'Coupled (ζ(t), v(t)) ∈ Γ × ℝ<sub>+</sub><sup>D</sup> — v solves its own slow ODE',
        proofEngineHtml: 'Giant-Step Moment Matching + Backward Kolmogorov (Paper 1)',
        fpEqHtml: '∇<sub>Γ</sub> ℛ<sub>ε,τ</sub>(ζ*) = 0',
        fpNoteHtml:
          'v<sub>k</sub> lags behind U(ζ<sub>k</sub>) along the trajectory, yet at any fixed point v* = U(ζ*) and pure diagonal sharpness is minimized.'
      };
    }
    return {
      key: 'mid',
      cls: 'is-mid',
      badge: 'Intermediate Scheme (1 < α < 2)',
      rulerStatusHtml:
        'T<sub>θ,⊥</sub> ≪ T<sub>v</sub> ≪ T<sub>∥</sub> — Two Separated Fast Clocks (Black-Box Katzenberger Breaks!)',
      stateSpaceHtml: 'Autonomous ζ(t) ∈ Γ (v(t) ≡ U(ζ(t)) eliminated by fast tracking)',
      proofEngineHtml: 'Two-Clock Multiscale Manifold Reduction (Paper 2)',
      fpEqHtml: '∇<sub>Γ</sub> ℛ<sub>ε,τ</sub>(ζ*) = 0',
      fpNoteHtml:
        'v<sub>k</sub> averages out fast normal jitter of Ū(θ<sub>k</sub>) and tightly hugs U(ζ<sub>k</sub>); same sharpness implicit bias as α = 2!'
    };
  }

  function mountWidget(container) {
    injectStyles();

    const children = Array.from(container.children);
    for (const ch of children) {
      if (ch.tagName.toLowerCase() !== 'noscript') ch.remove();
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const signal = buildSignal();

    const root = document.createElement('div');
    root.className = 'war-root';
    root.innerHTML = `
      <div class="war-hero">
        <div class="war-hero-top">
          <div class="war-alpha-readout">
            <span class="war-alpha-big" data-role="alpha-big">α = ${DEFAULT_ALPHA.toFixed(2)}</span>
            <span class="war-alpha-eq" data-role="alpha-eq">η = 10<sup>−3</sup> ⇒ 1 − β<sub>2</sub> = η<sup>α</sup> = <strong>3.16×10<sup>−5</sup></strong> (β<sub>2</sub> = 0.999968)</span>
          </div>
        </div>
        <div class="war-slider-row">
          <span class="war-endcap" style="color:${C.blueDark}">α = 1.00</span>
          <input type="range" class="war-range" data-role="alpha-slider" min="1.00" max="2.00" step="0.01" value="${DEFAULT_ALPHA.toFixed(2)}" aria-label="Adam beta2 scaling exponent alpha">
          <span class="war-endcap" style="color:${C.pinkDark}">α = 2.00</span>
        </div>
        <div class="war-pills" role="group" aria-label="Alpha regime presets">
          <button type="button" class="war-pill" data-snap="1">α = 1.00 · 1-Scheme (PyTorch default η=1e−3, β<sub>2</sub>=0.999)</button>
          <button type="button" class="war-pill is-active" data-snap="1.5">α = 1.50 · Intermediate (1 &lt; α &lt; 2)</button>
          <button type="button" class="war-pill" data-snap="2">α = 2.00 · 2-Scheme (Li–Wen–Lyu 2025)</button>
        </div>
      </div>

      <!-- Area 1: Live 3-Clock Timescale Ruler -->
      <div class="war-section">
        <div class="war-sec-head">
          <span class="war-sec-title">1 · Three-Clock Timescale Ruler (η = 10<sup>−3</sup>, steps &amp; slow time t = kη<sup>2</sup>)</span>
          <span class="war-status-chip is-mid" data-role="ruler-status"></span>
        </div>
        <div class="war-ruler-wrap" data-role="ruler-wrap">
          <canvas data-role="ruler-canvas" aria-label="Logarithmic timescale ruler comparing normal return, EMA preconditioner, and tangential drift"></canvas>
        </div>
      </div>

      <!-- Area 2: Live v-Space EMA Filter Canvas -->
      <div class="war-section">
        <div class="war-sec-head">
          <span class="war-sec-title">2 · Preconditioner v-Space EMA Filter (Slow Time t)</span>
          <div class="war-vlegend">
            <span class="war-vleg-item" style="color:${C.coralDark}"><span class="war-line-sw" style="background:${C.coral}"></span>Ū(θ<sub>k</sub>) local target</span>
            <span class="war-vleg-item" style="color:${C.coralDark}"><span class="war-line-sw dashed" style="color:${C.coral}"></span>U(ζ<sub>k</sub>) smoothed target</span>
            <span class="war-vleg-item" style="color:${C.tealDark}"><span class="war-line-sw" style="background:${C.teal}"></span>v<sub>k</sub> live EMA</span>
          </div>
        </div>
        <div class="war-ema-wrap" data-role="ema-wrap">
          <canvas data-role="ema-canvas" aria-label="Live EMA filter of v_k tracking local target U-bar versus smooth manifold target U"></canvas>
        </div>
      </div>

      <!-- Area 3: Phase Transition Card & Constant-Sharpness Manifold Test -->
      <div class="war-bottom">
        <div class="war-card">
          <div class="war-card-head">
            <span class="war-card-title">3 · Active Regime &amp; Proof Structure</span>
            <span class="war-status-chip is-mid" data-role="card-badge"></span>
          </div>
          <div class="war-kv-list">
            <div class="war-kv">
              <span class="war-kv-k">State Space</span>
              <span class="war-kv-v" data-role="kv-state"></span>
            </div>
            <div class="war-kv">
              <span class="war-kv-k">Proof Engine</span>
              <span class="war-kv-v" data-role="kv-proof"></span>
            </div>
          </div>
          <div class="war-fp-box" data-role="fp-box">
            <span class="war-fp-label">Label-Noise Fixed-Point Condition</span>
            <span class="war-fp-eq" data-role="fp-eq"></span>
            <span class="war-fp-note" data-role="fp-note"></span>
          </div>
        </div>

        <div class="war-card">
          <div class="war-card-head">
            <span class="war-card-title">Constant-Sharpness Manifold Test (ℛ<sub>0,τ</sub> ≡ 1)</span>
            <button type="button" class="war-mini-btn" data-role="replay-mini">↺ Re-drop</button>
          </div>
          <div class="war-meter-row">
            <div class="war-meter-top">
              <span class="war-meter-label">Same-step correlation weight c<sub>β</sub> · η<sup>α−1</sup></span>
              <span class="war-meter-val" data-role="corr-val">0.0316</span>
            </div>
            <div class="war-meter-track">
              <div class="war-meter-fill" data-role="corr-fill"></div>
            </div>
          </div>
          <div class="war-mini-wrap" data-role="mini-wrap">
            <canvas data-role="mini-canvas" aria-label="Constant sharpness ring manifold showing Adam frozen for alpha greater than 1 and drifting at alpha equal to 1"></canvas>
          </div>
        </div>
      </div>
    `;
    container.appendChild(root);

    // DOM refs
    const alphaSlider = root.querySelector('[data-role="alpha-slider"]');
    const alphaBig = root.querySelector('[data-role="alpha-big"]');
    const alphaEq = root.querySelector('[data-role="alpha-eq"]');
    const snapPills = Array.from(root.querySelectorAll('.war-pill'));
    const rulerStatus = root.querySelector('[data-role="ruler-status"]');
    const cardBadge = root.querySelector('[data-role="card-badge"]');
    const kvState = root.querySelector('[data-role="kv-state"]');
    const kvProof = root.querySelector('[data-role="kv-proof"]');
    const fpBox = root.querySelector('[data-role="fp-box"]');
    const fpEq = root.querySelector('[data-role="fp-eq"]');
    const fpNote = root.querySelector('[data-role="fp-note"]');
    const corrVal = root.querySelector('[data-role="corr-val"]');
    const corrFill = root.querySelector('[data-role="corr-fill"]');
    const replayMiniBtn = root.querySelector('[data-role="replay-mini"]');

    const rulerWrap = root.querySelector('[data-role="ruler-wrap"]');
    const rulerCanvas = root.querySelector('[data-role="ruler-canvas"]');
    const rulerCtx = rulerCanvas.getContext('2d');

    const emaWrap = root.querySelector('[data-role="ema-wrap"]');
    const emaCanvas = root.querySelector('[data-role="ema-canvas"]');
    const emaCtx = emaCanvas.getContext('2d');

    const miniWrap = root.querySelector('[data-role="mini-wrap"]');
    const miniCanvas = root.querySelector('[data-role="mini-canvas"]');
    const miniCtx = miniCanvas.getContext('2d');

    // Constant-sharpness ring geometry
    const THETA_STAR = 0.42;
    const THETA_START = 1.98;
    const R_START = 1.46;

    const state = {
      alpha: DEFAULT_ALPHA,
      ema: computeEmaCurve(signal.uBar, DEFAULT_ALPHA),
      visible: true,
      rafId: null,
      lastTs: 0,
      scanPhase: 0,
      particle: {
        r: R_START,
        theta: THETA_START,
        trail: [],
        age: 0
      },
      sizes: {
        ruler: { w: 760, h: 124 },
        ema: { w: 760, h: 244 },
        mini: { w: 340, h: 162 }
      }
    };

    function resetParticle(settleIfReduced) {
      state.particle = {
        r: R_START,
        theta: THETA_START,
        trail: [{ r: R_START, theta: THETA_START }],
        age: 0
      };
      if (settleIfReduced && reducedMotion) {
        const dt = 0.02;
        for (let i = 0; i < 210; i++) stepParticle(dt);
      }
    }

    function stepParticle(dt) {
      const p = state.particle;
      p.age += dt;
      const kNorm = 5.5;
      p.r += (1 - p.r) * (1 - Math.exp(-kNorm * dt));

      const corrWeight = Math.pow(ETA, state.alpha - 1);
      const onManifoldWeight = Math.max(0, 1 - Math.abs(p.r - 1) * 3.5);
      const driftVel = -1.35 * corrWeight * onManifoldWeight * Math.sin(2 * (p.theta - THETA_STAR));
      p.theta += driftVel * dt;

      const last = p.trail[p.trail.length - 1];
      if (!last || Math.hypot(p.r - last.r, p.theta - last.theta) > 0.014) {
        p.trail.push({ r: p.r, theta: p.theta });
        if (p.trail.length > 260) p.trail.shift();
      }
    }

    function updateTextUI() {
      const a = state.alpha;
      const oneMinusB2 = Math.pow(ETA, a);
      const b2 = 1 - oneMinusB2;
      const b2Str = b2 >= 0.99999 ? b2.toFixed(6) : b2 >= 0.9999 ? b2.toFixed(5) : b2.toFixed(4);

      alphaBig.textContent = 'α = ' + a.toFixed(2);
      alphaEq.innerHTML =
        'η = 10<sup>−3</sup> ⇒ 1 − β<sub>2</sub> = η<sup>α</sup> = <strong>' +
        formatSciHtml(oneMinusB2) +
        '</strong> (β<sub>2</sub> = ' +
        b2Str +
        ')';

      for (const pill of snapPills) {
        const snap = parseFloat(pill.getAttribute('data-snap'));
        const active =
          (snap === 1 && a <= 1.03) ||
          (snap === 2 && a >= 1.97) ||
          (snap === 1.5 && a > 1.03 && a < 1.97);
        pill.classList.toggle('is-active', active);
      }

      const info = regimeInfo(a);
      rulerStatus.innerHTML = info.rulerStatusHtml;
      rulerStatus.className = 'war-status-chip ' + info.cls;

      cardBadge.textContent = info.badge;
      cardBadge.className = 'war-status-chip ' + info.cls;

      kvState.innerHTML = info.stateSpaceHtml;
      kvProof.innerHTML = info.proofEngineHtml;
      fpBox.className = 'war-fp-box ' + info.cls;
      fpEq.innerHTML = info.fpEqHtml;
      fpNote.innerHTML = info.fpNoteHtml;

      const corrWeight = Math.pow(ETA, a - 1);
      corrVal.innerHTML = corrWeight >= 0.01 ? corrWeight.toFixed(4) : formatSciHtml(corrWeight);
      const pct = Math.max(1.5, Math.min(100, corrWeight * 100));
      corrFill.style.width = pct.toFixed(1) + '%';
      corrFill.style.backgroundColor =
        a <= 1.05 ? C.blue : a <= 1.25 ? C.violet : a >= 1.95 ? C.pink : C.teal;
    }

    // =========================================================================
    // AREA 1: Live 3-Clock Timescale Ruler Canvas
    // =========================================================================
    function renderRuler() {
      const ctx = rulerCtx;
      const w = state.sizes.ruler.w;
      const h = state.sizes.ruler.h;
      const a = state.alpha;
      const compact = w < 540;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, w, h);

      const padL = compact ? 22 : 34;
      const padR = compact ? 22 : 34;
      const trackW = Math.max(120, w - padL - padR);
      const yAxis = Math.round(h * 0.58);

      const xOfLog = (lg) => padL + (lg / 6) * trackW;

      const x0 = xOfLog(0);
      const x1 = xOfLog(1);
      const x15 = xOfLog(1.5);
      const x3 = xOfLog(3);
      const xTv = xOfLog(3 * a);
      const x6 = xOfLog(6);

      // Subtle shaded region for 0.5 <= alpha < 1 (open slow SDE)
      ctx.save();
      ctx.fillStyle = 'rgba(246, 247, 249, 0.92)';
      ctx.fillRect(x15, yAxis - 10, x3 - x15, 20);
      ctx.strokeStyle = 'rgba(205, 211, 220, 0.72)';
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(x15, yAxis - 10, x3 - x15, 20);
      ctx.setLineDash([]);
      ctx.fillStyle = C.faint;
      drawRichText(
        ctx,
        [compact ? '0.5 ≤ α < 1' : '0.5 ≤ α < 1 (SDE open)'],
        0.5 * (x15 + x3),
        yAxis - 14,
        { size: 9.5, weight: '500', align: 'center', baseline: 'bottom' }
      );

      // Subtle reference tick for momentum beta_1 (~10^1 steps)
      ctx.beginPath();
      ctx.moveTo(x1, yAxis - 5);
      ctx.lineTo(x1, yAxis + 5);
      ctx.strokeStyle = C.faint;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = C.faint;
      drawRichText(ctx, ['β', { sub: '1' }], x1, yAxis - 14, {
        size: 9.5,
        weight: '500',
        align: 'center',
        baseline: 'bottom'
      });
      ctx.restore();

      // Main horizontal axis line
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, yAxis);
      ctx.lineTo(x6, yAxis);
      ctx.strokeStyle = C.rule2;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Active [10^3, 10^6] span rail
      ctx.beginPath();
      ctx.moveTo(x3, yAxis);
      ctx.lineTo(x6, yAxis);
      ctx.strokeStyle = 'rgba(17, 21, 28, 0.16)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Teal gliding bar from T_{theta,perp} to T_v
      if (xTv - x3 > 2) {
        ctx.beginPath();
        ctx.moveTo(x3, yAxis);
        ctx.lineTo(xTv, yAxis);
        ctx.strokeStyle = 'rgba(46, 158, 139, 0.55)';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.restore();

      // Logarithmic ticks 10^0 .. 10^6
      ctx.save();
      for (let e = 0; e <= 6; e++) {
        const px = xOfLog(e);
        ctx.beginPath();
        ctx.moveTo(px, yAxis - 4);
        ctx.lineTo(px, yAxis + 6);
        ctx.strokeStyle = e === 3 || e === 6 ? C.ink : C.rule2;
        ctx.lineWidth = e === 3 || e === 6 ? 1.5 : 1;
        ctx.stroke();

        ctx.fillStyle = e === 3 ? C.blueDark : e === 6 ? C.pinkDark : C.faint;
        drawRichText(ctx, ['10', { sup: String(e) }], px, yAxis + 11, {
          size: 10.5,
          weight: '500',
          family: '"JetBrains Mono", monospace',
          align: 'center',
          baseline: 'top'
        });
      }
      ctx.restore();

      // Dynamic separation brackets for 1 < alpha < 2
      if (a > 1.08 && a < 1.92) {
        ctx.save();
        ctx.strokeStyle = 'rgba(46, 158, 139, 0.45)';
        ctx.lineWidth = 1.1;
        const yb = yAxis - 15;
        if (xTv - x3 > 40) {
          ctx.beginPath();
          ctx.moveTo(x3 + 4, yb + 4);
          ctx.lineTo(x3 + 4, yb);
          ctx.lineTo(xTv - 4, yb);
          ctx.lineTo(xTv - 4, yb + 4);
          ctx.stroke();
          ctx.font = '600 9.5px "JetBrains Mono", monospace';
          ctx.fillStyle = C.tealDark;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText('≪', 0.5 * (x3 + xTv), yb - 1);
        }
        if (x6 - xTv > 40) {
          ctx.beginPath();
          ctx.moveTo(xTv + 4, yb + 4);
          ctx.lineTo(xTv + 4, yb);
          ctx.lineTo(x6 - 4, yb);
          ctx.lineTo(x6 - 4, yb + 4);
          ctx.stroke();
          ctx.font = '600 9.5px "JetBrains Mono", monospace';
          ctx.fillStyle = C.pinkDark;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText('≪', 0.5 * (xTv + x6), yb - 1);
        }
        ctx.restore();
      }

      // Coupled halo ring when T_v locks onto T_{theta,perp} or T_parallel
      if (a <= 1.04) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x3, yAxis, 14, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(20, 108, 167, 0.14)';
        ctx.fill();
        ctx.strokeStyle = C.blue;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 2]);
        ctx.stroke();
        ctx.restore();
      } else if (a >= 1.96) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x6, yAxis, 14, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(216, 94, 144, 0.16)';
        ctx.fill();
        ctx.strokeStyle = C.pink;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 2]);
        ctx.stroke();
        ctx.restore();
      }

      // 1. Pinned Blue Marker: Normal theta-return
      ctx.save();
      ctx.beginPath();
      ctx.arc(x3, yAxis, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = C.blue;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = C.blueDark;
      const blueLabel = compact
        ? ['T', { sub: 'θ,⊥' }, ' = O(η)']
        : ['Normal θ-return · T', { sub: 'θ,⊥' }, ' = O(η)'];
      drawRichText(ctx, blueLabel, x3, yAxis + 29, {
        size: 11,
        weight: '600',
        align: 'center',
        baseline: 'top'
      });
      ctx.restore();

      // 3. Pinned Rose-Pink Marker: Slow tangential drift
      ctx.save();
      ctx.beginPath();
      ctx.arc(x6, yAxis, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = C.pink;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = C.pinkDark;
      const pinkLabel = compact
        ? ['T', { sub: '∥' }, ' = O(1)']
        : ['Tangential drift · T', { sub: '∥' }, ' = O(1)'];
      drawRichText(ctx, pinkLabel, x6 + 6, yAxis + 29, {
        size: 11,
        weight: '600',
        align: 'right',
        baseline: 'top'
      });
      ctx.restore();

      // 2. Sliding Teal Marker: EMA preconditioner v_k
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(xTv, yAxis - 8);
      ctx.lineTo(xTv, yAxis - 25);
      ctx.strokeStyle = C.teal;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(xTv, yAxis - 8);
      ctx.lineTo(xTv + 7, yAxis);
      ctx.lineTo(xTv, yAxis + 8);
      ctx.lineTo(xTv - 7, yAxis);
      ctx.closePath();
      ctx.fillStyle = C.teal;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      const expStr = (2 - a).toFixed(2);
      const stepPow = (3 * a).toFixed(1);
      const pillTokens =
        a <= 1.01
          ? ['EMA v', { sub: 'k' }, ' · T', { sub: 'v' }, ' = O(η) · 10', { sup: '3' }, ' steps']
          : a >= 1.99
          ? ['EMA v', { sub: 'k' }, ' · T', { sub: 'v' }, ' = O(1) · 10', { sup: '6' }, ' steps']
          : [
              'EMA v',
              { sub: 'k' },
              ' · T',
              { sub: 'v' },
              ' = O(η',
              { sup: expStr },
              ') · 10',
              { sup: stepPow },
              ' steps'
            ];

      const pillW =
        measureRichText(ctx, pillTokens, 10.8, '600', '"JetBrains Mono", monospace') + 18;
      const pillH = 23;
      let bx = xTv - pillW * 0.5;
      bx = Math.max(8, Math.min(w - pillW - 8, bx));
      const by = Math.max(6, yAxis - 49);

      ctx.fillStyle = C.tealWash;
      ctx.strokeStyle = C.teal;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx, by, pillW, pillH, 999) : ctx.rect(bx, by, pillW, pillH);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = C.tealDark;
      drawRichText(ctx, pillTokens, bx + pillW * 0.5, by + pillH * 0.5 + 1, {
        size: 10.8,
        weight: '600',
        family: '"JetBrains Mono", monospace',
        align: 'center',
        baseline: 'middle'
      });
      ctx.restore();
    }

    // =========================================================================
    // AREA 2: Live v-Space EMA Filter Canvas (physical_picture_merged.tex)
    // =========================================================================
    function renderEma() {
      const ctx = emaCtx;
      const w = state.sizes.ema.w;
      const h = state.sizes.ema.h;
      const a = state.alpha;
      const uSmooth = signal.uSmooth;
      const uBar = signal.uBar;
      const vArr = state.ema.v;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, w, h);

      const padL = 42;
      const padR = 24;
      const padT = 22;
      const padB = 34;
      const pw = Math.max(80, w - padL - padR);
      const ph = Math.max(60, h - padT - padB);

      const yMin = 1.95;
      const yMax = 3.92;
      const xOfS = (s) => padL + s * pw;
      const yOfV = (val) => padT + ph - ((val - yMin) / (yMax - yMin)) * ph;

      const tvFrac = visualTvFraction(a);
      const xT0 = xOfS(0);
      const xT1 = xOfS(Math.min(0.98, tvFrac));
      const xT2 = xOfS(Math.min(0.98, tvFrac * 2));

      // Subtle burn-in wash [t0, t0 + T_v]
      ctx.save();
      ctx.fillStyle = 'rgba(237, 248, 245, 0.72)';
      ctx.fillRect(xT0, padT, Math.max(0, xT1 - xT0), ph);
      ctx.restore();

      // Faint horizontal gridlines
      ctx.save();
      ctx.strokeStyle = 'rgba(228, 231, 236, 0.75)';
      ctx.lineWidth = 0.9;
      for (const gv of [2.5, 3.0, 3.5]) {
        const py = yOfV(gv);
        ctx.beginPath();
        ctx.moveTo(padL, py);
        ctx.lineTo(padL + pw, py);
        ctx.stroke();
      }
      ctx.restore();

      // Dynamic vertical dashed timescale markers
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(130, 138, 150, 0.75)';
      ctx.lineWidth = 1.1;
      for (const xm of [xT1, xT2]) {
        if (xm < padL + pw - 4) {
          ctx.beginPath();
          ctx.moveTo(xm, padT + 4);
          ctx.lineTo(xm, padT + ph);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);

      if (xT1 - xT0 > 62) {
        ctx.fillStyle = C.tealDark;
        drawRichText(ctx, ['burn-in ~ T', { sub: 'v' }], 0.5 * (xT0 + xT1), padT + 6, {
          size: 10,
          weight: '500',
          align: 'center',
          baseline: 'top'
        });
      }

      ctx.fillStyle = C.muted;
      drawRichText(ctx, ['t', { sub: '0' }], xT0, padT + ph + 8, {
        size: 11,
        weight: '500',
        family: '"JetBrains Mono", monospace',
        align: 'center',
        baseline: 'top'
      });
      if (xT1 - xT0 > 40) {
        drawRichText(ctx, ['t', { sub: '0' }, ' + T', { sub: 'v' }], xT1, padT + ph + 8, {
          size: 11,
          weight: '500',
          family: '"JetBrains Mono", monospace',
          align: 'center',
          baseline: 'top'
        });
      }
      if (xT2 - xT1 > 58 && xT2 < padL + pw - 18) {
        drawRichText(ctx, ['t', { sub: '0' }, ' + 2T', { sub: 'v' }], xT2, padT + ph + 8, {
          size: 11,
          weight: '500',
          family: '"JetBrains Mono", monospace',
          align: 'center',
          baseline: 'top'
        });
      }
      ctx.restore();

      // Clean axes with arrow tips (matching physical_picture_merged.tex)
      ctx.save();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(padL, padT + ph);
      ctx.lineTo(padL + pw + 8, padT + ph);
      ctx.moveTo(padL, padT + ph);
      ctx.lineTo(padL, padT - 6);
      ctx.stroke();

      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.moveTo(padL + pw + 11, padT + ph);
      ctx.lineTo(padL + pw + 4, padT + ph - 3.5);
      ctx.lineTo(padL + pw + 4, padT + ph + 3.5);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(padL, padT - 9);
      ctx.lineTo(padL - 3.5, padT - 2);
      ctx.lineTo(padL + 3.5, padT - 2);
      ctx.closePath();
      ctx.fill();

      ctx.font = 'italic 12px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = C.ink;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('t', padL + pw + 10, padT + ph - 6);
      ctx.textBaseline = 'middle';
      ctx.fillText('v', padL - 9, padT + 4);
      ctx.restore();

      // Smooth opacity emphasis transition between alpha=1 and alpha>1
      const tAlpha1 = Math.max(0, Math.min(1, 1 - (a - 1.0) / 0.16));
      const uBarAlpha = 0.46 + 0.49 * tAlpha1;
      const uSmoothAlpha = 0.96 - 0.54 * tAlpha1;

      function strokeSeries(arr, color, lw, alpha, dash) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= N_SAMPLES; i++) {
          const px = xOfS(i / N_SAMPLES);
          const py = yOfV(arr[i]);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (dash) ctx.setLineDash(dash);
        ctx.stroke();
        ctx.restore();
      }

      if (tAlpha1 > 0.5) {
        strokeSeries(uSmooth, C.coral, 1.5, uSmoothAlpha, [6, 4]);
        strokeSeries(uBar, C.coral, 1.85, uBarAlpha, null);
        strokeSeries(vArr, '#FFFFFF', 4.6, 0.72, null);
        strokeSeries(vArr, C.teal, 2.45, 1.0, null);
      } else {
        strokeSeries(uBar, C.coral, 1.35, uBarAlpha, null);
        strokeSeries(vArr, '#FFFFFF', 4.8, 0.75, null);
        strokeSeries(vArr, C.teal, 2.5, 1.0, null);
        strokeSeries(uSmooth, C.coral, 2.0, uSmoothAlpha, [6, 4]);
      }

      // Start marker v_0 = 2.15
      ctx.save();
      ctx.beginPath();
      ctx.arc(xOfS(0), yOfV(vArr[0]), 4, 0, Math.PI * 2);
      ctx.fillStyle = C.teal;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = C.tealDark;
      drawRichText(ctx, ['v', { sub: '0' }], xOfS(0) + 7, yOfV(vArr[0]) + 4, {
        size: 10.5,
        weight: '600',
        family: '"JetBrains Mono", monospace',
        align: 'left',
        baseline: 'top'
      });
      ctx.restore();

      // Dynamic regime callout directly inside the plot
      ctx.save();
      if (a <= 1.12) {
        ctx.fillStyle = C.coralDark;
        drawRichText(
          ctx,
          ['v', { sub: 'k' }, ' chases fast normal jitter of Ū(θ', { sub: 'k' }, ')'],
          xOfS(0.62),
          padT + 14,
          { size: 11, weight: '600', align: 'center', baseline: 'middle' }
        );
      } else if (a >= 1.80) {
        const idxLag = Math.round(N_SAMPLES * 0.84);
        const xl = xOfS(0.84);
        const yTop = yOfV(uSmooth[idxLag]);
        const yBot = yOfV(vArr[idxLag]);
        if (yBot - yTop > 16) {
          ctx.strokeStyle = C.pinkDark;
          ctx.fillStyle = C.pinkDark;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(xl, yTop + 3);
          ctx.lineTo(xl, yBot - 3);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(xl, yTop + 2);
          ctx.lineTo(xl - 3, yTop + 7);
          ctx.lineTo(xl + 3, yTop + 7);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(xl, yBot - 2);
          ctx.lineTo(xl - 3, yBot - 7);
          ctx.lineTo(xl + 3, yBot - 7);
          ctx.closePath();
          ctx.fill();

          drawRichText(ctx, ['O(1) ODE lag'], xl - 8, 0.5 * (yTop + yBot), {
            size: 10.5,
            weight: '600',
            align: 'right',
            baseline: 'middle'
          });
        }
      } else {
        ctx.fillStyle = C.tealDark;
        drawRichText(
          ctx,
          ['Jitter averaged out · v', { sub: 'k' }, ' ≈ U(ζ', { sub: 'k' }, ') after t', { sub: '0' }, ' + T', { sub: 'v' }],
          xOfS(0.66),
          padT + 14,
          { size: 11, weight: '600', align: 'center', baseline: 'middle' }
        );
      }
      ctx.restore();

      // Subtle animated live filter probe bead gliding along v_k
      if (!reducedMotion) {
        const idx = Math.min(N_SAMPLES, Math.floor(state.scanPhase * N_SAMPLES));
        const px = xOfS(idx / N_SAMPLES);
        const py = yOfV(vArr[idx]);
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(46, 158, 139, 0.22)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = C.teal;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
    }

    // =========================================================================
    // AREA 3 (Right): Constant-Sharpness Ring/Ellipse Manifold Mini-Canvas
    // =========================================================================
    function renderMini() {
      const ctx = miniCtx;
      const w = state.sizes.mini.w;
      const h = state.sizes.mini.h;
      const a = state.alpha;
      const corrWeight = Math.pow(ETA, a - 1);

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.47;
      const cy = h * 0.52;
      const rx = Math.min(w * 0.33, h * 0.62);
      const ry = Math.min(h * 0.31, rx * 0.56);
      const tilt = -0.22;
      const cT = Math.cos(tilt);
      const sT = Math.sin(tilt);

      function ptOnRing(r, theta) {
        const lx = r * rx * Math.cos(theta);
        const ly = r * ry * Math.sin(theta);
        return {
          x: cx + lx * cT - ly * sT,
          y: cy + lx * sT + ly * cT
        };
      }

      // 1. Third-moment drift magnitude ribbon ||d(zeta)|| around Gamma (Paper 2 Fig. 3!)
      const ribbonOpacity = 0.12 + 0.58 * Math.pow(corrWeight, 0.55);
      const ribbonAmp = 0.08 + 0.20 * Math.pow(corrWeight, 0.55);
      ctx.save();
      ctx.beginPath();
      const M = 120;
      for (let i = 0; i <= M; i++) {
        const th = (i / M) * Math.PI * 2;
        const mag = Math.abs(Math.sin(2 * (th - THETA_STAR)));
        const p = ptOnRing(1 + ribbonAmp * mag, th);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(108, 88, 166, ' + (ribbonOpacity * 0.24).toFixed(3) + ')';
      ctx.fill();
      ctx.strokeStyle = 'rgba(108, 88, 166, ' + ribbonOpacity.toFixed(3) + ')';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();

      // 2. Constant-sharpness minimizer manifold Gamma (rose-pink)
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= M; i++) {
        const p = ptOnRing(1, (i / M) * Math.PI * 2);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.strokeStyle = C.pinkHalo;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = C.pink;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.restore();

      // 3. Two third-moment fixed points d(zeta*) = 0 (white-centered circles)
      for (const thStar of [THETA_STAR, THETA_STAR + Math.PI]) {
        const ps = ptOnRing(1, thStar);
        ctx.save();
        ctx.beginPath();
        ctx.arc(ps.x, ps.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = a <= 1.15 ? C.blue : C.violet;
        ctx.lineWidth = 2.0;
        ctx.stroke();
        ctx.restore();
      }

      const fpLabelPos = ptOnRing(1.0, THETA_STAR);
      ctx.save();
      ctx.fillStyle = a <= 1.15 ? C.blueDark : C.violetDark;
      drawRichText(ctx, ['d(ζ*) = 0'], fpLabelPos.x + 9, fpLabelPos.y + 1, {
        size: 10,
        weight: '600',
        family: '"JetBrains Mono", monospace',
        align: 'left',
        baseline: 'middle'
      });
      ctx.restore();

      // 4. Landing point marker on Gamma
      const landPt = ptOnRing(1, THETA_START);
      ctx.save();
      ctx.beginPath();
      ctx.arc(landPt.x, landPt.y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = C.faint;
      ctx.fill();
      ctx.restore();

      // 5. Particle trail & live Adam bead
      const trailColor = a <= 1.10 ? C.blue : a <= 1.25 ? C.violet : C.amber;
      const haloColor =
        a <= 1.10
          ? 'rgba(20, 108, 167, 0.22)'
          : a <= 1.25
          ? 'rgba(108, 88, 166, 0.22)'
          : 'rgba(201, 122, 43, 0.22)';

      const tr = state.particle.trail;
      if (tr.length >= 2) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < tr.length; i++) {
          const p = ptOnRing(tr[i].r, tr[i].theta);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = trailColor;
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      const curP = ptOnRing(state.particle.r, state.particle.theta);
      ctx.save();
      ctx.beginPath();
      ctx.arc(curP.x, curP.y, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = haloColor;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(curP.x, curP.y, 4.8, 0, Math.PI * 2);
      ctx.fillStyle = trailColor;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.7;
      ctx.stroke();
      ctx.restore();

      // Compact typographic corner captions
      ctx.save();
      ctx.fillStyle = C.pinkDark;
      drawRichText(ctx, ['Γ: ∇', { sub: 'Γ' }, 'ℛ ≡ 0'], 9, 9, {
        size: 10,
        weight: '600',
        align: 'left',
        baseline: 'top'
      });

      ctx.fillStyle = trailColor;
      const statusTokens =
        a <= 1.05
          ? ['Drifts along Γ → d(ζ*) = 0']
          : a <= 1.22
          ? ['Crossover (η', { sup: 'α−1' }, ' fading)']
          : ['Frozen at landing point'];
      drawRichText(ctx, statusTokens, 9, h - 8, {
        size: 10,
        weight: '600',
        align: 'left',
        baseline: 'bottom'
      });
      ctx.restore();
    }

    function renderAll() {
      renderRuler();
      renderEma();
      renderMini();
    }

    function setAlpha(nextAlpha, forceResetParticle) {
      state.alpha = Math.max(1, Math.min(2, Math.round(nextAlpha * 100) / 100));
      alphaSlider.value = state.alpha.toFixed(2);
      state.ema = computeEmaCurve(signal.uBar, state.alpha);
      if (forceResetParticle || reducedMotion) {
        resetParticle(true);
      } else {
        // Keep particle alive on Gamma when scrubbing continuously so it visibly wakes up as α → 1!
        state.particle.age = Math.min(state.particle.age, 2.0);
      }
      updateTextUI();
      renderAll();
    }

    // DPR-aware ResizeObserver
    function resizeAll() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const specs = [
        { wrap: rulerWrap, canvas: rulerCanvas, ctx: rulerCtx, key: 'ruler', minW: 240, minH: 100 },
        { wrap: emaWrap, canvas: emaCanvas, ctx: emaCtx, key: 'ema', minW: 240, minH: 160 },
        { wrap: miniWrap, canvas: miniCanvas, ctx: miniCtx, key: 'mini', minW: 180, minH: 120 }
      ];
      for (const sp of specs) {
        const r = sp.wrap.getBoundingClientRect();
        const cw = Math.max(sp.minW, Math.round(r.width));
        const ch = Math.max(sp.minH, Math.round(r.height));
        sp.canvas.width = Math.round(cw * dpr);
        sp.canvas.height = Math.round(ch * dpr);
        sp.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        state.sizes[sp.key] = { w: cw, h: ch };
      }
      renderAll();
    }

    // RAF animation loop (automatically paused offscreen & respects prefers-reduced-motion)
    function tick(ts) {
      state.rafId = null;
      if (!state.visible || reducedMotion) return;

      const dt = state.lastTs ? Math.min(0.05, (ts - state.lastTs) / 1000) : 0.016;
      state.lastTs = ts;

      state.scanPhase = (state.scanPhase + dt * 0.14) % 1;
      stepParticle(dt);
      if (state.particle.age > 8.5) {
        resetParticle(false);
      }

      renderEma();
      renderMini();
      state.rafId = window.requestAnimationFrame(tick);
    }

    function ensureLoop() {
      if (state.visible && !reducedMotion && state.rafId === null) {
        state.lastTs = 0;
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
    alphaSlider.addEventListener('input', function () {
      setAlpha(parseFloat(alphaSlider.value), false);
    });

    for (const pill of snapPills) {
      pill.addEventListener('click', function () {
        const snap = parseFloat(pill.getAttribute('data-snap'));
        setAlpha(snap, true);
      });
    }

    replayMiniBtn.addEventListener('click', function () {
      resetParticle(reducedMotion);
      renderMini();
      ensureLoop();
    });

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(resizeAll);
      ro.observe(root);
    } else {
      window.addEventListener('resize', resizeAll);
    }

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        function (entries) {
          for (const e of entries) {
            state.visible = e.isIntersecting;
            if (state.visible) ensureLoop();
            else stopLoop();
          }
        },
        { threshold: 0.05 }
      );
      io.observe(root);
    }

    // Boot
    resetParticle(true);
    updateTextUI();
    resizeAll();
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
