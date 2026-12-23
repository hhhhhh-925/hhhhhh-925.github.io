// Prox-v10 Architectural Matte-Vellum 3D Sphere Renderer for Slow SDE Hero Film
// Preserves exact orthographic camera choreography, 3-act time warp (0-6s / 6-13s / 13-35s),
// sphere projection math, and 6-series trajectory replay in Haodong's Figure 1 (v10) aesthetic.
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
    violetTint: 'rgba(236, 231, 247, 0.42)',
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
  function mix(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }
  function clamp(x, a, b) {
    return Math.max(a, Math.min(b, x));
  }
  function ease(a, b, x) {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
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

  // Exact orthographic camera choreography from Slow-SDE-1221-v4/scene.js
  const normal0 = unit(DEFAULT_CONFIG.initial);
  const endEye = unit([0.565, 0.135, 0.814]);
  const endUp = unit([-0.474, -0.754, 0.454]);
  const tangent0 = unit(add(endEye, scale(normal0, -dot(normal0, endEye))));
  const startEye = unit(add(scale(tangent0, 0.75), scale(cross(normal0, tangent0), -0.66)));

  function camera(t) {
    // Fixed tangent view throughout Acts 01-02 (Gamma is seen edge-on),
    // then zooms out & orbits smoothly onto the macro sphere in Act 03.
    const close = ease(5.8, 8.3, t);
    const far = ease(13, 19.5, t);
    const orbit = ease(14.8, 21, t);
    const eye = unit(mix(startEye, endEye, orbit));
    const right = unit(cross(mix(normal0, endUp, orbit), eye));
    const up = cross(eye, right);
    const zoom = Math.exp(lerp(Math.log(1.22 + close * 3.18), Math.log(0.414), far));
    const focus = add(
      scale(normal0, 1 - ease(15.5, 20, t)),
      add(
        scale(up, lerp(0.14 - 0.09 * close, 0.045, far) / zoom),
        scale(right, lerp(0.005 + 0.018 * close, 0.045, far) / zoom)
      )
    );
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

  // Drawing primitives (with roundRect fallback & crisp HALO typography)
  function roundedRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r || 0, w * 0.5, h * 0.5);
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, rad);
      return;
    }
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.arcTo(x + w, y, x + w, y + rad, rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
    ctx.lineTo(x + rad, y + h);
    ctx.arcTo(x, y + h, x, y + h - rad, rad);
    ctx.lineTo(x, y + rad);
    ctx.arcTo(x, y, x + rad, y, rad);
    ctx.closePath();
  }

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

  // Normalize any data.losses shape into [{steps, values}, {steps, values}] for [main, previous]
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
        if (rawLosses.length === 2 && (Array.isArray(rawLosses[0]) || ArrayBuffer.isView(rawLosses[0]) || (rawLosses[0] && rawLosses[0].values))) {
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
    // Uses step values times[j] (never raw array index) so compacted timelines work identically!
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

    // Pole & orthonormal frame for iso-tr(H) latitude rings on S^2
    // On Gamma = S^2, tr(H(theta)) = exp(2(offset - a . theta)) is constant on latitudes around u = a/||a||.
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

    // Binary search nearest measured frame for ANY compacted times array
    function frameAt(t) {
      const tc = clamp(t, 0, duration);
      if (tc <= 0) return 0;
      let k;
      if (tc < 6) {
        k = 480 * Math.pow(tc / 6, 1.7);
      } else if (tc < 13) {
        k = 480 + (800 * (tc - 6)) / 7;
      } else if (tc < 19) {
        k = 1280 * Math.pow(50, (tc - 13) / 6);
      } else {
        const z = clamp((tc - 19) / 13, 0, 1);
        k = 64000 * Math.pow(200, z * (1.38 - 0.38 * z));
      }
      let low = 0;
      let high = times.length - 1;
      while (low < high) {
        const mid = (low + high) >> 1;
        if (times[mid] < k) low = mid + 1;
        else high = mid;
      }
      return low > 0 && k - times[low - 1] < times[low] - k ? low - 1 : low;
    }

    function stepAt(t) {
      return times[frameAt(t)];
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
      const step = typeof k === 'number' ? k : stepAt(t);
      let act, num, chapterIndex, title, subtitle, shortSubtitle;
      if (t < 6) {
        act = 1;
        num = '01';
        chapterIndex = 0;
        title = 'Fast Mixing';
        subtitle = 'All 5 optimizers plunge onto \u0393 = S\u00b2; clean loss drops 0.154 \u2192 0.0007';
        shortSubtitle = 'All 5 optimizers plunge onto \u0393 = S\u00b2';
      } else if (t < 13) {
        act = 2;
        num = '02';
        chapterIndex = 1;
        title = 'Normal Oscillations';
        subtitle = 'Label noise bounces iterates across \u0393 (RMSProp: 40\u00d7 vs Adam 2: 6\u00d7)';
        shortSubtitle = 'Label noise bounces iterates across \u0393';
      } else if (t < 19.5) {
        act = 3;
        num = '03';
        chapterIndex = 2;
        title = 'Slow SDE Drift';
        subtitle = raw
          ? 'Zooming out \u2014 raw unsmoothed iterates on S\u00b2'
          : 'Zooming out \u2014 trailing-mean projection onto \u0393 = S\u00b2';
        shortSubtitle = raw
          ? 'Raw unsmoothed iterates on S\u00b2'
          : 'Trailing-mean projection onto \u0393 = S\u00b2';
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
      // Whisper-light neutral architectural ground shadow (no dark teal smudge)
      if (r < h * 0.8) {
        const shFade = 1 - ease(h * 0.62, h * 0.8, r);
        ctx.save();
        ctx.globalAlpha = shFade;
        ctx.translate(cx, cy + 1.032 * r);
        ctx.scale(1, 0.088);
        // Ultra-faint soft outer breath
        disk(ctx, 0, 0, r * 0.82, 'rgba(234, 234, 238, 0.22)');
        // Crisp architectural shadow ellipse matching draw_airy_kernel_bowl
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

      // Clip interior for back wireframe & translucent rose-blush pole bloom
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

      // Subtle rose mist near upper rim when zoomed closely in (echoing river trough mist)
      const zoomMist = ease(0.85, 1.8, r / h);
      if (zoomMist > 0.01) {
        const mist = ctx.createRadialGradient(cx, cy, r * 0.88, cx, cy, r);
        mist.addColorStop(0.0, 'rgba(248, 215, 229, 0)');
        mist.addColorStop(1.0, 'rgba(248, 215, 229, ' + (0.16 * zoomMist).toFixed(4) + ')');
        ctx.fillStyle = mist;
        ctx.fillRect(0, 0, w, h);
      }

      // Back-hemisphere architectural wireframe (z <= 0) for genuine translucent 3D depth
      const backFade = 1 - 0.62 * ease(1.5, 3.2, r / h);
      const segs = r > h ? 180 : 120;
      const origin = [0, 0, 0];

      ctx.save();
      ctx.globalAlpha = backFade;

      // Batched back meridians (minor)
      ctx.beginPath();
      for (let i = 0; i < 36; i += 2) {
        if (i % 12 === 0) continue;
        const v = (PI * i) / 36;
        appendCircleArc(ctx, origin, add(scale(east, cos(v)), scale(north, sin(v))), pole, -1, cx, cy, r, view, segs);
      }
      ctx.strokeStyle = PALETTE.backMeridian;
      ctx.lineWidth = 0.48;
      ctx.stroke();

      // Batched back meridians (major)
      ctx.beginPath();
      for (let i = 0; i < 36; i += 12) {
        const v = (PI * i) / 36;
        appendCircleArc(ctx, origin, add(scale(east, cos(v)), scale(north, sin(v))), pole, -1, cx, cy, r, view, segs);
      }
      ctx.strokeStyle = PALETTE.backMeridianMajor;
      ctx.lineWidth = 0.60;
      ctx.stroke();

      // Batched back iso-tr(H) latitudes (minor)
      ctx.beginPath();
      for (let i = 2; i < 36; i += 2) {
        if (i % 6 === 0) continue;
        const v = (PI * i) / 36;
        appendCircleArc(ctx, scale(pole, cos(v)), scale(east, sin(v)), scale(north, sin(v)), -1, cx, cy, r, view, segs);
      }
      ctx.strokeStyle = PALETTE.backLatitude;
      ctx.lineWidth = 0.48;
      ctx.stroke();

      // Batched back iso-tr(H) latitudes (major)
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
    // Layer 2B: Translucent Vellum Front Veil, Front Architectural Wireframe, & Crisp Silhouette
    // -----------------------------------------------------------------------
    function drawSphereFront(ctx, cx, cy, r, w, h, view) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.clip();

      // Whisper-light translucent vellum veil so back wireframe & back trails recede softly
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
      const fine = ease(0.85, 2.5, r / h);
      const origin = [0, 0, 0];

      // Front fine close-up meridians (odd i)
      if (fine > 0.02) {
        ctx.save();
        ctx.globalAlpha = 0.34 * fine;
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

      // Front standard meridians (even i, non-major)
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

      // Front major meridians (every 60 deg)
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

      // Front fine close-up iso-tr(H) latitudes (odd i)
      if (fine > 0.02) {
        ctx.save();
        ctx.globalAlpha = 0.30 * fine;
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

      // Front standard iso-tr(H) rose-blush latitudes (even i, non-major)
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

      // Front major iso-tr(H) signature rose contours (converging warmly on pole u)
      for (let i = 6; i < 36; i += 6) {
        const v = (PI * i) / 36;
        const nearPole = 1 - i / 36; // 0.83 near u -> 0.17 near -u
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
    // Layer 3: Edge-On Rose-Pink Manifold Accent & Violet Normal-Excursion Arrow (Acts 01-02)
    // -----------------------------------------------------------------------
    function drawEdgeOnManifold(ctx, cx, cy, r, w, alpha, t, small) {
      if (alpha <= 0.01) return;
      ctx.save();

      // Soft rose glow halo (#F8D7E5) identical to the river curve in fig1_river_valley_v10.png
      ctx.globalAlpha = 0.72 * alpha;
      disk(ctx, cx, cy, r, null, PALETTE.riverHalo, 6.5);

      // Signature rose-pink manifold curve (#D85E90, 2.2px)
      ctx.globalAlpha = 0.96 * alpha;
      disk(ctx, cx, cy, r, null, PALETTE.river, 2.2);

      // Anchor point on visible left-side rim
      const closeFactor = ease(5.8, 7.6, t);
      const xMark = small ? 114 : Math.round(lerp(196, 178, closeFactor));
      const dx = cx - xMark;
      const sy = cy - Math.sqrt(Math.max(0, r * r - dx * dx));

      // Crisp rose node marking Gamma
      ctx.globalAlpha = alpha;
      disk(ctx, xMark, sy, 3.4, PALETTE.river, '#FFFFFF', 1.3);

      // Direct serif label Gamma = {||theta|| = 1} with crisp white halo (ZERO box!)
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic ' + (small ? 13.5 : 15.5) + 'px ' + SERIF;
      haloText(ctx, '\u0393 = {\u2016\u03b8\u2016 = 1}', xMark - 10, sy - 1, PALETTE.riverDark, 3.8, 0.95);

      // Act 02: Crisp muted-violet double-headed normal-excursion arrow (echoing V_B in fig1_v10!)
      const closeAlpha = ease(6.0, 6.8, t) * alpha;
      if (closeAlpha > 0.01) {
        const xArr = xMark + (small ? 14 : 18);
        const dxArr = cx - xArr;
        const syArr = cy - Math.sqrt(Math.max(0, r * r - dxArr * dxArr));
        const halfSpan = small ? 54 : 64;
        const yTop = syArr - halfSpan;
        const yBot = syArr + halfSpan;

        ctx.save();
        ctx.globalAlpha = closeAlpha;

        // Whisper lavender vertical ribbon accent behind the arrow
        ctx.fillStyle = PALETTE.violetTint;
        ctx.fillRect(xArr - 3.5, yTop + 4, 7, halfSpan * 2 - 8);

        // Delicate dotted reference hairline at Gamma
        ctx.setLineDash([2.5, 2.5]);
        polyline(ctx, [[xArr - 12, syArr], [xArr + 14, syArr]], 'rgba(108, 88, 166, 0.55)', 0.9);
        ctx.setLineDash([]);

        // Muted-violet stem & crisp double arrowheads (<->)
        polyline(ctx, [[xArr, yTop + 2], [xArr, yBot - 2]], PALETTE.violet, 1.5);
        for (let s = 0; s < 2; ++s) {
          const sign = s === 0 ? -1 : 1;
          const tipY = sign < 0 ? yTop : yBot;
          ctx.beginPath();
          ctx.moveTo(xArr, tipY);
          ctx.lineTo(xArr - 4.2, tipY - sign * 8.2);
          ctx.lineTo(xArr + 4.2, tipY - sign * 8.2);
          ctx.closePath();
          ctx.fillStyle = PALETTE.violet;
          ctx.fill();
        }

        // Delicate serif labels with white halos
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = 'italic ' + (small ? 12.5 : 14) + 'px ' + SERIF;
        haloText(ctx, '\u2016\u03b8\u2016 \u2212 1', xArr + 10, syArr - 19, PALETTE.violetDark, 3.6, 0.95);

        ctx.font = 'italic ' + (small ? 11.5 : 13) + 'px ' + SERIF;
        haloText(ctx, 'outside \u0393 (+)', xArr + 10, yTop + 3, PALETTE.violetDark, 3.4, 0.94);
        haloText(ctx, 'inside \u0393 (\u2212)', xArr + 10, yBot - 2, PALETTE.violetDark, 3.4, 0.94);

        ctx.restore();
      }

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Layer 4: Trajectory Stroke Helper (back or front pass)
    // -----------------------------------------------------------------------
    function drawTrailPass(ctx, trails, isBackPass, local, macro, raw, paired, small) {
      for (let m = 0; m < trails.length; ++m) {
        const seg = trails[m];
        if (seg.back !== isBackPass) continue;

        const opacity = seg.old ? 1 - local : 1;
        if (opacity < 0.01) continue;

        const i = seg.i;
        const early = seg.early;

        if (isBackPass) {
          // Gently dashed recessed back-hemisphere trajectory
          ctx.save();
          ctx.globalAlpha = opacity * (early ? 0.16 : raw ? 0.16 : 0.28);
          ctx.lineWidth = early ? 1.0 : raw ? 0.9 : 1.7;
          ctx.strokeStyle = COLORS[i];
          ctx.setLineDash([3.5, 4.5]);
          ctx.stroke(seg.path);
          ctx.setLineDash([]);
          ctx.restore();
          continue;
        }

        // Front-hemisphere lithe jewel-like trajectory
        ctx.save();
        if (early) {
          ctx.globalAlpha = opacity * lerp(0.84, 0.34, macro);
          ctx.lineWidth = lerp(1.9, 1.05, macro);
          ctx.strokeStyle = COLORS[i];
          ctx.stroke(seg.path);
          ctx.restore();
          continue;
        }

        if (raw) {
          ctx.globalAlpha = opacity * 0.48;
          ctx.lineWidth = 1.0;
          ctx.strokeStyle = COLORS[i];
          ctx.stroke(seg.path);
          ctx.restore();
          continue;
        }

        // Paired RMSProp (index 1) + Adam 2 (index 2) luminous layered ribbon
        if (paired && i === 1) {
          ctx.globalAlpha = opacity;
          // Crisp paper cutout halo
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
          ctx.lineWidth = (small ? 6.0 : 5.4) + 1.6;
          ctx.stroke(seg.path);
          // Airy translucent botanical-teal outer ribbon
          ctx.strokeStyle = PALETTE.pairedRmsRibbon;
          ctx.lineWidth = small ? 6.0 : 5.4;
          ctx.stroke(seg.path);
          ctx.restore();
          continue;
        }

        if (paired && i === 2) {
          ctx.globalAlpha = opacity;
          // Hairline white separator inside teal ribbon
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.lineWidth = small ? 3.7 : 3.3;
          ctx.stroke(seg.path);
          // Crisp coral Adam 2 core
          ctx.strokeStyle = COLORS[2];
          ctx.lineWidth = small ? 2.3 : 2.1;
          ctx.stroke(seg.path);
          ctx.restore();
          continue;
        }

        // Standard macro manifold trajectory (SGD, Adam 1.5, Adam 1, or unpaired RMSProp/Adam 2)
        const width = small ? 2.95 : 2.65;
        ctx.globalAlpha = opacity * 0.95;

        // Subtle white paper-cutout halo
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.lineWidth = width + 1.6;
        if (i === 3) ctx.setLineDash([7, 4.5]);
        ctx.stroke(seg.path);

        // Main crisp ink stroke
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
        drawStar(
          ctx,
          px,
          py,
          item.outerR,
          item.innerR,
          item.fill,
          '#222222',
          0.6,
          isFront ? 2.4 : 0
        );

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
    // Layer 6: Initial Point theta_0 & Jewel-Like Endpoint Markers
    // -----------------------------------------------------------------------
    function drawInitialPoint(ctx, sx, sy, depth, local, free, small) {
      if (local >= 0.99) return;
      const isBack = free && depth < 0;
      ctx.save();
      ctx.globalAlpha = (1 - local) * (isBack ? 0.35 : 1);
      // Subtle architectural outer ring + crisp charcoal core
      disk(ctx, sx, sy, 6.4, null, 'rgba(43, 43, 43, 0.26)', 0.9);
      disk(ctx, sx, sy, 4.5, PALETTE.charcoal, '#FFFFFF', 1.7);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic ' + (small ? 16.5 : 18.5) + 'px ' + SERIF;
      haloText(ctx, '\u03b8\u2080', sx - 10, sy + 1, PALETTE.ink, 3.8, 0.95);
      ctx.restore();
    }

    function drawEndpoints(ctx, tips, paired, t) {
      const pairBlend = ease(18, 21, t);
      // Order: back markers first, then front markers in deterministic index order
      // (ensures RMSProp index 1 draws cleanly before Adam 2 index 2)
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

        if (paired && i === 1) {
          // Concentric outer teal ring for paired RMSProp
          const rOuter = lerp(5.4, 8.4, pairBlend);
          disk(ctx, px, py, lerp(10, 12.2, pairBlend), hexToRgba(COLORS[1], 0.14));
          disk(ctx, px, py, rOuter, COLORS[1], '#FFFFFF', 1.8);
          ctx.restore();
          continue;
        }

        if (paired && i === 2) {
          // Crisp white separator ring + coral inner core inside RMSProp ring
          if (pairBlend > 0.05) {
            disk(ctx, px, py, lerp(5.4, 6.2, pairBlend), '#FFFFFF');
          }
          const rCore = lerp(5.4, 4.6, pairBlend);
          if (pairBlend <= 0.05) {
            disk(ctx, px, py, 10, hexToRgba(COLORS[2], 0.16));
          }
          disk(ctx, px, py, rCore, COLORS[2], pairBlend > 0.4 ? null : '#FFFFFF', 1.8);
          ctx.restore();
          continue;
        }

        // Check if overlapping an already-drawn marker (e.g., Adam 1.5 landing next to Adam 2)
        const near = ordered.slice(0, m).some(function (q) {
          return Math.hypot(px - q.px, py - q.py) < 9;
        });

        if (!near) {
          disk(ctx, px, py, 10, hexToRgba(COLORS[i], 0.16));
        }
        const radius = near ? 3.2 : 5.4;
        const strokeW = near ? 1.25 : 1.8;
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

      // Hairline rose-pink act number
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.font = '600 ' + (small ? 12.5 : 13.5) + 'px ' + SANS;
      haloText(ctx, info.num, x, y - 1, PALETTE.river, 3.6, 0.95);

      const numW = ctx.measureText(info.num).width;
      // Subtle hairline rose accent rule between number and title
      const ruleX = x + numW + 8;
      polyline(ctx, [[ruleX, y - 5.5], [ruleX + 12, y - 5.5]], 'rgba(216, 94, 144, 0.58)', 1.25);

      // Editorial serif title
      const titleX = ruleX + 20;
      ctx.font = '600 ' + (small ? 18 : 20.5) + 'px ' + SERIF;
      haloText(ctx, info.title, titleX, y, PALETTE.ink, 4.0, 0.96);

      // Muted subtitle directly beneath
      ctx.font = '400 ' + (small ? 12.2 : 13.2) + 'px ' + SANS;
      haloText(ctx, small ? info.shortSubtitle : info.subtitle, x, y + (small ? 20 : 22), PALETTE.muted, 3.4, 0.94);

      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Layer 7B: Act 01 Clean-Loss Inset (modeled directly on Panel (c) of fig1_v10)
    // -----------------------------------------------------------------------
    function drawLossInset(ctx, k, curve, alpha, w, small) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;

      const pw = small ? 136 : 204;
      const ph = small ? 64 : 84;
      const px = w - pw - (small ? 18 : 34);
      const py = small ? 40 : 46;

      // Subtle translucent white paper wash behind plot area ONLY (zero border/box!)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(px - (small ? 28 : 36), py - 24, pw + (small ? 42 : 54), ph + 48);

      const sampled = sampleLossCurve(curve, k);
      const yMax = 0.18;

      function mapX(step) {
        return px + (clamp(step, 0, 480) / 480) * pw;
      }
      function mapY(val) {
        return py + ph - (clamp(val, 0, yMax) / yMax) * ph;
      }

      // Crisp horizontal dashed guides at 0.075 and 0.15
      ctx.save();
      ctx.setLineDash([3, 3]);
      const guides = [0.075, 0.15];
      for (let g = 0; g < guides.length; ++g) {
        const gy = mapY(guides[g]);
        polyline(ctx, [[px, gy], [px + pw, gy]], PALETTE.guideLine, 0.75);
      }
      ctx.setLineDash([]);
      ctx.restore();

      // Whisper #FAE7EF area fill + signature rose-pink #D85E90 loss curve (2.0px)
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

      // Clean #222222 L-shaped axes (0.9px) with classic TikZ-style arrowheads
      polyline(ctx, [[px, py - 2], [px, py + ph], [px + pw + 3, py + ph]], PALETTE.axisInk, 0.9);

      // Top y-axis arrowhead (^)
      ctx.beginPath();
      ctx.moveTo(px, py - 5);
      ctx.lineTo(px - 2.8, py + 0.5);
      ctx.lineTo(px + 2.8, py + 0.5);
      ctx.closePath();
      ctx.fillStyle = PALETTE.axisInk;
      ctx.fill();

      // Right x-axis arrowhead (>)
      ctx.beginPath();
      ctx.moveTo(px + pw + 6, py + ph);
      ctx.lineTo(px + pw + 0.5, py + ph - 2.8);
      ctx.lineTo(px + pw + 0.5, py + ph + 2.8);
      ctx.closePath();
      ctx.fillStyle = PALETTE.axisInk;
      ctx.fill();

      // Live dot at current step k
      const dotX = mapX(sampled.step);
      const dotY = mapY(sampled.value);
      disk(ctx, dotX, dotY, 3.8, PALETTE.river, '#FFFFFF', 1.4);

      // Header: italic serif title + crisp tabular readout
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

      // Minimal numeric ticks (0, 0.15 on y; 0, 480 steps on x)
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
          if (!previous && c === 0 && members.some(function (p) { return p.i === 1; }) && members.some(function (p) { return p.i === 2; })) {
            subNote = gaps.adam.toFixed(3) + '\u00b0 gap \u00b7 ' + gaps.sgd.toFixed(1) + '\u00b0 from SGD';
          } else if (previous && c === 2 && members.some(function (p) { return p.i === 0; }) && members.some(function (p) { return p.i === 1; })) {
            subNote = gaps.sgd.toFixed(2) + '\u00b0 from SGD (12\u03b7)';
          }
        }

        const targetY = members.reduce(function (s, p) { return s + p.py; }, 0) / members.length;
        const height = (members.length - 1) * rowStep + 18 + (subNote ? 16 : 0);
        groups.push({ members: members, targetY: targetY, height: height, subNote: subNote, cy: targetY });
      }

      if (!groups.length) return;
      groups.sort(function (a, b) { return a.targetY - b.targetY; });

      // Collision-resolve vertically along the right margin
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

          // Hairline color-matched elbow leader (0.95px, alpha 0.78)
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

          // Crisp color dot
          disk(ctx, labelX, ty, 3.6, COLORS[tip.i], '#FFFFFF', 1.2);

          // Direct clean sans label with white halo (ZERO rounded-rect box!)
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

      const idx = frameAt(t);
      const k = times[idx];
      const right = curView.right;
      const up = curView.up;
      const eye = curView.eye;
      const focus = curView.focus;
      const zoom = curView.zoom;

      const r = h * zoom * (small ? 0.846 : 1);
      const cx = w * 0.5 - dot(focus, right) * r;
      const cy = h * 0.5 + dot(focus, up) * r;
      const rSq = r * r;

      // Project trajectories once into back/front Path2D chunks
      const tips = [];
      const trails = [];
      const local = ease(5.4, 6.8, t) * (1 - ease(18.4, 19.6, t));
      const macro = ease(15, 18, t);

      // Step-based tail cutoff (invariant to compacted times arrays!)
      const tailStep = t < 13
        ? Math.max(0, k - 46)
        : Math.max(0, Math.min(k - 46, k * Math.exp(-0.56 * ease(13, 16, t))));

      for (let i = 0; i < series.length; ++i) {
        if (!curEnabled[i]) continue;
        const arr = isRaw ? series[i].positions : series[i].projected;
        let prevX = 0;
        let prevY = 0;
        let hasPrev = false;
        let part = null;

        for (let j = 0; j <= idx; ++j) {
          const step = times[j];
          const o = j * 3;
          const x = arr[o];
          const y = arr[o + 1];
          const z = arr[o + 2];

          const px = cx + r * (x * right[0] + y * right[1] + z * right[2]);
          const py = cy - r * (x * up[0] + y * up[1] + z * up[2]);
          const depth = x * eye[0] + y * eye[1] + z * eye[2];
          const back = (isFree || t > 17) && depth < 0 && (px - cx) * (px - cx) + (py - cy) * (py - cy) < rSq;
          const isOld = step < tailStep;
          const isEarly = step < 1500;

          if (!part || part.back !== back || part.old !== isOld || part.early !== isEarly) {
            part = { path: new Path2D(), back: back, i: i, old: isOld, early: isEarly };
            trails.push(part);
            if (hasPrev) part.path.moveTo(prevX, prevY);
          }
          if (!hasPrev) part.path.moveTo(px, py);
          else part.path.lineTo(px, py);

          prevX = px;
          prevY = py;
          hasPrev = true;

          if (j === idx) {
            tips.push({ px: px, py: py, depth: depth, i: i, back: back });
          }
        }
      }

      // Deterministic layering: early beneath macro, index order (RMSProp before Adam 2)
      trails.sort(function (a, b) {
        if (a.early !== b.early) return a.early ? -1 : 1;
        return a.i - b.i;
      });

      // 1. Ground shadow + ivory matte-vellum sphere + back wireframe (z <= 0)
      drawSphereBack(ctx, cx, cy, r, w, h, curView);

      // 2. Back-hemisphere dashed trajectories (recessed behind front vellum veil)
      drawTrailPass(ctx, trails, true, local, macro, isRaw, paired, small);

      // 3. Translucent vellum front veil + front wireframe (z >= 0) + crisp silhouette
      drawSphereFront(ctx, cx, cy, r, w, h, curView);

      // 4. Edge-on rose-pink manifold accent & Act 02 violet normal-excursion arrow
      if (!isFree && t < 15) {
        drawEdgeOnManifold(ctx, cx, cy, r, w, 1 - ease(13, 15, t), t, small);
      }

      // 5. Front-hemisphere lithe trajectories
      drawTrailPass(ctx, trails, false, local, macro, isRaw, paired, small);

      // 6. Theoretical fixed-point stars (visible as camera zooms out or in free orbit)
      if (isFree || t > 17) {
        const starAlpha = isFree ? 1 : ease(17, 19.5, t);
        drawFixedPointStars(ctx, cx, cy, r, curView, starAlpha, small);
      }

      // 7. Initial point theta_0
      const sx = cx + r * dot(initial, right);
      const sy = cy - r * dot(initial, up);
      const initDepth = dot(initial, eye);
      drawInitialPoint(ctx, sx, sy, initDepth, local, isFree, small);

      // 8. End-of-film hairline elbow annotations (behind endpoint dots for crisp contact)
      if (!isFree || !small) {
        drawAnnotations(ctx, t, tips, w, h, isPrev, isRaw, small);
      }

      // 9. Jewel-like endpoint markers (with concentric double-ring for paired RMSProp + Adam 2)
      drawEndpoints(ctx, tips, paired, t);

      // 10. Editorial top-left caption & Act 01 Panel (c) clean-loss inset
      if (!isFree) {
        const info = getPhaseInfo(t, k, isRaw, isFree, isPrev);
        drawCaption(ctx, info, small);
        if (t < 6) {
          drawLossInset(ctx, k, lossCurves[isPrev ? 1 : 0], 1 - ease(5.75, 6.0, t), w, small);
        }
      }

      // 11. Minimalist 3D coordinate tripod
      if (t > 18 || isFree) {
        const tripodAlpha = isFree ? 1 : ease(18, 19.6, t);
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
