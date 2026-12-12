/**
 * Zero-DOM Pure-TypeScript RGBA Software Compositor, 16 Photoshop/Corel Blend Modes,
 * Pressure-Sensitive Brush Rasterizer, 12 Live Smart Filter Kernels, 256-Bin Histogram,
 * Magic Wand Flood-Fill, and Spec-Compliant Binary PNG Encoder!
 */
import type {
  RasterBlendMode,
  RasterBrushStroke,
  RasterBuffer,
  RasterDocument,
  RasterFillOp,
  RasterFilterSpec,
  RasterHistogram,
  RasterLayer,
  RasterLayerMask,
  RasterSelection
} from './types.js';

/* ============================================================================
 * 1. COLOR SPACE UTILITIES (HEX <-> RGBA, RGB <-> HSL)
 * ========================================================================== */

export function parseHexRgba(hex: string, alphaOverride = 1): [number, number, number, number] {
  if (!hex || hex === 'transparent') return [0, 0, 0, 0];
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
      Math.round(Math.max(0, Math.min(1, alphaOverride)) * 255)
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
      Math.round(Math.max(0, Math.min(1, alphaOverride)) * 255)
    ];
  }
  return [37, 99, 235, Math.round(Math.max(0, Math.min(1, alphaOverride)) * 255)];
}

export function rgbaToHex(r: number, g: number, b: number): string {
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hh = ((h % 1) + 1) % 1;
  if (s <= 0.0001) return [l, l, l];
  const hue2rgb = (p: number, q: number, tRaw: number) => {
    let t = tRaw;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue2rgb(p, q, hh + 1 / 3), hue2rgb(p, q, hh), hue2rgb(p, q, hh - 1 / 3)];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/* ============================================================================
 * 2. ALL 16 PHOTOSHOP / COREL BLEND MODES (SEPARABLE + NON-SEPARABLE HSL)
 * ========================================================================== */

function blendChannel(mode: RasterBlendMode, cb: number, cs: number): number {
  switch (mode) {
    case 'normal':
      return cs;
    case 'multiply':
      return cb * cs;
    case 'screen':
      return 1 - (1 - cb) * (1 - cs);
    case 'overlay':
      return cb < 0.5 ? 2 * cb * cs : 1 - 2 * (1 - cb) * (1 - cs);
    case 'darken':
      return Math.min(cb, cs);
    case 'lighten':
      return Math.max(cb, cs);
    case 'color_dodge':
      return cs >= 0.999 ? 1 : Math.min(1, cb / (1 - cs));
    case 'color_burn':
      return cs <= 0.001 ? 0 : 1 - Math.min(1, (1 - cb) / cs);
    case 'hard_light':
      return cs < 0.5 ? 2 * cb * cs : 1 - 2 * (1 - cb) * (1 - cs);
    case 'soft_light':
      return cs <= 0.5
        ? cb - (1 - 2 * cs) * cb * (1 - cb)
        : cb + (2 * cs - 1) * (Math.sqrt(Math.max(0, cb)) - cb);
    case 'difference':
      return Math.abs(cb - cs);
    case 'exclusion':
      return cb + cs - 2 * cb * cs;
    default:
      return cs;
  }
}

export function blendRgb(
  mode: RasterBlendMode,
  br: number,
  bg: number,
  bb: number,
  sr: number,
  sg: number,
  sb: number
): [number, number, number] {
  if (mode === 'hue' || mode === 'saturation' || mode === 'color' || mode === 'luminosity') {
    const [bh, bs, bl] = rgbToHsl(br, bg, bb);
    const [sh, ss, sl] = rgbToHsl(sr, sg, sb);
    if (mode === 'hue') return hslToRgb(sh, bs, bl);
    if (mode === 'saturation') return hslToRgb(bh, ss, bl);
    if (mode === 'color') return hslToRgb(sh, ss, bl);
    return hslToRgb(bh, bs, sl);
  }
  return [
    blendChannel(mode, br, sr),
    blendChannel(mode, bg, sg),
    blendChannel(mode, bb, sb)
  ];
}

/* ============================================================================
 * 3. SELECTION & LAYER MASK EVALUATION
 * ========================================================================== */

export function maskAlphaAt(mask: RasterLayerMask | undefined, x: number, y: number): number {
  if (!mask || !mask.enabled) return 1;
  const f = Math.max(1, mask.featherPx || 1);
  let inside = 1;
  if (mask.shape === 'rect') {
    const dx = Math.max(mask.x - x, 0, x - (mask.x + mask.width));
    const dy = Math.max(mask.y - y, 0, y - (mask.y + mask.height));
    const dist = Math.hypot(dx, dy);
    inside = clamp01(1 - dist / f);
  } else {
    const cx = mask.x + mask.width / 2;
    const cy = mask.y + mask.height / 2;
    const rx = Math.max(1, mask.width / 2);
    const ry = Math.max(1, mask.height / 2);
    const norm = Math.hypot((x - cx) / rx, (y - cy) / ry);
    if (mask.shape === 'vignette_radial') {
      inside = clamp01(1 - Math.max(0, norm - 0.6) / Math.max(0.15, f / Math.max(rx, ry)));
    } else {
      const edgePx = (norm - 1) * Math.min(rx, ry);
      inside = edgePx <= 0 ? 1 : clamp01(1 - edgePx / f);
    }
  }
  return mask.inverted ? 1 - inside : inside;
}

export function selectionAlphaAt(sel: RasterSelection, x: number, y: number): number {
  if (sel.kind === 'none') return 1;
  let inside = 0;
  if (sel.kind === 'rect' || sel.kind === 'magic_wand') {
    const dx = Math.max(sel.x - x, 0, x - (sel.x + sel.width));
    const dy = Math.max(sel.y - y, 0, y - (sel.y + sel.height));
    const dist = Math.hypot(dx, dy);
    inside = sel.featherPx > 0 ? clamp01(1 - dist / sel.featherPx) : dist === 0 ? 1 : 0;
  } else if (sel.kind === 'ellipse') {
    const cx = sel.x + sel.width / 2;
    const cy = sel.y + sel.height / 2;
    const rx = Math.max(1, sel.width / 2);
    const ry = Math.max(1, sel.height / 2);
    const norm = Math.hypot((x - cx) / rx, (y - cy) / ry);
    if (norm <= 1) inside = 1;
    else if (sel.featherPx > 0) inside = clamp01(1 - ((norm - 1) * Math.min(rx, ry)) / sel.featherPx);
  } else if (sel.kind === 'lasso' && sel.polygon && sel.polygon.length >= 3) {
    let odd = false;
    const poly = sel.polygon;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi) {
        odd = !odd;
      }
    }
    inside = odd ? 1 : 0;
  }
  return sel.inverted ? 1 - inside : inside;
}

