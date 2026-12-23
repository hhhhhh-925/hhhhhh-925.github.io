// Prox-v10 Architectural Matte-Vellum 3D Sphere Renderer for Slow SDE Hero Film
// Continuous single-shot zero-roll 3D choreography (0-6s Mixing / 6-13s Normal Oscillations / 13-35s Slow Drift),
// C1-smooth time warp with sub-step interpolation, generous radial boundary-layer lens with elastic tethers
// & live ||theta|| - 1 oscilloscope, seamlessly opening onto the Act 03 S^2 panorama in Haodong's v10 aesthetic.
(function (root) {
  'use strict';

  const COLORS = ['#146CA7', '#2E9E8B', '#D6654B', '#C88A2E', '#6C58A6'];
  const LABELS = ['SGD', 'RMSProp', 'Adam 2', 'Adam 1.5', 'Adam 1'];

  // Haodong v10 architectural ink & paper palette
  const PALETTE = {
    paper: '#FFFFFF',
    ink: '#11151C',
    charcoal: '#2B2B2B',
    muted: '#5C6470',
    tripod: '#555555',
    shadowFill: 'rgba(234, 234, 238, 0.55)',
    shadowStroke: 'rgba(214, 214, 220, 0.72)',
    backMeridian: 'rgba(186, 190, 198, 0.28)',
    backMeridianMajor: 'rgba(168, 173, 183, 0.34)',
    backLatitude: 'rgba(217, 155, 182, 0.20)',
    backLatitudeMajor: 'rgba(216, 94, 144, 0.24)',
    frontMeridian: '#C2C5CC',
    frontMeridianMajor: '#9FA4AE',
    frontLatitude: '#D99BB6',
    frontLatitudeMajor: '#D85E90',
    river: '#D85E90',
    riverDark: '#B83B70',
    riverHalo: '#F8D7E5',
    riverFill: '#FAE7EF',
    violet: '#6C58A6',
    violetDark: '#54418C',
    violetTint: 'rgba(236, 231, 247, 0.44)',
    sgdDark: '#0E507D',
    adamDark: '#B34B33',
    axisInk: '#222222',
    guideLine: '#D4D8DF',
    pairedRmsRibbon: 'rgba(46, 158, 139, 0.58)',
  };

  const SERIF = '"STIX Two Text", "Source Serif 4", Georgia, "Times New Roman", serif';
  const SANS = '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';

  const DEFAULT_CONFIG = {
    initial: [1.14, -0.70, 0.32],
    a: [2, 2, 3].map(function (x) { return 0.8 * x / Math.sqrt(17); }),
    offset: 0.8,
    b: -1,
    eta: 0.0025,
    sigma: 0.65,
    eps: 0.13,
    steps: 12800000,
  };

  const sin = Math.sin;
  const cos = Math.cos;
  const PI = Math.PI;
  const TAU = PI * 2;

  function dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }
  function cross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
  }
  function scale(a, k) {
    return [a[0] * k, a[1] * k, a[2] * k];
  }
  function unit(a) {
    const n = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / n, a[1] / n, a[2] / n];
  }
  function add(a, b) {
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function clamp(x, a, b) {
    return Math.max(a, Math.min(b, x));
  }
  function ease(a, b, x) {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function ease5(a, b, x) {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10);
  }
  function yawAround(v, axis, rad) {
    const c = cos(rad);
    const s = sin(rad);
    const kxv = cross(axis, v);
    const kv = dot(axis, v);
    return add(add(scale(v, c), scale(kxv, s)), scale(axis, kv * (1 - c)));
  }

  function hexToRgba(hex, alpha) {
    const h = hex.charAt(0) === '#' ? hex.slice(1) : hex;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  const duration = 35;
  const chapters = [0, 6, 13];

  // =========================================================================
  // Continuous Single-Shot Zero-Roll Camera & Boundary-Layer Radial Lens
  // =========================================================================
  // The Act 03 macro view (endEye, endUp) places theta_0 cleanly on the LEFT
  // shoulder of S^2, with all 5 Slow SDE streams fanning left-to-right across
  // the front face (RMSProp/Adam 2 up-right, Adam 1 middle, SGD down-right).
  // Rotating endEye by +35 deg around endUp (ZERO barrel roll!) places normal0
  // right on the glowing left silhouette rim of S^2 (rimDist = 0.9999), so:
  //   Act 01: particles plunge left-to-right from theta_0 onto Gamma
  //   Act 02: particles oscillate elastically across the curved rim Gamma
  //   Act 03: one monotonic crane pull-back (yaw 35 -> 0 deg, zoom 1.38 -> 0.414)
  //           flows seamlessly left-to-right into the full S^2 separation!
  const normal0 = unit(DEFAULT_CONFIG.initial);
  const endEye = unit([0.565, 0.135, 0.814]);
  const endUpRaw = unit([-0.474, -0.754, 0.454]);
  const endRight = unit(cross(endUpRaw, endEye));
  const endUp = cross(endEye, endRight);

  const RADIAL_GAIN_MAX = 3.5;
  const RADIAL_LENS_SCALE = 0.105;

  function radialGain(t) {
    // Constant throughout Acts 01-02 so past plunge trails remain 100% rigid in 3D,
    // then smoothly relaxes 3.5x -> 1.0x as the Act 03 crane pull-back begins.
    return lerp(RADIAL_GAIN_MAX, 1.0, ease5(12.2, 16.2, t));
  }

  // Strictly monotone C-infinity radial lens centered on Gamma (dr = ||theta|| - 1):
  // amplifies small boundary-layer oscillations |dr| < 0.08 by ~g while leaving
  // theta_0 (dr = +0.3755) gracefully framed and never inverting order (monotone for g < 9).
  function radialExpand(dr, g) {
    if (g <= 1.0005) return dr;
    const u = dr / RADIAL_LENS_SCALE;
    return dr + ((g - 1) * dr) / (1 + u * u);
  }

  function applyRadialLens(x, y, z, g, out) {
    if (g <= 1.0005) {
      out[0] = x;
      out[1] = y;
      out[2] = z;
      return out;
    }
    const r = Math.hypot(x, y, z) || 1;
    const rNew = Math.max(0.08, 1 + radialExpand(r - 1, g));
    const s = rNew / r;
    out[0] = x * s;
    out[1] = y * s;
    out[2] = z * s;
    return out;
  }

  function camera(t) {
    // Keep normal0 squarely on the glowing rose-pink left limb during Acts 01-02 (yaw 35.5 -> 34.0 deg,
    // rimDist = 0.9998 so every radial foot sits directly on Gamma!), then glide via one unbroken C2
    // crane pull-back to the exact Act 03 panorama (yaw 0, zoom 0.414) with ZERO barrel roll.
    const earlyDrift = ease(0, 12.0, t);
    const pullback = ease5(11.8, 22.0, t);
    const yawDeg = lerp(lerp(35.5, 34.0, earlyDrift), 0.0, pullback);
    const eye = unit(yawAround(endEye, endUp, (yawDeg * PI) / 180));
    const right = unit(cross(endUp, eye));
    const up = cross(eye, right);

    // Monotonic gentle framing: zero yo-yo zoom spike!
    const zoomEarly = lerp(1.36, 1.42, ease(2.0, 7.5, t));
    const zoom = Math.exp(lerp(Math.log(zoomEarly), Math.log(0.414), pullback));

    // Focus glides smoothly from plunge span -> landing patch on Gamma -> exact Act 03 center
    const diveFollow = ease(0.4, 5.8, t);
    const focusStart = add(
      scale(normal0, lerp(1.10, 1.01, diveFollow)),
      add(
        scale(up, lerp(0.085, 0.12, diveFollow)),
        scale(right, lerp(-0.015, 0.035, diveFollow))
      )
    );
    const focusEnd = add(scale(up, 0.045 / 0.414), scale(right, 0.045 / 0.414));
    const focus = add(scale(focusStart, 1 - pullback), scale(focusEnd, pullback));
    return { right: right, up: up, eye: eye, focus: focus, zoom: zoom };
  }

  function rotate(view, dx, dy) {
    function turn(a, b, r) {
      return add(scale(a, cos(r)), scale(b, sin(r)));
    }
    const right = view.right;
    const up = view.up;
    const eye = view.eye;
    const horizontal = turn(eye, right, -dx);
    view.right = unit(turn(right, eye, dx));
    view.eye = unit(turn(horizontal, up, dy));
    view.up = cross(view.eye, view.right);
  }

  // C1-smooth continuous step function k(t) across all 3 acts (zero velocity snaps!)
  // Act 01 [0, 6]:   0 -> 480         (dk/dt smoothly rises 20 -> 110 steps/s)
  // Act 02 [6, 13]:  480 -> 1,280     (dk/dt smoothly glides 110 -> 130 steps/s)
  // Act 03 [13, 32]: 1,280 -> 12.8M   (C1 log-Hermite starting at dk/dt = 130 steps/s, easing to 0 at t=32s)
  function stepValueAt(t) {
    const tc = clamp(t, 0, duration);
    if (tc <= 0) return 0;
    if (tc <= 6) {
      const u = tc / 6;
      return 480 * (0.25 * u + 0.75 * Math.pow(u, 1.5));
    }
    if (tc <= 13) {
      const u = (tc - 6) / 7;
      const u2 = u * u;
      const u3 = u2 * u;
      return (
        (2 * u3 - 3 * u2 + 1) * 480 +
        (u3 - 2 * u2 + u) * 770 +
        (-2 * u3 + 3 * u2) * 1280 +
        (u3 - u2) * 910
      );
    }
    if (tc >= 32) return 12800000;
    const u = (tc - 13) / 19;
    const u2 = u * u;
    const u3 = u2 * u;
    const y0 = Math.log(1280);
    const y1 = Math.log(12800000);
    const m0 = (130 / 1280) * 19;
    return Math.exp(
      (2 * u3 - 3 * u2 + 1) * y0 +
      (u3 - 2 * u2 + u) * m0 +
      (-2 * u3 + 3 * u2) * y1
    );
  }

  // Drawing primitives (with crisp HALO typography matching fig1_river_valley_v10.py)
  function disk(ctx, x, y, r, fill, stroke, width) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = width == null ? 1 : width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function polyline(ctx, points, color, width) {
    if (!points.length) return;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; ++i) {
      ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  // Direct canvas text with crisp white paper halo (exact match to HALO in make_fig1_v10.py)
  function haloText(ctx, text, x, y, fill, haloWidth, haloAlpha) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = 'rgba(255,255,255,' + (haloAlpha == null ? 0.94 : haloAlpha) + ')';
    ctx.lineWidth = haloWidth == null ? 3.5 : haloWidth;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // Classic 5-point academic star glyph (matching marker="*" in make_fig1_v10.py)
  function drawStar(ctx, cx, cy, outerR, innerR, fill, stroke, lineWidth, halo) {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 10; ++i) {
      const ang = -PI * 0.5 + (i * PI) / 5;
      const rad = i % 2 === 0 ? outerR : innerR;
      const x = cx + cos(ang) * rad;
      const y = cy + sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (halo) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = halo;
      ctx.stroke();
    }
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth == null ? 0.7 : lineWidth;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Exact clean loss 0.5 * f(theta)^2 from Slow-SDE-1221-v4/simulation.js
  function cleanLoss(x, cfg) {
    const a = cfg.a;
    const q = (x[0] * x[0] + x[1] * x[1] + x[2] * x[2] - 1) * 0.5;
    const f = q * Math.exp(cfg.offset - a[0] * x[0] - a[1] * x[1] - a[2] * x[2] + cfg.b * q * 0.5);
    return 0.5 * f * f;
  }

  function buildLossCurves(source, mainSeries, compSeries, times, cfg) {
    function fromSeries(series) {
      const steps = [];
      const values = [];
      for (let j = 0; j < times.length; ++j) {
        const k = times[j];
        if (k > 480) break;
        let sum = 0;
        for (let s = 0; s < series.length; ++s) {
          const p = series[s].positions;
          const o = j * 3;
          sum += cleanLoss([p[o], p[o + 1], p[o + 2]], cfg);
        }
        steps.push(k);
        values.push(sum / series.length);
      }
      if (!steps.length) {
        steps.push(0, 480);
        values.push(0.1544, 0.0007);
      }
      return { steps: steps, values: values };
    }

    function wrapArray(arr, explicitSteps) {
      const n = arr.length;
      if (!n) return null;
      const steps = new Array(n);
      const values = new Array(n);
      const useExplicit = explicitSteps && explicitSteps.length === n;
      for (let i = 0; i < n; ++i) {
        steps[i] = useExplicit ? explicitSteps[i] : (n === 481 ? i : (i * 480) / Math.max(1, n - 1));
        values[i] = arr[i];
      }
      return { steps: steps, values: values };
    }

    function normalizeSingle(entry, fallbackSteps) {
      if (!entry) return null;
      if (Array.isArray(entry) || ArrayBuffer.isView(entry)) {
        return wrapArray(entry, fallbackSteps);
      }
      if (entry.steps && entry.values) {
        return wrapArray(entry.values, entry.steps);
      }
      if (entry.times && entry.values) {
        return wrapArray(entry.values, entry.times);
      }
      return null;
    }

    const rawLosses = source && source.losses;
    if (rawLosses) {
      if (Array.isArray(rawLosses)) {
        if (
          rawLosses.length === 2 &&
          (Array.isArray(rawLosses[0]) || ArrayBuffer.isView(rawLosses[0]) || (rawLosses[0] && rawLosses[0].values))
        ) {
          const c0 = normalizeSingle(rawLosses[0], source.lossTimes);
          const c1 = normalizeSingle(rawLosses[1], source.lossTimes);
          if (c0 && c1) return [c0, c1];
        }
        if (rawLosses.length > 0 && typeof rawLosses[0] === 'number') {
          const c = wrapArray(rawLosses, source.lossTimes);
          if (c) return [c, c];
        }
      } else if (typeof rawLosses === 'object') {
        const sharedSteps = rawLosses.steps || rawLosses.times || source.lossTimes;
        const cMain = normalizeSingle(rawLosses.main || rawLosses.matched || rawLosses.values, sharedSteps);
        const cPrev = normalizeSingle(rawLosses.previous || rawLosses.legacy || rawLosses.prev, sharedSteps) || cMain;
        if (cMain) return [cMain, cPrev];
      }
    }
    return [fromSeries(mainSeries), fromSeries(compSeries)];
  }

  function sampleLossCurve(curve, k) {
    const steps = curve.steps;
    const values = curve.values;
    const target = clamp(k, 0, 480);
    const n = steps.length;
    if (!n) return { points: [], step: target, value: 0 };
    const pts = [];
    let currentVal = values[0];
    for (let i = 0; i < n; ++i) {
      const s = steps[i];
      if (s < target) {
        pts.push([s, values[i]]);
        currentVal = values[i];
      } else if (s === target) {
        pts.push([s, values[i]]);
        currentVal = values[i];
        return { points: pts, step: target, value: currentVal };
      } else {
        if (i > 0) {
          const s0 = steps[i - 1];
          const v0 = values[i - 1];
          const frac = s > s0 ? (target - s0) / (s - s0) : 0;
          currentVal = lerp(v0, values[i], frac);
          pts.push([target, currentVal]);
        } else {
          currentVal = values[0];
          pts.push([target, currentVal]);
        }
        return { points: pts, step: target, value: currentVal };
      }
    }
    return { points: pts, step: steps[n - 1], value: values[n - 1] };
  }

  // Precompute Act 02 radial-offset waveforms (||theta_k|| - 1) and cumulative Gamma crossings
  function buildOscillationData(series, times) {
    const startStep = 430;
    const endStep = 1280;
    const stepList = [];
    const idxList = [];
    for (let j = 0; j < times.length; ++j) {
      const st = times[j];
      if (st < startStep) continue;
      if (st > endStep) break;
      stepList.push(st);
      idxList.push(j);
    }
    const n = stepList.length;
    const curves = series.map(function (s) {
      const p = s.positions;
      const vals = new Float32Array(n);
      const crossings = new Int32Array(n);
      let count = 0;
      let prevSign = 0;
      for (let m = 0; m < n; ++m) {
        const o = idxList[m] * 3;
        const dr = Math.hypot(p[o], p[o + 1], p[o + 2]) - 1;
        vals[m] = dr;
        // Count crossings strictly within Act 02 [480, 1280] so telemetry matches exact Act 02 count (40x vs 6x)
        if (stepList[m] >= 480) {
          const sign = dr >= 0 ? 1 : -1;
          if (prevSign && sign !== prevSign) count++;
          prevSign = sign;
        }
        crossings[m] = count;
      }
      return { values: vals, crossings: crossings, totalCrossings: count };
    });
    return { steps: stepList, curves: curves, startStep: startStep, endStep: endStep };
  }

  // =========================================================================
  // MAIN RENDERER FACTORY
  // =========================================================================
  function create(canvas, data) {
    const source = data || (typeof root !== 'undefined' ? root.SlowSdeHeroData : null);
    if (!source) {
      throw new Error('SlowSdeHeroRenderer.create(canvas, data): missing data source');
    }
    const ctx = canvas.getContext('2d', { alpha: false });
    const cfg = source.config || DEFAULT_CONFIG;
    const initial = cfg.initial || DEFAULT_CONFIG.initial;
    const aVec = cfg.a || DEFAULT_CONFIG.a;

    const decoded = typeof source.decode === 'function' ? source.decode() : source;
    const times = decoded.times;
    const rawPaths = decoded.paths;
    const rawPrevRms = decoded.previousRms || rawPaths[1];

    // Smoothly project trailing means onto unit sphere over steps [1500, 6000]
    function prepare(p) {
      const means = p.means;
      const projected = new Float32Array(means.length);
      projected.set(means);
      for (let j = 0; j < times.length; ++j) {
        const step = times[j];
        if (step <= 1500) continue;
        const k3 = j * 3;
        const x = projected[k3];
        const y = projected[k3 + 1];
        const z = projected[k3 + 2];
        const norm = Math.hypot(x, y, z) || 1;
        const s = lerp(1, 1 / norm, ease(1500, 6000, step));
        projected[k3] = x * s;
        projected[k3 + 1] = y * s;
        projected[k3 + 2] = z * s;
      }
      return { positions: p.positions, means: means, projected: projected };
    }

    const mainSeries = rawPaths.map(prepare);
    const compSeries = mainSeries.slice();
    compSeries[1] = prepare(rawPrevRms);

    const lossCurves = buildLossCurves(source, mainSeries, compSeries, times, cfg);
    const oscData = [
      buildOscillationData(mainSeries, times),
      buildOscillationData(compSeries, times),
    ];

    // Pole & orthonormal frame for iso-tr(H) latitude rings on S^2
    const pole = unit(aVec);
    const refAxis = Math.abs(pole[2]) < 0.92 ? [0, 0, 1] : [1, 0, 0];
    const east = unit(cross(pole, refAxis));
    const north = cross(pole, east);

    // Theoretical fixed points on S^2
    const targets = {
      sgdStar: source.targets && source.targets.sgdStar ? unit(source.targets.sgdStar) : pole,
      adam2Star: source.targets && source.targets.adam2Star
        ? unit(source.targets.adam2Star)
        : unit([0.1146, 0.1146, 0.9868]),
    };

    // Continuous sub-step locator { idx, nextIdx, frac, k } for buttery 60/120fps interpolation
    function sampleAt(t) {
      const k = stepValueAt(t);
      const last = times.length - 1;
      if (k <= times[0]) return { idx: 0, nextIdx: 0, frac: 0, k: times[0] };
      if (k >= times[last]) return { idx: last, nextIdx: last, frac: 0, k: times[last] };

      let low = 0;
      let high = last;
      while (low < high) {
        const mid = (low + high + 1) >> 1;
        if (times[mid] <= k) low = mid;
        else high = mid - 1;
      }
      const nextIdx = Math.min(last, low + 1);
      const span = times[nextIdx] - times[low];
      const frac = span > 0 ? clamp((k - times[low]) / span, 0, 1) : 0;
      return { idx: low, nextIdx: nextIdx, frac: frac, k: k };
    }

    function frameAt(t) {
      const s = sampleAt(t);
      return s.frac >= 0.5 ? s.nextIdx : s.idx;
    }

    function stepAt(t) {
      return Math.round(stepValueAt(t));
    }

    function endGaps(previous) {
      const series = previous ? compSeries : mainSeries;
      const dirs = series.map(function (p) {
        const m = p.means;
        const n = m.length;
        return unit([m[n - 3], m[n - 2], m[n - 1]]);
      });
      function angleDeg(i) {
        return (Math.acos(clamp(dot(dirs[1], dirs[i]), -1, 1)) * 180) / PI;
      }
      return { sgd: angleDeg(0), adam: angleDeg(2) };
    }

    const cachedGaps = {
      matched: endGaps(false),
      previous: endGaps(true),
    };

    function getPhaseInfo(t, k, raw, free, previous) {
      const step = typeof k === 'number' ? Math.round(k) : stepAt(t);
      const rmsCross = previous ? oscData[1].curves[1].totalCrossings : oscData[0].curves[1].totalCrossings;
      const adamCross = oscData[0].curves[2].totalCrossings;
      let act, num, chapterIndex, title, subtitle, shortSubtitle;
      if (t < 6) {
        act = 1;
        num = '01';
        chapterIndex = 0;
        title = 'Fast Mixing';
        subtitle = 'All 5 optimizers plunge from \u03b8\u2080 onto \u0393 = S\u00b2; clean loss drops 0.154 \u2192 0.0007';
        shortSubtitle = 'All 5 optimizers plunge onto \u0393 = S\u00b2';
      } else if (t < 13) {
        act = 2;
        num = '02';
        chapterIndex = 1;
        title = 'Normal Oscillations';
        subtitle =
          'Label noise bounces iterates across \u0393 (RMSProp: ' +
          rmsCross +
          '\u00d7 vs Adam 2: ' +
          adamCross +
          '\u00d7)';
        shortSubtitle = 'Label noise bounces iterates across \u0393';
      } else if (t < 20.5) {
        act = 3;
        num = '03';
        chapterIndex = 2;
        title = 'Slow SDE Drift';
        subtitle = raw
          ? 'Pulling back \u2014 raw unsmoothed iterates drifting across S\u00b2'
          : 'Pulling back \u2014 oscillations average into Slow SDE drift on \u0393 = S\u00b2';
        shortSubtitle = raw
          ? 'Raw unsmoothed iterates on S\u00b2'
          : 'Slow SDE drift across \u0393 = S\u00b2';
      } else if (t < 30) {
        act = 3;
        num = '03';
        chapterIndex = 2;
        title = 'Slow SDE Drift';
        subtitle = previous
          ? 'RMSProp (12\u03b7) detaches from Adam 2 toward SGD'
          : 'RMSProp (4\u03b7\u00b2) and Adam 2 collapse onto one Slow SDE';
        shortSubtitle = previous
          ? 'RMSProp (12\u03b7) detaches toward SGD'
          : 'RMSProp (4\u03b7\u00b2) & Adam 2 share one Slow SDE';
      } else {
        act = 3;
        num = '03';
        chapterIndex = 2;
        title = 'Steady Separation';
        subtitle = raw
          ? 'Single-step normal noise persists at k = 12.8M'
          : previous
            ? '1-scheme RMSProp (12\u03b7) lands 0.44\u00b0 from SGD'
            : 'Adam 1.5 joins Adam 2 (0.003\u00b0 gap); Adam 1 shifts away';
        shortSubtitle = raw
          ? 'Normal noise persists at k = 12.8M'
          : previous
            ? 'RMSProp (12\u03b7) lands 0.44\u00b0 from SGD'
            : 'Adam 1.5 joins Adam 2; Adam 1 shifts away';
      }
      return {
        act: act,
        num: num,
        chapterIndex: chapterIndex,
        title: title,
        subtitle: subtitle,
        shortSubtitle: shortSubtitle,
        step: step,
        raw: !!raw,
        free: !!free,
        previous: !!previous,
      };
    }

    // -----------------------------------------------------------------------
    // Circle arc path builder: side = +1 for front hemisphere (z >= 0),
    //                          side = -1 for back hemisphere  (z <= 0)
    // -----------------------------------------------------------------------
    function appendCircleArc(ctx, center, a, b, side, cx, cy, r, view, segments) {
      const eye = view.eye;
      const right = view.right;
      const up = view.up;
      const z0 = dot(center, eye);
      const za = dot(a, eye);
      const zb = dot(b, eye);
      const amp = Math.hypot(za, zb);

      let pStart, pEnd;
      if (amp < 1e-9) {
        if ((side > 0 && z0 < 0) || (side < 0 && z0 > 0)) return;
        pStart = 0;
        pEnd = TAU;
      } else if (side > 0) {
        if (z0 <= -amp) return;
        if (z0 >= amp) {
          pStart = 0;
          pEnd = TAU;
        } else {
          const mid = Math.atan2(zb, za);
          const half = Math.acos(clamp(-z0 / amp, -1, 1));
          pStart = mid - half;
          pEnd = mid + half;
        }
      } else {
        if (z0 >= amp) return;
        if (z0 <= -amp) {
          pStart = 0;
          pEnd = TAU;
        } else {
          const mid = Math.atan2(zb, za);
          const half = Math.acos(clamp(-z0 / amp, -1, 1));
          pStart = mid + half;
          pEnd = mid + TAU - half;
        }
      }

      const x0 = cx + r * dot(center, right);
      const xa = r * dot(a, right);
      const xb = r * dot(b, right);
      const y0 = cy - r * dot(center, up);
      const ya = -r * dot(a, up);
      const yb = -r * dot(b, up);
      const span = pEnd - pStart;
      const count = Math.max(12, Math.round((segments * span) / TAU));

      for (let j = 0; j <= count; ++j) {
        const p = pStart + (span * j) / count;
        const px = x0 + xa * cos(p) + xb * sin(p);
        const py = y0 + ya * cos(p) + yb * sin(p);
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    }

    // -----------------------------------------------------------------------
    // Layer 1 + 2A: Ground Shadow, Matte-Vellum Base, & Back-Hemisphere Wireframe
    // -----------------------------------------------------------------------
    function drawSphereBack(ctx, cx, cy, r, w, h, view) {
      // Whisper-light neutral architectural ground shadow
      if (r < h * 0.8) {
        const shFade = 1 - ease(h * 0.62, h * 0.8, r);
        ctx.save();
        ctx.globalAlpha = shFade;
        ctx.translate(cx, cy + 1.032 * r);
        ctx.scale(1, 0.088);
        disk(ctx, 0, 0, r * 0.82, 'rgba(234, 234, 238, 0.22)');
        disk(ctx, 0, 0, r * 0.74, PALETTE.shadowFill, PALETTE.shadowStroke, 0.85);
        ctx.restore();
      }

      // Luminous translucent ivory-white vellum body
      const vellum = ctx.createRadialGradient(
        cx - 0.34 * r, cy - 0.40 * r, 0,
        cx - 0.06 * r, cy - 0.06 * r, r * 1.16
      );
      vellum.addColorStop(0.0, '#FFFFFF');
      vellum.addColorStop(0.54, '#FCFCFE');
      vellum.addColorStop(0.86, '#F6F7FA');
      vellum.addColorStop(1.0, '#F1F2F7');
      disk(ctx, cx, cy, r, vellum);

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.clip();

      // Delicate warm rose-blush bloom centered on projected tr(H) pole u
      const poleDepth = dot(pole, view.eye);
      const poleFront = ease(-0.2, 0.38, poleDepth);
      if (poleFront > 0.01) {
        const px = cx + r * dot(pole, view.right);
        const py = cy - r * dot(pole, view.up);
        const bloom = ctx.createRadialGradient(px, py, 0, px, py, r * 0.72);
        bloom.addColorStop(0.0, 'rgba(248, 215, 229, ' + (0.24 * poleFront).toFixed(4) + ')');
        bloom.addColorStop(0.52, 'rgba(248, 215, 229, ' + (0.10 * poleFront).toFixed(4) + ')');
        bloom.addColorStop(1.0, 'rgba(248, 215, 229, 0)');
        ctx.fillStyle = bloom;
        ctx.fillRect(0, 0, w, h);
      }

      // Subtle rose mist near the rim when zoomed close in (echoing river trough mist)
      const zoomMist = ease(0.85, 1.35, r / h);
      if (zoomMist > 0.01) {
        const mist = ctx.createRadialGradient(cx, cy, r * 0.84, cx, cy, r);
        mist.addColorStop(0.0, 'rgba(248, 215, 229, 0)');
        mist.addColorStop(1.0, 'rgba(248, 215, 229, ' + (0.18 * zoomMist).toFixed(4) + ')');
        ctx.fillStyle = mist;
        ctx.fillRect(0, 0, w, h);
      }

      // Back-hemisphere architectural wireframe (z <= 0)
      const backFade = 1 - 0.56 * ease(1.1, 2.2, r / h);
      const segs = r > h ? 180 : 120;
      const origin = [0, 0, 0];

      ctx.save();
      ctx.globalAlpha = backFade;

      ctx.beginPath();
      for (let i = 0; i < 36; i += 2) {
        if (i % 12 === 0) continue;
        const v = (PI * i) / 36;
        appendCircleArc(ctx, origin, add(scale(east, cos(v)), scale(north, sin(v))), pole, -1, cx, cy, r, view, segs);
      }
      ctx.strokeStyle = PALETTE.backMeridian;
      ctx.lineWidth = 0.48;
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i < 36; i += 12) {
        const v = (PI * i) / 36;
        appendCircleArc(ctx, origin, add(scale(east, cos(v)), scale(north, sin(v))), pole, -1, cx, cy, r, view, segs);
      }
      ctx.strokeStyle = PALETTE.backMeridianMajor;
      ctx.lineWidth = 0.60;
      ctx.stroke();

      ctx.beginPath();
      for (let i = 2; i < 36; i += 2) {
        if (i % 6 === 0) continue;
        const v = (PI * i) / 36;
        appendCircleArc(ctx, scale(pole, cos(v)), scale(east, sin(v)), scale(north, sin(v)), -1, cx, cy, r, view, segs);
      }
      ctx.strokeStyle = PALETTE.backLatitude;
      ctx.lineWidth = 0.48;
      ctx.stroke();

      ctx.beginPath();
      for (let i = 6; i < 36; i += 6) {
        const v = (PI * i) / 36;
        appendCircleArc(ctx, scale(pole, cos(v)), scale(east, sin(v)), scale(north, sin(v)), -1, cx, cy, r, view, segs);
      }
      ctx.strokeStyle = PALETTE.backLatitudeMajor;
      ctx.lineWidth = 0.58;
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Layer 2B: Translucent Vellum Front Veil, Front Wireframe, & Crisp Silhouette
    // -----------------------------------------------------------------------
    function drawSphereFront(ctx, cx, cy, r, w, h, view) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.clip();

      const veil = ctx.createRadialGradient(
        cx - 0.30 * r, cy - 0.34 * r, 0,
        cx, cy, r
      );
      veil.addColorStop(0.0, 'rgba(255, 255, 255, 0.22)');
      veil.addColorStop(0.75, 'rgba(255, 255, 255, 0.09)');
      veil.addColorStop(0.93, 'rgba(255, 255, 255, 0.14)');
      veil.addColorStop(1.0, 'rgba(255, 255, 255, 0.46)');
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, w, h);

      const segs = r > h ? 220 : 144;
      const fine = ease(0.85, 1.5, r / h);
      const origin = [0, 0, 0];

      if (fine > 0.02) {
        ctx.save();
        ctx.globalAlpha = 0.32 * fine;
        ctx.beginPath();
        for (let i = 1; i < 36; i += 2) {
          const v = (PI * i) / 36;
          appendCircleArc(ctx, origin, add(scale(east, cos(v)), scale(north, sin(v))), pole, 1, cx, cy, r, view, segs);
        }
        ctx.strokeStyle = PALETTE.frontMeridian;
        ctx.lineWidth = 0.44;
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = 0.56;
      ctx.beginPath();
      for (let i = 0; i < 36; i += 2) {
        if (i % 12 === 0) continue;
        const v = (PI * i) / 36;
        appendCircleArc(ctx, origin, add(scale(east, cos(v)), scale(north, sin(v))), pole, 1, cx, cy, r, view, segs);
      }
      ctx.strokeStyle = PALETTE.frontMeridian;
      ctx.lineWidth = 0.55;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      for (let i = 0; i < 36; i += 12) {
        const v = (PI * i) / 36;
        appendCircleArc(ctx, origin, add(scale(east, cos(v)), scale(north, sin(v))), pole, 1, cx, cy, r, view, segs);
      }
      ctx.strokeStyle = PALETTE.frontMeridianMajor;
      ctx.lineWidth = 0.80;
      ctx.stroke();
      ctx.restore();

      if (fine > 0.02) {
        ctx.save();
        ctx.globalAlpha = 0.28 * fine;
        ctx.beginPath();
        for (let i = 1; i < 36; i += 2) {
          const v = (PI * i) / 36;
          appendCircleArc(ctx, scale(pole, cos(v)), scale(east, sin(v)), scale(north, sin(v)), 1, cx, cy, r, view, segs);
        }
        ctx.strokeStyle = PALETTE.frontLatitude;
        ctx.lineWidth = 0.48;
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = 0.46;
      ctx.beginPath();
      for (let i = 2; i < 36; i += 2) {
        if (i % 6 === 0) continue;
        const v = (PI * i) / 36;
        appendCircleArc(ctx, scale(pole, cos(v)), scale(east, sin(v)), scale(north, sin(v)), 1, cx, cy, r, view, segs);
      }
      ctx.strokeStyle = PALETTE.frontLatitude;
      ctx.lineWidth = 0.62;
      ctx.stroke();
      ctx.restore();

      for (let i = 6; i < 36; i += 6) {
        const v = (PI * i) / 36;
        const nearPole = 1 - i / 36;
        ctx.save();
        ctx.globalAlpha = lerp(0.38, 0.58, nearPole);
        ctx.beginPath();
        appendCircleArc(ctx, scale(pole, cos(v)), scale(east, sin(v)), scale(north, sin(v)), 1, cx, cy, r, view, segs);
        ctx.strokeStyle = PALETTE.frontLatitudeMajor;
        ctx.lineWidth = 0.90;
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();

      // Razor-sharp architectural charcoal outer silhouette
      disk(ctx, cx, cy, r, null, 'rgba(43, 43, 43, 0.78)', 1.05);
    }

    // -----------------------------------------------------------------------
    // Layer 3: Glowing Rose-Pink Curved Rim Gamma & Horizontal Violet Normal Scale (Acts 01-02)
    // -----------------------------------------------------------------------
    function drawLimbManifold(ctx, cx, cy, r, w, h, alpha, t, g, small) {
      if (alpha <= 0.01) return;
      ctx.save();

      // Soft rose glow halo (#F8D7E5) + crisp rose-pink curve (#D85E90) on the left sphere limb
      ctx.globalAlpha = 0.72 * alpha;
      disk(ctx, cx, cy, r, null, PALETTE.riverHalo, 6.8);

      ctx.globalAlpha = 0.96 * alpha;
      disk(ctx, cx, cy, r, null, PALETTE.river, 2.25);

      // Anchor Gamma = {||theta|| = 1} cleanly on upper-left curve of the rim (above all beads, below caption)
      const yMark = small ? 136 : 154;
      const dyMark = yMark - cy;
      if (Math.abs(dyMark) < r * 0.96) {
        const xMark = cx - Math.sqrt(Math.max(0, r * r - dyMark * dyMark));
        ctx.globalAlpha = alpha;
        disk(ctx, xMark, yMark, 3.6, PALETTE.river, '#FFFFFF', 1.4);

        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.font = 'italic ' + (small ? 13.5 : 15.5) + 'px ' + SERIF;
        haloText(ctx, '\u0393 = {\u2016\u03b8\u2016 = 1}', xMark - 11, yMark - 1, PALETTE.riverDark, 3.8, 0.95);
      }

      // Act 02 horizontal muted-violet double-headed normal-excursion bracket (<->) below the oscillating beads
      const bracketAlpha = ease(5.4, 6.5, t) * alpha;
      if (bracketAlpha > 0.01) {
        const yArr = small ? h - 54 : h - 60;
        const dyArr = yArr - cy;
        if (Math.abs(dyArr) < r * 0.96) {
          const xRim = cx - Math.sqrt(Math.max(0, r * r - dyArr * dyArr));
          // Exact visual span corresponding to +/-0.05 in radial metric (honest dynamic scale!)
          const spanPx = clamp(radialExpand(0.05, g) * r, small ? 48 : 66, small ? 115 : 148);
          const xOut = xRim - spanPx; // left of rim = outside Gamma (+)
          const xIn = xRim + spanPx;  // right of rim = inside Gamma (-)

          ctx.save();
          ctx.globalAlpha = bracketAlpha;

          // Whisper lavender horizontal ribbon behind the bracket
          ctx.fillStyle = PALETTE.violetTint;
          ctx.fillRect(xOut + 4, yArr - 3.5, spanPx * 2 - 8, 7);

          // Delicate vertical dashed reference tick right on Gamma (||theta|| = 1)
          ctx.setLineDash([2.5, 2.5]);
          polyline(ctx, [[xRim, yArr - 14], [xRim, yArr + 14]], 'rgba(216, 94, 144, 0.72)', 1.0);
          ctx.setLineDash([]);

          // Muted-violet horizontal stem & crisp double arrowheads (<->)
          polyline(ctx, [[xOut + 2, yArr], [xIn - 2, yArr]], PALETTE.violet, 1.5);
          for (let s = 0; s < 2; ++s) {
            const sign = s === 0 ? -1 : 1;
            const tipX = sign < 0 ? xOut : xIn;
            ctx.beginPath();
            ctx.moveTo(tipX, yArr);
            ctx.lineTo(tipX - sign * 8.2, yArr - 4.2);
            ctx.lineTo(tipX - sign * 8.2, yArr + 4.2);
            ctx.closePath();
            ctx.fillStyle = PALETTE.violet;
            ctx.fill();
          }

          // Labels directly above & beside the bracket (ZERO opaque boxes!)
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'center';
          ctx.font = 'italic ' + (small ? 12.2 : 13.6) + 'px ' + SERIF;
          haloText(ctx, '\u2016\u03b8\u2016 \u2212 1', xRim, yArr - 20, PALETTE.violetDark, 3.6, 0.95);

          ctx.textAlign = 'right';
          ctx.font = 'italic ' + (small ? 11.2 : 12.6) + 'px ' + SERIF;
          haloText(ctx, 'outside \u0393 (+)', xOut - 8, yArr, PALETTE.violetDark, 3.4, 0.94);

          ctx.textAlign = 'left';
          haloText(ctx, 'inside \u0393 (\u2212)', xIn + 8, yArr, PALETTE.violetDark, 3.4, 0.94);

          // Honest radial magnification readout beneath bracket
          if (g > 1.08) {
            ctx.textAlign = 'center';
            ctx.font = '400 ' + (small ? 10.4 : 11.2) + 'px ' + SANS;
            haloText(
              ctx,
              '\u00b10.05  (' + g.toFixed(1) + '\u00d7 normal zoom)',
              xRim,
              yArr + 18,
              PALETTE.muted,
              3.2,
              0.94
            );
          }

          ctx.restore();
        }
      }

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Layer 3B: Elastic Radial Tethers & Surface Feet on Gamma (Acts 01-02)
    // Visually grounds every normal oscillation to its orthogonal projection theta / ||theta|| on Gamma.
    // -----------------------------------------------------------------------
    function drawNormalTethers(ctx, tips, alpha, small) {
      if (alpha <= 0.01) return;
      ctx.save();
      for (let m = 0; m < tips.length; ++m) {
        const tip = tips[m];
        if (!tip.hasFoot) continue;
        const distPx = Math.hypot(tip.px - tip.footX, tip.py - tip.footY);
        const col = COLORS[tip.i];

        // Elastic normal tether connecting bead to its sphere projection foot on Gamma
        if (distPx > 3.5) {
          ctx.save();
          ctx.globalAlpha = alpha * (tip.back ? 0.25 : 0.62);
          ctx.setLineDash([3.2, 2.8]);
          polyline(ctx, [[tip.footX, tip.footY], [tip.px, tip.py]], col, small ? 1.05 : 1.2);
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Crisp open foot ring anchored on Gamma
        ctx.save();
        ctx.globalAlpha = alpha * (tip.back ? 0.28 : 0.86);
        disk(ctx, tip.footX, tip.footY, small ? 2.5 : 2.9, '#FFFFFF', col, 1.3);

        // Whisper rose-pink crossing ripple whenever the particle crosses Gamma (|r - 1| < 0.012)
        const absDr = Math.abs(tip.dr);
        if (absDr < 0.012) {
          const pulse = 1 - absDr / 0.012;
          ctx.globalAlpha = alpha * pulse * 0.62;
          disk(ctx, tip.footX, tip.footY, 5 + (1 - pulse) * 9, null, PALETTE.river, 1.45);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Layer 4: Continuous Unbroken Trajectory Stroke Pass (back or front)
    // Bands:
    //   0 = plunge history (step <= 480)         — ALWAYS visible, gently receding to 0.36 in Act 02!
    //   1 = older oscillation trace (> 140 ago)  — whisper translucent so oscillation never clogs
    //   2 = mid comet tail (38..140 steps ago)   — clear medium ribbon
    //   3 = live comet head (0..38 steps ago)    — crisp vivid jewel ink right behind bead
    //   4 = macro Slow SDE path (step >= 1500)   — bold Prox-v10 ribbons & dual-rail RMSProp+Adam 2
    // -----------------------------------------------------------------------
    function drawTrailPass(ctx, trails, isBackPass, oscFocus, macro, raw, paired, small) {
      for (let m = 0; m < trails.length; ++m) {
        const seg = trails[m];
        if (seg.back !== isBackPass) continue;

        const i = seg.i;
        const band = seg.band;

        if (isBackPass) {
          const baseAlpha = band === 4 ? (raw ? 0.16 : 0.28) : band === 0 ? 0.16 : 0.14;
          ctx.save();
          ctx.globalAlpha = baseAlpha;
          ctx.lineWidth = band === 4 ? (raw ? 0.9 : 1.7) : 1.0;
          ctx.strokeStyle = COLORS[i];
          ctx.setLineDash([3.5, 4.5]);
          ctx.stroke(seg.path);
          ctx.setLineDash([]);
          ctx.restore();
          continue;
        }

        ctx.save();
        // Band 0: Incoming plunge from theta_0 — NEVER erased!
        if (band === 0) {
          const alpha = lerp(0.88, 0.36, Math.max(oscFocus, macro));
          const width = lerp(small ? 2.15 : 2.0, small ? 1.25 : 1.15, Math.max(oscFocus, macro));
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = COLORS[i];
          ctx.lineWidth = width;
          if (i === 3) ctx.setLineDash([6, 3.8]);
          ctx.stroke(seg.path);
          ctx.setLineDash([]);
          ctx.restore();
          continue;
        }

        // Band 1: Older oscillation history (> 140 steps back during Act 02)
        if (band === 1) {
          const a1 = lerp(0.42, 0.14, oscFocus) * (1 - 0.82 * macro);
          if (a1 < 0.015) { ctx.restore(); continue; }
          ctx.globalAlpha = a1;
          ctx.strokeStyle = COLORS[i];
          ctx.lineWidth = 1.0;
          ctx.stroke(seg.path);
          ctx.restore();
          continue;
        }

        // Band 2: Mid oscillation comet tail (38..140 steps back)
        if (band === 2) {
          const a2 = lerp(0.72, 0.42, oscFocus) * (1 - 0.72 * macro);
          if (a2 < 0.015) { ctx.restore(); continue; }
          ctx.globalAlpha = a2;
          ctx.strokeStyle = COLORS[i];
          ctx.lineWidth = lerp(1.8, 1.45, oscFocus);
          if (i === 3) ctx.setLineDash([5.5, 3.5]);
          ctx.stroke(seg.path);
          ctx.setLineDash([]);
          ctx.restore();
          continue;
        }

        // Band 3: Bright live oscillation comet head (last ~38 steps)
        if (band === 3) {
          const wLive = lerp(small ? 2.4 : 2.25, 1.15, macro);
          ctx.globalAlpha = lerp(0.95, 0.34, macro);
          if (macro < 0.4) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
            ctx.lineWidth = wLive + 1.4;
            ctx.stroke(seg.path);
          }
          ctx.strokeStyle = COLORS[i];
          ctx.lineWidth = wLive;
          if (i === 3) ctx.setLineDash([6, 3.8]);
          ctx.stroke(seg.path);
          ctx.setLineDash([]);
          ctx.restore();
          continue;
        }

        // Band 4: Macro Slow SDE Drift (step >= 1500)
        if (raw) {
          ctx.globalAlpha = 0.48;
          ctx.lineWidth = 1.0;
          ctx.strokeStyle = COLORS[i];
          ctx.stroke(seg.path);
          ctx.restore();
          continue;
        }

        // Paired RMSProp (index 1) + Adam 2 (index 2) luminous layered ribbon
        if (paired && i === 1) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
          ctx.lineWidth = (small ? 6.0 : 5.4) + 1.6;
          ctx.stroke(seg.path);
          ctx.strokeStyle = PALETTE.pairedRmsRibbon;
          ctx.lineWidth = small ? 6.0 : 5.4;
          ctx.stroke(seg.path);
          ctx.restore();
          continue;
        }

        if (paired && i === 2) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.lineWidth = small ? 3.7 : 3.3;
          ctx.stroke(seg.path);
          ctx.strokeStyle = COLORS[2];
          ctx.lineWidth = small ? 2.3 : 2.1;
          ctx.stroke(seg.path);
          ctx.restore();
          continue;
        }

        const width = small ? 2.95 : 2.65;
        ctx.globalAlpha = 0.95;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.lineWidth = width + 1.6;
        if (i === 3) ctx.setLineDash([7, 4.5]);
        ctx.stroke(seg.path);
        ctx.strokeStyle = COLORS[i];
        ctx.lineWidth = width;
        ctx.stroke(seg.path);
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // Layer 5: Theoretical Fixed-Point Stars (exact 5-point star from fig1_v10)
    // -----------------------------------------------------------------------
    function drawFixedPointStars(ctx, cx, cy, r, view, alpha, small) {
      if (alpha <= 0.01) return;
      const items = [
        {
          pt: targets.sgdStar,
          fill: COLORS[0],
          textCol: PALETTE.sgdDark,
          label: '\u2605 tr(H) min',
          dy: small ? 18 : 20,
          dx: 0,
          outerR: small ? 8.4 : 9.2,
          innerR: small ? 3.6 : 3.9,
        },
        {
          pt: targets.adam2Star,
          fill: COLORS[2],
          textCol: PALETTE.adamDark,
          label: '\u2605 R(\u03b8) min',
          dy: small ? -19 : -21,
          dx: -4,
          outerR: small ? 9.8 : 10.8,
          innerR: small ? 4.2 : 4.6,
        },
      ];

      ctx.save();
      for (let s = 0; s < items.length; ++s) {
        const item = items[s];
        const depth = dot(item.pt, view.eye);
        const px = cx + r * dot(item.pt, view.right);
        const py = cy - r * dot(item.pt, view.up);
        const isFront = depth >= -0.02;

        ctx.save();
        ctx.globalAlpha = alpha * (isFront ? 0.96 : 0.24);
        drawStar(ctx, px, py, item.outerR, item.innerR, item.fill, '#222222', 0.6, isFront ? 2.4 : 0);
        if (isFront) {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = 'italic ' + (small ? 11.2 : 12.2) + 'px ' + SERIF;
          haloText(ctx, item.label, px + item.dx, py + item.dy, item.textCol, 3.4, 0.94);
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Layer 6: Initial Point theta_0 (ALWAYS visible!) & Jewel-Like Endpoint Markers
    // -----------------------------------------------------------------------
    function drawInitialPoint(ctx, sx, sy, depth, oscFocus, free, small) {
      const isBack = free && depth < 0;
      ctx.save();
      ctx.globalAlpha = lerp(1.0, 0.72, oscFocus) * (isBack ? 0.35 : 1);
      disk(ctx, sx, sy, 6.6, null, 'rgba(43, 43, 43, 0.26)', 0.9);
      disk(ctx, sx, sy, 4.6, PALETTE.charcoal, '#FFFFFF', 1.7);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic ' + (small ? 16.5 : 18.5) + 'px ' + SERIF;
      haloText(ctx, '\u03b8\u2080', sx - 10, sy + 1, PALETTE.ink, 3.8, 0.95);
      ctx.restore();
    }

    function drawEndpoints(ctx, tips, paired, t) {
      const pairBlend = ease(18, 21.5, t);
      const ordered = tips.slice().sort(function (a, b) {
        if (a.back !== b.back) return a.back ? -1 : 1;
        return a.i - b.i;
      });

      for (let m = 0; m < ordered.length; ++m) {
        const tip = ordered[m];
        const px = tip.px;
        const py = tip.py;
        const i = tip.i;
        const back = tip.back;

        ctx.save();
        ctx.globalAlpha = back ? 0.48 : 1;

        if (paired && i === 1 && pairBlend > 0.05) {
          const rOuter = lerp(5.4, 8.4, pairBlend);
          disk(ctx, px, py, lerp(10, 12.2, pairBlend), hexToRgba(COLORS[1], 0.14));
          disk(ctx, px, py, rOuter, COLORS[1], '#FFFFFF', 1.8);
          ctx.restore();
          continue;
        }

        if (paired && i === 2 && pairBlend > 0.05) {
          disk(ctx, px, py, lerp(5.4, 6.2, pairBlend), '#FFFFFF');
          const rCore = lerp(5.4, 4.6, pairBlend);
          disk(ctx, px, py, rCore, COLORS[2], pairBlend > 0.4 ? null : '#FFFFFF', 1.8);
          ctx.restore();
          continue;
        }

        const near = ordered.slice(0, m).some(function (q) {
          return Math.hypot(px - q.px, py - q.py) < 9;
        });

        if (!near) {
          disk(ctx, px, py, 10, hexToRgba(COLORS[i], 0.16));
        }
        const radius = near ? 3.5 : 5.4;
        const strokeW = near ? 1.3 : 1.8;
        disk(ctx, px, py, radius, COLORS[i], '#FFFFFF', strokeW);
        ctx.restore();
      }
    }

    // -----------------------------------------------------------------------
    // Layer 7A: Top-Left Editorial Act Caption (NO opaque box!)
    // -----------------------------------------------------------------------
    function drawCaption(ctx, info, small) {
      ctx.save();
      const x = small ? 16 : 24;
      const y = small ? 28 : 34;

      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.font = '600 ' + (small ? 12.5 : 13.5) + 'px ' + SANS;
      haloText(ctx, info.num, x, y - 1, PALETTE.river, 3.6, 0.95);

      const numW = ctx.measureText(info.num).width;
      const ruleX = x + numW + 8;
      polyline(ctx, [[ruleX, y - 5.5], [ruleX + 12, y - 5.5]], 'rgba(216, 94, 144, 0.58)', 1.25);

      const titleX = ruleX + 20;
      ctx.font = '600 ' + (small ? 18 : 20.5) + 'px ' + SERIF;
      haloText(ctx, info.title, titleX, y, PALETTE.ink, 4.0, 0.96);

      ctx.font = '400 ' + (small ? 12.2 : 13.2) + 'px ' + SANS;
      haloText(ctx, small ? info.shortSubtitle : info.subtitle, x, y + (small ? 20 : 22), PALETTE.muted, 3.4, 0.94);

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Layer 7B-1: Act 01 Clean-Loss Inset (Panel c style from fig1_v10)
    // -----------------------------------------------------------------------
    function drawLossInset(ctx, k, curve, alpha, w, small) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;

      const pw = small ? 142 : 214;
      const ph = small ? 66 : 86;
      const px = w - pw - (small ? 18 : 32);
      const py = small ? 42 : 46;

      // Soft paper wash strictly inside the L-axes plot area (no hard outer box edge!)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
      ctx.fillRect(px, py, pw, ph);

      const sampled = sampleLossCurve(curve, k);
      const yMax = 0.18;

      function mapX(step) {
        return px + (clamp(step, 0, 480) / 480) * pw;
      }
      function mapY(val) {
        return py + ph - (clamp(val, 0, yMax) / yMax) * ph;
      }

      ctx.save();
      ctx.setLineDash([3, 3]);
      const guides = [0.075, 0.15];
      for (let g = 0; g < guides.length; ++g) {
        const gy = mapY(guides[g]);
        polyline(ctx, [[px, gy], [px + pw, gy]], PALETTE.guideLine, 0.75);
      }
      ctx.setLineDash([]);
      ctx.restore();

      if (sampled.points.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(mapX(sampled.points[0][0]), mapY(0));
        for (let i = 0; i < sampled.points.length; ++i) {
          ctx.lineTo(mapX(sampled.points[i][0]), mapY(sampled.points[i][1]));
        }
        const lastPt = sampled.points[sampled.points.length - 1];
        ctx.lineTo(mapX(lastPt[0]), mapY(0));
        ctx.closePath();
        ctx.fillStyle = 'rgba(250, 231, 239, 0.62)';
        ctx.fill();

        ctx.beginPath();
        for (let i = 0; i < sampled.points.length; ++i) {
          const cxp = mapX(sampled.points[i][0]);
          const cyp = mapY(sampled.points[i][1]);
          if (i === 0) ctx.moveTo(cxp, cyp);
          else ctx.lineTo(cxp, cyp);
        }
        ctx.strokeStyle = PALETTE.river;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }

      // Clean #222222 L-shaped axes with TikZ-style arrowheads
      polyline(ctx, [[px, py - 2], [px, py + ph], [px + pw + 3, py + ph]], PALETTE.axisInk, 0.9);
      ctx.beginPath();
      ctx.moveTo(px, py - 5);
      ctx.lineTo(px - 2.8, py + 0.5);
      ctx.lineTo(px + 2.8, py + 0.5);
      ctx.closePath();
      ctx.fillStyle = PALETTE.axisInk;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(px + pw + 6, py + ph);
      ctx.lineTo(px + pw + 0.5, py + ph - 2.8);
      ctx.lineTo(px + pw + 0.5, py + ph + 2.8);
      ctx.closePath();
      ctx.fillStyle = PALETTE.axisInk;
      ctx.fill();

      disk(ctx, mapX(sampled.step), mapY(sampled.value), 3.8, PALETTE.river, '#FFFFFF', 1.4);

      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.font = 'italic ' + (small ? 11.8 : 13.5) + 'px ' + SERIF;
      haloText(
        ctx,
        small ? 'Clean loss \u00bd f\u00b2' : 'Mean clean loss \u00bd f(\u03b8)\u00b2',
        px - (small ? 18 : 26),
        py - 10,
        PALETTE.ink,
        3.4,
        0.95
      );

      ctx.textAlign = 'right';
      ctx.font = '600 ' + (small ? 12 : 13.2) + 'px ' + SANS;
      haloText(ctx, sampled.value.toFixed(4), px + pw + 2, py - 10, PALETTE.riverDark, 3.4, 0.95);

      ctx.font = '400 ' + (small ? 10.2 : 11) + 'px ' + SANS;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      haloText(ctx, '0.15', px - 6, mapY(0.15), PALETTE.muted, 2.8, 0.92);
      haloText(ctx, '0', px - 6, mapY(0), PALETTE.muted, 2.8, 0.92);

      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      haloText(ctx, '0', px, py + ph + 6, PALETTE.muted, 2.8, 0.92);
      ctx.textAlign = 'right';
      haloText(ctx, small ? '480' : '480 steps', px + pw, py + ph + 6, PALETTE.muted, 2.8, 0.92);

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Layer 7B-2: Act 02 Synchronized Normal-Oscillation Oscilloscope (||theta_k|| - 1)
    // Seamlessly replaces the Act 01 loss plot in the exact same top-right slot!
    // -----------------------------------------------------------------------
    function drawOscillationInset(ctx, k, osc, enabled, alpha, w, small) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;

      const pw = small ? 142 : 214;
      const ph = small ? 72 : 92;
      const px = w - pw - (small ? 18 : 32);
      const py = small ? 42 : 46;

      // Soft paper wash strictly inside the L-axes plot area (no hard outer box edge!)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
      ctx.fillRect(px, py, pw, ph);

      const sMin = osc.startStep;
      const sMax = osc.endStep;
      const yLim = 0.072; // symmetric [-0.072, +0.072] comfortably holds peak RMSProp -0.067

      function mapX(step) {
        return px + (clamp(step - sMin, 0, sMax - sMin) / (sMax - sMin)) * pw;
      }
      function mapY(dr) {
        return py + ph * 0.5 - (clamp(dr, -yLim, yLim) / yLim) * (ph * 0.48);
      }

      const yZero = mapY(0);

      // Subtle dashed +/-0.05 guides
      ctx.save();
      ctx.setLineDash([3, 3]);
      polyline(ctx, [[px, mapY(0.05)], [px + pw, mapY(0.05)]], PALETTE.guideLine, 0.72);
      polyline(ctx, [[px, mapY(-0.05)], [px + pw, mapY(-0.05)]], PALETTE.guideLine, 0.72);
      ctx.setLineDash([]);
      ctx.restore();

      // Highlighted rose-pink Gamma (0) equilibrium centerline
      polyline(ctx, [[px, yZero], [px + pw, yZero]], 'rgba(216, 94, 144, 0.65)', 1.15);

      // Choose active series to plot cleanly (prioritize SGD, RMSProp, Adam 2; fall back if user isolated others)
      const primary = [0, 1, 2].filter(function (idx) { return enabled[idx]; });
      const drawIds = primary.length
        ? primary
        : [3, 4].filter(function (idx) { return enabled[idx]; });

      const steps = osc.steps;
      const targetK = clamp(k, sMin, sMax);

      // Find exact bracket index for sub-step interpolation
      let endIdx = 0;
      while (endIdx + 1 < steps.length && steps[endIdx + 1] <= targetK) {
        endIdx++;
      }
      const nextIdx = Math.min(steps.length - 1, endIdx + 1);
      const frac = nextIdx > endIdx ? clamp((targetK - steps[endIdx]) / (steps[nextIdx] - steps[endIdx]), 0, 1) : 0;

      // Draw each curve up to targetK
      for (let d = 0; d < drawIds.length; ++d) {
        const id = drawIds[d];
        const curve = osc.curves[id];
        const vals = curve.values;
        const isSgd = id === 0;
        const lw = isSgd ? 1.15 : id === 1 ? 1.6 : 1.9;
        const cAlpha = isSgd ? 0.56 : 0.94;

        ctx.save();
        ctx.globalAlpha = alpha * cAlpha;
        ctx.beginPath();
        for (let m = 0; m <= endIdx; ++m) {
          const xpt = mapX(steps[m]);
          const ypt = mapY(vals[m]);
          if (m === 0) ctx.moveTo(xpt, ypt);
          else ctx.lineTo(xpt, ypt);
        }
        const curDr = lerp(vals[endIdx], vals[nextIdx], frac);
        const headX = mapX(targetK);
        const headY = mapY(curDr);
        if (endIdx === 0) ctx.moveTo(headX, headY);
        else ctx.lineTo(headX, headY);
        ctx.strokeStyle = COLORS[id];
        ctx.lineWidth = lw;
        ctx.stroke();

        // Live dot at current step k
        ctx.globalAlpha = alpha;
        disk(ctx, headX, headY, isSgd ? 2.6 : 3.4, COLORS[id], '#FFFFFF', 1.2);
        ctx.restore();
      }

      // Clean #222222 L-axes with arrowheads
      polyline(ctx, [[px, py - 2], [px, py + ph], [px + pw + 3, py + ph]], PALETTE.axisInk, 0.9);
      ctx.beginPath();
      ctx.moveTo(px, py - 5);
      ctx.lineTo(px - 2.8, py + 0.5);
      ctx.lineTo(px + 2.8, py + 0.5);
      ctx.closePath();
      ctx.fillStyle = PALETTE.axisInk;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(px + pw + 6, py + ph);
      ctx.lineTo(px + pw + 0.5, py + ph - 2.8);
      ctx.lineTo(px + pw + 0.5, py + ph + 2.8);
      ctx.closePath();
      ctx.fillStyle = PALETTE.axisInk;
      ctx.fill();

      // Header: italic serif title + live crossing counter
      const rmsCount = osc.curves[1].crossings[endIdx];
      const adamCount = osc.curves[2].crossings[endIdx];
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.font = 'italic ' + (small ? 11.4 : 13.4) + 'px ' + SERIF;
      haloText(
        ctx,
        small ? '\u2016\u03b8\u2016 \u2212 1' : 'Normal offset \u2016\u03b8\u2096\u2016 \u2212 1',
        px - (small ? 14 : 28),
        py - 10,
        PALETTE.ink,
        3.4,
        0.95
      );

      ctx.textAlign = 'right';
      ctx.font = '600 ' + (small ? 10.6 : 11.6) + 'px ' + SANS;
      haloText(
        ctx,
        'RMS ' + rmsCount + '\u00d7 \u00b7 A2 ' + adamCount + '\u00d7',
        px + pw + 2,
        py - 10,
        PALETTE.violetDark,
        3.4,
        0.95
      );

      // Minimal y ticks (+0.05, Gamma, -0.05) and x ticks (480 -> 1,280)
      ctx.font = '400 ' + (small ? 9.8 : 10.6) + 'px ' + SANS;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      haloText(ctx, '+.05', px - 6, mapY(0.05), PALETTE.muted, 2.8, 0.92);
      ctx.font = 'italic ' + (small ? 10.6 : 11.4) + 'px ' + SERIF;
      haloText(ctx, '\u0393', px - 6, yZero, PALETTE.riverDark, 2.8, 0.94);
      ctx.font = '400 ' + (small ? 9.8 : 10.6) + 'px ' + SANS;
      haloText(ctx, '\u2212.05', px - 6, mapY(-0.05), PALETTE.muted, 2.8, 0.92);

      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      haloText(ctx, '480', mapX(480), py + ph + 6, PALETTE.muted, 2.8, 0.92);
      ctx.textAlign = 'right';
      haloText(ctx, small ? '1280' : '1,280 steps', px + pw, py + ph + 6, PALETTE.muted, 2.8, 0.92);

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Layer 7C: Direct End-of-Film Annotations (hairline elbow leaders, ZERO boxes!)
    // -----------------------------------------------------------------------
    function drawAnnotations(ctx, t, tips, w, h, previous, raw, small) {
      if (t < 29.8) return;
      const alpha = ease(29.8, 31.0, t);
      if (alpha <= 0.01) return;

      const clusters = previous ? [[2, 3], [4], [0, 1]] : [[1, 2, 3], [4], [0]];
      const gaps = previous ? cachedGaps.previous : cachedGaps.matched;
      const rowStep = small ? 21 : 21.5;

      const groups = [];
      for (let c = 0; c < clusters.length; ++c) {
        const ids = clusters[c];
        const members = [];
        for (let m = 0; m < ids.length; ++m) {
          const id = ids[m];
          const found = tips.find(function (p) { return p.i === id; });
          if (found && found.px >= 0 && found.px <= w && found.py >= 0 && found.py <= h) {
            members.push(found);
          }
        }
        if (!members.length) continue;

        let subNote = null;
        if (!small && !raw) {
          if (
            !previous &&
            c === 0 &&
            members.some(function (p) { return p.i === 1; }) &&
            members.some(function (p) { return p.i === 2; })
          ) {
            subNote = gaps.adam.toFixed(3) + '\u00b0 gap \u00b7 ' + gaps.sgd.toFixed(1) + '\u00b0 from SGD';
          } else if (
            previous &&
            c === 2 &&
            members.some(function (p) { return p.i === 0; }) &&
            members.some(function (p) { return p.i === 1; })
          ) {
            subNote = gaps.sgd.toFixed(2) + '\u00b0 from SGD (12\u03b7)';
          }
        }

        const targetY = members.reduce(function (s, p) { return s + p.py; }, 0) / members.length;
        const height = (members.length - 1) * rowStep + 18 + (subNote ? 16 : 0);
        groups.push({ members: members, targetY: targetY, height: height, subNote: subNote, cy: targetY });
      }

      if (!groups.length) return;
      groups.sort(function (a, b) { return a.targetY - b.targetY; });

      const clusterGap = small ? 14 : 18;
      let cursor = 24;
      for (let g = 0; g < groups.length; ++g) {
        const row = groups[g];
        row.cy = Math.max(cursor + row.height * 0.5, row.targetY);
        cursor = row.cy + row.height * 0.5 + clusterGap;
      }
      cursor = h - 18;
      for (let g = groups.length - 1; g >= 0; --g) {
        const row = groups[g];
        row.cy = Math.min(row.cy, cursor - row.height * 0.5);
        cursor = row.cy - row.height * 0.5 - clusterGap;
      }

      const labelX = small ? w - 104 : w - 178;

      ctx.save();
      ctx.globalAlpha = alpha;

      for (let g = 0; g < groups.length; ++g) {
        const row = groups[g];
        const members = row.members;
        const blockTop = row.cy - row.height * 0.5 + 9;

        for (let j = 0; j < members.length; ++j) {
          const tip = members[j];
          const ty = blockTop + j * rowStep;
          const elbowX = labelX - (small ? 14 : 22);
          const startX = tip.px + (tip.px < elbowX - 10 ? 9 : 0);

          ctx.save();
          ctx.globalAlpha = alpha * (tip.back ? 0.36 : 0.78);
          if (tip.back) ctx.setLineDash([3, 3]);
          if (tip.px < elbowX - 8) {
            polyline(ctx, [[startX, tip.py], [elbowX, ty], [labelX - 7, ty]], COLORS[tip.i], 0.95);
          } else {
            polyline(ctx, [[tip.px, tip.py], [labelX - 7, ty]], COLORS[tip.i], 0.95);
          }
          ctx.setLineDash([]);
          ctx.restore();

          disk(ctx, labelX, ty, 3.6, COLORS[tip.i], '#FFFFFF', 1.2);

          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.font = '600 ' + (small ? 13 : 13.8) + 'px ' + SANS;
          haloText(ctx, LABELS[tip.i], labelX + 10, ty + 0.5, COLORS[tip.i], 3.8, 0.95);
        }

        if (row.subNote) {
          const noteY = blockTop + (members.length - 1) * rowStep + 16;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.font = 'italic 11.6px ' + SERIF;
          haloText(ctx, row.subNote, labelX + 10, noteY, PALETTE.muted, 3.4, 0.94);
        }
      }

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Layer 7D: Minimalist 3D Coordinate Tripod (bottom-left)
    // -----------------------------------------------------------------------
    function drawTripod(ctx, x, y, view, size, alpha) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic 13.5px ' + SERIF;
      const axisNames = ['x', 'y', 'z'];

      for (let j = 0; j < 3; ++j) {
        const ax = view.right[j];
        const ay = -view.up[j];
        const ex = x + ax * size;
        const ey = y + ay * size;
        polyline(ctx, [[x, y], [ex, ey]], PALETTE.tripod, 1.0);
        disk(ctx, ex, ey, 1.45, PALETTE.tripod);
        haloText(ctx, axisNames[j], x + ax * (size + 11), y + ay * (size + 11), PALETTE.charcoal, 3.0, 0.92);
      }
      disk(ctx, x, y, 2.0, PALETTE.charcoal);
      ctx.restore();
    }

    // Reusable scratch buffer to keep per-frame allocations tiny
    const tmpPt = [0, 0, 0];

    // -----------------------------------------------------------------------
    // Master Frame Render Function
    // -----------------------------------------------------------------------
    function draw(t, view, enabled, raw, free, previous) {
      if (!canvas.width || !canvas.height) return;
      const curView = view || camera(t);
      const curEnabled = enabled || [true, true, true, true, true];
      const isRaw = !!raw;
      const isFree = !!free;
      const isPrev = !!previous;

      const series = isPrev ? compSeries : mainSeries;
      const paired = !isPrev && curEnabled[1] && curEnabled[2] && !isRaw;

      const h = 540;
      const w = (h * canvas.width) / canvas.height;
      const small = w < 700;

      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      ctx.fillStyle = PALETTE.paper;
      ctx.fillRect(0, 0, w, h);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const sample = sampleAt(t);
      const idx = sample.idx;
      const nextIdx = sample.nextIdx;
      const frac = sample.frac;
      const k = sample.k;
      const g = radialGain(t);

      const right = curView.right;
      const up = curView.up;
      const eye = curView.eye;
      const focus = curView.focus;
      const zoom = curView.zoom;

      const smallCompact = small && !isFree ? lerp(0.74, 0.846, ease5(11.8, 22.0, t)) : small ? 0.846 : 1;
      const r = h * zoom * smallCompact;
      const smallShiftX = small && !isFree ? lerp(58, 0, ease5(11.8, 22.0, t)) : 0;
      const cx = w * 0.5 - dot(focus, right) * r + smallShiftX;
      const cy = h * 0.5 + dot(focus, up) * r;
      const rSq = r * r;

      const oscFocus = ease(5.4, 6.8, t) * (1 - ease(13.2, 16.8, t));
      const macro = ease(13.8, 17.8, t);
      const tetherAlpha = ease(4.6, 5.8, t) * (1 - ease(12.8, 16.0, t));
      const limbAlpha = 1 - ease(12.8, 16.2, t);

      // Project continuous trajectories into back/front Path2D bands (ZERO erased plunge!)
      const tips = [];
      const trails = [];

      function bandForStep(step) {
        if (step >= 1500) return 4;
        if (step <= 480) return 0;
        const age = k - step;
        if (age <= 38) return 3;
        if (age <= 140) return 2;
        return 1;
      }

      for (let i = 0; i < series.length; ++i) {
        if (!curEnabled[i]) continue;
        const arr = isRaw ? series[i].positions : series[i].projected;
        let prevX = 0;
        let prevY = 0;
        let hasPrev = false;
        let part = null;

        function emitVertex(xRaw, yRaw, zRaw, step, isHead) {
          applyRadialLens(xRaw, yRaw, zRaw, g, tmpPt);
          const x = tmpPt[0];
          const y = tmpPt[1];
          const z = tmpPt[2];

          const px = cx + r * (x * right[0] + y * right[1] + z * right[2]);
          const py = cy - r * (x * up[0] + y * up[1] + z * up[2]);
          const depth = x * eye[0] + y * eye[1] + z * eye[2];
          const back =
            (isFree || t > 14.5) &&
            depth < 0 &&
            (px - cx) * (px - cx) + (py - cy) * (py - cy) < rSq;
          const band = bandForStep(step);

          if (!part || part.back !== back || part.band !== band) {
            part = { path: new Path2D(), back: back, i: i, band: band };
            trails.push(part);
            if (hasPrev) part.path.moveTo(prevX, prevY);
          }
          if (!hasPrev) part.path.moveTo(px, py);
          else part.path.lineTo(px, py);

          prevX = px;
          prevY = py;
          hasPrev = true;

          if (isHead) {
            const normRaw = Math.hypot(xRaw, yRaw, zRaw) || 1;
            const fx = xRaw / normRaw;
            const fy = yRaw / normRaw;
            const fz = zRaw / normRaw;
            const footX = cx + r * (fx * right[0] + fy * right[1] + fz * right[2]);
            const footY = cy - r * (fx * up[0] + fy * up[1] + fz * up[2]);
            tips.push({
              px: px,
              py: py,
              depth: depth,
              i: i,
              back: back,
              dr: normRaw - 1,
              footX: footX,
              footY: footY,
              hasFoot: step > 340,
            });
          }
        }

        for (let j = 0; j <= idx; ++j) {
          const o = j * 3;
          const isExactEnd = j === idx && (frac < 1e-4 || nextIdx === idx);
          emitVertex(arr[o], arr[o + 1], arr[o + 2], times[j], isExactEnd);
        }

        // Smooth sub-step interpolated head position (eliminates 60fps integer snapping!)
        if (frac >= 1e-4 && nextIdx > idx) {
          const o0 = idx * 3;
          const o1 = nextIdx * 3;
          emitVertex(
            lerp(arr[o0], arr[o1], frac),
            lerp(arr[o0 + 1], arr[o1 + 1], frac),
            lerp(arr[o0 + 2], arr[o1 + 2], frac),
            k,
            true
          );
        }
      }

      // Deterministic layering: older/plunge beneath live comet & macro, index order (RMSProp before Adam 2)
      trails.sort(function (a, b) {
        if (a.band !== b.band) return a.band - b.band;
        return a.i - b.i;
      });

      // 1. Ground shadow + ivory matte-vellum sphere + back wireframe (z <= 0)
      drawSphereBack(ctx, cx, cy, r, w, h, curView);

      // 2. Back-hemisphere dashed trajectories (recessed behind front vellum veil)
      drawTrailPass(ctx, trails, true, oscFocus, macro, isRaw, paired, small);

      // 3. Translucent vellum front veil + front wireframe (z >= 0) + crisp silhouette
      drawSphereFront(ctx, cx, cy, r, w, h, curView);

      // 4. Curved rose-pink manifold limb & horizontal violet normal-excursion scale (Acts 01-02)
      if (!isFree && limbAlpha > 0.01) {
        drawLimbManifold(ctx, cx, cy, r, w, h, limbAlpha, t, g, small);
      }

      // 5. Front-hemisphere continuous trajectories (plunge + graduated comet + macro ribbons)
      drawTrailPass(ctx, trails, false, oscFocus, macro, isRaw, paired, small);

      // 6. Elastic normal tethers & surface foot rings on Gamma during Act 02
      if (tetherAlpha > 0.01) {
        drawNormalTethers(ctx, tips, tetherAlpha, small);
      }

      // 7. Theoretical fixed-point stars (visible as camera pulls back or in free orbit)
      if (isFree || t > 16.5) {
        const starAlpha = isFree ? 1 : ease(16.5, 19.8, t);
        drawFixedPointStars(ctx, cx, cy, r, curView, starAlpha, small);
      }

      // 8. Initial point theta_0 (continuously anchored under radial lens!)
      applyRadialLens(initial[0], initial[1], initial[2], g, tmpPt);
      const sx = cx + r * dot(tmpPt, right);
      const sy = cy - r * dot(tmpPt, up);
      const initDepth = dot(tmpPt, eye);
      drawInitialPoint(ctx, sx, sy, initDepth, oscFocus, isFree, small);

      // 9. End-of-film hairline elbow annotations
      if (!isFree || !small) {
        drawAnnotations(ctx, t, tips, w, h, isPrev, isRaw, small);
      }

      // 10. Jewel-like endpoint markers (smoothly blending into concentric double-ring in Act 03)
      drawEndpoints(ctx, tips, paired, t);

      // 11. Editorial top-left caption & synchronized Panel (c) top-right inset
      //     (Act 01 Clean Loss smoothly cross-fades into Act 02 Normal-Oscillation Oscilloscope!)
      if (!isFree) {
        const info = getPhaseInfo(t, k, isRaw, isFree, isPrev);
        drawCaption(ctx, info, small);

        const lossAlpha = 1 - ease(5.5, 6.1, t);
        if (lossAlpha > 0.01) {
          drawLossInset(ctx, k, lossCurves[isPrev ? 1 : 0], lossAlpha, w, small);
        }

        const oscAlpha = ease(5.85, 6.55, t) * (1 - ease(12.6, 13.8, t));
        if (oscAlpha > 0.01) {
          drawOscillationInset(ctx, k, oscData[isPrev ? 1 : 0], curEnabled, oscAlpha, w, small);
        }
      }

      // 12. Minimalist 3D coordinate tripod
      if (t > 17.5 || isFree) {
        const tripodAlpha = isFree ? 1 : ease(17.5, 19.6, t);
        drawTripod(ctx, small ? 38 : 54, h - 46, curView, small ? 22 : 28, tripodAlpha);
      }
    }

    return {
      draw: draw,
      stepAt: stepAt,
      frameAt: frameAt,
      endGaps: endGaps,
      getPhaseInfo: getPhaseInfo,
    };
  }

  const SlowSdeHeroRenderer = {
    COLORS: COLORS,
    LABELS: LABELS,
    duration: duration,
    chapters: chapters,
    camera: camera,
    rotate: rotate,
    add: add,
    scale: scale,
    clamp: clamp,
    create: create,
  };

  if (typeof root !== 'undefined') {
    root.SlowSdeHeroRenderer = SlowSdeHeroRenderer;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SlowSdeHeroRenderer;
  }
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);
