/**
 * Hero 3D Minimizer Manifold — Architectural Matte-Vellum Canvas Renderer
 *
 * Interactive 360°-rotatable & live-simulated 3D minimizer manifold for:
 * "Slow SDEs Near a Minimizer Manifold: From Katzenberger (1991) to Adam's Implicit Bias"
 *
 * Visual DNA: Pure paper-white (#FFFFFF) matte architectural vellum with dynamic
 * normal-sign (N · V_cam) interior/front-lip separation, offscreen scratch-canvas
 * seamless alpha compositing (α=0.94 back / α=0.46 front), ruled ribs, fanning
 * iso-loss contours, diagonal-hatched sharp-vs-flat end-cutaways, and zero plastic shading.
 *
 * Zero external runtime dependencies (optionally enhances math pins via window.katex).
 */
(function () {
  'use strict';

  const MOUNT_ID = 'hero-manifold-3d';
  const STYLE_ID = 'hero-manifold-3d-styles';
  const DEG = Math.PI / 180;

  // =========================================================================
  // 1. EXACT ACADEMIC PALETTE (make_fig1_v10.py + CONTRACT.md)
  // =========================================================================
  const PAL = {
    bg: '#FFFFFF',
    ink: '#111111',
    line: '#2B2B2B',
    cutawayEdge: '#262626',
    muted: '#555555',
    hatch: '#A3A3A3',
    ribHi: '#BEBEBE',
    ribLo: '#D99BB6',
    lon: '#D4D4D4',
    floorFill: '#FCFCFC',
    floorEdge: '#CCCCCC',
    floorGrid: '#E5E5E5',
    pink: '#D85E90',
    pinkDark: '#B54172',
    pinkHalo: '#F8D7E5',
    pinkMist: [249, 220, 232], // #F9DCE8
    blue: '#146CA7',
    blueDark: '#0E507D',
    blueTint: '#B9D8EE',
    coral: '#D6654B',
    coralDark: '#B34B33',
    coralTint: '#F4C2B5',
    violet: '#6C58A6',
    violetDark: '#54418C',
    violetTint: '#ECE7F7',
    teal: '#2E9E8B',
    tealDark: '#1E7566',
    tealWash: '#EDF8F5',
    amber: '#C97A2B'
  };

  // =========================================================================
  // 2. EXACT 3D CURVED LEVEL MINIMIZER VALLEY GEOMETRY
  // =========================================================================
  const Z0 = 0.36;
  const K_MIN = 0.72;
  const K_SPAN = 4.68; // kappa(0) = 5.40, kappa(1) = 0.72 (7.5x sharp-to-flat ratio)
  const K_POW = 1.75;
  const V_MIN = -0.70;
  const V_MAX = 1.00;
  const V_TROUGH = 0.32;
  const ISO_LEVELS = [0.12, 0.35, 0.70];
  const N_U = 46;

  // Build v-grid with exact stations at -0.70, -0.32, 0.00, +0.32, +1.00
  function buildVGrid() {
    const segs = [
      [-0.70, -0.32, 5],
      [-0.32, 0.00, 5],
      [0.00, 0.32, 5],
      [0.32, 1.00, 9]
    ];
    const out = [];
    for (let s = 0; s < segs.length; s++) {
      const [a, b, n] = segs[s];
      for (let i = (s === 0 ? 0 : 1); i <= n; i++) {
        out.push(a + (b - a) * (i / n));
      }
    }
    return out;
  }
  const V_GRID = buildVGrid();
  const N_V = V_GRID.length - 1;

  function kappa(u) {
    const t = Math.max(0, 1 - u);
    return K_MIN + K_SPAN * Math.pow(t, K_POW);
  }

  function kappaPrime(u) {
    const t = Math.max(0, 1 - u);
    return -K_POW * K_SPAN * Math.pow(t, K_POW - 1);
  }

  function rimHeight(u) {
    return 1.42 - 0.48 * u;
  }

  function halfWidth(u) {
    return Math.sqrt((2 * rimHeight(u)) / kappa(u));
  }

  function manifoldCenter(u) {
    const x = 3.60 * u - 1.80;
    const phase = 1.20 * Math.PI * u - 0.15;
    const y = 0.28 * Math.sin(phase);
    const dx = 3.60;
    const dy = 0.28 * 1.20 * Math.PI * Math.cos(phase);
    const len = Math.hypot(dx, dy);
    const tx = dx / len;
    const ty = dy / len;
    // Unit horizontal normal pointing toward +y (back wall v > 0)
    return { x, y, z: Z0, tx, ty, nx: -ty, ny: tx };
  }

  function surfacePointFromUS(u, s, zOffset) {
    const c = manifoldCenter(u);
    const k = kappa(u);
    return [
      c.x + s * c.nx,
      c.y + s * c.ny,
      Z0 + 0.5 * k * s * s + (zOffset || 0)
    ];
  }

  function surfacePointFromUV(u, v, zOffset) {
    return surfacePointFromUS(u, halfWidth(u) * v, zOffset);
  }

  // Precompute static 3D vertex mesh & quad normals once
  function buildSurfaceMesh() {
    const uVals = new Float64Array(N_U + 1);
    for (let i = 0; i <= N_U; i++) uVals[i] = i / N_U;

    const verts = [];
    for (let i = 0; i <= N_U; i++) {
      const row = [];
      const u = uVals[i];
      const w = halfWidth(u);
      const c = manifoldCenter(u);
      const k = kappa(u);
      for (let j = 0; j <= N_V; j++) {
        const v = V_GRID[j];
        const s = w * v;
        row.push([
          c.x + s * c.nx,
          c.y + s * c.ny,
          Z0 + 0.5 * k * s * s
        ]);
      }
      verts.push(row);
    }

    const quads = [];
    for (let i = 0; i < N_U; i++) {
      for (let j = 0; j < N_V; j++) {
        const p00 = verts[i][j];
        const p10 = verts[i + 1][j];
        const p11 = verts[i + 1][j + 1];
        const p01 = verts[i][j + 1];

        // Upward interior normal via diagonal cross product: (p11 - p00) x (p01 - p10)
        const d1x = p11[0] - p00[0], d1y = p11[1] - p00[1], d1z = p11[2] - p00[2];
        const d2x = p01[0] - p10[0], d2y = p01[1] - p10[1], d2z = p01[2] - p10[2];
        let nx = d1y * d2z - d1z * d2y;
        let ny = d1z * d2x - d1x * d2z;
        let nz = d1x * d2y - d1y * d2x;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen; ny /= nLen; nz /= nLen;
        if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }

        const mx = 0.25 * (p00[0] + p10[0] + p11[0] + p01[0]);
        const my = 0.25 * (p00[1] + p10[1] + p11[1] + p01[1]);
        const mz = 0.25 * (p00[2] + p10[2] + p11[2] + p01[2]);
        const vMid = 0.5 * (V_GRID[j] + V_GRID[j + 1]);

        quads.push({
          i, j,
          n: [nx, ny, nz],
          mid: [mx, my, mz],
          vMid,
          isTrough: Math.abs(vMid) <= V_TROUGH + 1e-6,
          isInterior: true,
          zc: 0
        });
      }
    }

    // Precompute iso-loss contour curves L(u, s) = c_j on both +v and -v walls
    const isoCurves = [];
    const isoSteps = 72;
    for (let li = 0; li < ISO_LEVELS.length; li++) {
      const cVal = ISO_LEVELS[li];
      for (const sign of [1, -1]) {
        const pts = [];
        for (let k = 0; k <= isoSteps; k++) {
          const u = k / isoSteps;
          const v = sign * Math.sqrt(cVal / rimHeight(u));
          if (v >= V_MIN - 1e-4 && v <= V_MAX + 1e-4) {
            const vc = Math.max(V_MIN, Math.min(V_MAX, v));
            const p = surfacePointFromUV(u, vc, 0.004);
            // Compute exact upward surface normal at (u, vc) for classification
            const eps = 1e-3;
            const pu = surfacePointFromUV(Math.min(1, u + eps), vc, 0);
            const pu0 = surfacePointFromUV(Math.max(0, u - eps), vc, 0);
            const pv = surfacePointFromUV(u, Math.min(V_MAX, vc + eps), 0);
            const pv0 = surfacePointFromUV(u, Math.max(V_MIN, vc - eps), 0);
            const ux = pu[0] - pu0[0], uy = pu[1] - pu0[1], uz = pu[2] - pu0[2];
            const vx = pv[0] - pv0[0], vy = pv[1] - pv0[1], vz = pv[2] - pv0[2];
            let nx = uy * vz - uz * vy;
            let ny = uz * vx - ux * vz;
            let nz = ux * vy - uy * vx;
            const nl = Math.hypot(nx, ny, nz) || 1;
            nx /= nl; ny /= nl; nz /= nl;
            if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
            pts.push({ p, n: [nx, ny, nz] });
          } else if (pts.length > 0) {
            isoCurves.push(pts.slice());
            pts.length = 0;
          }
        }
        if (pts.length >= 2) isoCurves.push(pts);
      }
    }

    // Precompute diagonal hatching segments for u=0 and u=1 end-cutaways
    function buildCutaway(uEnd) {
      const vDense = [];
      const nSample = 56;
      for (let i = 0; i <= nSample; i++) {
        vDense.push(V_MIN + (V_MAX - V_MIN) * (i / nSample));
      }
      const zBot = Z0 - 0.08;
      const topPts = vDense.map((v) => surfacePointFromUV(uEnd, v, 0));
      const botPts = vDense.slice().reverse().map((v) => {
        const p = surfacePointFromUV(uEnd, v, 0);
        return [p[0], p[1], zBot];
      });
      const poly = topPts.concat(botPts);

      // Diagonal hatching lines z = zStart + slope * v clipped cleanly inside [zBot, zTop(v)]
      const hatchSegs = [];
      const slope = 0.72;
      const zMax = Z0 + rimHeight(uEnd);
      const nHatch = 22;
      const zStartMin = zBot - slope * V_MAX - 0.12;
      const zStartMax = zMax - slope * V_MIN + 0.12;
      const nFine = 110;

      for (let hi = 0; hi < nHatch; hi++) {
        const zBase = zStartMin + (zStartMax - zStartMin) * (hi / (nHatch - 1));
        let run = [];
        for (let fi = 0; fi <= nFine; fi++) {
          const v = V_MIN + (V_MAX - V_MIN) * (fi / nFine);
          const pTop = surfacePointFromUV(uEnd, v, 0);
          const zLine = zBase + slope * v;
          if (zLine >= zBot + 0.012 && zLine <= pTop[2] - 0.012) {
            run.push([pTop[0], pTop[1], zLine]);
          } else if (run.length >= 2) {
            hatchSegs.push([run[0], run[run.length - 1]]);
            run = [];
          } else {
            run = [];
          }
        }
        if (run.length >= 2) hatchSegs.push([run[0], run[run.length - 1]]);
      }

      const c = manifoldCenter(uEnd);
      const outNormal = uEnd === 0 ? [-c.tx, -c.ty, 0] : [c.tx, c.ty, 0];
      return { uEnd, poly, topPts, hatchSegs, outNormal };
    }

    // Precompute Γ curve points and floor shadow points
    const gammaPts = [];
    const gammaShadow = [];
    const nGamma = 96;
    for (let i = 0; i <= nGamma; i++) {
      const u = i / nGamma;
      const c = manifoldCenter(u);
      gammaPts.push([c.x, c.y, Z0 + 0.014]);
      gammaShadow.push([c.x, c.y, 0.004]);
    }

    return {
      uVals,
      verts,
      quads,
      isoCurves,
      cutaway0: buildCutaway(0),
      cutaway1: buildCutaway(1),
      gammaPts,
      gammaShadow
    };
  }

  // =========================================================================
  // 3. SEEDED PRNG (Mulberry32 + Box-Muller Gaussian)
  // =========================================================================
  function createRNG(seed) {
    let a = seed >>> 0;
    let spare = null;
    function next() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function normal() {
      if (spare !== null) {
        const val = spare;
        spare = null;
        return val;
      }
      let u1 = 0;
      while (u1 <= 1e-12) u1 = next();
      const u2 = next();
      const mag = Math.sqrt(-2.0 * Math.log(u1));
      const ang = 2.0 * Math.PI * u2;
      spare = mag * Math.sin(ang);
      return mag * Math.cos(ang);
    }
    return { next, normal };
  }

  // =========================================================================
  // 4. EXACT CURVED GRADIENT-FLOW PROJECTION FIBER θ_k -> Φ(θ_k)
  // =========================================================================
  /**
   * Integrates exact du/ds = (Su/Ss) * kappa'(u) * s / (2 * kappa(u))
   * from s down to 0 in 16 RK2 steps of -S∇L so the curved fiber lands
   * cleanly on Γ (s = 0) with zero truncation error.
   */
  function computeProjectionFiber(u0, s0, precondRatio) {
    const steps = 16;
    const ratio = Math.max(0.15, Math.min(3.2, precondRatio || 1.0));
    const pts = [{ u: u0, s: s0 }];
    let u = u0;
    let s = s0;
    const ds = -s0 / steps;

    for (let i = 0; i < steps; i++) {
      const k1 = ratio * (kappaPrime(u) / (2 * kappa(u))) * s;
      const uMid = Math.max(0.015, Math.min(0.985, u + 0.5 * ds * k1));
      const sMid = s + 0.5 * ds;
      const k2 = ratio * (kappaPrime(uMid) / (2 * kappa(uMid))) * sMid;
      u = Math.max(0.015, Math.min(0.985, u + ds * k2));
      s += ds;
      if (i === steps - 1) s = 0;
      pts.push({ u, s });
    }
    return { uProj: u, fiber: pts };
  }

  // =========================================================================
  // 5. LIVE AUTHENTIC DISCRETE SIMULATION ENGINE (3 MODES)
  // =========================================================================
  const MODE_META = {
    sgd: {
      id: 'sgd',
      label: 'Label-Noise SGD',
      etaMin: 0.03, etaMax: 0.16, etaStep: 0.005, etaDefault: 0.085,
      sigmaDefault: 0.65,
      stepsPerSec: 16,
      maxSteps: 360,
      snapshotK: 70
    },
    adam: {
      id: 'adam',
      label: 'Adam (2-scheme)',
      etaMin: 0.03, etaMax: 0.16, etaStep: 0.005, etaDefault: 0.085,
      sigmaDefault: 0.65,
      stepsPerSec: 16,
      maxSteps: 320,
      snapshotK: 70
    },
    eos: {
      id: 'eos',
      label: 'Large-LR GD (EoS)',
      etaMin: 0.38, etaMax: 1.12, etaStep: 0.02, etaDefault: 0.56,
      sigmaDefault: 0.0,
      stepsPerSec: 4.5,
      maxSteps: 90,
      snapshotK: 22
    }
  };

  // Adam 2-scheme constants (beta1=0.85, 1-beta2 = c*eta^2, fixed stabilizer eps)
  const ADAM_BETA1 = 0.85;
  const ADAM_C_BETA2 = 4.8;
  const ADAM_EPS = 0.24;

  // Curated seeds producing crisp, illustrative initial paths
  const SEED_BANK = [1337, 2026, 4242, 7919, 9001, 31415, 51827, 84211];

  function createSimState(mode, eta, sigma, seedIndex) {
    const seed = SEED_BANK[((seedIndex % SEED_BANK.length) + SEED_BANK.length) % SEED_BANK.length];
    const rng = createRNG(seed);

    let u0, s0;
    if (mode === 'eos') {
      // Small perturbation on the steep left canyon where eta*kappa(u0) > 2
      u0 = 0.035;
      s0 = 0.022;
    } else {
      // Perched clearly on the steep left back wall to show Phase 1 fast collapse + Phase 2 slow drift
      u0 = 0.09;
      s0 = 0.48;
    }

    const k0 = kappa(u0);
    const vS0 = Math.max(1e-4, k0 * sigma * sigma);
    const vU0 = 0.004;
    const sS0 = 1.0 / (Math.sqrt(vS0) + ADAM_EPS);
    const sU0 = 1.0 / (Math.sqrt(vU0) + ADAM_EPS);
    const ratio0 = mode === 'adam' ? Math.min(2.6, sU0 / sS0) : 1.0;

    const proj0 = computeProjectionFiber(u0, s0, ratio0);

    const state = {
      mode,
      eta,
      sigma: mode === 'eos' ? 0 : sigma,
      seedIndex,
      seed,
      rng,
      k: 0,
      u: u0,
      s: s0,
      // Adam moving averages
      mU: 0,
      mS: 0,
      vU: vU0,
      vS: vS0,
      Su: sU0,
      Ss: sS0,
      // Analytical Slow SDE ghost state
      uSde: proj0.uProj,
      vSSde: vS0,
      vUSde: vU0,
      // Projection fiber
      uProj: proj0.uProj,
      fiber: proj0.fiber,
      // Rim stability warning
      clippedRim: false,
      // Trajectory histories
      thetaHist: [{ u: u0, s: s0 }],
      projHist: [proj0.uProj],
      sdeHist: [proj0.uProj]
    };

    return state;
  }

  function stepSimulation(st) {
    const { mode, eta, sigma } = st;
    const u = st.u;
    const s = st.s;
    const k = kappa(u);
    const kp = kappaPrime(u);
    let uNext = u;
    let sNext = s;
    let clipped = false;

    if (mode === 'sgd') {
      // Exact Label-Noise SGD on L_k(u,s) = 0.5 * (sqrt(kappa(u))*s - xi)^2
      const xi = sigma * st.rng.normal();
      const sqK = Math.sqrt(k);
      const gs = k * s - sqK * xi;
      const gu = 0.5 * kp * s * s - (kp / (2 * sqK)) * s * xi;

      uNext = u - eta * gu;
      sNext = s - eta * gs;

      // Advance analytical Slow SDE ghost via exact RK2 on:
      // du/dk = -(eta^2 * sigma^2 / 4) * kappa'(u) / (1 - (eta/2)*kappa(u))
      const driftSgd = (uVal) => {
        const kv = kappa(uVal);
        const kpv = kappaPrime(uVal);
        const denom = Math.max(0.08, 1.0 - 0.5 * eta * kv);
        return -0.25 * eta * eta * sigma * sigma * (kpv / denom);
      };
      const d1 = driftSgd(st.uSde);
      const d2 = driftSgd(Math.min(0.97, Math.max(0.02, st.uSde + 0.5 * d1)));
      st.uSde = Math.min(0.965, Math.max(0.02, st.uSde + d2));
    } else if (mode === 'adam') {
      // Exact coordinate-adaptive Adam (2-scheme: 1 - beta2 = c * eta^2)
      const xi = sigma * st.rng.normal();
      const sqK = Math.sqrt(k);
      const gs = k * s - sqK * xi;
      const gu = 0.5 * kp * s * s - (kp / (2 * sqK)) * s * xi;

      const oneMinusB2 = Math.min(0.18, ADAM_C_BETA2 * eta * eta);
      const beta2 = 1.0 - oneMinusB2;

      st.mU = ADAM_BETA1 * st.mU + (1 - ADAM_BETA1) * gu;
      st.mS = ADAM_BETA1 * st.mS + (1 - ADAM_BETA1) * gs;
      st.vU = beta2 * st.vU + oneMinusB2 * gu * gu;
      st.vS = beta2 * st.vS + oneMinusB2 * gs * gs;

      st.Su = 1.0 / (Math.sqrt(st.vU) + ADAM_EPS);
      st.Ss = 1.0 / (Math.sqrt(st.vS) + ADAM_EPS);

      uNext = u - eta * st.Su * st.mU;
      sNext = s - eta * st.Ss * st.mS;

      // Simultaneous analytical 2-scheme Adam Slow ODE ghost:
      // du/dk = -(eta^2 * sigma^2 / 4) * S_u * S_s * kappa'(u) / (1 - (eta/2)*S_s*kappa(u))
      // dv_s/dk = (1-beta2) * (kappa(u)*sigma^2 - v_s)
      const kSde = kappa(st.uSde);
      const kpSde = kappaPrime(st.uSde);
      st.vSSde = beta2 * st.vSSde + oneMinusB2 * (kSde * sigma * sigma);
      const sSSde = 1.0 / (Math.sqrt(st.vSSde) + ADAM_EPS);
      // Stationary small-eta normal variance E[s^2] = eta * S_s * sigma^2 / (2 - eta * S_s * kappa)
      const denomSde = Math.max(0.12, 1.0 - 0.5 * eta * sSSde * kSde);
      const varSSde = (0.5 * eta * sSSde * sigma * sigma) / denomSde;
      const egU2 = (kpSde * kpSde / (4 * kSde)) * varSSde * sigma * sigma + 0.25 * kpSde * kpSde * varSSde * varSSde;
      st.vUSde = beta2 * st.vUSde + oneMinusB2 * egU2;
      const sUSde = 1.0 / (Math.sqrt(st.vUSde) + ADAM_EPS);

      const duSde = -0.25 * eta * eta * sigma * sigma * sUSde * sSSde * (kpSde / denomSde);
      st.uSde = Math.min(0.965, Math.max(0.02, st.uSde + duSde));
    } else {
      // Mode 3: Deterministic Large-LR GD (Edge of Stability)
      const gs = k * s;
      const gu = 0.5 * kp * s * s;
      uNext = u - eta * gu;
      sNext = s - eta * gs;
    }

    // Smoothly keep iterate inside rendered valley envelope
    uNext = Math.max(0.02, Math.min(0.965, uNext));
    const wNext = halfWidth(uNext);
    const sMin = wNext * (V_MIN * 0.94);
    const sMax = wNext * (V_MAX * 0.94);
    if (sNext < sMin) { sNext = sMin; clipped = true; }
    if (sNext > sMax) { sNext = sMax; clipped = true; }

    st.u = uNext;
    st.s = sNext;
    st.k += 1;
    st.clippedRim = clipped;

    const projRatio = mode === 'adam' ? Math.min(2.6, st.Su / st.Ss) : 1.0;
    const proj = computeProjectionFiber(st.u, st.s, projRatio);
    st.uProj = proj.uProj;
    st.fiber = proj.fiber;

    st.thetaHist.push({ u: st.u, s: st.s });
    st.projHist.push(st.uProj);
    st.sdeHist.push(st.uSde);

    // Keep memory bounded while retaining rich trajectory arc
    const MAX_HIST = 420;
    if (st.thetaHist.length > MAX_HIST) {
      st.thetaHist.shift();
      st.projHist.shift();
      st.sdeHist.shift();
    }
  }

  // Exact EoS stability boundary u* where kappa(u*) = 2 / eta
  function eosStabilityU(eta) {
    const target = 2.0 / eta;
    if (target <= K_MIN || target >= K_MIN + K_SPAN) return null;
    const frac = (target - K_MIN) / K_SPAN;
    return 1.0 - Math.pow(frac, 1.0 / K_POW);
  }

  // =========================================================================
  // 6. 3D CAMERA & TELEPHOTO PROJECTION (elev=23°, azim=-50°, D=8.8, f=8.4)
  // =========================================================================
  const CAM_PRESETS = {
    threeQuarter: { label: '3/4 View', azim: -50 * DEG, elev: 23 * DEG },
    topDown:      { label: 'Top-Down', azim: -90 * DEG, elev: 70 * DEG },
    endOn:        { label: 'End-On',   azim: 0 * DEG,   elev: 15 * DEG }
  };

  const CAM_D = 8.8;
  const CAM_F = 8.4;
  const CAM_TARGET = [0.14, 0.16, 0.72];

  function buildCamera(azim, elev, W, H) {
    const ce = Math.cos(elev);
    const se = Math.sin(elev);
    const ca = Math.cos(azim);
    const sa = Math.sin(azim);

    // Unit vector from target toward camera
    const vx = ce * ca;
    const vy = ce * sa;
    const vz = se;

    const cx = CAM_TARGET[0] + CAM_D * vx;
    const cy = CAM_TARGET[1] + CAM_D * vy;
    const cz = CAM_TARGET[2] + CAM_D * vz;

    // Camera forward F = -V_cam
    const fx = -vx, fy = -vy, fz = -vz;

    // Right R = normalize(F x WorldUp)
    let rx = fy;
    let ry = -fx;
    const rLen = Math.hypot(rx, ry) || 1;
    rx /= rLen; ry /= rLen;
    const rz = 0;

    // Up U = R x F
    const ux = ry * fz - rz * fy;
    const uy = rz * fx - rx * fz;
    const uz = rx * fy - ry * fx;

    // Responsive scale giving balanced academic whitespace on 16:10 & mobile
    const scale = Math.min(W / 5.45, H / 3.65);
    const ox = W * 0.505;
    const oy = H * 0.525;

    function project(p) {
      const dx = p[0] - cx;
      const dy = p[1] - cy;
      const dz = p[2] - cz;
      const xc = dx * rx + dy * ry + dz * rz;
      const yc = dx * ux + dy * uy + dz * uz;
      const zc = dx * fx + dy * fy + dz * fz;
      const persp = CAM_F / Math.max(0.5, zc);
      return {
        x: ox + xc * persp * scale,
        y: oy - yc * persp * scale,
        z: zc,
        persp
      };
    }

    return {
      pos: [cx, cy, cz],
      vCam: [vx, vy, vz],
      right: [rx, ry, rz],
      up: [ux, uy, uz],
      scale,
      W,
      H,
      project
    };
  }

  // Shortest-angle delta in [-pi, pi]
  function wrapAngleDelta(target, current) {
    let d = (target - current) % (2 * Math.PI);
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    return d;
  }

  // =========================================================================
  // 7. 6-PASS ARCHITECTURAL MATTE-VELLUM RENDERING PIPELINE
  // =========================================================================
  // Gentle architectural zenith light (produces max ~2.5% warm paper shift, zero plastic!)
  const LIGHT_DIR = (function () {
    const x = -0.32, y = -0.42, z = 0.85;
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  })();

  function interiorQuadFill(q) {
    // Pure #FFFFFF down to subtle #F9F9FB matte paper shading
    const ndl = q.n[0] * LIGHT_DIR[0] + q.n[1] * LIGHT_DIR[1] + q.n[2] * LIGHT_DIR[2];
    const t = Math.max(0, Math.min(1, 0.5 + 0.5 * ndl));
    let r = 249 + 6 * t;
    let g = 249 + 6 * t;
    let b = 251 + 4 * t;

    // Whisper-light rose trough mist (#F9DCE8 at α=0.30) hugging |v| <= 0.32
    if (q.isTrough) {
      const m = 0.30 * (1.0 - 0.35 * (Math.abs(q.vMid) / V_TROUGH));
      r = r * (1 - m) + PAL.pinkMist[0] * m;
      g = g * (1 - m) + PAL.pinkMist[1] * m;
      b = b * (1 - m) + PAL.pinkMist[2] * m;
    }
    return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
  }

  function drawArrowHead2D(ctx, x0, y0, x1, y1, size, color, alpha) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) return;
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;

    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - ux * size + px * size * 0.44, y1 - uy * size + py * size * 0.44);
    ctx.lineTo(x1 - ux * size * 0.78, y1 - uy * size * 0.78);
    ctx.lineTo(x1 - ux * size - px * size * 0.44, y1 - uy * size - py * size * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPolyline2D(ctx, pts2d) {
    if (pts2d.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts2d[0].x, pts2d[0].y);
    for (let i = 1; i < pts2d.length; i++) {
      ctx.lineTo(pts2d[i].x, pts2d[i].y);
    }
    ctx.stroke();
  }

  function drawCutawayCap(ctx, cam, cap, fillAlpha) {
    const poly2d = cap.poly.map(cam.project);
    ctx.save();

    // Matte paper-white vertical cutaway cross-section
    ctx.beginPath();
    ctx.moveTo(poly2d[0].x, poly2d[0].y);
    for (let i = 1; i < poly2d.length; i++) ctx.lineTo(poly2d[i].x, poly2d[i].y);
    ctx.closePath();

    ctx.globalAlpha = fillAlpha;
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Fine diagonal hatching (#A3A3A3)
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = PAL.hatch;
    ctx.lineWidth = 0.58;
    ctx.globalAlpha = Math.min(0.60, fillAlpha * 0.66 + 0.14);
    ctx.beginPath();
    for (let i = 0; i < cap.hatchSegs.length; i++) {
      const a = cam.project(cap.hatchSegs[i][0]);
      const b = cam.project(cap.hatchSegs[i][1]);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.restore();

    // Crisp architectural cutaway border (#262626)
    ctx.globalAlpha = Math.min(0.90, fillAlpha * 0.75 + 0.25);
    ctx.strokeStyle = PAL.cutawayEdge;
    ctx.lineWidth = 0.88;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(poly2d[0].x, poly2d[0].y);
    for (let i = 1; i < poly2d.length; i++) ctx.lineTo(poly2d[i].x, poly2d[i].y);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }

  function drawLeftLossAxis(ctx, cam, W, H) {
    // Anchor cleanly along the far-left editorial margin aligned vertically with valley floor..rim
    const pFloor = cam.project([-1.85, 0.0, Z0]);
    const pTop = cam.project([-1.85, 0.0, Z0 + 1.48]);
    const axisX = Math.max(28, Math.min(54, W * 0.056));
    const yBot = Math.min(H - 42, Math.max(H * 0.62, pFloor.y));
    const yTop = Math.max(36, Math.min(yBot - 92, pTop.y));

    ctx.save();
    ctx.strokeStyle = PAL.ink;
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';

    // Stem
    ctx.beginPath();
    ctx.moveTo(axisX, yBot);
    ctx.lineTo(axisX, yTop + 5);
    ctx.stroke();

    // Zero baseline tick at z = z0
    ctx.beginPath();
    ctx.moveTo(axisX - 4, yBot);
    ctx.lineTo(axisX + 4, yBot);
    ctx.stroke();

    // Crisp filled top arrowhead
    drawArrowHead2D(ctx, axisX, yBot, axisX, yTop, 8.5, PAL.ink, 1.0);

    // Subtle '0' tick label in serif
    ctx.fillStyle = PAL.muted;
    ctx.font = 'italic 11.5px "STIX Two Text", "Source Serif 4", Georgia, serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('0', axisX - 7, yBot);
    ctx.restore();

    return { x: axisX + 3, y: yTop - 13 };
  }

  // =========================================================================
  // 8. FULL SCENE RENDER (6 PASSES + PIN COORDINATES)
  // =========================================================================
  function renderScene(ctx, scratchCanvas, scratchCtx, mesh, cam, sim, dpr) {
    const W = cam.W;
    const H = cam.H;

    // Clear main canvas to pure architectural paper-white (#FFFFFF)
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PAL.bg;
    ctx.fillRect(0, 0, W, H);

    // Project all mesh vertices once
    const projVerts = new Array(N_U + 1);
    for (let i = 0; i <= N_U; i++) {
      const row = new Array(N_V + 1);
      for (let j = 0; j <= N_V; j++) {
        row[j] = cam.project(mesh.verts[i][j]);
      }
      projVerts[i] = row;
    }

    // Dynamic normal-sign classification (N · V_cam) for every surface quad
    const interiorQuads = [];
    const vellumQuads = [];
    const quadIsInterior = new Uint8Array(N_U * N_V);
    const camPos = cam.pos;

    for (let qIdx = 0; qIdx < mesh.quads.length; qIdx++) {
      const q = mesh.quads[qIdx];
      // Perspective view vector from quad centroid toward camera
      const vx = camPos[0] - q.mid[0];
      const vy = camPos[1] - q.mid[1];
      const vz = camPos[2] - q.mid[2];
      const ndotv = q.n[0] * vx + q.n[1] * vy + q.n[2] * vz;

      const p00 = projVerts[q.i][q.j];
      const p10 = projVerts[q.i + 1][q.j];
      const p11 = projVerts[q.i + 1][q.j + 1];
      const p01 = projVerts[q.i][q.j + 1];
      q.zc = 0.25 * (p00.z + p10.z + p11.z + p01.z);
      q.isInterior = ndotv > 0;
      quadIsInterior[q.i * N_V + q.j] = q.isInterior ? 1 : 0;

      if (q.isInterior) {
        interiorQuads.push(q);
      } else {
        vellumQuads.push(q);
      }
    }

    // Painter-sort back-to-front (largest camera depth zc first)
    interiorQuads.sort((a, b) => b.zc - a.zc);
    vellumQuads.sort((a, b) => b.zc - a.zc);

    // Determine which end-cutaway is far vs near along the valley axis
    const u0IsNear = cam.vCam[0] < 0;
    const farCap = u0IsNear ? mesh.cutaway1 : mesh.cutaway0;
    const nearCap = u0IsNear ? mesh.cutaway0 : mesh.cutaway1;

    // Smoothly soften near cutaway fill only in head-on End-On views so you look straight down the canyon
    const headOn = Math.max(0, Math.min(1, (Math.abs(cam.vCam[0]) - 0.68) / 0.28));
    const nearCapAlpha = 0.90 - 0.64 * headOn;

    // -----------------------------------------------------------------------
    // PASS 1: SUBTLE REFERENCE FLOOR PLANE + DOTTED ROSE SHADOW OF Γ(u)
    // -----------------------------------------------------------------------
    const gxMin = -2.06, gxMax = 2.26;
    const gyMin = -1.28, gyMax = 1.62;
    const zFl = 0.0;
    const flCorners = [
      cam.project([gxMin, gyMin, zFl]),
      cam.project([gxMax, gyMin, zFl]),
      cam.project([gxMax, gyMax, zFl]),
      cam.project([gxMin, gyMax, zFl])
    ];

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(flCorners[0].x, flCorners[0].y);
    ctx.lineTo(flCorners[1].x, flCorners[1].y);
    ctx.lineTo(flCorners[2].x, flCorners[2].y);
    ctx.lineTo(flCorners[3].x, flCorners[3].y);
    ctx.closePath();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = PAL.floorFill;
    ctx.fill();

    // Subtle floor grid (#E5E5E5)
    ctx.strokeStyle = PAL.floorGrid;
    ctx.lineWidth = 0.55;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    for (let ix = 1; ix < 9; ix++) {
      const gx = gxMin + (gxMax - gxMin) * (ix / 9);
      const a = cam.project([gx, gyMin, zFl + 0.001]);
      const b = cam.project([gx, gyMax, zFl + 0.001]);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    for (let iy = 1; iy < 7; iy++) {
      const gy = gyMin + (gyMax - gyMin) * (iy / 7);
      const a = cam.project([gxMin, gy, zFl + 0.001]);
      const b = cam.project([gxMax, gy, zFl + 0.001]);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();

    // Crisp floor border (#CCCCCC)
    ctx.strokeStyle = PAL.floorEdge;
    ctx.lineWidth = 0.75;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(flCorners[0].x, flCorners[0].y);
    ctx.lineTo(flCorners[1].x, flCorners[1].y);
    ctx.lineTo(flCorners[2].x, flCorners[2].y);
    ctx.lineTo(flCorners[3].x, flCorners[3].y);
    ctx.closePath();
    ctx.stroke();

    // Dotted rose-pink shadow of Γ(u) on floor
    const shadow2d = mesh.gammaShadow.map(cam.project);
    ctx.strokeStyle = PAL.pink;
    ctx.lineWidth = 1.05;
    ctx.globalAlpha = 0.36;
    ctx.setLineDash([2.2, 3.2]);
    drawPolyline2D(ctx, shadow2d);
    ctx.setLineDash([]);

    // Whisper-faint vertical elevation ticks at ends of Γ (z=0 -> z=z0)
    ctx.strokeStyle = PAL.pink;
    ctx.lineWidth = 0.65;
    ctx.globalAlpha = 0.20;
    ctx.setLineDash([2, 2.5]);
    for (const uTick of [0, 1]) {
      const c = manifoldCenter(uTick);
      const a = cam.project([c.x, c.y, 0.004]);
      const b = cam.project([c.x, c.y, Z0 - 0.08]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // -----------------------------------------------------------------------
    // PASS 2: FAR HATCHED END-CUTAWAY + MATTE INTERIOR SURFACE (α = 0.94)
    // -----------------------------------------------------------------------
    drawCutawayCap(ctx, cam, farCap, 0.92);

    // Draw all interior quads onto DPR-matched scratch canvas at alpha=1.0
    // with 0.75px self-stroke (ZERO subpixel AA seams!), composite ONCE at α=0.94
    scratchCtx.save();
    scratchCtx.setTransform(1, 0, 0, 1, 0, 0);
    scratchCtx.clearRect(0, 0, scratchCanvas.width, scratchCanvas.height);
    scratchCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scratchCtx.lineJoin = 'round';
    scratchCtx.lineWidth = 0.75;

    for (let idx = 0; idx < interiorQuads.length; idx++) {
      const q = interiorQuads[idx];
      const p00 = projVerts[q.i][q.j];
      const p10 = projVerts[q.i + 1][q.j];
      const p11 = projVerts[q.i + 1][q.j + 1];
      const p01 = projVerts[q.i][q.j + 1];
      const fill = interiorQuadFill(q);
      scratchCtx.fillStyle = fill;
      scratchCtx.strokeStyle = fill;
      scratchCtx.beginPath();
      scratchCtx.moveTo(p00.x, p00.y);
      scratchCtx.lineTo(p10.x, p10.y);
      scratchCtx.lineTo(p11.x, p11.y);
      scratchCtx.lineTo(p01.x, p01.y);
      scratchCtx.closePath();
      scratchCtx.fill();
      scratchCtx.stroke();
    }
    scratchCtx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.94;
    ctx.drawImage(scratchCanvas, 0, 0);
    ctx.restore();

    // Helper: check if rib segment (i, j -> j+1) sits on an interior quad
    function ribSegIsInterior(i, j) {
      const left = i > 0 ? quadIsInterior[(i - 1) * N_V + j] : 0;
      const right = i < N_U ? quadIsInterior[i * N_V + j] : 0;
      return (left | right) === 1;
    }

    // -----------------------------------------------------------------------
    // PASS 3: INTERIOR RULED RIBS + FANNING ISO-LOSS CONTOURS + BACK OUTER RIM
    // -----------------------------------------------------------------------
    ctx.save();
    ctx.lineCap = 'round';

    // Upper-wall interior ruled ribs (#BEBEBE)
    ctx.strokeStyle = PAL.ribHi;
    ctx.lineWidth = 0.56;
    ctx.globalAlpha = 0.70;
    ctx.beginPath();
    for (let i = 1; i < N_U; i++) {
      for (let j = 0; j < N_V; j++) {
        if (!ribSegIsInterior(i, j)) continue;
        const vMid = 0.5 * (V_GRID[j] + V_GRID[j + 1]);
        if (Math.abs(vMid) <= V_TROUGH + 1e-6) continue;
        const a = projVerts[i][j];
        const b = projVerts[i][j + 1];
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      }
    }
    ctx.stroke();

    // Trough-blush interior ruled ribs (#D99BB6)
    ctx.strokeStyle = PAL.ribLo;
    ctx.lineWidth = 0.62;
    ctx.globalAlpha = 0.66;
    ctx.beginPath();
    for (let i = 1; i < N_U; i++) {
      for (let j = 0; j < N_V; j++) {
        if (!ribSegIsInterior(i, j)) continue;
        const vMid = 0.5 * (V_GRID[j] + V_GRID[j + 1]);
        if (Math.abs(vMid) > V_TROUGH + 1e-6) continue;
        const a = projVerts[i][j];
        const b = projVerts[i][j + 1];
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      }
    }
    ctx.stroke();

    // True fanning iso-loss contours L(u,s) = c_j on interior wall (#D4D4D4)
    ctx.strokeStyle = PAL.lon;
    ctx.lineWidth = 0.64;
    ctx.globalAlpha = 0.68;
    ctx.beginPath();
    for (let ci = 0; ci < mesh.isoCurves.length; ci++) {
      const curve = mesh.isoCurves[ci];
      for (let k = 0; k < curve.length - 1; k++) {
        const ptA = curve[k];
        const ptB = curve[k + 1];
        const mx = 0.5 * (ptA.p[0] + ptB.p[0]);
        const my = 0.5 * (ptA.p[1] + ptB.p[1]);
        const mz = 0.5 * (ptA.p[2] + ptB.p[2]);
        const ndv = ptA.n[0] * (camPos[0] - mx) + ptA.n[1] * (camPos[1] - my) + ptA.n[2] * (camPos[2] - mz);
        if (ndv > 0) {
          const a = cam.project(ptA.p);
          const b = cam.project(ptB.p);
          ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        }
      }
    }
    ctx.stroke();

    // Interior-side outer silhouette rim borders (#2B2B2B)
    ctx.strokeStyle = PAL.line;
    ctx.lineWidth = 0.94;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    for (const edgeJ of [0, N_V]) {
      const qJ = edgeJ === 0 ? 0 : N_V - 1;
      for (let i = 0; i < N_U; i++) {
        if (quadIsInterior[i * N_V + qJ] === 1) {
          const a = projVerts[i][edgeJ];
          const b = projVerts[i + 1][edgeJ];
          ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        }
      }
    }
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------------
    // PASS 4: TRANSLUCENT SILKY VELLUM NEAR LIP (α = 0.46) + FRONT RIBS/RIM + NEAR CUTAWAY
    // -----------------------------------------------------------------------
    if (vellumQuads.length > 0) {
      scratchCtx.save();
      scratchCtx.setTransform(1, 0, 0, 1, 0, 0);
      scratchCtx.clearRect(0, 0, scratchCanvas.width, scratchCanvas.height);
      scratchCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scratchCtx.lineJoin = 'round';
      scratchCtx.lineWidth = 0.78;
      scratchCtx.fillStyle = '#FFFFFF';
      scratchCtx.strokeStyle = '#FFFFFF';

      for (let idx = 0; idx < vellumQuads.length; idx++) {
        const q = vellumQuads[idx];
        const p00 = projVerts[q.i][q.j];
        const p10 = projVerts[q.i + 1][q.j];
        const p11 = projVerts[q.i + 1][q.j + 1];
        const p01 = projVerts[q.i][q.j + 1];
        scratchCtx.beginPath();
        scratchCtx.moveTo(p00.x, p00.y);
        scratchCtx.lineTo(p10.x, p10.y);
        scratchCtx.lineTo(p11.x, p11.y);
        scratchCtx.lineTo(p01.x, p01.y);
        scratchCtx.closePath();
        scratchCtx.fill();
        scratchCtx.stroke();
      }
      scratchCtx.restore();

      // Single composite onto main canvas at globalAlpha = 0.46 (ZERO quad seams!)
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 0.46;
      ctx.drawImage(scratchCanvas, 0, 0);
      ctx.restore();

      // Airy near-lip ruled ribs (every 2nd rib for light delicacy, matching make_fig1_v10)
      ctx.save();
      ctx.strokeStyle = PAL.ribHi;
      ctx.lineWidth = 0.46;
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      for (let i = 2; i < N_U; i += 2) {
        for (let j = 0; j < N_V; j++) {
          if (ribSegIsInterior(i, j)) continue;
          const a = projVerts[i][j];
          const b = projVerts[i][j + 1];
          ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        }
      }
      ctx.stroke();

      // Near-lip fanning iso-loss contours (whisper soft)
      ctx.strokeStyle = PAL.lon;
      ctx.lineWidth = 0.48;
      ctx.globalAlpha = 0.36;
      ctx.beginPath();
      for (let ci = 0; ci < mesh.isoCurves.length; ci++) {
        const curve = mesh.isoCurves[ci];
        for (let k = 0; k < curve.length - 1; k++) {
          const ptA = curve[k];
          const ptB = curve[k + 1];
          const mx = 0.5 * (ptA.p[0] + ptB.p[0]);
          const my = 0.5 * (ptA.p[1] + ptB.p[1]);
          const mz = 0.5 * (ptA.p[2] + ptB.p[2]);
          const ndv = ptA.n[0] * (camPos[0] - mx) + ptA.n[1] * (camPos[1] - my) + ptA.n[2] * (camPos[2] - mz);
          if (ndv <= 0) {
            const a = cam.project(ptA.p);
            const b = cam.project(ptB.p);
            ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          }
        }
      }
      ctx.stroke();

      // Crisp near-side outer silhouette rim (#2B2B2B, α=0.72)
      ctx.strokeStyle = PAL.line;
      ctx.lineWidth = 0.84;
      ctx.globalAlpha = 0.74;
      ctx.beginPath();
      for (const edgeJ of [0, N_V]) {
        const qJ = edgeJ === 0 ? 0 : N_V - 1;
        for (let i = 0; i < N_U; i++) {
          if (quadIsInterior[i * N_V + qJ] === 0) {
            const a = projVerts[i][edgeJ];
            const b = projVerts[i + 1][edgeJ];
            ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          }
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // Near hatched end-cutaway (smoothly fades only when viewed end-on)
    drawCutawayCap(ctx, cam, nearCap, nearCapAlpha);

    // -----------------------------------------------------------------------
    // PASS 5: HERO CURVES, PROJECTION FIBER & LIVE OPTIMIZER PARTICLES
    // -----------------------------------------------------------------------
    // 5a. Signature Rose-Pink Minimizer Manifold Γ(u) + soft halo + directional arrow
    const gamma2d = mesh.gammaPts.map(cam.project);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = PAL.pinkHalo;
    ctx.lineWidth = 6.2;
    ctx.globalAlpha = 0.85;
    drawPolyline2D(ctx, gamma2d);

    ctx.strokeStyle = PAL.pink;
    ctx.lineWidth = 2.35;
    ctx.globalAlpha = 0.98;
    drawPolyline2D(ctx, gamma2d);

    // Arrowhead at the flat right end of Γ
    const gTail = gamma2d[gamma2d.length - 5];
    const gTip = gamma2d[gamma2d.length - 1];
    drawArrowHead2D(ctx, gTail.x, gTail.y, gTip.x, gTip.y, 10.5, PAL.pink, 0.98);
    ctx.restore();

    // 5b. EoS Stability Boundary Marker κ(u) = 2/η (EoS mode only)
    let eosPin2d = null;
    if (sim.mode === 'eos') {
      const uEos = eosStabilityU(sim.eta);
      if (uEos !== null && uEos > 0.03 && uEos < 0.97) {
        // Subtle transverse dashed slice across valley showing stability boundary
        const slicePts = [];
        for (let k = 0; k <= 24; k++) {
          const v = -0.45 + 1.02 * (k / 24);
          slicePts.push(cam.project(surfacePointFromUV(uEos, v, 0.015)));
        }
        ctx.save();
        ctx.strokeStyle = PAL.violet;
        ctx.lineWidth = 1.1;
        ctx.globalAlpha = 0.45;
        ctx.setLineDash([3.5, 3.0]);
        drawPolyline2D(ctx, slicePts);
        ctx.setLineDash([]);

        // Crisp vertical tick right on Γ
        const cEos = manifoldCenter(uEos);
        const pTickBot = cam.project([cEos.x, cEos.y, Z0 - 0.02]);
        const pTickTop = cam.project([cEos.x, cEos.y, Z0 + 0.34]);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3.2;
        ctx.globalAlpha = 0.90;
        ctx.beginPath();
        ctx.moveTo(pTickBot.x, pTickBot.y); ctx.lineTo(pTickTop.x, pTickTop.y);
        ctx.stroke();

        ctx.strokeStyle = PAL.violetDark;
        ctx.lineWidth = 1.65;
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.moveTo(pTickBot.x, pTickBot.y); ctx.lineTo(pTickTop.x, pTickTop.y);
        ctx.stroke();

        // Small diamond knot on Γ
        const pKnot = cam.project([cEos.x, cEos.y, Z0 + 0.015]);
        ctx.fillStyle = PAL.violetDark;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pKnot.x, pKnot.y - 4.2);
        ctx.lineTo(pKnot.x + 4.2, pKnot.y);
        ctx.lineTo(pKnot.x, pKnot.y + 4.2);
        ctx.lineTo(pKnot.x - 4.2, pKnot.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        eosPin2d = { x: pTickTop.x, y: pTickTop.y - 12 };
      }
    }

    // 5c. Adam Adaptive Preconditioner Scale Ring S_t (Adam mode only)
    if (sim.mode === 'adam') {
      const cA = manifoldCenter(sim.uProj);
      // Visual radius scales monotonically with S_s = 1/(sqrt(v_s) + eps) so readers see
      // the adaptive metric expand as curvature drops along Γ!
      const rNormal = Math.min(0.46, Math.max(0.11, 0.24 * sim.Ss));
      const rTang = Math.min(0.28, Math.max(0.10, 0.075 * sim.Su));
      const ringPts = [];
      const nRing = 36;
      for (let ri = 0; ri <= nRing; ri++) {
        const ang = (2 * Math.PI * ri) / nRing;
        const du = (rTang * Math.cos(ang)) / 3.60;
        const uR = Math.max(0.015, Math.min(0.985, sim.uProj + du));
        const sR = rNormal * Math.sin(ang);
        ringPts.push(cam.project(surfacePointFromUS(uR, sR, 0.018)));
      }
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ringPts[0].x, ringPts[0].y);
      for (let ri = 1; ri < ringPts.length; ri++) ctx.lineTo(ringPts[ri].x, ringPts[ri].y);
      ctx.closePath();
      ctx.fillStyle = PAL.tealWash;
      ctx.globalAlpha = 0.58;
      ctx.fill();
      ctx.strokeStyle = PAL.teal;
      ctx.lineWidth = 1.65;
      ctx.globalAlpha = 0.90;
      ctx.stroke();

      // Short teal normal-axis tick indicating transverse preconditioner S_s
      const pN1 = cam.project(surfacePointFromUS(sim.uProj, -rNormal, 0.020));
      const pN2 = cam.project(surfacePointFromUS(sim.uProj, rNormal, 0.020));
      ctx.setLineDash([2.5, 2.5]);
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(pN1.x, pN1.y); ctx.lineTo(pN2.x, pN2.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 5d. Violet Curved Gradient-Flow Projection Drop θ_k -> Φ(θ_k) + Lavender Curtain
    const fiberSurf2d = sim.fiber.map((pt) => cam.project(surfacePointFromUS(pt.u, pt.s, 0.022)));
    const fiberBase2d = sim.fiber.map((pt) => {
      const c = manifoldCenter(pt.u);
      return cam.project([c.x + pt.s * c.nx, c.y + pt.s * c.ny, Z0 + 0.014]);
    });

    if (Math.abs(sim.s) > 0.025 && fiberSurf2d.length >= 2) {
      ctx.save();
      // Translucent lavender vertical curtain (#ECE7F7, α=0.44)
      ctx.beginPath();
      ctx.moveTo(fiberSurf2d[0].x, fiberSurf2d[0].y);
      for (let i = 1; i < fiberSurf2d.length; i++) ctx.lineTo(fiberSurf2d[i].x, fiberSurf2d[i].y);
      for (let i = fiberBase2d.length - 1; i >= 0; i--) ctx.lineTo(fiberBase2d[i].x, fiberBase2d[i].y);
      ctx.closePath();
      ctx.fillStyle = PAL.violetTint;
      ctx.globalAlpha = 0.44;
      ctx.fill();

      // Subtle dotted horizontal footprint on z=z0 under the curtain
      ctx.strokeStyle = PAL.violet;
      ctx.lineWidth = 0.85;
      ctx.globalAlpha = 0.42;
      ctx.setLineDash([2.0, 2.6]);
      drawPolyline2D(ctx, fiberBase2d);
      ctx.setLineDash([]);

      // White under-halo + dashed violet curved projection drop
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.2;
      ctx.globalAlpha = 0.88;
      drawPolyline2D(ctx, fiberSurf2d);

      ctx.strokeStyle = PAL.violet;
      ctx.lineWidth = 1.65;
      ctx.globalAlpha = 0.94;
      ctx.setLineDash([4.2, 2.8]);
      drawPolyline2D(ctx, fiberSurf2d);
      ctx.setLineDash([]);

      // Arrowhead arriving at Φ(θ_k)
      const fPrev = fiberSurf2d[Math.max(0, fiberSurf2d.length - 3)];
      const fEnd = fiberSurf2d[fiberSurf2d.length - 1];
      drawArrowHead2D(ctx, fPrev.x, fPrev.y, fEnd.x, fEnd.y, 8.2, PAL.violet, 0.96);
      ctx.restore();
    }

    // 5e. Coral Projected Trajectory Φ(θ_k) along Γ
    const projTrail2d = sim.projHist.map((uP) => cam.project(surfacePointFromUS(uP, 0, 0.022)));
    if (projTrail2d.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4.0;
      ctx.globalAlpha = 0.90;
      drawPolyline2D(ctx, projTrail2d);

      ctx.strokeStyle = PAL.coral;
      ctx.lineWidth = 2.25;
      ctx.globalAlpha = 0.96;
      drawPolyline2D(ctx, projTrail2d);
      ctx.restore();
    }

    // 5f. Analytical Slow SDE Ghost Marker X(t) (SGD & Adam modes)
    let sdePin2d = null;
    if (sim.mode === 'sgd' || sim.mode === 'adam') {
      const pSde = cam.project(surfacePointFromUS(sim.uSde, 0, 0.024));
      const pSdeFwd = cam.project(surfacePointFromUS(Math.min(0.98, sim.uSde + 0.045), 0, 0.024));
      ctx.save();
      // Dashed coral analytical halo ring
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.2;
      ctx.globalAlpha = 0.80;
      ctx.beginPath();
      ctx.arc(pSde.x, pSde.y, 8.6, 0, 2 * Math.PI);
      ctx.stroke();

      ctx.strokeStyle = PAL.coralDark;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.88;
      ctx.setLineDash([3.2, 2.4]);
      ctx.beginPath();
      ctx.arc(pSde.x, pSde.y, 8.6, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tiny forward tangent drift arrow from analytical Slow SDE ring
      const dx = pSdeFwd.x - pSde.x;
      const dy = pSdeFwd.y - pSde.y;
      const dLen = Math.hypot(dx, dy);
      if (dLen > 3 && sim.uSde < 0.94) {
        const ux = dx / dLen, uy = dy / dLen;
        const xStart = pSde.x + ux * 9.5;
        const yStart = pSde.y + uy * 9.5;
        const xEnd = pSde.x + ux * 22.0;
        const yEnd = pSde.y + uy * 22.0;
        ctx.strokeStyle = PAL.coralDark;
        ctx.lineWidth = 1.45;
        ctx.globalAlpha = 0.86;
        ctx.beginPath();
        ctx.moveTo(xStart, yStart); ctx.lineTo(xEnd, yEnd);
        ctx.stroke();
        drawArrowHead2D(ctx, xStart, yStart, xEnd, yEnd, 6.5, PAL.coralDark, 0.88);
      }
      ctx.restore();
      sdePin2d = pSde;
    }

    // 5g. Academic Blue Discrete Iterate Trajectory θ_k
    const theta2d = sim.thetaHist.map((pt) => cam.project(surfacePointFromUS(pt.u, pt.s, 0.024)));
    if (theta2d.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const splitIdx = Math.max(0, theta2d.length - 140);

      // Older tail (slightly lighter for clarity on long runs)
      if (splitIdx > 1) {
        const oldSlice = theta2d.slice(0, splitIdx + 1);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.6;
        ctx.globalAlpha = 0.55;
        drawPolyline2D(ctx, oldSlice);

        ctx.strokeStyle = PAL.blue;
        ctx.lineWidth = 1.15;
        ctx.globalAlpha = 0.42;
        drawPolyline2D(ctx, oldSlice);
      }

      // Recent vivid trajectory with crisp white under-halo
      const freshSlice = theta2d.slice(splitIdx);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.2;
      ctx.globalAlpha = 0.90;
      drawPolyline2D(ctx, freshSlice);

      ctx.strokeStyle = PAL.blue;
      ctx.lineWidth = 1.50;
      ctx.globalAlpha = 0.94;
      drawPolyline2D(ctx, freshSlice);

      // Crisp small discrete iterate dots along last 22 steps
      const dotStart = Math.max(0, theta2d.length - 22);
      ctx.fillStyle = PAL.blue;
      for (let i = dotStart; i < theta2d.length - 1; i++) {
        const frac = (i - dotStart + 1) / (theta2d.length - dotStart);
        ctx.globalAlpha = 0.25 + 0.50 * frac;
        ctx.beginPath();
        ctx.arc(theta2d[i].x, theta2d[i].y, 2.0, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5h. Active Markers (verbatim make_fig1_v10 encoding: hollow coral ring + solid blue dot)
    const pPhi = projTrail2d[projTrail2d.length - 1];
    const pTheta = theta2d[theta2d.length - 1];

    // Hollow white-filled coral ring for Φ(θ_k)
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = PAL.coral;
    ctx.lineWidth = 2.25;
    ctx.beginPath();
    ctx.arc(pPhi.x, pPhi.y, 5.2, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();

    // Solid academic blue dot with crisp white rim for θ_k
    ctx.fillStyle = PAL.blue;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(pTheta.x, pTheta.y, 5.7, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 5i. Left-Side Vertical L(θ) Axis Arrow (#111111)
    const lossPin2d = drawLeftLossAxis(ctx, cam, W, H);

    ctx.restore(); // end DPR transform

    // Compute clean anchor screen positions for Pass 6 floating DOM math pins
    const pGammaEnd = cam.project(surfacePointFromUS(1.03, 0, 0.08));
    const pSharpRim = cam.project(surfacePointFromUV(0.03, V_MAX, 0.20));
    const pFlatRim = cam.project(surfacePointFromUV(0.95, V_MAX, 0.20));

    // Separate θ_k and Φ(θ_k) pins gracefully if close on screen
    let dxSep = pTheta.x - pPhi.x;
    let dySep = pTheta.y - pPhi.y;
    const distSep = Math.hypot(dxSep, dySep);
    if (distSep < 4) { dxSep = 0; dySep = -1; }
    else { dxSep /= distSep; dySep /= distSep; }

    const thetaPin = {
      x: pTheta.x + (distSep < 26 ? dxSep * 14 : 11),
      y: pTheta.y + (distSep < 26 ? dySep * 16 - 4 : -16)
    };
    const phiPin = {
      x: pPhi.x - (distSep < 26 ? dxSep * 10 : -4),
      y: pPhi.y + (distSep < 26 ? Math.max(18, -dySep * 18) : 18)
    };

    return {
      gamma: { x: pGammaEnd.x + 8, y: pGammaEnd.y - 2 },
      theta: thetaPin,
      phi: phiPin,
      sharp: { x: pSharpRim.x - 4, y: pSharpRim.y - 10 },
      flat: { x: pFlatRim.x + 4, y: pFlatRim.y - 10 },
      loss: lossPin2d,
      eos: eosPin2d,
      sde: sdePin2d && Math.hypot(sdePin2d.x - pPhi.x, sdePin2d.y - pPhi.y) > 26
        ? { x: sdePin2d.x, y: sdePin2d.y - 18 }
        : null
    };
  }

  // =========================================================================
  // 9. SCOPED EDITORIAL STYLES (harmonized with CONTRACT.md CSS variables)
  // =========================================================================
  function injectScopedStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
#${MOUNT_ID} {
  background: var(--bg, #FFFFFF);
  border: 1px solid var(--rule, #E4E7EC);
  border-radius: 10px;
  overflow: hidden;
  font-family: var(--font-sans, "Inter", -apple-system, BlinkMacSystemFont, sans-serif);
  color: var(--text, #2B313B);
}
#${MOUNT_ID} .hm-canvas-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  min-height: 460px;
  max-height: 580px;
  background: #FFFFFF;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
  outline: none;
}
#${MOUNT_ID} .hm-canvas-wrap:active {
  cursor: grabbing;
}
#${MOUNT_ID} .hm-canvas-wrap:focus-visible {
  box-shadow: inset 0 0 0 2px var(--blue, #146CA7);
}
#${MOUNT_ID} canvas.hm-canvas {
  display: block;
  width: 100%;
  height: 100%;
}
#${MOUNT_ID} .hm-pins {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
#${MOUNT_ID} .hm-pin {
  position: absolute;
  top: 0;
  left: 0;
  white-space: nowrap;
  font-family: "STIX Two Text", "Source Serif 4", Georgia, serif;
  font-size: 14.5px;
  line-height: 1.15;
  letter-spacing: 0.01em;
  text-shadow:
    0 0 3px #FFFFFF,
    0 0 6px #FFFFFF,
    0 1px 2px #FFFFFF,
    1px 0 2px #FFFFFF,
    -1px 0 2px #FFFFFF,
    0 -1px 2px #FFFFFF;
  will-change: transform, opacity;
  transition: opacity 0.16s ease;
}
#${MOUNT_ID} .hm-pin .katex { font-size: 0.98em; }
#${MOUNT_ID} .hm-pin--gamma { color: #B54172; font-weight: 600; font-size: 16px; }
#${MOUNT_ID} .hm-pin--theta { color: #146CA7; font-weight: 600; }
#${MOUNT_ID} .hm-pin--phi   { color: #D6654B; font-weight: 600; }
#${MOUNT_ID} .hm-pin--loss  { color: #111111; font-weight: 500; font-size: 14px; }
#${MOUNT_ID} .hm-pin--muted { color: #555555; font-style: italic; font-size: 13px; }
#${MOUNT_ID} .hm-pin--eos   { color: #54418C; font-size: 12.5px; font-weight: 500; }
#${MOUNT_ID} .hm-pin--sde   { color: #B34B33; font-size: 12px; font-style: italic; }

#${MOUNT_ID} .hm-legend {
  position: absolute;
  top: 11px;
  left: 14px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 11px;
  pointer-events: none;
  font-size: 11.5px;
  line-height: 1.2;
  color: #555555;
  background: rgba(255, 255, 255, 0.84);
  padding: 4px 8px;
  border-radius: 5px;
}
#${MOUNT_ID} .hm-leg-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
#${MOUNT_ID} .hm-swatch-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: #146CA7; border: 1.4px solid #FFFFFF;
  box-shadow: 0 0 0 1px #146CA7;
}
#${MOUNT_ID} .hm-swatch-ring {
  width: 8px; height: 8px; border-radius: 50%;
  background: #FFFFFF; border: 2px solid #D6654B;
}
#${MOUNT_ID} .hm-swatch-line {
  width: 13px; height: 2.5px; border-radius: 2px;
  background: #D85E90;
}
#${MOUNT_ID} .hm-swatch-sde {
  width: 9px; height: 9px; border-radius: 50%;
  border: 1.5px dashed #B34B33; background: transparent;
}
#${MOUNT_ID} .hm-swatch-teal {
  width: 10px; height: 7px; border-radius: 50%;
  border: 1.5px solid #2E9E8B; background: #EDF8F5;
}
#${MOUNT_ID} .hm-swatch-eos {
  width: 8px; height: 8px; transform: rotate(45deg) scale(0.75);
  background: #54418C;
}

#${MOUNT_ID} .hm-hint {
  position: absolute;
  top: 12px;
  right: 14px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: #88909C;
  background: rgba(255, 255, 255, 0.82);
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid #ECEFF3;
  pointer-events: none;
  transition: opacity 0.45s ease;
}
#${MOUNT_ID} .hm-hint.is-hidden { opacity: 0; }

#${MOUNT_ID} .hm-warn-badge {
  position: absolute;
  bottom: 10px;
  right: 14px;
  font-size: 11px;
  color: #9A5516;
  background: var(--amber-wash, #FDF7EE);
  border: 1px solid rgba(201, 122, 43, 0.35);
  padding: 2px 8px;
  border-radius: 999px;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s ease;
}
#${MOUNT_ID} .hm-warn-badge.is-visible { opacity: 1; }

/* Shared CONTRACT editorial control bar & telemetry strip */
#${MOUNT_ID} .ctrl-bar {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 11px 14px;
  background: var(--panel, #F6F7F9);
  border-top: 1px solid var(--rule, #E4E7EC);
}
#${MOUNT_ID} .hm-ctrl-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}
#${MOUNT_ID} .hm-ctrl-group {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
#${MOUNT_ID} .seg-pills {
  display: inline-flex;
  align-items: center;
  background: #ECEFF4;
  padding: 2px;
  border-radius: 7px;
  border: 1px solid var(--rule, #E4E7EC);
  gap: 2px;
}
#${MOUNT_ID} .ctrl-btn {
  appearance: none;
  border: 1px solid var(--rule-2, #CDD3DC);
  background: #FFFFFF;
  color: var(--text, #2B313B);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.25;
  padding: 5px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.14s, color 0.14s, border-color 0.14s, box-shadow 0.14s;
  white-space: nowrap;
}
#${MOUNT_ID} .ctrl-btn:hover:not(:disabled) {
  background: #F9FAFC;
  border-color: #B4BDC9;
  color: var(--ink, #11151C);
}
#${MOUNT_ID} .ctrl-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
#${MOUNT_ID} .ctrl-btn.is-primary {
  background: var(--blue, #146CA7);
  border-color: var(--blue, #146CA7);
  color: #FFFFFF;
}
#${MOUNT_ID} .ctrl-btn.is-primary:hover:not(:disabled) {
  background: var(--blue-dark, #0E507D);
  border-color: var(--blue-dark, #0E507D);
  color: #FFFFFF;
}
#${MOUNT_ID} .seg-pills .ctrl-btn {
  border: 1px solid transparent;
  background: transparent;
  color: var(--muted, #5C6470);
  padding: 4px 9px;
  border-radius: 5px;
}
#${MOUNT_ID} .seg-pills .ctrl-btn:hover:not(:disabled) {
  color: var(--ink, #11151C);
  background: rgba(255, 255, 255, 0.55);
}
#${MOUNT_ID} .seg-pills .ctrl-btn.is-active,
#${MOUNT_ID} .seg-pills .ctrl-btn[aria-pressed="true"] {
  background: #FFFFFF;
  color: var(--ink, #11151C);
  border-color: rgba(205, 211, 220, 0.75);
  box-shadow: 0 1px 2px rgba(17, 21, 28, 0.06);
  font-weight: 600;
}
#${MOUNT_ID} .seg-pills .ctrl-btn.is-active[data-mode="adam"] { color: var(--teal-dark, #1E7566); }
#${MOUNT_ID} .seg-pills .ctrl-btn.is-active[data-mode="eos"]  { color: var(--violet-dark, #54418C); }
#${MOUNT_ID} .seg-pills .ctrl-btn.is-active[data-mode="sgd"]  { color: var(--blue-dark, #0E507D); }

#${MOUNT_ID} .ctrl-slider {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--muted, #5C6470);
  transition: opacity 0.16s ease;
}
#${MOUNT_ID} .ctrl-slider.is-disabled {
  opacity: 0.42;
}
#${MOUNT_ID} .ctrl-slider label {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  white-space: nowrap;
}
#${MOUNT_ID} .ctrl-slider .hm-math-sym {
  font-family: "STIX Two Text", "Source Serif 4", Georgia, serif;
  font-style: italic;
  font-size: 13.5px;
  color: var(--ink, #11151C);
}
#${MOUNT_ID} .ctrl-slider input[type="range"] {
  width: 96px;
  accent-color: var(--blue, #146CA7);
  cursor: pointer;
  margin: 0;
}
#${MOUNT_ID} .ctrl-slider.is-disabled input[type="range"] {
  cursor: not-allowed;
}
#${MOUNT_ID} .ctrl-slider .hm-val {
  min-width: 38px;
  text-align: right;
  font-family: var(--font-mono, "JetBrains Mono", monospace);
  font-variant-numeric: tabular-nums;
  font-size: 11.5px;
  color: var(--ink, #11151C);
}

#${MOUNT_ID} .stat-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 16px;
  padding: 7px 14px;
  background: #FFFFFF;
  border-top: 1px solid var(--rule, #E4E7EC);
  font-size: 11.5px;
  color: var(--muted, #5C6470);
}
#${MOUNT_ID} .hm-stats-left {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
}
#${MOUNT_ID} .hm-stat {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
}
#${MOUNT_ID} .hm-stat strong {
  font-family: var(--font-mono, "JetBrains Mono", monospace);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  font-size: 12px;
  color: var(--ink, #11151C);
}
#${MOUNT_ID} .hm-stat strong.is-pink   { color: #B54172; }
#${MOUNT_ID} .hm-stat strong.is-blue   { color: #146CA7; }
#${MOUNT_ID} .hm-stat strong.is-coral  { color: #B34B33; }
#${MOUNT_ID} .hm-stat strong.is-teal   { color: #1E7566; }
#${MOUNT_ID} .hm-stat strong.is-violet { color: #54418C; }
#${MOUNT_ID} .hm-stat strong.is-amber  { color: #B56218; }
#${MOUNT_ID} .hm-honesty {
  font-size: 11px;
  color: var(--faint, #949CA8);
  white-space: nowrap;
}

@media (max-width: 680px) {
  #${MOUNT_ID} .hm-canvas-wrap {
    aspect-ratio: 4 / 3;
    min-height: 340px;
  }
  #${MOUNT_ID} .hm-legend {
    font-size: 10.5px;
    gap: 8px;
    top: 8px;
    left: 8px;
  }
  #${MOUNT_ID} .hm-hint { display: none; }
  #${MOUNT_ID} .ctrl-slider input[type="range"] { width: 78px; }
  #${MOUNT_ID} .hm-honesty { display: none; }
}
`;
    document.head.appendChild(style);
  }

  // =========================================================================
  // 10. KATEX / STIX MATH PIN RENDERING HELPER
  // =========================================================================
  function renderMathInto(el, tex, fallbackHtml) {
    if (window.katex && typeof window.katex.render === 'function') {
      try {
        window.katex.render(tex, el, { throwOnError: false, displayMode: false });
        return;
      } catch (_) {
        // Fallback below
      }
    }
    el.innerHTML = fallbackHtml;
  }

  // =========================================================================
  // 11. MOUNT & INTERACTIVE CONTROLLER
  // =========================================================================
  function mountHeroManifold() {
    const root = document.getElementById(MOUNT_ID);
    if (!root || root.dataset.hmMounted === '1') return;
    root.dataset.hmMounted = '1';

    injectScopedStyles();

    // Preserve any <noscript> fallback while replacing placeholders/content
    const noscripts = Array.from(root.querySelectorAll('noscript'));
    root.innerHTML = '';
    for (const ns of noscripts) root.appendChild(ns);

    const mesh = buildSurfaceMesh();
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Build DOM skeleton
    const wrap = document.createElement('div');
    wrap.className = 'hm-canvas-wrap';
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'application');
    wrap.setAttribute('aria-label', 'Interactive 3D minimizer manifold showing fast normal descent and slow tangential drift. Drag or use arrow keys to orbit; press Space to play or pause.');

    const canvas = document.createElement('canvas');
    canvas.className = 'hm-canvas';
    wrap.appendChild(canvas);

    // Offscreen DPR-matched scratch canvas for seamless alpha compositing
    const scratchCanvas = document.createElement('canvas');
    const scratchCtx = scratchCanvas.getContext('2d');
    const ctx = canvas.getContext('2d');

    // Floating KaTeX/STIX DOM math pins layer
    const pinsLayer = document.createElement('div');
    pinsLayer.className = 'hm-pins';
    pinsLayer.setAttribute('aria-hidden', 'true');

    const pinSpecs = {
      gamma: { cls: 'hm-pin hm-pin--gamma', tex: '\\Gamma', html: '<i>Γ</i>' },
      theta: { cls: 'hm-pin hm-pin--theta', tex: '\\theta_k', html: '<i>θ</i><sub><i>k</i></sub>' },
      phi:   { cls: 'hm-pin hm-pin--phi',   tex: '\\Phi(\\theta_k)', html: '<i>Φ</i>(<i>θ</i><sub><i>k</i></sub>)' },
      sharp: { cls: 'hm-pin hm-pin--muted', tex: '\\text{Sharp (large }\\kappa\\text{)}', html: 'Sharp (large <i>κ</i>)' },
      flat:  { cls: 'hm-pin hm-pin--muted', tex: '\\text{Flat (small }\\kappa\\text{)}', html: 'Flat (small <i>κ</i>)' },
      loss:  { cls: 'hm-pin hm-pin--loss',  tex: 'L(\\theta)', html: '<i>L</i>(<i>θ</i>)' },
      eos:   { cls: 'hm-pin hm-pin--eos',   tex: '\\kappa(u) = 2/\\eta', html: '<i>κ</i>(<i>u</i>) = 2/<i>η</i>' },
      sde:   { cls: 'hm-pin hm-pin--sde',   tex: 'X(t)', html: '<i>X</i>(<i>t</i>)' }
    };

    const pinEls = {};
    function populatePins() {
      for (const key of Object.keys(pinSpecs)) {
        let el = pinEls[key];
        if (!el) {
          el = document.createElement('span');
          el.className = pinSpecs[key].cls;
          pinsLayer.appendChild(el);
          pinEls[key] = el;
        }
        renderMathInto(el, pinSpecs[key].tex, pinSpecs[key].html);
      }
    }
    populatePins();
    // Re-render pins with KaTeX if deferred KaTeX finishes loading after DOMContentLoaded
    window.addEventListener('load', () => {
      if (window.katex) populatePins();
    }, { once: true });
    wrap.appendChild(pinsLayer);

    // Compact top-left visual encoding key
    const legendEl = document.createElement('div');
    legendEl.className = 'hm-legend';
    legendEl.setAttribute('aria-hidden', 'true');
    wrap.appendChild(legendEl);

    // Faint top-right drag hint (fades out after first orbit drag)
    const hintEl = document.createElement('div');
    hintEl.className = 'hm-hint';
    hintEl.innerHTML = '<span>&#8635;</span><span>Drag to orbit 360°</span>';
    wrap.appendChild(hintEl);

    // Subtle rim-clip honesty badge (only appears if user pushes η into rim blow-up)
    const warnEl = document.createElement('div');
    warnEl.className = 'hm-warn-badge';
    warnEl.textContent = 'Clamped at rim (η·κ ≫ 2)';
    wrap.appendChild(warnEl);

    root.appendChild(wrap);

    // Editorial Control Strip (.ctrl-bar)
    const ctrlBar = document.createElement('div');
    ctrlBar.className = 'ctrl-bar';

    const row1 = document.createElement('div');
    row1.className = 'hm-ctrl-row';

    // Mode segmented pills
    const modePills = document.createElement('div');
    modePills.className = 'seg-pills';
    modePills.setAttribute('role', 'group');
    modePills.setAttribute('aria-label', 'Optimizer dynamics mode');

    const modeBtns = {};
    for (const mKey of ['sgd', 'adam', 'eos']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ctrl-btn';
      btn.dataset.mode = mKey;
      btn.textContent = MODE_META[mKey].label;
      modePills.appendChild(btn);
      modeBtns[mKey] = btn;
    }

    // Camera preset pills
    const camPills = document.createElement('div');
    camPills.className = 'seg-pills';
    camPills.setAttribute('role', 'group');
    camPills.setAttribute('aria-label', 'Camera viewpoint presets');

    const camBtns = {};
    for (const cKey of ['threeQuarter', 'topDown', 'endOn']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ctrl-btn';
      btn.dataset.cam = cKey;
      btn.textContent = CAM_PRESETS[cKey].label;
      camPills.appendChild(btn);
      camBtns[cKey] = btn;
    }

    row1.appendChild(modePills);
    row1.appendChild(camPills);

    const row2 = document.createElement('div');
    row2.className = 'hm-ctrl-row';

    // Transport buttons
    const transportGroup = document.createElement('div');
    transportGroup.className = 'hm-ctrl-group';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'ctrl-btn is-primary';

    const stepBtn = document.createElement('button');
    stepBtn.type = 'button';
    stepBtn.className = 'ctrl-btn';
    stepBtn.textContent = 'Step';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'ctrl-btn';
    resetBtn.textContent = 'Reset';

    const seedBtn = document.createElement('button');
    seedBtn.type = 'button';
    seedBtn.className = 'ctrl-btn';
    seedBtn.textContent = 'New Seed';
    seedBtn.title = 'Draw a fresh deterministic noise seed';

    transportGroup.appendChild(playBtn);
    transportGroup.appendChild(stepBtn);
    transportGroup.appendChild(resetBtn);
    transportGroup.appendChild(seedBtn);

    // Parameter sliders (η and σ)
    const sliderGroup = document.createElement('div');
    sliderGroup.className = 'hm-ctrl-group';

    const etaWrap = document.createElement('div');
    etaWrap.className = 'ctrl-slider';
    const etaLabel = document.createElement('label');
    etaLabel.htmlFor = 'hm-eta-slider';
    etaLabel.innerHTML = 'LR <span class="hm-math-sym">η</span>';
    const etaInput = document.createElement('input');
    etaInput.type = 'range';
    etaInput.id = 'hm-eta-slider';
    const etaVal = document.createElement('span');
    etaVal.className = 'hm-val';
    etaWrap.appendChild(etaLabel);
    etaWrap.appendChild(etaInput);
    etaWrap.appendChild(etaVal);

    const sigWrap = document.createElement('div');
    sigWrap.className = 'ctrl-slider';
    const sigLabel = document.createElement('label');
    sigLabel.htmlFor = 'hm-sigma-slider';
    sigLabel.innerHTML = 'Noise <span class="hm-math-sym">σ</span>';
    const sigInput = document.createElement('input');
    sigInput.type = 'range';
    sigInput.id = 'hm-sigma-slider';
    sigInput.min = '0.15';
    sigInput.max = '1.10';
    sigInput.step = '0.05';
    const sigVal = document.createElement('span');
    sigVal.className = 'hm-val';
    sigWrap.appendChild(sigLabel);
    sigWrap.appendChild(sigInput);
    sigWrap.appendChild(sigVal);

    sliderGroup.appendChild(etaWrap);
    sliderGroup.appendChild(sigWrap);

    row2.appendChild(transportGroup);
    row2.appendChild(sliderGroup);

    ctrlBar.appendChild(row1);
    ctrlBar.appendChild(row2);
    root.appendChild(ctrlBar);

    // Compact Live Telemetry Strip (.stat-strip)
    const statStrip = document.createElement('div');
    statStrip.className = 'stat-strip';
    statStrip.innerHTML = `
      <div class="hm-stats-left">
        <span class="hm-stat">Step <i>k</i> <strong data-stat="step">0</strong></span>
        <span class="hm-stat">Sharpness <i>κ</i>(<i>u</i>) <strong data-stat="kappa" class="is-pink">4.68</strong></span>
        <span class="hm-stat">Normal dist |<i>s</i>| <strong data-stat="dist" class="is-blue">0.480</strong></span>
        <span class="hm-stat"><span data-stat="ctx-label">Slow SDE <i>u</i><sub>SDE</sub></span> <strong data-stat="ctx-val" class="is-coral">0.12</strong></span>
      </div>
      <span class="hm-honesty">Live browser sim · L(u,s) = ½κ(u)s²</span>
    `;
    root.appendChild(statStrip);

    const statStep = statStrip.querySelector('[data-stat="step"]');
    const statKappa = statStrip.querySelector('[data-stat="kappa"]');
    const statDist = statStrip.querySelector('[data-stat="dist"]');
    const statCtxLabel = statStrip.querySelector('[data-stat="ctx-label"]');
    const statCtxVal = statStrip.querySelector('[data-stat="ctx-val"]');

    // =========================================================================
    // 12. CONTROLLER STATE (Simulation + Camera + Smooth Inertia / Easing)
    // =========================================================================
    let activeMode = 'sgd';
    const savedEta = {
      sgd: MODE_META.sgd.etaDefault,
      adam: MODE_META.adam.etaDefault,
      eos: MODE_META.eos.etaDefault
    };
    let currentSigma = MODE_META.sgd.sigmaDefault;
    let seedIndex = 0;

    let sim = createSimState(activeMode, savedEta[activeMode], currentSigma, seedIndex);
    let playing = !reducedMotion;

    // Under prefers-reduced-motion: pre-simulate an iconic snapshot (k=70) paused cleanly
    if (reducedMotion) {
      for (let i = 0; i < MODE_META[activeMode].snapshotK; i++) stepSimulation(sim);
    }

    // Camera state
    let azim = CAM_PRESETS.threeQuarter.azim;
    let elev = CAM_PRESETS.threeQuarter.elev;
    let velAzim = 0;
    let velElev = 0;
    let activeCamPreset = 'threeQuarter';
    let camAnim = null; // { startTime, dur, fromAzim, fromElev, dAzim, dElev }

    // Pointer orbit state
    let dragging = false;
    let dragPointerId = null;
    let lastPx = 0;
    let lastPy = 0;
    let totalDragPx = 0;
    let hintDismissed = false;

    // Sizing & visibility state
    let viewW = 760;
    let viewH = 475;
    let dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    let isVisible = true;
    let rafId = null;
    let lastFrameTime = 0;
    let stepAccum = 0;
    let needsRender = true;

    function updateLegend() {
      let extra = '';
      if (activeMode === 'sgd') {
        extra = `<span class="hm-leg-item"><span class="hm-swatch-sde"></span>Slow SDE <i>X</i>(<i>t</i>)</span>`;
      } else if (activeMode === 'adam') {
        extra = `<span class="hm-leg-item"><span class="hm-swatch-teal"></span>Adam scale <b>S</b><sub><i>t</i></sub></span>` +
                `<span class="hm-leg-item"><span class="hm-swatch-sde"></span>Slow ODE</span>`;
      } else {
        extra = `<span class="hm-leg-item"><span class="hm-swatch-eos"></span>Boundary <i>κ</i> = 2/<i>η</i></span>`;
      }
      legendEl.innerHTML =
        `<span class="hm-leg-item"><span class="hm-swatch-dot"></span><i>θ</i><sub><i>k</i></sub></span>` +
        `<span class="hm-leg-item"><span class="hm-swatch-ring"></span><i>Φ</i>(<i>θ</i><sub><i>k</i></sub>)</span>` +
        `<span class="hm-leg-item"><span class="hm-swatch-line"></span>Manifold <i>Γ</i></span>` +
        extra;
    }

    function syncControlsUI() {
      const meta = MODE_META[activeMode];
      for (const mKey of Object.keys(modeBtns)) {
        const isAct = mKey === activeMode;
        modeBtns[mKey].classList.toggle('is-active', isAct);
        modeBtns[mKey].setAttribute('aria-pressed', isAct ? 'true' : 'false');
      }
      for (const cKey of Object.keys(camBtns)) {
        const isAct = cKey === activeCamPreset;
        camBtns[cKey].classList.toggle('is-active', isAct);
        camBtns[cKey].setAttribute('aria-pressed', isAct ? 'true' : 'false');
      }

      playBtn.textContent = playing ? 'Pause' : 'Play';

      etaInput.min = String(meta.etaMin);
      etaInput.max = String(meta.etaMax);
      etaInput.step = String(meta.etaStep);
      etaInput.value = String(savedEta[activeMode]);
      etaVal.textContent = savedEta[activeMode].toFixed(activeMode === 'eos' ? 2 : 3);

      const isEos = activeMode === 'eos';
      sigInput.disabled = isEos;
      sigWrap.classList.toggle('is-disabled', isEos);
      sigInput.value = String(currentSigma);
      sigVal.textContent = isEos ? '0 (det.)' : currentSigma.toFixed(2);

      seedBtn.disabled = isEos;
      updateLegend();
    }

    function syncTelemetryUI() {
      const kNow = kappa(sim.u);
      statStep.textContent = String(sim.k);
      statKappa.textContent = kNow.toFixed(2);
      statDist.textContent = Math.abs(sim.s).toFixed(3);

      if (activeMode === 'sgd') {
        statCtxLabel.innerHTML = 'Slow SDE <i>u</i><sub>SDE</sub>';
        statCtxVal.className = 'is-coral';
        statCtxVal.textContent = `${sim.uSde.toFixed(2)} (Φ: ${sim.uProj.toFixed(2)})`;
      } else if (activeMode === 'adam') {
        statCtxLabel.innerHTML = 'Precond. <i>S</i><sub><i>s</i></sub>';
        statCtxVal.className = 'is-teal';
        statCtxVal.textContent = `${sim.Ss.toFixed(2)}×`;
      } else {
        const prod = sim.eta * kNow;
        statCtxLabel.innerHTML = 'Stability <i>η·κ</i>';
        statCtxVal.className = prod > 2.0 ? 'is-amber' : 'is-violet';
        statCtxVal.textContent = `${prod.toFixed(2)} ${prod > 2.0 ? '(>2)' : '(<2)'}`;
      }

      warnEl.classList.toggle('is-visible', sim.clippedRim);
    }

    function placePin(key, pos) {
      const el = pinEls[key];
      if (!el) return;
      if (!pos || pos.x < 12 || pos.x > viewW - 12 || pos.y < 10 || pos.y > viewH - 10) {
        el.style.opacity = '0';
        return;
      }
      el.style.opacity = '1';
      el.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }

    function resizeCanvas() {
      const rect = wrap.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      viewW = rect.width;
      viewH = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const bw = Math.round(viewW * dpr);
      const bh = Math.round(viewH * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
        scratchCanvas.width = bw;
        scratchCanvas.height = bh;
      }
      needsRender = true;
      ensureLoop();
    }

    function drawFrame() {
      const cam = buildCamera(azim, elev, viewW, viewH);
      const pinPositions = renderScene(ctx, scratchCanvas, scratchCtx, mesh, cam, sim, dpr);
      placePin('gamma', pinPositions.gamma);
      placePin('theta', pinPositions.theta);
      placePin('phi', pinPositions.phi);
      placePin('sharp', pinPositions.sharp);
      placePin('flat', pinPositions.flat);
      placePin('loss', pinPositions.loss);
      placePin('eos', pinPositions.eos);
      placePin('sde', pinPositions.sde);
      syncTelemetryUI();
      needsRender = false;
    }

    function shouldKeepRunning() {
      if (!isVisible) return false;
      if (playing) return true;
      if (camAnim) return true;
      if (!dragging && (Math.abs(velAzim) > 1e-4 || Math.abs(velElev) > 1e-4)) return true;
      return needsRender;
    }

    function tick(now) {
      rafId = null;
      if (!isVisible) return;

      const dt = lastFrameTime ? Math.min(0.05, (now - lastFrameTime) / 1000) : 0.016;
      lastFrameTime = now;

      // 1. Camera preset smooth cubic ease-out
      if (camAnim) {
        const p = Math.min(1, (now - camAnim.startTime) / camAnim.dur);
        const ease = 1 - Math.pow(1 - p, 3);
        azim = camAnim.fromAzim + camAnim.dAzim * ease;
        elev = camAnim.fromElev + camAnim.dElev * ease;
        needsRender = true;
        if (p >= 1) camAnim = null;
      } else if (!dragging && (Math.abs(velAzim) > 1e-4 || Math.abs(velElev) > 1e-4)) {
        // 2. Smooth trackball orbit inertia (0.88 per 60fps frame)
        azim += velAzim;
        elev = Math.max(8 * DEG, Math.min(72 * DEG, elev + velElev));
        const damp = Math.pow(0.88, dt * 60);
        velAzim *= damp;
        velElev *= damp;
        if (Math.abs(velAzim) <= 1e-4) velAzim = 0;
        if (Math.abs(velElev) <= 1e-4) velElev = 0;
        needsRender = true;
      }

      // 3. Advance live browser simulation when playing
      if (playing) {
        const meta = MODE_META[activeMode];
        stepAccum += dt * meta.stepsPerSec;
        let stepped = false;
        while (stepAccum >= 1) {
          stepAccum -= 1;
          if (sim.k >= meta.maxSteps) {
            // Smoothly replay from start after a brief visual hold (~1.2s)
            if (stepAccum > -meta.stepsPerSec * 1.2) {
              sim = createSimState(activeMode, savedEta[activeMode], currentSigma, seedIndex);
              stepAccum = 0;
              stepped = true;
              break;
            }
          } else {
            stepSimulation(sim);
            stepped = true;
            if (sim.k >= meta.maxSteps) {
              // Brief pause at end of trajectory before looping cleanly
              stepAccum = -meta.stepsPerSec * 1.5;
              break;
            }
          }
        }
        if (stepped) needsRender = true;
      }

      if (needsRender) drawFrame();
      if (shouldKeepRunning()) {
        rafId = requestAnimationFrame(tick);
      } else {
        lastFrameTime = 0;
      }
    }

    function ensureLoop() {
      if (rafId === null && isVisible) {
        lastFrameTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    }

    function resetSimulation(keepReducedSnapshot) {
      sim = createSimState(activeMode, savedEta[activeMode], currentSigma, seedIndex);
      stepAccum = 0;
      if (keepReducedSnapshot && reducedMotion && !playing) {
        for (let i = 0; i < MODE_META[activeMode].snapshotK; i++) stepSimulation(sim);
      }
      needsRender = true;
      syncControlsUI();
      ensureLoop();
    }

    // =========================================================================
    // 13. EVENT BINDINGS (Orbit Drag, Presets, Controls, Observers)
    //     NOTE: Intentionally NEVER binds 'wheel' so page scroll stays 100% smooth!
    // =========================================================================
    wrap.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dragging = true;
      dragPointerId = e.pointerId;
      lastPx = e.clientX;
      lastPy = e.clientY;
      totalDragPx = 0;
      velAzim = 0;
      velElev = 0;
      camAnim = null;
      activeCamPreset = null;
      syncControlsUI();
      try { wrap.setPointerCapture(e.pointerId); } catch (_) {}
    });

    wrap.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== dragPointerId) return;
      const dx = e.clientX - lastPx;
      const dy = e.clientY - lastPy;
      lastPx = e.clientX;
      lastPy = e.clientY;
      totalDragPx += Math.hypot(dx, dy);

      const dAz = -dx * 0.0068;
      const dEl = dy * 0.0058;
      azim += dAz;
      elev = Math.max(8 * DEG, Math.min(72 * DEG, elev + dEl));
      velAzim = 0.55 * velAzim + 0.45 * dAz;
      velElev = 0.55 * velElev + 0.45 * dEl;

      if (!hintDismissed && totalDragPx > 5) {
        hintDismissed = true;
        hintEl.classList.add('is-hidden');
      }
      needsRender = true;
      ensureLoop();
    });

    function endDrag(e) {
      if (!dragging || (dragPointerId !== null && e.pointerId !== dragPointerId)) return;
      dragging = false;
      try { wrap.releasePointerCapture(e.pointerId); } catch (_) {}
      dragPointerId = null;
      ensureLoop();
    }
    wrap.addEventListener('pointerup', endDrag);
    wrap.addEventListener('pointercancel', endDrag);

    // Keyboard orbit & Space play/pause accessibility
    wrap.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        azim += 6 * DEG; activeCamPreset = null; camAnim = null; needsRender = true; syncControlsUI(); ensureLoop(); e.preventDefault();
      } else if (e.key === 'ArrowRight') {
        azim -= 6 * DEG; activeCamPreset = null; camAnim = null; needsRender = true; syncControlsUI(); ensureLoop(); e.preventDefault();
      } else if (e.key === 'ArrowUp') {
        elev = Math.min(72 * DEG, elev + 5 * DEG); activeCamPreset = null; camAnim = null; needsRender = true; syncControlsUI(); ensureLoop(); e.preventDefault();
      } else if (e.key === 'ArrowDown') {
        elev = Math.max(8 * DEG, elev - 5 * DEG); activeCamPreset = null; camAnim = null; needsRender = true; syncControlsUI(); ensureLoop(); e.preventDefault();
      } else if (e.key === ' ' || e.key === 'Enter') {
        playing = !playing; syncControlsUI(); ensureLoop(); e.preventDefault();
      }
    });

    // Mode pill clicks
    for (const mKey of Object.keys(modeBtns)) {
      modeBtns[mKey].addEventListener('click', () => {
        if (activeMode === mKey) return;
        activeMode = mKey;
        resetSimulation(true);
      });
    }

    // Camera preset pill clicks (smooth shortest-arc easing)
    for (const cKey of Object.keys(camBtns)) {
      camBtns[cKey].addEventListener('click', () => {
        const target = CAM_PRESETS[cKey];
        activeCamPreset = cKey;
        velAzim = 0;
        velElev = 0;
        if (reducedMotion) {
          azim = target.azim;
          elev = target.elev;
          camAnim = null;
        } else {
          camAnim = {
            startTime: performance.now(),
            dur: 460,
            fromAzim: azim,
            fromElev: elev,
            dAzim: wrapAngleDelta(target.azim, azim),
            dElev: target.elev - elev
          };
        }
        syncControlsUI();
        needsRender = true;
        ensureLoop();
      });
    }

    // Transport controls
    playBtn.addEventListener('click', () => {
      if (!playing && sim.k >= MODE_META[activeMode].maxSteps) {
        sim = createSimState(activeMode, savedEta[activeMode], currentSigma, seedIndex);
        stepAccum = 0;
      }
      playing = !playing;
      syncControlsUI();
      ensureLoop();
    });

    stepBtn.addEventListener('click', () => {
      playing = false;
      if (sim.k >= MODE_META[activeMode].maxSteps) {
        sim = createSimState(activeMode, savedEta[activeMode], currentSigma, seedIndex);
      } else {
        stepSimulation(sim);
      }
      syncControlsUI();
      needsRender = true;
      ensureLoop();
    });

    resetBtn.addEventListener('click', () => {
      resetSimulation(false);
    });

    seedBtn.addEventListener('click', () => {
      if (activeMode === 'eos') return;
      seedIndex = (seedIndex + 1) % SEED_BANK.length;
      resetSimulation(false);
    });

    // Parameter sliders
    etaInput.addEventListener('input', () => {
      const val = parseFloat(etaInput.value);
      savedEta[activeMode] = val;
      etaVal.textContent = val.toFixed(activeMode === 'eos' ? 2 : 3);
      sim = createSimState(activeMode, val, currentSigma, seedIndex);
      stepAccum = 0;
      if (reducedMotion && !playing) {
        for (let i = 0; i < MODE_META[activeMode].snapshotK; i++) stepSimulation(sim);
      }
      needsRender = true;
      ensureLoop();
    });

    sigInput.addEventListener('input', () => {
      const val = parseFloat(sigInput.value);
      currentSigma = val;
      sigVal.textContent = val.toFixed(2);
      if (activeMode !== 'eos') {
        sim = createSimState(activeMode, savedEta[activeMode], val, seedIndex);
        stepAccum = 0;
        if (reducedMotion && !playing) {
          for (let i = 0; i < MODE_META[activeMode].snapshotK; i++) stepSimulation(sim);
        }
        needsRender = true;
        ensureLoop();
      }
    });

    // High-DPR ResizeObserver
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(resizeCanvas);
      ro.observe(wrap);
    } else {
      window.addEventListener('resize', resizeCanvas);
    }

    // IntersectionObserver to pause RAF cleanly when scrolled offscreen
    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          isVisible = entry.isIntersecting;
        }
        if (isVisible) {
          needsRender = true;
          ensureLoop();
        } else if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
          lastFrameTime = 0;
        }
      }, { threshold: 0.05 });
      io.observe(root);
    }

    // Initial sync & draw
    syncControlsUI();
    resizeCanvas();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountHeroManifold, { once: true });
  } else {
    mountHeroManifold();
  }
})();