/* ============================================================================
 * 4. PROCEDURAL SCENE GENERATORS & FILL / BRUSH RASTERIZER
 * ========================================================================== */

function hashNoise(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function renderProceduralLayer(layer: RasterLayer, buf: RasterBuffer): void {
  const { width: w, height: h, data } = buf;
  const preset = layer.proceduralPreset;
  if (!preset) return;

  if (preset === 'studio_backdrop') {
    for (let y = 0; y < h; y++) {
      const v = y / Math.max(1, h - 1);
      for (let x = 0; x < w; x++) {
        const u = x / Math.max(1, w - 1);
        const dist = Math.hypot((u - 0.5) * 1.15, (v - 0.42) * 1.15);
        const glow = clamp01(1 - dist * 1.15);
        const r = clampByte(16 + glow * 34 + v * 12);
        const g = clampByte(24 + glow * 52 + v * 14);
        const b = clampByte(42 + glow * 88 + v * 22);
        const idx = (y * w + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    return;
  }

  if (preset === 'portrait_sphere') {
    const cx = w * 0.5;
    const cy = h * 0.48;
    const rad = Math.min(w, h) * 0.31;
    // Key light direction (upper-left-front) + cool cyan rim light (right)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (x - cx) / rad;
        const dy = (y - cy) / rad;
        const d2 = dx * dx + dy * dy;
        if (d2 <= 1.0) {
          const dz = Math.sqrt(Math.max(0, 1 - d2));
          const key = Math.max(0, dx * -0.52 + dy * -0.55 + dz * 0.65);
          const rim = Math.pow(Math.max(0, dx * 0.85 - dy * 0.25 + (1 - dz) * 0.5), 3.0);
          const spec = Math.pow(Math.max(0, dx * -0.35 + dy * -0.45 + dz * 0.82), 26);
          const edgeAlpha = clamp01((1 - Math.sqrt(d2)) * rad * 0.65);
          const r = clampByte(24 + key * 218 + rim * 40 + spec * 245);
          const g = clampByte(32 + key * 165 + rim * 185 + spec * 245);
          const b = clampByte(56 + key * 148 + rim * 245 + spec * 255);
          const idx = (y * w + x) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = clampByte(edgeAlpha * 255);
        }
      }
    }
    return;
  }

  if (preset === 'rim_lights') {
    const lights = [
      { cx: w * 0.24, cy: h * 0.3, r: w * 0.26, col: [56, 189, 248] },
      { cx: w * 0.78, cy: h * 0.62, r: w * 0.3, col: [244, 114, 182] },
      { cx: w * 0.52, cy: h * 0.16, r: w * 0.22, col: [250, 204, 21] }
    ];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let rr = 0;
        let gg = 0;
        let bb = 0;
        let aa = 0;
        for (const lt of lights) {
          const d = Math.hypot(x - lt.cx, y - lt.cy) / lt.r;
          if (d < 1) {
            const falloff = Math.pow(1 - d, 2.2) * 0.72;
            rr += lt.col[0] * falloff;
            gg += lt.col[1] * falloff;
            bb += lt.col[2] * falloff;
            aa = Math.max(aa, falloff);
          }
        }
        if (aa > 0.004) {
          const idx = (y * w + x) * 4;
          data[idx] = clampByte(rr / Math.max(0.25, aa));
          data[idx + 1] = clampByte(gg / Math.max(0.25, aa));
          data[idx + 2] = clampByte(bb / Math.max(0.25, aa));
          data[idx + 3] = clampByte(aa * 255);
        }
      }
    }
    return;
  }

  if (preset === 'sunset_sky') {
    const sunX = w * 0.52;
    const sunY = h * 0.46;
    const sunR = Math.min(w, h) * 0.15;
    for (let y = 0; y < h; y++) {
      const v = y / Math.max(1, h - 1);
      for (let x = 0; x < w; x++) {
        // Deep twilight zenith -> coral amber horizon -> dusk lake
        let r = v < 0.56 ? 24 + (v / 0.56) * 222 : 246 - ((v - 0.56) / 0.44) * 190;
        let g = v < 0.56 ? 34 + (v / 0.56) * 114 : 148 - ((v - 0.56) / 0.44) * 112;
        let b = v < 0.56 ? 96 + Math.sin(v * Math.PI) * 58 : 112 - ((v - 0.56) / 0.44) * 58;
        const sd = Math.hypot(x - sunX, y - sunY);
        if (sd < sunR * 2.8) {
          const halo = Math.pow(clamp01(1 - sd / (sunR * 2.8)), 2.4);
          r += halo * 165;
          g += halo * 135;
          b += halo * 65;
        }
        if (sd < sunR) {
          const core = clamp01((sunR - sd) * 0.5);
          r = r * (1 - core) + 255 * core;
          g = g * (1 - core) + 244 * core;
          b = b * (1 - core) + 196 * core;
        }
        const idx = (y * w + x) * 4;
        data[idx] = clampByte(r);
        data[idx + 1] = clampByte(g);
        data[idx + 2] = clampByte(b);
        data[idx + 3] = 255;
      }
    }
    return;
  }

  if (preset === 'mountain_ridge') {
    for (let x = 0; x < w; x++) {
      const u = x / Math.max(1, w - 1);
      const ridgeBack = h * (0.52 - Math.sin(u * 6.8 + 0.6) * 0.11 - Math.cos(u * 13.5) * 0.045);
      const ridgeFront = h * (0.62 - Math.sin(u * 4.4 + 2.1) * 0.09 - Math.sin(u * 11.2) * 0.032);
      const waterLine = h * 0.68;
      for (let y = 0; y < h; y++) {
        const idx = (y * w + x) * 4;
        if (y >= waterLine) {
          // Reflective twilight water ripples
          const ripple = Math.sin(y * 0.55 + x * 0.08) * 10;
          const shimmer = Math.exp(-Math.pow((u - 0.52) * 6.5, 2)) * 90;
          data[idx] = clampByte(32 + shimmer + ripple);
          data[idx + 1] = clampByte(44 + shimmer * 0.65 + ripple * 0.5);
          data[idx + 2] = clampByte(78 + shimmer * 0.25);
          data[idx + 3] = 240;
        } else if (y >= ridgeFront) {
          data[idx] = 24;
          data[idx + 1] = 28;
          data[idx + 2] = 48;
          data[idx + 3] = 255;
        } else if (y >= ridgeBack) {
          data[idx] = 62;
          data[idx + 1] = 52;
          data[idx + 2] = 86;
          data[idx + 3] = 255;
        }
      }
    }
    return;
  }

  if (preset === 'cyber_grid') {
    for (let y = 0; y < h; y++) {
      const v = y / Math.max(1, h - 1);
      for (let x = 0; x < w; x++) {
        const u = x / Math.max(1, w - 1);
        let r = 12 + v * 28;
        let g = 14 + v * 16;
        let b = 34 + v * 58;
        if (v > 0.55) {
          const depth = (v - 0.55) / 0.45;
          const gx = Math.abs((((u - 0.5) / Math.max(0.08, depth)) * 6) % 1);
          const gy = Math.abs((Math.pow(depth, 0.6) * 10) % 1);
          if (gx < 0.05 || gy < 0.06) {
            r = 56;
            g = 189;
            b = 248;
          }
        }
        const idx = (y * w + x) * 4;
        data[idx] = clampByte(r);
        data[idx + 1] = clampByte(g);
        data[idx + 2] = clampByte(b);
        data[idx + 3] = 255;
      }
    }
    return;
  }

  if (preset === 'neon_prism') {
    const cx = w * 0.5;
    const cy = h * 0.42;
    const sz = Math.min(w, h) * 0.28;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = Math.abs(x - cx);
        const dy = y - (cy - sz * 0.85);
        if (dy >= 0 && dy <= sz * 1.65 && dx <= dy * 0.65) {
          const edge = Math.min(dy * 0.65 - dx, sz * 1.65 - dy);
          const isRim = edge < 5;
          const idx = (y * w + x) * 4;
          data[idx] = isRim ? 244 : clampByte(42 + (dy / (sz * 1.65)) * 170);
          data[idx + 1] = isRim ? 114 : clampByte(180 - (dx / sz) * 80);
          data[idx + 2] = isRim ? 255 : 248;
          data[idx + 3] = isRim ? 255 : 215;
        }
      }
    }
    return;
  }

  if (preset === 'bokeh_dust') {
    const orbs = [
      { x: 0.16, y: 0.24, r: 16, c: [250, 204, 21] },
      { x: 0.82, y: 0.22, r: 22, c: [56, 189, 248] },
      { x: 0.74, y: 0.74, r: 14, c: [244, 114, 182] },
      { x: 0.22, y: 0.72, r: 18, c: [129, 140, 248] },
      { x: 0.62, y: 0.34, r: 10, c: [255, 255, 255] }
    ];
    for (const o of orbs) {
      const ox = o.x * w;
      const oy = o.y * h;
      const r = o.r;
      const x0 = Math.max(0, Math.floor(ox - r));
      const x1 = Math.min(w - 1, Math.ceil(ox + r));
      const y0 = Math.max(0, Math.floor(oy - r));
      const y1 = Math.min(h - 1, Math.ceil(oy + r));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const d = Math.hypot(x - ox, y - oy) / r;
          if (d < 1) {
            const a = Math.pow(1 - d, 1.8) * 0.85;
            const idx = (y * w + x) * 4;
            data[idx] = o.c[0];
            data[idx + 1] = o.c[1];
            data[idx + 2] = o.c[2];
            data[idx + 3] = Math.max(data[idx + 3], clampByte(a * 255));
          }
        }
      }
    }
  }
}

