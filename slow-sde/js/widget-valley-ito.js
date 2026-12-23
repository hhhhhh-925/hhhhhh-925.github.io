/**
 * Interactive Widget #2 (#widget-valley-ito)
 * Two linked high-DPR Canvas panels on the unified 2D variable-width valley:
 *   L(x, y) = 1/2 a(x) y^2,   a(x) = 4.6 exp(-1.35 x) + 0.55,   Gamma = {(x, 0)}.
 *
 * Panel A: Direct-manipulation "Kick-and-Project" geometry showing curved
 *          gradient-flow fibers Phi_x(x, y) = x - (a'(x) / (4 a(x))) y^2 = const
 *          turning symmetric zero-mean normal kicks into systematic flatward drift.
 * Panel B: Live discrete Monte Carlo simulations (12 parallel runs, Mulberry32 PRNG)
 *          vs. exact analytical Slow SDEs for SGD (Li-Wang-Arora 2022),
 *          SGDM Momentum with live Cancellation Identity Meter (Wang et al. 2024),
 *          and K-worker Local SGD with live Sharpness Boost Badge (Gu-Lyu-Huang-Arora 2023).
 */
(function () {
  'use strict';

  const MOUNT_ID = 'widget-valley-ito';
  const STYLE_ID = 'widget-valley-ito-styles';

  // Semantic v10 light-airy palette (mirrors styles/blog.css custom properties)
  const COL = {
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
    coralTint: '#F4C2B5',
    violet: '#6C58A6',
    violetDark: '#54418C',
    violetWash: '#F4F1FA',
    violetTint: '#ECE7F7',
    teal: '#2E9E8B',
    tealDark: '#1E7566',
    tealWash: '#EDF8F5'
  };

  // Exact analytical valley parameters: a(x) = A * exp(-KEXP * x) + C
  const VAL_A = 4.6;
  const VAL_K = 1.35;
  const VAL_C = 0.55;

  const X_MIN = 0.0;
  const X_MAX = 2.2;
  const Y_MIN = -1.25;
  const Y_MAX = 1.25;
  const X0_MIN = 0.15;
  const X0_MAX = 1.95;
  const DELTA_MIN = 0.30;
  const DELTA_MAX = 1.05;

  // Simulation setup: global batch B = 8, label-noise tau = 3.6 => tau/B = 0.45
  const T_MAX = 3.0;
  const X_SIM_INIT = 0.15;
  const GLOBAL_B = 8;
  const NOISE_TAU = 3.6;
  const TAU_OVER_B = NOISE_TAU / GLOBAL_B; // 0.45
  const N_RUNS = 12;
  const N_PLOT_PTS = 75;
  const K_OPTIONS = [1, 2, 4, 8];

  function aFn(x) {
    return VAL_A * Math.exp(-VAL_K * x) + VAL_C;
  }
  function apFn(x) {
    return -VAL_A * VAL_K * Math.exp(-VAL_K * x);
  }
  function curvRatio(x) {
    // -a'(x) / (4 a(x)) > 0
    return -apFn(x) / (4.0 * aFn(x));
  }
  function psiFn(z) {
    if (Math.abs(z) < 1e-5) {
      return 0.5 * z - (z * z) / 6.0 + (z * z * z) / 24.0;
    }
    return (Math.exp(-z) - 1.0 + z) / z;
  }

  // High-precision lookup table on [0, 3.6] for fast, exact discrete loops (<4ms)
  const LUT_N = 4096;
  const LUT_MAX = 3.6;
  const LUT_SCALE = LUT_N / LUT_MAX;
  const LUT_A = new Float64Array(LUT_N + 2);
  const LUT_AP = new Float64Array(LUT_N + 2);
  const LUT_SQRT_A = new Float64Array(LUT_N + 2);
  (function initLUT() {
    for (let i = 0; i <= LUT_N + 1; i++) {
      const x = i / LUT_SCALE;
      const e = Math.exp(-VAL_K * x);
      const av = VAL_A * e + VAL_C;
      LUT_A[i] = av;
      LUT_AP[i] = -VAL_A * VAL_K * e;
      LUT_SQRT_A[i] = Math.sqrt(av);
    }
  })();

  // Deterministic seeded PRNG (Mulberry32)
  function mulberry32(seed) {
    let s = seed >>> 0;
    return function next() {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // RK4 solver for the 1D analytical Slow SDE on [0, T_MAX]
  function solveSlowODE(xInit, nPts, rhsFn) {
    const out = new Float64Array(nPts + 1);
    out[0] = xInit;
    const dt = T_MAX / nPts;
    let x = xInit;
    for (let i = 0; i < nPts; i++) {
      const k1 = rhsFn(x);
      const k2 = rhsFn(x + 0.5 * dt * k1);
      const k3 = rhsFn(x + 0.5 * dt * k2);
      const k4 = rhsFn(x + dt * k3);
      x += (dt / 6.0) * (k1 + 2.0 * k2 + 2.0 * k3 + k4);
      out[i + 1] = x;
    }
    return out;
  }

  // Exact analytical SGD Slow SDE curve (shared across all 3 modes)
  const ODE_SGD = solveSlowODE(X_SIM_INIT, N_PLOT_PTS, function (x) {
    return -0.25 * TAU_OVER_B * apFn(x);
  });

  // Live discrete simulation: SGD (beta = 0) & SGDM (beta in [0, 0.90])
  function simulateSGDM(beta, seed) {
    const eta = 0.02;
    const steps = Math.round(T_MAX / (eta * eta)); // 7500 discrete steps
    const sampleStep = new Int32Array(N_PLOT_PTS + 1);
    for (let p = 0; p <= N_PLOT_PTS; p++) {
      sampleStep[p] = Math.round((p * steps) / N_PLOT_PTS);
    }

    const runs = new Array(N_RUNS);
    const mean = new Float64Array(N_PLOT_PTS + 1);
    const omb = 1.0 - beta;
    const sqTB = Math.sqrt(TAU_OVER_B);
    const isMomentum = beta > 1e-9;

    // Inline Mulberry32 state derived from seed
    const rngInit = mulberry32(seed);
    let s = (Math.floor(rngInit() * 0xFFFFFFFF) ^ 0x9E3779B9) >>> 0;

    for (let r = 0; r < N_RUNS; r++) {
      const traj = new Float64Array(N_PLOT_PTS + 1);
      let x = X_SIM_INIT;
      let y = 0.0;
      let mx = 0.0;
      let my = 0.0;
      traj[0] = x;
      mean[0] += x;
      let nextP = 1;
      let targetK = sampleStep[1];

      for (let k = 1; k <= steps; k++) {
        // Inline Mulberry32 step -> exact zero-mean unit-variance Rademacher label noise
        s = (s + 0x6D2B79F5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        const xi = ((t ^ (t >>> 14)) & 1) ? 1.0 : -1.0;

        const u = x <= 0 ? 0 : (x >= LUT_MAX ? LUT_N : x * LUT_SCALE);
        const idx = u | 0;
        const frac = u - idx;
        const ax = LUT_A[idx] + frac * (LUT_A[idx + 1] - LUT_A[idx]);
        const apx = LUT_AP[idx] + frac * (LUT_AP[idx + 1] - LUT_AP[idx]);
        const sqa = LUT_SQRT_A[idx] + frac * (LUT_SQRT_A[idx + 1] - LUT_SQRT_A[idx]);

        const gx = 0.5 * apx * y * y;
        const gy = ax * y + sqTB * sqa * xi;

        if (!isMomentum) {
          x -= eta * gx;
          y -= eta * gy;
        } else {
          mx = beta * mx + omb * gx;
          my = beta * my + omb * gy;
          x -= eta * mx;
          y -= eta * my;
        }

        if (k === targetK) {
          traj[nextP] = x;
          mean[nextP] += x;
          nextP++;
          targetK = nextP <= N_PLOT_PTS ? sampleStep[nextP] : -1;
        }
      }
      runs[r] = traj;
    }

    for (let p = 0; p <= N_PLOT_PTS; p++) {
      mean[p] /= N_RUNS;
    }

    return {
      runs: runs,
      mean: mean,
      odePrimary: ODE_SGD,
      odeBaseline: null,
      eta: eta,
      steps: steps,
      H: 1
    };
  }

  // Live discrete simulation: K-worker Local SGD with sync horizon alphaLoc = eta * H
  function simulateLocalSGD(K, alphaLoc, seed) {
    // Keep H >= 4 even at small alphaLoc = 0.05 while keeping total work fast (<10ms)
    const eta = Math.min(0.025, Math.max(0.0125, alphaLoc / 4.0));
    const H = Math.max(1, Math.round(alphaLoc / eta));
    const alphaEff = eta * H;
    const rounds = Math.max(1, Math.round(T_MAX / (H * eta * eta)));

    const odeLocal = solveSlowODE(X_SIM_INIT, N_PLOT_PTS, function (x) {
      const boost = 1.0 + (K - 1) * psiFn(2.0 * alphaLoc * aFn(x));
      return -0.25 * TAU_OVER_B * apFn(x) * boost;
    });

    const runs = new Array(N_RUNS);
    const mean = new Float64Array(N_PLOT_PTS + 1);
    const noiseScale = Math.sqrt(K * TAU_OVER_B);
    const invK = 1.0 / K;

    const rngInit = mulberry32(seed + K * 997 + Math.round(alphaLoc * 100) * 31);
    let s = (Math.floor(rngInit() * 0xFFFFFFFF) ^ 0x85EBCA6B) >>> 0;

    for (let r = 0; r < N_RUNS; r++) {
      const traj = new Float64Array(N_PLOT_PTS + 1);
      let xBar = X_SIM_INIT;
      let yBar = 0.0;
      traj[0] = xBar;
      mean[0] += xBar;

      // Record round-level trajectory and interpolate cleanly to uniform plot grid
      const roundX = new Float64Array(rounds + 1);
      roundX[0] = xBar;

      for (let rd = 1; rd <= rounds; rd++) {
        let sx = 0.0;
        let sy = 0.0;
        for (let w = 0; w < K; w++) {
          let x = xBar;
          let y = yBar;
          for (let h = 0; h < H; h++) {
            s = (s + 0x6D2B79F5) | 0;
            let t = Math.imul(s ^ (s >>> 15), 1 | s);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            const xi = ((t ^ (t >>> 14)) & 1) ? 1.0 : -1.0;

            const u = x <= 0 ? 0 : (x >= LUT_MAX ? LUT_N : x * LUT_SCALE);
            const idx = u | 0;
            const frac = u - idx;
            const ax = LUT_A[idx] + frac * (LUT_A[idx + 1] - LUT_A[idx]);
            const apx = LUT_AP[idx] + frac * (LUT_AP[idx + 1] - LUT_AP[idx]);
            const sqa = LUT_SQRT_A[idx] + frac * (LUT_SQRT_A[idx + 1] - LUT_SQRT_A[idx]);

            x -= eta * 0.5 * apx * y * y;
            y -= eta * (ax * y + noiseScale * sqa * xi);
          }
          sx += x;
          sy += y;
        }
        xBar = sx * invK;
        yBar = sy * invK;
        roundX[rd] = xBar;
      }

      for (let p = 1; p <= N_PLOT_PTS; p++) {
        const pos = (p * rounds) / N_PLOT_PTS;
        const i0 = Math.min(rounds - 1, Math.floor(pos));
        const f = pos - i0;
        const xv = roundX[i0] + f * (roundX[i0 + 1] - roundX[i0]);
        traj[p] = xv;
        mean[p] += xv;
      }
      runs[r] = traj;
    }

    for (let p = 0; p <= N_PLOT_PTS; p++) {
      mean[p] /= N_RUNS;
    }

    return {
      runs: runs,
      mean: mean,
      odePrimary: odeLocal,
      odeBaseline: ODE_SGD,
      eta: eta,
      steps: rounds * H,
      H: H,
      rounds: rounds,
      alphaEff: alphaEff
    };
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .wvi-root {
        background: var(--bg, #FFFFFF);
        border: 1px solid var(--rule, #E4E7EC);
        border-radius: 12px;
        overflow: hidden;
        font-family: var(--font-sans, "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
        color: var(--text, #2B313B);
        box-sizing: border-box;
      }
      .wvi-root *, .wvi-root *::before, .wvi-root *::after {
        box-sizing: border-box;
      }
      .wvi-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        align-items: stretch;
      }
      .wvi-panel {
        display: flex;
        flex-direction: column;
        min-width: 0;
        background: var(--bg, #FFFFFF);
      }
      .wvi-panel-a {
        border-right: 1px solid var(--rule, #E4E7EC);
      }
      .wvi-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        padding: 11px 14px 10px;
        border-bottom: 1px solid var(--rule, #E4E7EC);
        background: var(--panel-warm, #FAF8F5);
        min-height: 46px;
      }
      .wvi-title {
        font-size: 12.5px;
        font-weight: 600;
        letter-spacing: -0.01em;
        color: var(--ink, #11151C);
        line-height: 1.25;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .wvi-tag {
        display: inline-block;
        font-size: 10.5px;
        font-weight: 600;
        letter-spacing: 0.03em;
        text-transform: uppercase;
        padding: 1px 6px;
        border-radius: 4px;
      }
      .wvi-tag-a {
        background: var(--violet-wash, #F4F1FA);
        color: var(--violet-dark, #54418C);
      }
      .wvi-tag-b {
        background: var(--blue-wash, #EEF5FB);
        color: var(--blue-dark, #0E507D);
      }
      .wvi-hint {
        font-size: 11.5px;
        color: var(--muted, #5C6470);
        white-space: nowrap;
      }
      .wvi-controls-top {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .wvi-pills {
        display: inline-flex;
        background: var(--bg, #FFFFFF);
        border: 1px solid var(--rule, #E4E7EC);
        border-radius: 7px;
        padding: 2px;
        gap: 2px;
      }
      .wvi-pill {
        appearance: none;
        border: none;
        background: transparent;
        color: var(--muted, #5C6470);
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 500;
        padding: 4px 8px;
        border-radius: 5px;
        cursor: pointer;
        transition: background 0.14s ease, color 0.14s ease;
        line-height: 1.2;
        white-space: nowrap;
      }
      .wvi-pill:hover {
        color: var(--ink, #11151C);
        background: var(--panel, #F6F7F9);
      }
      .wvi-pill[aria-pressed="true"] {
        background: var(--blue-wash, #EEF5FB);
        color: var(--blue-dark, #0E507D);
        font-weight: 600;
      }
      .wvi-pill[data-mode="local"][aria-pressed="true"] {
        background: var(--teal-wash, #EDF8F5);
        color: var(--teal-dark, #1E7566);
      }
      .wvi-pill:focus-visible, .wvi-btn:focus-visible, .wvi-k-stop:focus-visible {
        outline: 2px solid var(--blue, #146CA7);
        outline-offset: 1px;
      }
      .wvi-btn {
        appearance: none;
        border: 1px solid var(--rule-2, #CDD3DC);
        background: var(--bg, #FFFFFF);
        color: var(--text, #2B313B);
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 500;
        padding: 4px 9px;
        border-radius: 6px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        line-height: 1.2;
        transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
      }
      .wvi-btn:hover {
        border-color: var(--blue, #146CA7);
        color: var(--blue-dark, #0E507D);
        background: var(--blue-wash, #EEF5FB);
      }
      .wvi-btn:active {
        transform: translateY(0.5px);
      }
      .wvi-canvas-wrap {
        position: relative;
        width: 100%;
        background: var(--bg, #FFFFFF);
        padding: 6px 8px 4px;
      }
      .wvi-canvas {
        display: block;
        width: 100%;
        touch-action: pan-y;
        border-radius: 4px;
      }
      .wvi-canvas:focus-visible {
        outline: 2px solid var(--pink, #D85E90);
        outline-offset: 2px;
      }
      .wvi-footer {
        margin-top: auto;
        border-top: 1px solid var(--rule, #E4E7EC);
        background: var(--panel, #F6F7F9);
        padding: 10px 14px 11px;
        font-size: 12px;
        line-height: 1.4;
      }
      .wvi-readout-row {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      .wvi-metric {
        background: var(--bg, #FFFFFF);
        border: 1px solid var(--rule, #E4E7EC);
        border-radius: 7px;
        padding: 6px 8px;
        min-width: 0;
      }
      .wvi-metric-coral {
        background: var(--coral-wash, #FDF3F0);
        border-color: var(--coral-tint, #F4C2B5);
      }
      .wvi-metric-teal {
        background: var(--teal-wash, #EDF8F5);
        border-color: rgba(46, 158, 139, 0.35);
      }
      .wvi-metric-label {
        font-size: 10.5px;
        color: var(--muted, #5C6470);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-bottom: 2px;
      }
      .wvi-metric-val {
        font-family: var(--font-mono, "JetBrains Mono", ui-monospace, SFMono-Regular, monospace);
        font-variant-numeric: tabular-nums;
        font-size: 13px;
        font-weight: 600;
        color: var(--ink, #11151C);
        white-space: nowrap;
      }
      .wvi-metric-val.is-blue { color: var(--blue-dark, #0E507D); }
      .wvi-metric-val.is-coral { color: var(--coral-dark, #B34B33); }
      .wvi-metric-val.is-violet { color: var(--violet-dark, #54418C); }
      .wvi-metric-val.is-teal { color: var(--teal-dark, #1E7566); }
      .wvi-metric-sub {
        font-size: 10px;
        color: var(--muted, #5C6470);
        margin-top: 1px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .wvi-subnote {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin-top: 7px;
        font-size: 11px;
        color: var(--muted, #5C6470);
        font-variant-numeric: tabular-nums;
      }
      .wvi-slider-group {
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .wvi-slider-row {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .wvi-slider-label {
        font-size: 11.5px;
        font-weight: 500;
        color: var(--text, #2B313B);
        white-space: nowrap;
        min-width: 110px;
      }
      .wvi-range {
        flex: 1;
        min-width: 80px;
        height: 4px;
        accent-color: var(--blue, #146CA7);
        cursor: pointer;
        margin: 0;
      }
      .wvi-range.is-teal {
        accent-color: var(--teal, #2E9E8B);
      }
      .wvi-slider-val {
        font-family: var(--font-mono, "JetBrains Mono", ui-monospace, SFMono-Regular, monospace);
        font-variant-numeric: tabular-nums;
        font-size: 12px;
        font-weight: 600;
        color: var(--ink, #11151C);
        min-width: 56px;
        text-align: right;
      }
      .wvi-k-stops {
        display: inline-flex;
        gap: 3px;
        margin-left: 2px;
      }
      .wvi-k-stop {
        appearance: none;
        border: 1px solid var(--rule, #E4E7EC);
        background: var(--bg, #FFFFFF);
        color: var(--muted, #5C6470);
        font-family: var(--font-mono, monospace);
        font-size: 11px;
        font-weight: 600;
        padding: 1px 6px;
        border-radius: 4px;
        cursor: pointer;
        line-height: 1.4;
      }
      .wvi-k-stop.is-active {
        background: var(--teal-wash, #EDF8F5);
        border-color: var(--teal, #2E9E8B);
        color: var(--teal-dark, #1E7566);
      }
      /* SGDM Cancellation Identity Meter */
      .wvi-cancel-meter {
        margin-top: 8px;
        background: var(--bg, #FFFFFF);
        border: 1px solid var(--rule, #E4E7EC);
        border-radius: 8px;
        padding: 7px 9px;
      }
      .wvi-cancel-head {
        font-size: 10.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: var(--muted, #5C6470);
        margin-bottom: 6px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .wvi-cancel-eq {
        display: grid;
        grid-template-columns: 1fr auto 1fr auto auto;
        align-items: center;
        gap: 6px;
      }
      .wvi-cancel-cell {
        min-width: 0;
      }
      .wvi-cancel-lbl {
        font-size: 10px;
        color: var(--muted, #5C6470);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .wvi-cancel-num {
        font-family: var(--font-mono, monospace);
        font-variant-numeric: tabular-nums;
        font-size: 12.5px;
        font-weight: 600;
        line-height: 1.3;
      }
      .wvi-bar-track {
        height: 4px;
        background: var(--panel, #F6F7F9);
        border-radius: 99px;
        overflow: hidden;
        margin-top: 3px;
      }
      .wvi-bar-fill {
        height: 100%;
        border-radius: 99px;
        transition: width 0.08s linear;
      }
      .wvi-op {
        font-size: 13px;
        font-weight: 600;
        color: var(--faint, #949CA8);
        padding: 0 1px;
      }
      .wvi-cancel-lock {
        background: var(--teal-wash, #EDF8F5);
        border: 1px solid rgba(46, 158, 139, 0.35);
        color: var(--teal-dark, #1E7566);
        border-radius: 6px;
        padding: 4px 8px;
        text-align: center;
      }
      .wvi-cancel-lock .wvi-cancel-lbl {
        color: var(--teal-dark, #1E7566);
        font-weight: 500;
      }
      .wvi-cancel-lock .wvi-cancel-num {
        font-size: 13.5px;
        font-weight: 700;
        color: var(--teal-dark, #1E7566);
      }
      /* Local SGD Boost Badge */
      .wvi-boost-row {
        margin-top: 8px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        background: var(--teal-wash, #EDF8F5);
        border: 1px solid rgba(46, 158, 139, 0.32);
        border-radius: 8px;
        padding: 6px 10px;
      }
      .wvi-boost-formula {
        font-size: 11px;
        color: var(--teal-dark, #1E7566);
        line-height: 1.35;
      }
      .wvi-boost-badge {
        font-family: var(--font-mono, monospace);
        font-variant-numeric: tabular-nums;
        font-size: 14.5px;
        font-weight: 700;
        color: var(--teal-dark, #1E7566);
        background: var(--bg, #FFFFFF);
        border: 1px solid rgba(46, 158, 139, 0.30);
        border-radius: 6px;
        padding: 3px 9px;
        white-space: nowrap;
      }
      /* SGD Mode compact summary */
      .wvi-sgd-summary {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      @media (max-width: 760px) {
        .wvi-grid {
          grid-template-columns: 1fr;
        }
        .wvi-panel-a {
          border-right: none;
          border-bottom: 1px solid var(--rule, #E4E7EC);
        }
        .wvi-readout-row {
          gap: 6px;
        }
        .wvi-slider-label {
          min-width: 92px;
        }
      }
      @media print {
        .wvi-btn, .wvi-hint {
          display: none !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function mountWidget() {
    const mount = document.getElementById(MOUNT_ID);
    if (!mount || mount.dataset.wviMounted === '1') return;
    mount.dataset.wviMounted = '1';

    injectStyles();

    // Remove fallback placeholder if present, keeping any <noscript> intact
    const placeholder = mount.querySelector('.widget-placeholder');
    if (placeholder) placeholder.remove();

    // Shared widget state
    const state = {
      x0: 0.48,
      delta: 0.82,
      mode: 'sgd', // 'sgd' | 'sgdm' | 'local'
      beta: 0.80,
      kIdx: 2, // index into K_OPTIONS [1, 2, 4, 8] -> K = 4
      alphaLoc: 0.50,
      seed: 20260417,
      dragTarget: null, // null | 'x0' | 'deltaPlus' | 'deltaMinus'
      hoverTarget: null,
      simData: null,
      sizeA: { w: 0, h: 0 },
      sizeB: { w: 0, h: 0 },
      rafPending: false
    };

    // Build clean semantic DOM
    const root = document.createElement('div');
    root.className = 'wvi-root';
    root.innerHTML = `
      <div class="wvi-grid">
        <div class="wvi-panel wvi-panel-a">
          <div class="wvi-head">
            <span class="wvi-title"><span class="wvi-tag wvi-tag-a">A</span>Kick-and-Project Geometry</span>
            <span class="wvi-hint">Drag <strong>x₀</strong> on Γ</span>
          </div>
          <div class="wvi-canvas-wrap" data-wrap="a">
            <canvas class="wvi-canvas" data-canvas="a" tabindex="0" role="slider"
              aria-label="Base point x0 along minimizer manifold Gamma"
              aria-valuemin="${X0_MIN}" aria-valuemax="${X0_MAX}" aria-valuenow="${state.x0}"></canvas>
          </div>
          <div class="wvi-footer" data-footer="a">
            <div class="wvi-readout-row">
              <div class="wvi-metric">
                <div class="wvi-metric-label">Gradient ∇L(x₀, 0)</div>
                <div class="wvi-metric-val">0.000</div>
                <div class="wvi-metric-sub" data-out="a-sharp">a(x₀) = 2.96</div>
              </div>
              <div class="wvi-metric">
                <div class="wvi-metric-label">Mean Kick 𝔼[δ]</div>
                <div class="wvi-metric-val is-blue">0.000</div>
                <div class="wvi-metric-sub" data-out="a-delta">±δ = ±0.82</div>
              </div>
              <div class="wvi-metric wvi-metric-coral">
                <div class="wvi-metric-label">Itô Shift 𝔼[ΔΦ]</div>
                <div class="wvi-metric-val is-coral" data-out="a-shift">+0.185</div>
                <div class="wvi-metric-sub" data-out="a-curv">−a′/4a = 0.275</div>
              </div>
            </div>
            <div class="wvi-subnote">
              <span>Zero gradient &amp; zero-mean kick still yield net flatward drift ΔΦ = −(a′/4a)δ².</span>
              <span data-out="a-x0-read">x₀ = 0.48</span>
            </div>
          </div>
        </div>

        <div class="wvi-panel wvi-panel-b">
          <div class="wvi-head">
            <span class="wvi-title"><span class="wvi-tag wvi-tag-b">B</span>Empirical vs. Slow SDE</span>
            <div class="wvi-controls-top">
              <div class="wvi-pills" role="group" aria-label="Optimizer regime">
                <button type="button" class="wvi-pill" data-mode="sgd" aria-pressed="true">SGD</button>
                <button type="button" class="wvi-pill" data-mode="sgdm" aria-pressed="false">SGDM</button>
                <button type="button" class="wvi-pill" data-mode="local" aria-pressed="false">Local SGD</button>
              </div>
              <button type="button" class="wvi-btn" data-action="resample" title="Draw fresh stochastic trajectories">↻ Resample</button>
            </div>
          </div>
          <div class="wvi-canvas-wrap" data-wrap="b">
            <canvas class="wvi-canvas" data-canvas="b" aria-label="Live empirical trajectories versus analytical Slow SDE"></canvas>
          </div>
          <div class="wvi-footer" data-footer="b"></div>
        </div>
      </div>
    `;
    mount.appendChild(root);

    const wrapA = root.querySelector('[data-wrap="a"]');
    const wrapB = root.querySelector('[data-wrap="b"]');
    const canvasA = root.querySelector('[data-canvas="a"]');
    const canvasB = root.querySelector('[data-canvas="b"]');
    const footerB = root.querySelector('[data-footer="b"]');
    const outSharp = root.querySelector('[data-out="a-sharp"]');
    const outDelta = root.querySelector('[data-out="a-delta"]');
    const outShift = root.querySelector('[data-out="a-shift"]');
    const outCurv = root.querySelector('[data-out="a-curv"]');
    const outX0Read = root.querySelector('[data-out="a-x0-read"]');
    const modePills = Array.from(root.querySelectorAll('.wvi-pill'));
    const resampleBtn = root.querySelector('[data-action="resample"]');

    // Panel A coordinate helpers (recomputed on each render from current canvas size)
    function getGeomA() {
      const w = state.sizeA.w || 400;
      const h = state.sizeA.h || 290;
      const padL = w < 340 ? 34 : 40;
      const padR = 16;
      const padT = 22;
      const padB = 32;
      const pw = Math.max(40, w - padL - padR);
      const ph = Math.max(40, h - padT - padB);
      return {
        w: w,
        h: h,
        padL: padL,
        padR: padR,
        padT: padT,
        padB: padB,
        pw: pw,
        ph: ph,
        toPx: function (x) { return padL + ((x - X_MIN) / (X_MAX - X_MIN)) * pw; },
        toPy: function (y) { return padT + ((Y_MAX - y) / (Y_MAX - Y_MIN)) * ph; },
        fromPx: function (px) { return X_MIN + ((px - padL) / pw) * (X_MAX - X_MIN); },
        fromPy: function (py) { return Y_MAX - ((py - padT) / ph) * (Y_MAX - Y_MIN); }
      };
    }

    function getGeomB() {
      const w = state.sizeB.w || 400;
      const h = state.sizeB.h || 290;
      const padL = w < 340 ? 36 : 42;
      const padR = 26;
      const padT = 22;
      const padB = 32;
      const pw = Math.max(40, w - padL - padR);
      const ph = Math.max(40, h - padT - padB);
      return {
        w: w,
        h: h,
        padL: padL,
        padR: padR,
        padT: padT,
        padB: padB,
        pw: pw,
        ph: ph,
        toPx: function (t) { return padL + (t / T_MAX) * pw; },
        toPy: function (x) { return padT + ((X_MAX - x) / (X_MAX - X_MIN)) * ph; }
      };
    }

    function drawArrowHead(ctx, x, y, angle, size, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-size, -size * 0.48);
      ctx.lineTo(-size * 0.78, 0);
      ctx.lineTo(-size, size * 0.48);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    }

    // Draw Panel A: Kick-and-Project Geometry
    function drawPanelA() {
      const g = getGeomA();
      if (g.w <= 0 || g.h <= 0) return;
      const ctx = canvasA.getContext('2d');
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Pure white background
      ctx.fillStyle = COL.bg;
      ctx.fillRect(0, 0, g.w, g.h);

      // Clip interior plot region for contours & fibers
      ctx.save();
      ctx.beginPath();
      ctx.rect(g.padL, g.padT, g.pw, g.ph);
      ctx.clip();

      // 1. Subtle valley iso-loss contour bands & hairlines for L(x,y) = 1/2 a(x) y^2
      const contourLevels = [0.09, 0.28, 0.60, 1.05, 1.65, 2.45, 3.45];
      const nX = 110;
      // Soft filled outer loss tint (pure white along valley floor, airy cool slate in high walls)
      for (let ci = contourLevels.length - 1; ci >= 0; ci--) {
        const Lc = contourLevels[ci];
        const alpha = 0.022 + ci * 0.012;
        // Upper wall above y = +sqrt(2Lc / a(x))
        ctx.beginPath();
        ctx.moveTo(g.toPx(X_MIN), g.padT);
        for (let i = 0; i <= nX; i++) {
          const x = X_MIN + (i / nX) * (X_MAX - X_MIN);
          const y = Math.min(Y_MAX + 0.05, Math.sqrt((2.0 * Lc) / aFn(x)));
          ctx.lineTo(g.toPx(x), g.toPy(y));
        }
        ctx.lineTo(g.toPx(X_MAX), g.padT);
        ctx.closePath();
        ctx.fillStyle = `rgba(100, 118, 148, ${alpha.toFixed(3)})`;
        ctx.fill();

        // Lower wall below y = -sqrt(2Lc / a(x))
        ctx.beginPath();
        ctx.moveTo(g.toPx(X_MIN), g.padT + g.ph);
        for (let i = 0; i <= nX; i++) {
          const x = X_MIN + (i / nX) * (X_MAX - X_MIN);
          const y = Math.max(Y_MIN - 0.05, -Math.sqrt((2.0 * Lc) / aFn(x)));
          ctx.lineTo(g.toPx(x), g.toPy(y));
        }
        ctx.lineTo(g.toPx(X_MAX), g.padT + g.ph);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp hairline iso-loss contours
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = 'rgba(148, 156, 168, 0.34)';
      for (let ci = 0; ci < contourLevels.length; ci++) {
        const Lc = contourLevels[ci];
        for (const sign of [1, -1]) {
          ctx.beginPath();
          let started = false;
          for (let i = 0; i <= nX; i++) {
            const x = X_MIN + (i / nX) * (X_MAX - X_MIN);
            const y = sign * Math.sqrt((2.0 * Lc) / aFn(x));
            const px = g.toPx(x);
            const py = g.toPy(y);
            if (!started) {
              ctx.moveTo(px, py);
              started = true;
            } else {
              ctx.lineTo(px, py);
            }
          }
          ctx.stroke();
        }
      }

      // 2. Family of muted violet gradient-flow fibers: x(y) = xFoot - curvRatio(xFoot) * y^2
      const fiberFeet = [0.22, 0.44, 0.66, 0.88, 1.10, 1.32, 1.54, 1.76, 1.98, 2.20, 2.40];
      const nY = 48;
      ctx.lineWidth = 1.15;
      ctx.strokeStyle = 'rgba(108, 88, 166, 0.32)';
      for (let fi = 0; fi < fiberFeet.length; fi++) {
        const xFoot = fiberFeet[fi];
        const coeff = curvRatio(Math.min(xFoot, X_MAX));
        ctx.beginPath();
        for (let j = 0; j <= nY; j++) {
          const y = Y_MIN + (j / nY) * (Y_MAX - Y_MIN);
          const x = xFoot - coeff * y * y;
          const px = g.toPx(x);
          const py = g.toPy(y);
          if (j === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Subtle directional flow ticks on selected background fibers
        if (fi === 1 || fi === 5 || fi === 8) {
          for (const sign of [1, -1]) {
            const yMid = sign * 0.92;
            const xMid = xFoot - coeff * yMid * yMid;
            if (xMid > X_MIN + 0.08 && xMid < X_MAX - 0.08) {
              const dy = -sign * 0.06;
              const dx = -2.0 * coeff * yMid * dy;
              const ang = Math.atan2(g.toPy(yMid + dy) - g.toPy(yMid), g.toPx(xMid + dx) - g.toPx(xMid));
              drawArrowHead(ctx, g.toPx(xMid), g.toPy(yMid), ang, 4.8, 'rgba(108, 88, 166, 0.45)');
            }
          }
        }
      }

      // 3. Minimizer manifold Gamma (y = 0) in rose-pink with soft halo
      const pyGamma = g.toPy(0);
      ctx.beginPath();
      ctx.moveTo(g.padL, pyGamma);
      ctx.lineTo(g.padL + g.pw, pyGamma);
      ctx.lineWidth = 7.5;
      ctx.strokeStyle = 'rgba(248, 215, 229, 0.72)';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(g.padL, pyGamma);
      ctx.lineTo(g.padL + g.pw, pyGamma);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = COL.pink;
      ctx.stroke();

      // Subtle linked marker showing where Panel B's mean trajectory lands at t = 3.0
      if (state.simData && state.simData.odePrimary) {
        const xEnd = state.simData.odePrimary[N_PLOT_PTS];
        if (xEnd >= X_MIN && xEnd <= X_MAX) {
          const pxEnd = g.toPx(xEnd);
          const colEnd = state.mode === 'local' ? COL.teal : COL.coral;
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(pxEnd, pyGamma - 9);
          ctx.lineTo(pxEnd, pyGamma + 9);
          ctx.lineWidth = 1.4;
          ctx.setLineDash([2, 2]);
          ctx.strokeStyle = colEnd;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = '600 9.5px "Inter", sans-serif';
          ctx.fillStyle = state.mode === 'local' ? COL.tealDark : COL.coralDark;
          ctx.textAlign = pxEnd > g.padL + g.pw - 42 ? 'right' : 'center';
          ctx.fillText('x(3)', pxEnd > g.padL + g.pw - 42 ? pxEnd - 4 : pxEnd, pyGamma + 19);
          ctx.restore();
        }
      }

      // 4. Interactive Kick-and-Project Construction at x0
      const x0 = state.x0;
      const delta = state.delta;
      const coeff0 = curvRatio(x0);
      const dPhi = coeff0 * delta * delta;
      const xLand = x0 + dPhi;

      const px0 = g.toPx(x0);
      const pxLand = g.toPx(xLand);
      const pyPlus = g.toPy(delta);
      const pyMinus = g.toPy(-delta);

      // Vertical symmetric kick stems (blue dashed)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(px0, pyGamma);
      ctx.lineTo(px0, pyPlus);
      ctx.moveTo(px0, pyGamma);
      ctx.lineTo(px0, pyMinus);
      ctx.lineWidth = 1.9;
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = COL.blue;
      ctx.stroke();
      ctx.restore();

      // Curved violet gradient-flow projection arcs from (x0, +/-delta) -> (xLand, 0)
      for (const sign of [1, -1]) {
        const nArc = 36;
        // Soft violet glow underneath
        ctx.beginPath();
        for (let i = 0; i <= nArc; i++) {
          const u = i / nArc; // 0 at kick, 1 at landing
          const y = sign * delta * (1.0 - u);
          const x = xLand - coeff0 * y * y;
          const px = g.toPx(x);
          const py = g.toPy(y);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineWidth = 5.5;
        ctx.strokeStyle = 'rgba(108, 88, 166, 0.14)';
        ctx.stroke();

        // Crisp violet arc
        ctx.lineWidth = 2.25;
        ctx.strokeStyle = COL.violet;
        ctx.stroke();

        // Mid-arc arrowhead pointing along flow toward (xLand, 0)
        const yA = sign * delta * 0.44;
        const xA = xLand - coeff0 * yA * yA;
        const dyA = -sign * 0.04;
        const dxA = -2.0 * coeff0 * yA * dyA;
        const angA = Math.atan2(g.toPy(yA + dyA) - g.toPy(yA), g.toPx(xA + dxA) - g.toPx(xA));
        drawArrowHead(ctx, g.toPx(xA), g.toPy(yA), angA, 7.2, COL.violetDark);
      }

      // Crisp horizontal coral drift arrow on Gamma from x0 to xLand
      const arrowStopX = Math.max(px0 + 6, pxLand - 7);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(px0 + 6, pyGamma);
      ctx.lineTo(arrowStopX, pyGamma);
      ctx.lineWidth = 6.2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(px0 + 6, pyGamma);
      ctx.lineTo(arrowStopX, pyGamma);
      ctx.lineWidth = 3.0;
      ctx.strokeStyle = COL.coral;
      ctx.stroke();
      drawArrowHead(ctx, pxLand - 4.5, pyGamma, 0, 7.6, COL.coral);
      ctx.restore();

      // Coral landing ring at Phi(theta_+/-) = (xLand, 0)
      ctx.beginPath();
      ctx.arc(pxLand, pyGamma, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(214, 101, 75, 0.16)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(pxLand, pyGamma, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = COL.bg;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = COL.coral;
      ctx.stroke();

      // Blue symmetric kick points theta_+ and theta_-
      for (const [pyPt, lbl, dyLbl, tag] of [
        [pyPlus, 'θ₊ (+δ)', -11, 'deltaPlus'],
        [pyMinus, 'θ₋ (−δ)', 16, 'deltaMinus']
      ]) {
        const isHot = state.hoverTarget === tag || state.dragTarget === tag;
        if (isHot) {
          ctx.beginPath();
          ctx.arc(px0, pyPt, 10.5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(20, 108, 167, 0.16)';
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(px0, pyPt, 5.6, 0, Math.PI * 2);
        ctx.fillStyle = COL.bg;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px0, pyPt, 4.3, 0, Math.PI * 2);
        ctx.fillStyle = COL.blue;
        ctx.fill();

        // Label with clean white halo
        ctx.font = '600 11px "Inter", sans-serif';
        const alignLeft = px0 < g.padL + g.pw * 0.72;
        ctx.textAlign = alignLeft ? 'left' : 'right';
        const lx = alignLeft ? px0 + 9 : px0 - 9;
        const ly = pyPt + (dyLbl > 0 ? 4 : 3);
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeText(lbl, lx, ly);
        ctx.fillStyle = COL.blueDark;
        ctx.fillText(lbl, lx, ly);
      }

      // Draggable base point handle x0 on Gamma
      const x0Hot = state.hoverTarget === 'x0' || state.dragTarget === 'x0';
      ctx.beginPath();
      ctx.arc(px0, pyGamma, x0Hot ? 14 : 11.5, 0, Math.PI * 2);
      ctx.fillStyle = x0Hot ? 'rgba(216, 94, 144, 0.24)' : 'rgba(216, 94, 144, 0.14)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px0, pyGamma, 7.2, 0, Math.PI * 2);
      ctx.fillStyle = COL.bg;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = COL.pinkDark;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(px0, pyGamma, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = COL.pink;
      ctx.fill();

      // Crisp floating labels for x0, Delta Phi, Phi(theta_+-)
      ctx.font = '600 11px "Inter", sans-serif';
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';

      // Label x0 slightly left-below handle
      ctx.textAlign = 'center';
      ctx.strokeText('x₀', px0, pyGamma + 21);
      ctx.fillStyle = COL.pinkDark;
      ctx.fillText('x₀', px0, pyGamma + 21);

      // Label Delta Phi above the coral drift arrow
      const midArrowX = 0.5 * (px0 + pxLand);
      ctx.font = '600 10.5px "Inter", sans-serif';
      ctx.strokeText('ΔΦ', midArrowX, pyGamma - 11);
      ctx.fillStyle = COL.coralDark;
      ctx.fillText('ΔΦ', midArrowX, pyGamma - 11);

      // Label Phi(theta_+-) next to coral ring
      const phiLabelRight = pxLand < g.padL + g.pw - 46;
      ctx.textAlign = phiLabelRight ? 'left' : 'right';
      const phiLx = phiLabelRight ? pxLand + 8 : pxLand - 8;
      ctx.strokeText('Φ(θ±)', phiLx, pyGamma - 11);
      ctx.fillStyle = COL.coralDark;
      ctx.fillText('Φ(θ±)', phiLx, pyGamma - 11);

      // Top corner topographic annotations (subtle, clean, never noisy)
      ctx.font = 'italic 10.5px "Source Serif 4", Georgia, serif';
      ctx.lineWidth = 3.0;
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.textAlign = 'left';
      const leftCornerTxt = g.w < 340 ? 'Sharp canyon' : 'Sharp canyon · bent fibers';
      ctx.strokeText(leftCornerTxt, g.padL + 7, g.padT + 14);
      ctx.fillStyle = COL.muted;
      ctx.fillText(leftCornerTxt, g.padL + 7, g.padT + 14);

      ctx.textAlign = 'right';
      const rightCornerTxt = g.w < 340 ? 'Flat basin' : 'Flat basin · straighter fibers';
      ctx.strokeText(rightCornerTxt, g.padL + g.pw - 7, g.padT + 14);
      ctx.fillStyle = COL.muted;
      ctx.fillText(rightCornerTxt, g.padL + g.pw - 7, g.padT + 14);

      // Subtle Gamma label at far right of pink line
      ctx.font = 'italic 600 11.5px "Source Serif 4", Georgia, serif';
      ctx.textAlign = 'right';
      ctx.strokeText('Γ', g.padL + g.pw - 6, pyGamma - 6);
      ctx.fillStyle = COL.pinkDark;
      ctx.fillText('Γ', g.padL + g.pw - 6, pyGamma - 6);

      ctx.restore(); // end clip

      // Academic Axes (bottom & left spines only, no top/right box!)
      ctx.strokeStyle = COL.rule2;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(g.padL, g.padT);
      ctx.lineTo(g.padL, g.padT + g.ph);
      ctx.lineTo(g.padL + g.pw, g.padT + g.ph);
      ctx.stroke();

      // X ticks
      ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = COL.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const xt of [0, 0.5, 1.0, 1.5, 2.0]) {
        const px = g.toPx(xt);
        ctx.beginPath();
        ctx.moveTo(px, g.padT + g.ph);
        ctx.lineTo(px, g.padT + g.ph + 4);
        ctx.strokeStyle = COL.rule2;
        ctx.stroke();
        ctx.fillText(xt.toFixed(1), px, g.padT + g.ph + 6);
      }

      // Y ticks
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (const yt of [-1.0, 0.0, 1.0]) {
        const py = g.toPy(yt);
        ctx.beginPath();
        ctx.moveTo(g.padL - 4, py);
        ctx.lineTo(g.padL, py);
        ctx.strokeStyle = COL.rule2;
        ctx.stroke();
        ctx.fillText(yt === 0 ? '0' : (yt > 0 ? '+1' : '−1'), g.padL - 7, py);
      }

      // Axis labels
      ctx.font = 'italic 11.5px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = COL.text;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('x (along Γ)', g.padL + g.pw, g.h - 2);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('y (normal)', g.padL + 3, 5);
    }

    // Draw Panel B: Live Empirical Trajectories vs Analytical Slow SDE
    function drawPanelB() {
      const g = getGeomB();
      if (g.w <= 0 || g.h <= 0 || !state.simData) return;
      const ctx = canvasB.getContext('2d');
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Pure white background
      ctx.fillStyle = COL.bg;
      ctx.fillRect(0, 0, g.w, g.h);

      // Faint dotted horizontal gridlines
      ctx.save();
      ctx.strokeStyle = '#EAEEF3';
      ctx.lineWidth = 1.0;
      ctx.setLineDash([2, 3]);
      for (const yv of [0.5, 1.0, 1.5, 2.0]) {
        const py = g.toPy(yv);
        ctx.beginPath();
        ctx.moveTo(g.padL, py);
        ctx.lineTo(g.padL + g.pw, py);
        ctx.stroke();
      }
      ctx.restore();

      // Clip plot area
      ctx.save();
      ctx.beginPath();
      ctx.rect(g.padL, g.padT, g.pw, g.ph);
      ctx.clip();

      const sim = state.simData;
      const isLocal = state.mode === 'local';

      // Linked horizontal rose-pink probe line at x0 from Panel A
      const pyX0 = g.toPy(state.x0);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(g.padL, pyX0);
      ctx.lineTo(g.padL + g.pw, pyX0);
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(216, 94, 144, 0.52)';
      ctx.stroke();
      ctx.restore();

      // 1. Optional muted-gray vanilla SGD (K=1) baseline in Local SGD mode
      if (isLocal && sim.odeBaseline) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= N_PLOT_PTS; i++) {
          const t = (i / N_PLOT_PTS) * T_MAX;
          const px = g.toPx(t);
          const py = g.toPy(sim.odeBaseline[i]);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineWidth = 1.7;
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = COL.faint;
        ctx.stroke();
        ctx.restore();
      }

      // 2. 12 live parallel Monte Carlo runs (translucent academic blue / teal)
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = isLocal ? 'rgba(20, 108, 167, 0.16)' : 'rgba(20, 108, 167, 0.18)';
      for (let r = 0; r < sim.runs.length; r++) {
        const traj = sim.runs[r];
        ctx.beginPath();
        for (let i = 0; i <= N_PLOT_PTS; i++) {
          const t = (i / N_PLOT_PTS) * T_MAX;
          const px = g.toPx(t);
          const py = g.toPy(traj[i]);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // 3. Solid dark-blue empirical mean
      ctx.beginPath();
      for (let i = 0; i <= N_PLOT_PTS; i++) {
        const t = (i / N_PLOT_PTS) * T_MAX;
        const px = g.toPx(t);
        const py = g.toPy(sim.mean[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = COL.blueDark;
      ctx.stroke();

      // 4. Exact analytical Slow SDE curve (dashed coral for SGD/SGDM, dashed teal for Local SGD)
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= N_PLOT_PTS; i++) {
        const t = (i / N_PLOT_PTS) * T_MAX;
        const px = g.toPx(t);
        const py = g.toPy(sim.odePrimary[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = isLocal ? COL.teal : COL.coral;
      ctx.stroke();
      ctx.restore();

      // Subtle rose-pink crossing dot where Slow SDE hits Panel A's x0
      const ode = sim.odePrimary;
      for (let i = 0; i < N_PLOT_PTS; i++) {
        if ((ode[i] <= state.x0 && ode[i + 1] >= state.x0) || (ode[i] >= state.x0 && ode[i + 1] <= state.x0)) {
          const denom = ode[i + 1] - ode[i];
          const frac = Math.abs(denom) > 1e-9 ? (state.x0 - ode[i]) / denom : 0;
          const tCross = ((i + frac) / N_PLOT_PTS) * T_MAX;
          const pxC = g.toPx(tCross);
          const pyC = g.toPy(state.x0);
          ctx.beginPath();
          ctx.arc(pxC, pyC, 4.4, 0, Math.PI * 2);
          ctx.fillStyle = COL.bg;
          ctx.fill();
          ctx.lineWidth = 2.0;
          ctx.strokeStyle = COL.pink;
          ctx.stroke();
          break;
        }
      }

      // Clean borderless inline legend (top-left of plot)
      const legendItems = [];
      if (state.mode === 'sgd') {
        legendItems.push({ color: COL.blueDark, dash: null, label: 'Empirical SGD mean (12 runs)' });
        legendItems.push({ color: COL.coral, dash: [6, 3], label: 'Analytical Slow SDE' });
      } else if (state.mode === 'sgdm') {
        legendItems.push({ color: COL.blueDark, dash: null, label: `Empirical SGDM mean (β=${state.beta.toFixed(2)})` });
        legendItems.push({ color: COL.coral, dash: [6, 3], label: 'Exact SGD Slow SDE (β-invariant)' });
      } else {
        const K = K_OPTIONS[state.kIdx];
        legendItems.push({ color: COL.blueDark, dash: null, label: `Empirical Local SGD (K=${K})` });
        legendItems.push({ color: COL.teal, dash: [6, 3], label: 'Local SGD Slow SDE' });
        legendItems.push({ color: COL.faint, dash: [4, 3], label: 'Vanilla SGD (K=1)' });
      }

      const legX = g.padL + 9;
      const legY = g.padT + 8;
      const lineH = 15;
      // Soft translucent white veil behind legend for spotless readability
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.fillRect(legX - 4, legY - 4, g.w < 340 ? 186 : 212, legendItems.length * lineH + 6);

      ctx.font = '500 10.5px "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (let li = 0; li < legendItems.length; li++) {
        const item = legendItems[li];
        const yRow = legY + li * lineH + 6;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(legX, yRow);
        ctx.lineTo(legX + 18, yRow);
        ctx.lineWidth = item.dash ? 2.2 : 2.3;
        if (item.dash) ctx.setLineDash(item.dash);
        ctx.strokeStyle = item.color;
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = COL.text;
        ctx.fillText(item.label, legX + 24, yRow + 0.5);
      }

      ctx.restore(); // end clip

      // Right-margin x0 probe pill outside clip so it never collides with curves
      ctx.font = '600 10px "Inter", sans-serif';
      ctx.fillStyle = COL.pinkDark;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('x₀', g.padL + g.pw + 4, pyX0);

      // Academic Axes (bottom & left spines only)
      ctx.strokeStyle = COL.rule2;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(g.padL, g.padT);
      ctx.lineTo(g.padL, g.padT + g.ph);
      ctx.lineTo(g.padL + g.pw, g.padT + g.ph);
      ctx.stroke();

      // X ticks (slow time t = k eta^2)
      ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = COL.muted;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const tt of [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0]) {
        const px = g.toPx(tt);
        ctx.beginPath();
        ctx.moveTo(px, g.padT + g.ph);
        ctx.lineTo(px, g.padT + g.ph + 4);
        ctx.strokeStyle = COL.rule2;
        ctx.stroke();
        if (g.w >= 340 || tt % 1.0 === 0) {
          ctx.fillText(tt.toFixed(1), px, g.padT + g.ph + 6);
        }
      }

      // Y ticks (manifold progress x(t))
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (const yv of [0.0, 0.5, 1.0, 1.5, 2.0]) {
        const py = g.toPy(yv);
        ctx.beginPath();
        ctx.moveTo(g.padL - 4, py);
        ctx.lineTo(g.padL, py);
        ctx.strokeStyle = COL.rule2;
        ctx.stroke();
        ctx.fillText(yv.toFixed(1), g.padL - 7, py);
      }

      // Axis labels
      ctx.font = 'italic 11.5px "Source Serif 4", Georgia, serif';
      ctx.fillStyle = COL.text;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('slow time t = kη²', g.padL + g.pw, g.h - 2);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('manifold progress x(t)', g.padL + 3, 5);
    }

    function updateReadoutA() {
      const a0 = aFn(state.x0);
      const ratio = curvRatio(state.x0);
      const dPhi = ratio * state.delta * state.delta;

      outSharp.textContent = `a(x₀) = ${a0.toFixed(2)}`;
      outDelta.textContent = `±δ = ±${state.delta.toFixed(2)}`;
      outShift.textContent = `+${dPhi.toFixed(3)}`;
      outCurv.textContent = `−a′/4a = ${ratio.toFixed(3)}`;
      outX0Read.textContent = `x₀ = ${state.x0.toFixed(2)}`;
      canvasA.setAttribute('aria-valuenow', state.x0.toFixed(2));
    }

    function renderFooterB() {
      const sim = state.simData;
      const empEnd = sim ? sim.mean[N_PLOT_PTS] : 0;
      const odeEnd = sim ? sim.odePrimary[N_PLOT_PTS] : 0;

      if (state.mode === 'sgd') {
        footerB.innerHTML = `
          <div class="wvi-sgd-summary">
            <div class="wvi-metric">
              <div class="wvi-metric-label">Label-Noise SGD Slow SDE</div>
              <div class="wvi-metric-val is-coral">ẋ = −(τ/4B)·a′(x)</div>
              <div class="wvi-metric-sub">η = ${sim.eta.toFixed(3)}, ${sim.steps.toLocaleString()} steps × ${N_RUNS} runs</div>
            </div>
            <div class="wvi-metric">
              <div class="wvi-metric-label">Endpoint Agreement at t = 3.0</div>
              <div class="wvi-metric-val is-blue">${empEnd.toFixed(3)} <span style="color:var(--muted,#5C6470);font-weight:400;">vs.</span> <span style="color:var(--coral-dark,#B34B33);">${odeEnd.toFixed(3)}</span></div>
              <div class="wvi-metric-sub">Empirical mean vs. analytical ODE</div>
            </div>
          </div>
          <div class="wvi-subnote">
            <span>Pure normal noise σ²(x) = τa(x)/B drives deterministic flatward flow along Γ.</span>
            <span>|err| = ${Math.abs(empEnd - odeEnd).toFixed(3)}</span>
          </div>
        `;
      } else if (state.mode === 'sgdm') {
        const beta = state.beta;
        const vShrink = (1.0 - beta) / (1.0 + beta);
        const ibpMult = 0.5 + beta / (1.0 - beta);
        const prod = ibpMult * vShrink;
        const shrinkPct = Math.max(4, Math.min(100, vShrink * 100));
        const ibpPct = Math.max(5, Math.min(100, (ibpMult / 9.5) * 100));

        footerB.innerHTML = `
          <div class="wvi-slider-group">
            <div class="wvi-slider-row">
              <label class="wvi-slider-label" for="wvi-beta-slider">Momentum β</label>
              <input id="wvi-beta-slider" class="wvi-range" type="range" min="0" max="0.90" step="0.01" value="${beta.toFixed(2)}" />
              <span class="wvi-slider-val" data-out="beta-val">${beta.toFixed(2)}</span>
            </div>
          </div>
          <div class="wvi-cancel-meter" aria-live="polite">
            <div class="wvi-cancel-head">
              <span>Momentum Cancellation Identity (η = γ/(1−β))</span>
              <span style="font-family:var(--font-mono,monospace);font-weight:500;">mean ${empEnd.toFixed(3)} ≈ ODE ${odeEnd.toFixed(3)}</span>
            </div>
            <div class="wvi-cancel-eq">
              <div class="wvi-cancel-cell">
                <div class="wvi-cancel-lbl">Vel. shrink (1−β)/(1+β)</div>
                <div class="wvi-cancel-num is-blue" data-out="m-shrink">${vShrink.toFixed(3)}</div>
                <div class="wvi-bar-track"><div class="wvi-bar-fill" data-out="bar-shrink" style="width:${shrinkPct.toFixed(1)}%;background:${COL.blue};"></div></div>
              </div>
              <span class="wvi-op">×</span>
              <div class="wvi-cancel-cell">
                <div class="wvi-cancel-lbl">IBP factor ½ + β/(1−β)</div>
                <div class="wvi-cancel-num is-violet" data-out="m-ibp">${ibpMult.toFixed(3)}</div>
                <div class="wvi-bar-track"><div class="wvi-bar-fill" data-out="bar-ibp" style="width:${ibpPct.toFixed(1)}%;background:${COL.violet};"></div></div>
              </div>
              <span class="wvi-op">=</span>
              <div class="wvi-cancel-lock">
                <div class="wvi-cancel-lbl">Net</div>
                <div class="wvi-cancel-num" data-out="m-prod">${prod.toFixed(3)}</div>
              </div>
            </div>
          </div>
        `;

        const betaSlider = footerB.querySelector('#wvi-beta-slider');
        betaSlider.addEventListener('input', function () {
          state.beta = parseFloat(betaSlider.value);
          scheduleSimAndDraw();
        });
      } else {
        const K = K_OPTIONS[state.kIdx];
        const aX0 = aFn(state.x0);
        const psiVal = psiFn(2.0 * state.alphaLoc * aX0);
        const boost = 1.0 + (K - 1) * psiVal;

        footerB.innerHTML = `
          <div class="wvi-slider-group">
            <div class="wvi-slider-row">
              <label class="wvi-slider-label" for="wvi-k-slider">Workers K</label>
              <input id="wvi-k-slider" class="wvi-range is-teal" type="range" min="0" max="3" step="1" value="${state.kIdx}" />
              <div class="wvi-k-stops" role="group" aria-label="Worker count presets">
                ${K_OPTIONS.map((kv, idx) => `<button type="button" class="wvi-k-stop${idx === state.kIdx ? ' is-active' : ''}" data-kidx="${idx}">${kv}</button>`).join('')}
              </div>
            </div>
            <div class="wvi-slider-row">
              <label class="wvi-slider-label" for="wvi-alpha-slider">Sync α<sub>loc</sub> = ηH</label>
              <input id="wvi-alpha-slider" class="wvi-range is-teal" type="range" min="0.05" max="1.50" step="0.05" value="${state.alphaLoc.toFixed(2)}" />
              <span class="wvi-slider-val" data-out="alpha-val">${state.alphaLoc.toFixed(2)}</span>
            </div>
          </div>
          <div class="wvi-boost-row" aria-live="polite">
            <div class="wvi-boost-formula">
              <strong>Sharpness Boost at x₀ = <span data-out="b-x0">${state.x0.toFixed(2)}</span></strong><br/>
              1 + (K−1)ψ(2α<sub>loc</sub>a(x₀)) · ψ = <span data-out="b-psi">${psiVal.toFixed(3)}</span> · H = <span data-out="b-h">${sim.H}</span>
            </div>
            <div class="wvi-boost-badge" data-out="b-val">${boost.toFixed(2)}×</div>
          </div>
        `;

        const kSlider = footerB.querySelector('#wvi-k-slider');
        const alphaSlider = footerB.querySelector('#wvi-alpha-slider');
        const kStops = Array.from(footerB.querySelectorAll('.wvi-k-stop'));

        kSlider.addEventListener('input', function () {
          state.kIdx = parseInt(kSlider.value, 10);
          scheduleSimAndDraw();
        });
        kStops.forEach(function (btn) {
          btn.addEventListener('click', function () {
            state.kIdx = parseInt(btn.dataset.kidx, 10);
            scheduleSimAndDraw();
          });
        });
        alphaSlider.addEventListener('input', function () {
          state.alphaLoc = parseFloat(alphaSlider.value);
          scheduleSimAndDraw();
        });
      }
    }

    // Fast in-place update for live dragging without rebuilding inputs (preserves slider focus!)
    function updateFooterBValuesOnly() {
      const sim = state.simData;
      if (!sim) return;
      const empEnd = sim.mean[N_PLOT_PTS];
      const odeEnd = sim.odePrimary[N_PLOT_PTS];

      if (state.mode === 'sgd') {
        renderFooterB();
      } else if (state.mode === 'sgdm') {
        const beta = state.beta;
        const vShrink = (1.0 - beta) / (1.0 + beta);
        const ibpMult = 0.5 + beta / (1.0 - beta);
        const prod = ibpMult * vShrink;
        const elBeta = footerB.querySelector('[data-out="beta-val"]');
        if (!elBeta) {
          renderFooterB();
          return;
        }
        elBeta.textContent = beta.toFixed(2);
        footerB.querySelector('[data-out="m-shrink"]').textContent = vShrink.toFixed(3);
        footerB.querySelector('[data-out="m-ibp"]').textContent = ibpMult.toFixed(3);
        footerB.querySelector('[data-out="m-prod"]').textContent = prod.toFixed(3);
        footerB.querySelector('[data-out="bar-shrink"]').style.width = `${Math.max(4, Math.min(100, vShrink * 100)).toFixed(1)}%`;
        footerB.querySelector('[data-out="bar-ibp"]').style.width = `${Math.max(5, Math.min(100, (ibpMult / 9.5) * 100)).toFixed(1)}%`;
        const headRight = footerB.querySelector('.wvi-cancel-head span:last-child');
        if (headRight) headRight.textContent = `mean ${empEnd.toFixed(3)} ≈ ODE ${odeEnd.toFixed(3)}`;
      } else {
        const elVal = footerB.querySelector('[data-out="b-val"]');
        if (!elVal) {
          renderFooterB();
          return;
        }
        const K = K_OPTIONS[state.kIdx];
        const aX0 = aFn(state.x0);
        const psiVal = psiFn(2.0 * state.alphaLoc * aX0);
        const boost = 1.0 + (K - 1) * psiVal;
        const kSlider = footerB.querySelector('#wvi-k-slider');
        if (kSlider) kSlider.value = String(state.kIdx);
        footerB.querySelectorAll('.wvi-k-stop').forEach(function (btn) {
          btn.classList.toggle('is-active', parseInt(btn.dataset.kidx, 10) === state.kIdx);
        });
        footerB.querySelector('[data-out="alpha-val"]').textContent = state.alphaLoc.toFixed(2);
        footerB.querySelector('[data-out="b-x0"]').textContent = state.x0.toFixed(2);
        footerB.querySelector('[data-out="b-psi"]').textContent = psiVal.toFixed(3);
        footerB.querySelector('[data-out="b-h"]').textContent = String(sim.H);
        elVal.textContent = `${boost.toFixed(2)}×`;
      }
    }

    function runSimulation() {
      if (state.mode === 'sgd') {
        state.simData = simulateSGDM(0.0, state.seed);
      } else if (state.mode === 'sgdm') {
        state.simData = simulateSGDM(state.beta, state.seed);
      } else {
        state.simData = simulateLocalSGD(K_OPTIONS[state.kIdx], state.alphaLoc, state.seed);
      }
    }

    function scheduleSimAndDraw() {
      if (state.rafPending) return;
      state.rafPending = true;
      window.requestAnimationFrame(function () {
        state.rafPending = false;
        runSimulation();
        updateFooterBValuesOnly();
        drawPanelA();
        drawPanelB();
      });
    }

    function drawLinkedPanels() {
      updateReadoutA();
      if (state.mode === 'local') {
        updateFooterBValuesOnly();
      }
      drawPanelA();
      drawPanelB();
    }

    // Mode pill switching
    modePills.forEach(function (pill) {
      pill.addEventListener('click', function () {
        const nextMode = pill.dataset.mode;
        if (nextMode === state.mode) return;
        state.mode = nextMode;
        modePills.forEach(function (p) {
          p.setAttribute('aria-pressed', p.dataset.mode === nextMode ? 'true' : 'false');
        });
        runSimulation();
        renderFooterB();
        drawPanelA();
        drawPanelB();
      });
    });

    // Resample button
    resampleBtn.addEventListener('click', function () {
      state.seed = (state.seed + 104729) >>> 0;
      runSimulation();
      updateFooterBValuesOnly();
      drawPanelA();
      drawPanelB();
    });

    // Panel A direct manipulation: pointer drag + keyboard ArrowLeft/Right
    function getLocalCoords(canvas, evt) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: evt.clientX - rect.left,
        y: evt.clientY - rect.top
      };
    }

    function hitTestA(pt) {
      const g = getGeomA();
      const px0 = g.toPx(state.x0);
      const pyGamma = g.toPy(0);
      const pyPlus = g.toPy(state.delta);
      const pyMinus = g.toPy(-state.delta);

      if (Math.hypot(pt.x - px0, pt.y - pyGamma) <= 22) return 'x0';
      if (Math.hypot(pt.x - px0, pt.y - pyPlus) <= 18) return 'deltaPlus';
      if (Math.hypot(pt.x - px0, pt.y - pyMinus) <= 18) return 'deltaMinus';
      if (Math.abs(pt.y - pyGamma) <= 22 && pt.x >= g.padL && pt.x <= g.padL + g.pw) return 'x0';
      return null;
    }

    function updateCursorA() {
      if (state.dragTarget === 'x0') {
        canvasA.style.cursor = 'grabbing';
      } else if (state.dragTarget === 'deltaPlus' || state.dragTarget === 'deltaMinus') {
        canvasA.style.cursor = 'ns-resize';
      } else if (state.hoverTarget === 'x0') {
        canvasA.style.cursor = 'grab';
      } else if (state.hoverTarget === 'deltaPlus' || state.hoverTarget === 'deltaMinus') {
        canvasA.style.cursor = 'ns-resize';
      } else {
        canvasA.style.cursor = 'pointer';
      }
    }

    canvasA.addEventListener('pointerdown', function (evt) {
      const pt = getLocalCoords(canvasA, evt);
      const g = getGeomA();
      const hit = hitTestA(pt);
      if (hit) {
        state.dragTarget = hit;
      } else if (pt.x >= g.padL && pt.x <= g.padL + g.pw && pt.y >= g.padT && pt.y <= g.padT + g.ph) {
        state.dragTarget = 'x0';
        state.x0 = Math.max(X0_MIN, Math.min(X0_MAX, g.fromPx(pt.x)));
      } else {
        return;
      }
      canvasA.focus({ preventScroll: true });
      if (canvasA.setPointerCapture) {
        try { canvasA.setPointerCapture(evt.pointerId); } catch (_) { /* ignore */ }
      }
      canvasA.style.touchAction = 'none';
      updateCursorA();
      drawLinkedPanels();
    });

    canvasA.addEventListener('pointermove', function (evt) {
      const pt = getLocalCoords(canvasA, evt);
      const g = getGeomA();
      if (state.dragTarget) {
        if (state.dragTarget === 'x0') {
          state.x0 = Math.max(X0_MIN, Math.min(X0_MAX, g.fromPx(pt.x)));
        } else {
          const yVal = Math.abs(g.fromPy(pt.y));
          state.delta = Math.max(DELTA_MIN, Math.min(DELTA_MAX, yVal));
        }
        drawLinkedPanels();
      } else {
        const nextHover = hitTestA(pt);
        if (nextHover !== state.hoverTarget) {
          state.hoverTarget = nextHover;
          updateCursorA();
          drawPanelA();
        }
      }
    });

    function endDragA(evt) {
      if (!state.dragTarget) return;
      state.dragTarget = null;
      canvasA.style.touchAction = 'pan-y';
      if (evt && canvasA.releasePointerCapture) {
        try { canvasA.releasePointerCapture(evt.pointerId); } catch (_) { /* ignore */ }
      }
      updateCursorA();
      drawPanelA();
    }
    canvasA.addEventListener('pointerup', endDragA);
    canvasA.addEventListener('pointercancel', endDragA);
    canvasA.addEventListener('pointerleave', function () {
      if (!state.dragTarget && state.hoverTarget !== null) {
        state.hoverTarget = null;
        updateCursorA();
        drawPanelA();
      }
    });

    canvasA.addEventListener('keydown', function (evt) {
      const step = evt.shiftKey ? 0.01 : 0.05;
      let handled = true;
      if (evt.key === 'ArrowLeft') {
        state.x0 = Math.max(X0_MIN, state.x0 - step);
      } else if (evt.key === 'ArrowRight') {
        state.x0 = Math.min(X0_MAX, state.x0 + step);
      } else if (evt.key === 'Home') {
        state.x0 = X0_MIN;
      } else if (evt.key === 'End') {
        state.x0 = X0_MAX;
      } else if (evt.key === 'ArrowUp') {
        state.delta = Math.min(DELTA_MAX, state.delta + 0.05);
      } else if (evt.key === 'ArrowDown') {
        state.delta = Math.max(DELTA_MIN, state.delta - 0.05);
      } else {
        handled = false;
      }
      if (handled) {
        evt.preventDefault();
        drawLinkedPanels();
      }
    });

    // High-DPR responsive sizing via ResizeObserver
    function resizeCanvas(wrap, canvas, sizeObj) {
      const rect = wrap.getBoundingClientRect();
      const innerW = Math.floor(rect.width - 16); // subtract horizontal padding
      if (innerW <= 0) return false;
      const targetH = Math.round(Math.min(312, Math.max(246, innerW * 0.72)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      if (sizeObj.w === innerW && sizeObj.h === targetH && canvas.width === Math.round(innerW * dpr)) {
        return false;
      }
      sizeObj.w = innerW;
      sizeObj.h = targetH;
      canvas.width = Math.round(innerW * dpr);
      canvas.height = Math.round(targetH * dpr);
      canvas.style.width = innerW + 'px';
      canvas.style.height = targetH + 'px';
      return true;
    }

    function syncSizesAndDraw() {
      const chA = resizeCanvas(wrapA, canvasA, state.sizeA);
      const chB = resizeCanvas(wrapB, canvasB, state.sizeB);
      if (chA || chB) {
        drawPanelA();
        drawPanelB();
      }
    }

    // Initial simulation + render
    runSimulation();
    updateReadoutA();
    renderFooterB();
    syncSizesAndDraw();
    drawPanelA();
    drawPanelB();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(function () {
        syncSizesAndDraw();
      });
      ro.observe(wrapA);
      ro.observe(wrapB);
    } else {
      window.addEventListener('resize', syncSizesAndDraw);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountWidget);
  } else {
    mountWidget();
  }
})();