function applyFillOp(op: RasterFillOp, buf: RasterBuffer): void {
  const { width: w, height: h, data } = buf;
  const [r1, g1, b1] = parseHexRgba(op.color1);
  const [r2, g2, b2] = parseHexRgba(op.color2 || op.color1);
  const x0 = op.bounds ? Math.max(0, Math.floor(op.bounds.x)) : 0;
  const y0 = op.bounds ? Math.max(0, Math.floor(op.bounds.y)) : 0;
  const x1 = op.bounds ? Math.min(w - 1, Math.ceil(op.bounds.x + op.bounds.width)) : w - 1;
  const y1 = op.bounds ? Math.min(h - 1, Math.ceil(op.bounds.y + op.bounds.height)) : h - 1;
  const dx = op.x2 - op.x1;
  const dy = op.y2 - op.y1;
  const len2 = Math.max(1, dx * dx + dy * dy);
  const len = Math.sqrt(len2);
  const alpha = clamp01(op.opacity);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let t = 0;
      if (op.kind === 'linear_gradient') {
        t = clamp01(((x - op.x1) * dx + (y - op.y1) * dy) / len2);
      } else if (op.kind === 'radial_gradient') {
        t = clamp01(Math.hypot(x - op.x1, y - op.y1) / len);
      }
      const sr = r1 + (r2 - r1) * t;
      const sg = g1 + (g2 - g1) * t;
      const sb = b1 + (b2 - b1) * t;
      const idx = (y * w + x) * 4;
      const da = data[idx + 3] / 255;
      const outA = alpha + da * (1 - alpha);
      if (outA > 0.0001) {
        data[idx] = clampByte((sr * alpha + data[idx] * da * (1 - alpha)) / outA);
        data[idx + 1] = clampByte((sg * alpha + data[idx + 1] * da * (1 - alpha)) / outA);
        data[idx + 2] = clampByte((sb * alpha + data[idx + 2] * da * (1 - alpha)) / outA);
        data[idx + 3] = clampByte(outA * 255);
      }
    }
  }
}

function stampDab(
  buf: RasterBuffer,
  cx: number,
  cy: number,
  stroke: RasterBrushStroke,
  pressure: number,
  sourceSnapshot?: Uint8ClampedArray
): void {
  const { width: w, height: h, data } = buf;
  const radius = Math.max(1, (stroke.size * (0.4 + 0.6 * clamp01(pressure))) / 2);
  const [sr, sg, sb] = parseHexRgba(stroke.color);
  const hardness = clamp01(stroke.hardness);
  const dabAlpha = clamp01(stroke.opacity) * clamp01(stroke.flow);
  const angleRad = ((stroke.angleDeg ?? 35) * Math.PI) / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const x0 = Math.max(0, Math.floor(cx - radius - 1));
  const x1 = Math.min(w - 1, Math.ceil(cx + radius + 1));
  const y0 = Math.max(0, Math.floor(cy - radius - 1));
  const y1 = Math.min(h - 1, Math.ceil(cy + radius + 1));

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let dx = (x - cx) / radius;
      let dy = (y - cy) / radius;
      if (stroke.tip === 'calligraphy') {
        const rx = dx * cosA + dy * sinA;
        const ry = (-dx * sinA + dy * cosA) * 3.2;
        dx = rx;
        dy = ry;
      }
      const dist = Math.hypot(dx, dy);
      if (dist > 1) continue;

      let falloff = 1;
      if (stroke.tip === 'hard_round' || stroke.tip === 'calligraphy') {
        falloff = dist < 0.85 ? 1 : clamp01((1 - dist) / 0.15);
      } else if (stroke.tip === 'airbrush') {
        falloff = Math.pow(1 - dist, 2.4) * 0.45;
      } else if (stroke.tip === 'chalk') {
        const grain = hashNoise(x, y);
        falloff = grain > 0.35 ? (1 - dist) * grain : 0;
      } else {
        falloff = dist <= hardness ? 1 : clamp01((1 - dist) / Math.max(0.05, 1 - hardness));
      }

      const a = dabAlpha * falloff;
      if (a <= 0.002) continue;
      const idx = (y * w + x) * 4;

      if (stroke.tip === 'eraser') {
        data[idx + 3] = clampByte(data[idx + 3] * (1 - a));
      } else if (stroke.tip === 'dodge') {
        const lift = 1 + a * 0.45;
        data[idx] = clampByte(data[idx] * lift + a * 18);
        data[idx + 1] = clampByte(data[idx + 1] * lift + a * 18);
        data[idx + 2] = clampByte(data[idx + 2] * lift + a * 18);
      } else if (stroke.tip === 'burn') {
        const dim = Math.max(0.2, 1 - a * 0.42);
        data[idx] = clampByte(data[idx] * dim);
        data[idx + 1] = clampByte(data[idx + 1] * dim);
        data[idx + 2] = clampByte(data[idx + 2] * dim);
      } else if (stroke.tip === 'clone_stamp' && sourceSnapshot) {
        const sx = Math.max(0, Math.min(w - 1, Math.round(x + (stroke.cloneOffset?.dx ?? -60))));
        const sy = Math.max(0, Math.min(h - 1, Math.round(y + (stroke.cloneOffset?.dy ?? -40))));
        const sIdx = (sy * w + sx) * 4;
        const da = data[idx + 3] / 255;
        const outA = a + da * (1 - a);
        if (outA > 0.0001) {
          data[idx] = clampByte((sourceSnapshot[sIdx] * a + data[idx] * da * (1 - a)) / outA);
          data[idx + 1] = clampByte((sourceSnapshot[sIdx + 1] * a + data[idx + 1] * da * (1 - a)) / outA);
          data[idx + 2] = clampByte((sourceSnapshot[sIdx + 2] * a + data[idx + 2] * da * (1 - a)) / outA);
          data[idx + 3] = clampByte(outA * 255);
        }
      } else if (stroke.tip === 'smudge') {
        const sx = Math.max(0, Math.min(w - 1, x - 2));
        const sy = Math.max(0, Math.min(h - 1, y - 2));
        const sIdx = (sy * w + sx) * 4;
        data[idx] = clampByte(data[idx] * (1 - a * 0.5) + data[sIdx] * a * 0.5);
        data[idx + 1] = clampByte(data[idx + 1] * (1 - a * 0.5) + data[sIdx + 1] * a * 0.5);
        data[idx + 2] = clampByte(data[idx + 2] * (1 - a * 0.5) + data[sIdx + 2] * a * 0.5);
      } else {
        // Standard Porter-Duff source-over paint dab
        const da = data[idx + 3] / 255;
        const outA = a + da * (1 - a);
        if (outA > 0.0001) {
          data[idx] = clampByte((sr * a + data[idx] * da * (1 - a)) / outA);
          data[idx + 1] = clampByte((sg * a + data[idx + 1] * da * (1 - a)) / outA);
          data[idx + 2] = clampByte((sb * a + data[idx + 2] * da * (1 - a)) / outA);
          data[idx + 3] = clampByte(outA * 255);
        }
      }
    }
  }
}

function rasterizeBrushStroke(buf: RasterBuffer, stroke: RasterBrushStroke): void {
  if (stroke.points.length === 0) return;
  const snapshot = stroke.tip === 'clone_stamp' ? new Uint8ClampedArray(buf.data) : undefined;
  const stepPx = Math.max(1.5, stroke.size * Math.max(0.15, Math.min(1.5, stroke.spacing || 0.28)));

  if (stroke.points.length === 1) {
    const p = stroke.points[0];
    stampDab(buf, p.x, p.y, stroke, p.pressure, snapshot);
    return;
  }

  for (let i = 1; i < stroke.points.length; i++) {
    const p0 = stroke.points[i - 1];
    const p1 = stroke.points[i];
    const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const steps = Math.max(1, Math.ceil(dist / stepPx));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      stampDab(
        buf,
        p0.x + (p1.x - p0.x) * t,
        p0.y + (p1.y - p0.y) * t,
        stroke,
        p0.pressure + (p1.pressure - p0.pressure) * t,
        snapshot
      );
    }
  }
}

/* ============================================================================
 * 5. ALL 12 LIVE NON-DESTRUCTIVE SMART FILTERS & ADJUSTMENT KERNELS
 * ========================================================================== */

function separableBoxBlur(data: Uint8ClampedArray, w: number, h: number, radiusRaw: number): Uint8ClampedArray {
  const r = Math.max(1, Math.min(24, Math.round(radiusRaw)));
  const tmp = new Uint8ClampedArray(data.length);
  const out = new Uint8ClampedArray(data.length);
  const win = 2 * r + 1;

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let sa = 0;
    for (let dx = -r; dx <= r; dx++) {
      const sx = Math.max(0, Math.min(w - 1, dx));
      const idx = (y * w + sx) * 4;
      sr += data[idx];
      sg += data[idx + 1];
      sb += data[idx + 2];
      sa += data[idx + 3];
    }
    for (let x = 0; x < w; x++) {
      const oIdx = (y * w + x) * 4;
      tmp[oIdx] = Math.round(sr / win);
      tmp[oIdx + 1] = Math.round(sg / win);
      tmp[oIdx + 2] = Math.round(sb / win);
      tmp[oIdx + 3] = Math.round(sa / win);

      const remX = Math.max(0, Math.min(w - 1, x - r));
      const addX = Math.max(0, Math.min(w - 1, x + r + 1));
      const rIdx = (y * w + remX) * 4;
      const aIdx = (y * w + addX) * 4;
      sr += data[aIdx] - data[rIdx];
      sg += data[aIdx + 1] - data[rIdx + 1];
      sb += data[aIdx + 2] - data[rIdx + 2];
      sa += data[aIdx + 3] - data[rIdx + 3];
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let sa = 0;
    for (let dy = -r; dy <= r; dy++) {
      const sy = Math.max(0, Math.min(h - 1, dy));
      const idx = (sy * w + x) * 4;
      sr += tmp[idx];
      sg += tmp[idx + 1];
      sb += tmp[idx + 2];
      sa += tmp[idx + 3];
    }
    for (let y = 0; y < h; y++) {
      const oIdx = (y * w + x) * 4;
      out[oIdx] = Math.round(sr / win);
      out[oIdx + 1] = Math.round(sg / win);
      out[oIdx + 2] = Math.round(sb / win);
      out[oIdx + 3] = Math.round(sa / win);

      const remY = Math.max(0, Math.min(h - 1, y - r));
      const addY = Math.max(0, Math.min(h - 1, y + r + 1));
      const rIdx = (remY * w + x) * 4;
      const aIdx = (addY * w + x) * 4;
      sr += tmp[aIdx] - tmp[rIdx];
      sg += tmp[aIdx + 1] - tmp[rIdx + 1];
      sb += tmp[aIdx + 2] - tmp[rIdx + 2];
      sa += tmp[aIdx + 3] - tmp[rIdx + 3];
    }
  }

  return out;
}

export function applyRasterFilters(buf: RasterBuffer, filters: RasterFilterSpec[]): void {
  const { width: w, height: h, data } = buf;
  for (const f of filters) {
    if (!f.enabled) continue;

    if (f.kind === 'brightness_contrast') {
      const br = ((f.amount ?? 0) / 100) * 128;
      const cRaw = Math.max(-95, Math.min(95, f.secondary ?? 0));
      const cFactor = (259 * (cRaw * 2.55 + 255)) / (255 * (259 - cRaw * 2.55));
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        data[i] = clampByte(cFactor * (data[i] + br - 128) + 128);
        data[i + 1] = clampByte(cFactor * (data[i + 1] + br - 128) + 128);
        data[i + 2] = clampByte(cFactor * (data[i + 2] + br - 128) + 128);
      }
    } else if (f.kind === 'hue_saturation') {
      const hShift = (f.amount ?? 0) / 360;
      const sShift = (f.secondary ?? 0) / 100;
      const lShift = (f.tertiary ?? 0) / 100;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const [hh, ss, ll] = rgbToHsl(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
        const [nr, ng, nb] = hslToRgb(hh + hShift, clamp01(ss + sShift), clamp01(ll + lShift));
        data[i] = clampByte(nr * 255);
        data[i + 1] = clampByte(ng * 255);
        data[i + 2] = clampByte(nb * 255);
      }
    } else if (f.kind === 'levels') {
      const inB = Math.max(0, Math.min(240, f.inBlack ?? 0));
      const inW = Math.max(inB + 8, Math.min(255, f.inWhite ?? 255));
      const gamma = Math.max(0.2, Math.min(3.0, f.secondary ?? 1.0));
      const invGamma = 1 / gamma;
      const lut = new Uint8ClampedArray(256);
      for (let v = 0; v < 256; v++) {
        const norm = clamp01((v - inB) / (inW - inB));
        lut[v] = clampByte(Math.pow(norm, invGamma) * 255);
      }
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        data[i] = lut[data[i]];
        data[i + 1] = lut[data[i + 1]];
        data[i + 2] = lut[data[i + 2]];
      }
    } else if (f.kind === 'curves') {
      // S-curve contrast enhancement (`amount` in -1..1)
      const strength = Math.max(-1, Math.min(1, f.amount ?? 0.25));
      const lut = new Uint8ClampedArray(256);
      for (let v = 0; v < 256; v++) {
        const x = v / 255;
        const curved = x + strength * Math.sin(x * Math.PI * 2) * -0.14;
        lut[v] = clampByte(clamp01(curved) * 255);
      }
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        data[i] = lut[data[i]];
        data[i + 1] = lut[data[i + 1]];
        data[i + 2] = lut[data[i + 2]];
      }
    } else if (f.kind === 'color_balance') {
      const cr = (f.amount ?? 0) * 1.2;
      const cg = (f.secondary ?? 0) * 1.2;
      const cb = (f.tertiary ?? 0) * 1.2;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        data[i] = clampByte(data[i] + cr);
        data[i + 1] = clampByte(data[i + 1] + cg);
        data[i + 2] = clampByte(data[i + 2] + cb);
      }
    } else if (f.kind === 'gaussian_blur') {
      if ((f.amount ?? 0) >= 1) {
        const blurred = separableBoxBlur(data, w, h, f.amount);
        data.set(blurred);
      }
    } else if (f.kind === 'unsharp_mask') {
      const radius = Math.max(1, Math.min(8, Math.round(f.amount ?? 2)));
      const strength = Math.max(0, Math.min(3, f.secondary ?? 0.8));
      const blurred = separableBoxBlur(data, w, h, radius);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        data[i] = clampByte(data[i] + (data[i] - blurred[i]) * strength);
        data[i + 1] = clampByte(data[i + 1] + (data[i + 1] - blurred[i + 1]) * strength);
        data[i + 2] = clampByte(data[i + 2] + (data[i + 2] - blurred[i + 2]) * strength);
      }
    } else if (f.kind === 'vignette') {
      const strength = clamp01(f.amount ?? 0.45);
      const cx = w / 2;
      const cy = h / 2;
      const maxD = Math.hypot(cx, cy);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const d = Math.hypot(x - cx, y - cy) / maxD;
          const mult = 1 - Math.pow(Math.max(0, d - 0.35) / 0.65, 2) * strength;
          const idx = (y * w + x) * 4;
          data[idx] = clampByte(data[idx] * mult);
          data[idx + 1] = clampByte(data[idx + 1] * mult);
          data[idx + 2] = clampByte(data[idx + 2] * mult);
        }
      }
    } else if (f.kind === 'chromatic_aberration') {
      const shift = Math.max(1, Math.min(12, Math.round(f.amount ?? 3)));
      const copy = new Uint8ClampedArray(data);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          const rx = Math.max(0, Math.min(w - 1, x + shift));
          const bx = Math.max(0, Math.min(w - 1, x - shift));
          data[idx] = copy[(y * w + rx) * 4];
          data[idx + 2] = copy[(y * w + bx) * 4 + 2];
        }
      }
    } else if (f.kind === 'posterize') {
      const lvls = Math.max(2, Math.min(32, Math.round(f.amount ?? 6)));
      const step = 255 / (lvls - 1);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        data[i] = clampByte(Math.round(data[i] / step) * step);
        data[i + 1] = clampByte(Math.round(data[i + 1] / step) * step);
        data[i + 2] = clampByte(Math.round(data[i + 2] / step) * step);
      }
    } else if (f.kind === 'grayscale_bw') {
      const mix = clamp01(f.amount ?? 1);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        data[i] = clampByte(data[i] * (1 - mix) + luma * mix);
        data[i + 1] = clampByte(data[i + 1] * (1 - mix) + luma * mix);
        data[i + 2] = clampByte(data[i + 2] * (1 - mix) + luma * mix);
      }
    } else if (f.kind === 'sepia_tone') {
      const mix = clamp01(f.amount ?? 0.8);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const sr = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
        const sg = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168);
        const sb = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
        data[i] = clampByte(r * (1 - mix) + sr * mix);
        data[i + 1] = clampByte(g * (1 - mix) + sg * mix);
        data[i + 2] = clampByte(b * (1 - mix) + sb * mix);
      }
    }
  }
}

/* ============================================================================
 * 6. FULL NON-DESTRUCTIVE MULTI-LAYER COMPOSITOR & HISTOGRAM
 * ========================================================================== */

export function renderSingleRasterLayer(layer: RasterLayer, width: number, height: number): RasterBuffer {
  const buf: RasterBuffer = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  renderProceduralLayer(layer, buf);
  for (const fill of layer.fills) {
    applyFillOp(fill, buf);
  }
  for (const stroke of layer.strokes) {
    rasterizeBrushStroke(buf, stroke);
  }
  if (layer.filters.length > 0) {
    applyRasterFilters(buf, layer.filters);
  }
  return buf;
}

export function compositeRasterDocument(doc: RasterDocument): RasterBuffer {
  const w = Math.max(1, Math.min(4096, Math.round(doc.canvas.width)));
  const h = Math.max(1, Math.min(4096, Math.round(doc.canvas.height)));
  const out = new Uint8ClampedArray(w * h * 4);

  // Fill artboard background
  const [bgR, bgG, bgB, bgA] = parseHexRgba(doc.canvas.background, 1);
  if (bgA > 0) {
    for (let i = 0; i < out.length; i += 4) {
      out[i] = bgR;
      out[i + 1] = bgG;
      out[i + 2] = bgB;
      out[i + 3] = bgA;
    }
  }

  let prevBaseAlpha: Uint8ClampedArray | null = null;

  for (const layer of doc.layers) {
    if (!layer.visible || layer.opacity <= 0.001) {
      if (!layer.clippingMask) prevBaseAlpha = null;
      continue;
    }

    // Adjustment layer modifies the live composite directly (respecting opacity & mask)!
    if (layer.kind === 'adjustment') {
      const adjBuf: RasterBuffer = { width: w, height: h, data: new Uint8ClampedArray(out) };
      applyRasterFilters(adjBuf, layer.filters);
      const op = clamp01(layer.opacity);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const mAlpha = maskAlphaAt(layer.mask, x, y);
          const a = op * mAlpha;
          if (a <= 0.001) continue;
          const idx = (y * w + x) * 4;
          const [blR, blG, blB] = blendRgb(
            layer.blendMode,
            out[idx] / 255,
            out[idx + 1] / 255,
            out[idx + 2] / 255,
            adjBuf.data[idx] / 255,
            adjBuf.data[idx + 1] / 255,
            adjBuf.data[idx + 2] / 255
          );
          out[idx] = clampByte((out[idx] / 255 * (1 - a) + blR * a) * 255);
          out[idx + 1] = clampByte((out[idx + 1] / 255 * (1 - a) + blG * a) * 255);
          out[idx + 2] = clampByte((out[idx + 2] / 255 * (1 - a) + blB * a) * 255);
        }
      }
      continue;
    }

    const layerBuf = renderSingleRasterLayer(layer, w, h);
    const tx = Math.round(layer.transform.tx || 0);
    const ty = Math.round(layer.transform.ty || 0);
    const op = clamp01(layer.opacity);

    if (!layer.clippingMask) {
      prevBaseAlpha = new Uint8ClampedArray(w * h);
    }

    for (let y = 0; y < h; y++) {
      const sy = y - ty;
      if (sy < 0 || sy >= h) continue;
      for (let x = 0; x < w; x++) {
        const sx = x - tx;
        if (sx < 0 || sx >= w) continue;

        const sIdx = (sy * w + sx) * 4;
        let sa = (layerBuf.data[sIdx + 3] / 255) * op;
        if (sa <= 0.001) continue;

        if (layer.mask?.enabled) {
          sa *= maskAlphaAt(layer.mask, x, y);
        }
        if (layer.clippingMask && prevBaseAlpha) {
          sa *= prevBaseAlpha[y * w + x] / 255;
        }
        if (sa <= 0.001) continue;

        if (!layer.clippingMask && prevBaseAlpha) {
          prevBaseAlpha[y * w + x] = clampByte(sa * 255);
        }

        const dIdx = (y * w + x) * 4;
        const da = out[dIdx + 3] / 255;
        const sr = layerBuf.data[sIdx] / 255;
        const sg = layerBuf.data[sIdx + 1] / 255;
        const sb = layerBuf.data[sIdx + 2] / 255;

        const [br, bg, bb] =
          da > 0.001
            ? blendRgb(layer.blendMode, out[dIdx] / 255, out[dIdx + 1] / 255, out[dIdx + 2] / 255, sr, sg, sb)
            : [sr, sg, sb];

        const outA = sa + da * (1 - sa);
        if (outA > 0.0001) {
          const mixR = da > 0.001 ? br * da + sr * (1 - da) : sr;
          const mixG = da > 0.001 ? bg * da + sg * (1 - da) : sg;
          const mixB = da > 0.001 ? bb * da + sb * (1 - da) : sb;
          out[dIdx] = clampByte(((mixR * sa + (out[dIdx] / 255) * da * (1 - sa)) / outA) * 255);
          out[dIdx + 1] = clampByte(((mixG * sa + (out[dIdx + 1] / 255) * da * (1 - sa)) / outA) * 255);
          out[dIdx + 2] = clampByte(((mixB * sa + (out[dIdx + 2] / 255) * da * (1 - sa)) / outA) * 255);
          out[dIdx + 3] = clampByte(outA * 255);
        }
      }
    }
  }

  return { width: w, height: h, data: out };
}

export function computeRasterHistogram(buf: RasterBuffer): RasterHistogram {
  const r = new Array<number>(256).fill(0);
  const g = new Array<number>(256).fill(0);
  const b = new Array<number>(256).fill(0);
  const luma = new Array<number>(256).fill(0);
  const n = buf.width * buf.height;
  let sumLuma = 0;
  let shadowClip = 0;
  let highlightClip = 0;
  let minL = 255;
  let maxL = 0;

  for (let i = 0; i < buf.data.length; i += 4) {
    const rr = buf.data[i];
    const gg = buf.data[i + 1];
    const bb = buf.data[i + 2];
    const ll = clampByte(0.2126 * rr + 0.7152 * gg + 0.0722 * bb);
    r[rr]++;
    g[gg]++;
    b[bb]++;
    luma[ll]++;
    sumLuma += ll;
    if (ll <= 3) shadowClip++;
    if (ll >= 252) highlightClip++;
    if (ll < minL) minL = ll;
    if (ll > maxL) maxL = ll;
  }

  return {
    r,
    g,
    b,
    luma,
    meanLuminance: n > 0 ? Number((sumLuma / n).toFixed(1)) : 0,
    shadowClipPct: n > 0 ? Number(((shadowClip / n) * 100).toFixed(2)) : 0,
    highlightClipPct: n > 0 ? Number(((highlightClip / n) * 100).toFixed(2)) : 0,
    dynamicRangePct: n > 0 ? Number((((maxL - minL) / 255) * 100).toFixed(1)) : 0,
    pixelCount: n
  };
}

export function samplePixelRgba(buf: RasterBuffer, x: number, y: number): { r: number; g: number; b: number; a: number; hex: string } {
  const sx = Math.max(0, Math.min(buf.width - 1, Math.round(x)));
  const sy = Math.max(0, Math.min(buf.height - 1, Math.round(y)));
  const idx = (sy * buf.width + sx) * 4;
  const r = buf.data[idx];
  const g = buf.data[idx + 1];
  const b = buf.data[idx + 2];
  const a = buf.data[idx + 3];
  return { r, g, b, a, hex: rgbaToHex(r, g, b) };
}

/** Magic Wand tolerance-based contiguous region finder -> returns bounding box selection */
export function computeMagicWandSelection(
  buf: RasterBuffer,
  startX: number,
  startY: number,
  tolerance = 36
): RasterSelection {
  const w = buf.width;
  const h = buf.height;
  const sx = Math.max(0, Math.min(w - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(startY)));
  const seed = samplePixelRgba(buf, sx, sy);

  const visited = new Uint8Array(w * h);
  const stack: number[] = [sy * w + sx];
  visited[sy * w + sx] = 1;
  let minX = sx;
  let maxX = sx;
  let minY = sy;
  let maxY = sy;
  const maxPop = 90000;
  let popped = 0;

  while (stack.length > 0 && popped < maxPop) {
    const pos = stack.pop()!;
    popped++;
    const cx = pos % w;
    const cy = (pos - cx) / w;
    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;

    const neighbors = [
      cx > 0 ? pos - 1 : -1,
      cx + 1 < w ? pos + 1 : -1,
      cy > 0 ? pos - w : -1,
      cy + 1 < h ? pos + w : -1
    ];
    for (const np of neighbors) {
      if (np < 0 || visited[np]) continue;
      const idx = np * 4;
      const diff =
        Math.abs(buf.data[idx] - seed.r) +
        Math.abs(buf.data[idx + 1] - seed.g) +
        Math.abs(buf.data[idx + 2] - seed.b);
      if (diff <= tolerance * 3) {
        visited[np] = 1;
        stack.push(np);
      }
    }
  }

  return {
    kind: 'magic_wand',
    x: minX,
    y: minY,
    width: Math.max(4, maxX - minX + 1),
    height: Math.max(4, maxY - minY + 1),
    featherPx: 2,
    inverted: false,
    tolerance
  };
}

/* ============================================================================
 * 7. PURE-TYPESCRIPT SPEC-COMPLIANT BINARY PNG ENCODER (ZERO DEPENDENCIES)
 * ========================================================================== */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function writeU32BE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = (val >>> 24) & 0xff;
  buf[offset + 1] = (val >>> 16) & 0xff;
  buf[offset + 2] = (val >>> 8) & 0xff;
  buf[offset + 3] = val & 0xff;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  writeU32BE(chunk, 0, data.length);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(data, 8);
  const crcInput = chunk.subarray(4, 8 + data.length);
  writeU32BE(chunk, 8 + data.length, crc32(crcInput));
  return chunk;
}

/**
 * Encodes any RGBA `RasterBuffer` into a 100% spec-compliant PNG binary (`Uint8Array`)
 * using pure TypeScript zlib stored DEFLATE blocks + real Adler-32 & CRC-32 checksums!
 */
export function encodeRgbaToPng(buf: RasterBuffer): Uint8Array {
  const { width: w, height: h, data } = buf;
  const rowBytes = w * 4 + 1;
  const raw = new Uint8Array(rowBytes * h);
  for (let y = 0; y < h; y++) {
    raw[y * rowBytes] = 0; // Filter type 0 (None)
    raw.set(data.subarray(y * w * 4, (y + 1) * w * 4), y * rowBytes + 1);
  }

  // Wrap raw scanlines in valid RFC 1950 zlib stream with 65535-byte stored DEFLATE blocks
  const maxBlock = 65535;
  const blockCount = Math.max(1, Math.ceil(raw.length / maxBlock));
  const zlib = new Uint8Array(2 + raw.length + blockCount * 5 + 4);
  zlib[0] = 0x78; // CMF: deflate, 32K window
  zlib[1] = 0x01; // FLG: no dict, check bits valid (0x7801 % 31 === 0)
  let pos = 2;
  let offset = 0;
  for (let b = 0; b < blockCount; b++) {
    const len = Math.min(maxBlock, raw.length - offset);
    const isFinal = b === blockCount - 1 ? 1 : 0;
    zlib[pos++] = isFinal; // BFINAL + BTYPE=00 (stored)
    zlib[pos++] = len & 0xff;
    zlib[pos++] = (len >>> 8) & 0xff;
    const nlen = (~len) & 0xffff;
    zlib[pos++] = nlen & 0xff;
    zlib[pos++] = (nlen >>> 8) & 0xff;
    zlib.set(raw.subarray(offset, offset + len), pos);
    pos += len;
    offset += len;
  }
  writeU32BE(zlib, pos, adler32(raw));

  const ihdr = new Uint8Array(13);
  writeU32BE(ihdr, 0, w);
  writeU32BE(ihdr, 4, h);
  ihdr[8] = 8; // bit depth 8
  ihdr[9] = 6; // color type 6 = RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const cIhdr = makePngChunk('IHDR', ihdr);
  const cIdat = makePngChunk('IDAT', zlib);
  const cIend = makePngChunk('IEND', new Uint8Array(0));

  const png = new Uint8Array(sig.length + cIhdr.length + cIdat.length + cIend.length);
  let p = 0;
  png.set(sig, p);
  p += sig.length;
  png.set(cIhdr, p);
  p += cIhdr.length;
  png.set(cIdat, p);
  p += cIdat.length;
  png.set(cIend, p);
  return png;
}
