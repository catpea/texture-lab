import { clamp01, lerp, mod, smoothstep, hash01, hash32, mulberry32, field, TAU } from "./core.js";

function tileNoise(size, x, y, scale, seed) {
  const cell = Math.max(1, scale | 0);
  const gx = x / cell;
  const gy = y / cell;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const tx = gx - x0;
  const ty = gy - y0;
  const cols = Math.max(1, Math.ceil(size / cell));
  const rows = Math.max(1, Math.ceil(size / cell));
  const a = hash01(mod(x0, cols), mod(y0, rows), seed);
  const b = hash01(mod(x0 + 1, cols), mod(y0, rows), seed);
  const c = hash01(mod(x0, cols), mod(y0 + 1, rows), seed);
  const d = hash01(mod(x0 + 1, cols), mod(y0 + 1, rows), seed);
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
}

function renderNoise(size, p, seed) {
  const out = field(size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fine = hash01(x, y, seed + 11);
    const soft = tileNoise(size, x, y, p.scale, seed + 19);
    out[y * size + x] = lerp(fine, soft, 0.72) * p.density;
  }
  return out;
}

function renderDither(size, p, seed) {
  const bayer = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];
  const out = field(size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = tileNoise(size, x, y, p.scale * 3, seed);
    const threshold = (bayer[(y & 7) * 8 + (x & 7)] + 0.5) / 64;
    out[y * size + x] = n * p.density > threshold * 0.72 ? 1 : 0;
  }
  return out;
}

function renderFabric(size, p, seed) {
  const out = field(size);
  const period = Math.max(2, Math.round(p.period));
  const width = Math.max(0.5, p.width);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const wx = Math.min(x % period, period - (x % period));
    const wy = Math.min(y % period, period - (y % period));
    const warp = smoothstep(width + 1.5, 0, wx);
    const weft = smoothstep(width + 1.5, 0, wy);
    const lint = hash01(x, y, seed) > 0.965 ? 0.45 : 0;
    const modulation = 0.65 + tileNoise(size, x, y, period * 2, seed + 91) * 0.35;
    out[y * size + x] = clamp01((warp * 0.68 + weft * 0.68 + warp * weft * 0.22 + lint) * p.density * modulation);
  }
  return out;
}

function renderMetal(size, p, seed) {
  const out = field(size);
  const period = Math.max(2, Math.round(p.period));
  const radians = (p.angle || 0) * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = mod(Math.round(x * cos + y * sin), size);
    const v = mod(Math.round(-x * sin + y * cos), size);
    const line = smoothstep(p.width + 1.2, 0, Math.min(v % period, period - (v % period)));
    const brush = tileNoise(size, u, v, p.length, seed + 123);
    const scratch = hash01(Math.floor(u / Math.max(1, p.length)), v, seed + 55) > 1 - p.density * 0.08 ? 0.8 : 0;
    out[y * size + x] = clamp01((line * 0.62 + brush * 0.18 + scratch) * p.density);
  }
  return out;
}

function renderStone(size, p, seed) {
  const out = field(size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n1 = tileNoise(size, x, y, p.scale, seed + 1);
    const n2 = tileNoise(size, x, y, Math.max(2, p.scale / 3), seed + 2);
    const veinSource = tileNoise(size, x + n2 * 11, y - n2 * 7, Math.max(3, p.scale / 2), seed + 3);
    const vein = smoothstep(p.width / 20, 0, Math.abs(veinSource - 0.52));
    out[y * size + x] = clamp01((n1 * 0.24 + n2 * 0.20 + vein * 0.72) * p.density);
  }
  return out;
}

function renderGrid(size, p, seed) {
  const out = field(size);
  const period = Math.max(2, Math.round(p.period));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = Math.min(x % period, period - (x % period));
    const dy = Math.min(y % period, period - (y % period));
    const line = Math.max(smoothstep(p.width + 0.75, 0, dx), smoothstep(p.width + 0.75, 0, dy));
    const broken = hash01(Math.floor(x / period), Math.floor(y / period), seed) > 0.04 ? 1 : 0.35;
    out[y * size + x] = line * p.density * broken;
  }
  return out;
}

function renderChessboard(size, p, seed) {
  const out = field(size);
  const period = Math.max(1, Math.round(p.period));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const cell = ((Math.floor(x / period) + Math.floor(y / period)) & 1) ? 1 : 0;
    out[y * size + x] = cell * p.density * (0.78 + tileNoise(size, x, y, period * 2, seed) * 0.22);
  }
  return out;
}

function renderCellular(size, p, seed) {
  let current = field(size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) current[y * size + x] = hash01(x, y, seed) < p.density ? 1 : 0;
  for (let step = 0; step < Math.max(0, Math.round(p.steps)); step++) {
    const next = field(size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let count = 0;
      for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) {
        if (xx || yy) count += current[mod(y + yy, size) * size + mod(x + xx, size)] > 0.5 ? 1 : 0;
      }
      next[y * size + x] = count >= 4 ? 1 : 0;
    }
    current = next;
  }
  return current;
}

function renderStructuredPixels(size, p, seed) {
  const out = field(size);
  const random = mulberry32(seed);
  const count = Math.round(size * size * p.density / Math.max(8, p.scale * p.scale));
  const block = Math.max(1, Math.round(p.scale));
  for (let i = 0; i < count; i++) {
    const w = Math.max(1, Math.round(block * (0.4 + random() * p.width / 2)));
    const h = Math.max(1, Math.round(block * (0.25 + random() * p.width / 3)));
    const x0 = Math.floor(random() * size);
    const y0 = Math.floor(random() * size);
    const value = 0.35 + random() * 0.65;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const index = mod(y0 + y, size) * size + mod(x0 + x, size);
      out[index] = Math.max(out[index], value);
    }
  }
  return out;
}

function renderPixelLines(size, p, seed) {
  const out = field(size);
  const period = Math.max(2, Math.round(p.period));
  const random = mulberry32(seed);
  const count = Math.round((size / period) * (size / period) * p.density * 1.7);
  const horizontalBias = Math.abs(Math.cos((p.angle || 0) * Math.PI / 180));
  for (let i = 0; i < count; i++) {
    const x0 = Math.floor(random() * size);
    const y0 = Math.floor(random() * size);
    const len = Math.max(1, Math.round(p.length * (0.2 + random() * 0.8)));
    const horizontal = random() < horizontalBias;
    const thickness = Math.max(1, Math.round(p.width));
    for (let t = 0; t < len; t++) for (let w = 0; w < thickness; w++) {
      const x = horizontal ? x0 + t : x0 + w;
      const y = horizontal ? y0 + w : y0 + t;
      const index = mod(y, size) * size + mod(x, size);
      out[index] = Math.max(out[index], 0.55 + random() * 0.45);
    }
  }
  return out;
}

function renderGradient(size, p, seed) {
  const out     = field(size);
  const sc      = Math.max(1, p.scale);
  const radians = (p.angle || 0) * Math.PI / 180;
  const cos     = Math.cos(radians);
  const sin     = Math.sin(radians);
  const n       = Math.max(1, Math.round(size / sc));
  const nx      = Math.round(n * cos);
  const ny      = Math.round(n * sin);
  const phase   = hash01(seed, 7, 17) * TAU;
  // Cross-wave: second component is perpendicular to primary
  const nx2 = -ny, ny2 = nx;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const w1 = (Math.sin((nx  * x + ny  * y) / size * TAU + phase) + 1) / 2;
    const w2 = (Math.sin((nx2 * x + ny2 * y) / size * TAU + phase * 0.71) + 1) / 2;
    out[y * size + x] = (w1 * 0.70 + w2 * 0.30) * p.density;
  }
  return out;
}

function renderSpriteDust(size, p, seed) {
  const out = field(size);
  const random = mulberry32(seed);
  const cells = Math.max(2, Math.round(p.cells));
  const cell = Math.max(1, Math.floor(size / cells));
  for (let gy = 0; gy < cells; gy++) for (let gx = 0; gx < cells; gx++) {
    if (hash01(gx, gy, seed) > p.density) continue;
    const cx = gx * cell + Math.floor(random() * cell);
    const cy = gy * cell + Math.floor(random() * cell);
    const radius = Math.max(1, Math.round(p.width));
    const glyph = hash32(gx, gy, seed) % 4;
    for (let yy = -radius; yy <= radius; yy++) for (let xx = -radius; xx <= radius; xx++) {
      const draw = glyph === 0 ? Math.abs(xx) + Math.abs(yy) <= radius : glyph === 1 ? (xx === 0 || yy === 0) : glyph === 2 ? Math.abs(xx) === Math.abs(yy) : Math.max(Math.abs(xx), Math.abs(yy)) === radius;
      if (draw) out[mod(cy + yy, size) * size + mod(cx + xx, size)] = 0.65 + random() * 0.35;
    }
  }
  return out;
}

// ── Textile ───────────────────────────────────────────────────────────────────

function renderScanlines(size, p, seed) {
  const out       = field(size);
  const period    = Math.max(2, p.period);
  const radians   = (p.angle || 0) * Math.PI / 180;
  const cos       = Math.cos(radians);
  const sin       = Math.sin(radians);
  const warpScale = Math.max(1, p.scale);
  // Integer cycle counts so projection wraps perfectly at tile boundary
  const nCycles   = Math.max(1, Math.round(size / period));
  const nx        = Math.round(nCycles * cos);
  const ny        = Math.round(nCycles * sin);
  const qp        = size / nCycles;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const proj = (nx * x + ny * y) / size * qp;
    const warp = (tileNoise(size, x, y, warpScale, seed + 7) - 0.5) * warpScale * 0.25;
    const t    = mod(proj + warp, qp);
    const line = smoothstep(p.width + 1.0, 0, Math.min(t, qp - t));
    out[y * size + x] = line * p.density;
  }
  return out;
}

function renderTwill(size, p, seed) {
  const out   = field(size);
  // Quantize so size / qp is integer — mod(x±y, qp) then tiles seamlessly
  const nFits = Math.max(1, Math.round(size / Math.max(2, p.period)));
  const qp    = size / nFits;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const diagA = mod(x - y, qp);
    const lineA = smoothstep(p.width + 0.8, 0, Math.min(diagA, qp - diagA));
    const diagB = mod(x + y + qp / 3, qp);
    const lineB = smoothstep(p.width * 0.5 + 0.5, 0, Math.min(diagB, qp - diagB)) * 0.55;
    const modulation = 0.74 + tileNoise(size, x, y, qp * 2, seed) * 0.26;
    out[y * size + x] = clamp01(Math.max(lineA, lineB) * p.density * modulation);
  }
  return out;
}

function renderHerringbone(size, p, seed) {
  const out = field(size);
  // Even nFitsX ensures the alternating (blockX+blockY)%2 parity repeats at the tile boundary
  const nFitsX = 2 * Math.max(1, Math.round(size / Math.max(4, p.period) / 2));
  const qw     = size / nFitsX;   // brick width  — divides size
  const half   = qw / 2;          // brick height — divides size (size/half = 2*nFitsX)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const blockX     = Math.floor(x / qw);
    const blockY     = Math.floor(y / half);
    const horizontal = (blockX + blockY) % 2 === 0;
    const lx = x % qw;
    const ly = y % half;
    const mortar = horizontal
      ? smoothstep(p.width + 0.8, 0, Math.min(ly, half - ly))
      : smoothstep(p.width + 0.8, 0, Math.min(lx, qw - lx));
    const modulation = 0.80 + tileNoise(size, x, y, qw * 2, seed) * 0.20;
    out[y * size + x] = clamp01(mortar * p.density * modulation);
  }
  return out;
}

// ── Game / Architecture ───────────────────────────────────────────────────────

function renderHexTile(size, p, seed) {
  const out   = field(size);
  const s     = Math.max(4, Math.round(p.period));

  // Quantize column/row counts so the hex lattice tiles exactly on the square.
  // H = s*sqrt(3) is irrational; choosing integer nCols/nRows and deriving W/H
  // from them makes every center periodic with period `size`.
  const nCols = Math.max(1, Math.round(size / (s * 2)));
  const nRows = Math.max(1, Math.round(size / (s * 1.7320508)));
  const W     = size / nCols;
  const H     = size / nRows;

  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    const rowEst = Math.floor(py / H);
    const xoff   = (rowEst & 1) ? W * 0.5 : 0;
    const colEst = Math.floor((px - xoff + W * 0.5) / W);
    let d1 = Infinity, d2 = Infinity;
    for (let dr = -2; dr <= 2; dr++) {
      const r  = rowEst + dr;
      const ro = (r & 1) ? W * 0.5 : 0;
      for (let dc = -2; dc <= 2; dc++) {
        // mod() wraps centers into [0,size) so the toroidal copies are correct
        const cx = mod((colEst + dc) * W + ro, size);
        const cy = mod(r * H + H * 0.5, size);
        for (let tx = -1; tx <= 1; tx++) for (let ty = -1; ty <= 1; ty++) {
          const d = Math.hypot(px - (cx + tx * size), py - (cy + ty * size));
          if (d < d1)      { d2 = d1; d1 = d; }
          else if (d < d2) { d2 = d; }
        }
      }
    }
    const edge = smoothstep(p.width + 1.5, 0, d2 - d1);
    out[py * size + px] = edge * p.density;
  }
  return out;
}

// ── Movie / VFX ───────────────────────────────────────────────────────────────

function renderFilmGrain(size, p, seed) {
  const out   = field(size);
  const cScale = Math.max(1, p.scale);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fine    = hash01(x, y, seed + 1);
    const cluster = tileNoise(size, x, y, cScale,     seed + 2);
    const coarse  = tileNoise(size, x, y, cScale * 3, seed + 3);
    // Silver halide: fine crystal modulated by regional clumping
    const grain = fine * (0.52 + cluster * 0.32 + coarse * 0.16);
    out[y * size + x] = grain * p.density;
  }
  return out;
}

function renderWoodGrain(size, p, seed) {
  const out     = field(size);
  const sc      = Math.max(1, p.scale);
  const rings   = Math.max(2, Math.round(size / Math.max(2, p.period)));
  const warpAmt = sc * 0.38;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // Warp coordinates using tileable noise (warp is seamless → warped lookup is seamless)
    const wx     = (tileNoise(size, x, y, sc,       seed + 1) - 0.5) * warpAmt;
    const wy     = (tileNoise(size, x, y, sc * 0.7, seed + 2) - 0.5) * warpAmt;
    // Height field drives contour rings — entirely tileable
    const height = tileNoise(size, x + wx, y + wy, sc * 2, seed + 4);
    const ring   = mod(height * rings, 1.0);
    const grain  = smoothstep(p.width / rings + 0.08, 0, Math.min(ring, 1 - ring));
    const fine   = tileNoise(size, x, y, 3, seed + 3) * 0.10;
    out[y * size + x] = clamp01((grain + fine) * p.density);
  }
  return out;
}

function renderConcrete(size, p, seed) {
  const out  = field(size);
  const sc   = Math.max(1, p.scale);
  const poreSize = Math.max(2, Math.round(sc * 0.35));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const coarse  = tileNoise(size, x, y, sc,       seed + 1);
    const medium  = tileNoise(size, x, y, sc * 0.5, seed + 2);
    const fine    = tileNoise(size, x, y, sc * 0.2, seed + 3);
    // Aggregate voids at coarse scale
    const pore    = hash01(Math.floor(x / poreSize), Math.floor(y / poreSize), seed + 4) > 0.91 ? 0.28 : 1.0;
    const surface = coarse * 0.44 + medium * 0.34 + fine * 0.22;
    out[y * size + x] = clamp01(surface * pore * p.density);
  }
  return out;
}

// ── Demo-scene / Game FX ─────────────────────────────────────────────────────

function renderPlasma(size, p, seed) {
  const out = field(size);
  const sc  = Math.max(1, p.scale);
  // Integer cycle counts guarantee seamlessness: sin(n * x/size * TAU) = sin(n * (x+size)/size * TAU)
  const n1  = Math.max(1, Math.round(size / sc));
  const n2  = Math.max(1, Math.round(size / (sc * 1.31)));
  const a1  = hash01(seed, 1) * TAU;
  const a2  = hash01(seed, 2) * TAU;
  const a3  = hash01(seed, 3) * TAU;
  const a4  = hash01(seed, 4) * TAU;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v1 = Math.sin(n1 *  x             / size * TAU + a1);
    const v2 = Math.sin(n1 *  y             / size * TAU + a2);
    const v3 = Math.sin(n2 * (x + y)        / size * TAU + a3);
    const v4 = Math.sin(n2 * (x - y + size) / size * TAU + a4);
    const plasma = ((v1 + v2 + v3 + v4) * 0.25 + 1) * 0.5;
    out[y * size + x] = plasma * p.density;
  }
  return out;
}

// ── New seamless generators ───────────────────────────────────────────────────

function renderCrosshatch(size, p, seed) {
  const out   = field(size);
  const nFits = Math.max(1, Math.round(size / Math.max(2, p.period)));
  const qp    = size / nFits;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d1    = mod(x + y, qp);
    const d2    = mod(x - y, qp);
    const line1 = smoothstep(p.width + 0.8, 0, Math.min(d1, qp - d1));
    const line2 = smoothstep(p.width + 0.8, 0, Math.min(d2, qp - d2));
    const modulation = 0.75 + tileNoise(size, x, y, qp * 3, seed) * 0.25;
    out[y * size + x] = clamp01(Math.max(line1, line2) * p.density * modulation);
  }
  return out;
}

function renderBrickwork(size, p, seed) {
  const out   = field(size);
  // Even nRows ensures the staggered-row pattern repeats exactly at the tile boundary
  const nRows = 2 * Math.max(1, Math.round(size / Math.max(4, p.period) / 2));
  const qh    = size / nRows;   // row height  — divides size exactly
  const qw    = qh * 2;         // brick width — size/qw = nRows/2 ∈ ℤ, also divides size
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const row  = Math.floor(y / qh);
    const xoff = (row & 1) ? qw * 0.5 : 0;
    const lx   = mod(x + xoff, qw);
    const ly   = y % qh;
    const mH   = smoothstep(p.width + 0.8, 0, Math.min(ly, qh - ly));
    const mV   = smoothstep(p.width + 0.8, 0, Math.min(lx, qw - lx));
    const modulation = 0.78 + tileNoise(size, x, y, qw, seed) * 0.22;
    out[y * size + x] = clamp01(Math.max(mH, mV) * p.density * modulation);
  }
  return out;
}

export const PARAMS = {
  density:   { label: "Density",       min: 0.02, max: 1,   step: 0.01 },
  scale:     { label: "Scale",          min: 1,    max: 64,  step: 1    },
  contrast:  { label: "Contrast",       min: 0.1,  max: 4,   step: 0.05 },
  threshold: { label: "Threshold",      min: 0,    max: 1,   step: 0.01 },
  softness:  { label: "Softness",       min: 0.01, max: 1,   step: 0.01 },
  period:    { label: "Period",         min: 2,    max: 64,  step: 1    },
  width:     { label: "Stroke width",   min: 0.5,  max: 16,  step: 0.5  },
  angle:     { label: "Angle",          min: 0,    max: 180, step: 1    },
  length:    { label: "Line length",    min: 2,    max: 80,  step: 1    },
  steps:     { label: "CA steps",       min: 0,    max: 8,   step: 1    },
  cells:     { label: "Sprite cells",   min: 2,    max: 48,  step: 1    }
};

export const Generators = {
  noise:            { label: "Velvet noise",       icon: "bi-snow2",               defaults: { density: 0.38, scale: 8,  contrast: 1.15, threshold: 0.42, softness: 0.30 },                                   params: ["density","scale","contrast","threshold","softness"],                         render: renderNoise },
  dither:           { label: "Dither veil",         icon: "bi-grid-3x3",            defaults: { density: 0.44, scale: 4,  contrast: 1,    threshold: 0.48, softness: 0.18 },                                   params: ["density","scale","contrast","threshold","softness"],                         render: renderDither },
  fabric:           { label: "Fine fabric",         icon: "bi-border-style",        defaults: { density: 0.55, period: 8, width: 1.2, contrast: 1.35, threshold: 0.34, softness: 0.24 },                       params: ["density","period","width","contrast","threshold","softness"],                render: renderFabric },
  metal:            { label: "Brushed metal",       icon: "bi-record2",             defaults: { density: 0.38, period: 6, width: 1, angle: 0, length: 36, contrast: 1.6, threshold: 0.42, softness: 0.18 },    params: ["density","period","width","angle","length","contrast","threshold","softness"], render: renderMetal },
  stone:            { label: "Quiet stone",         icon: "bi-gem",                 defaults: { density: 0.42, scale: 18, width: 1.1, contrast: 1.75, threshold: 0.52, softness: 0.21 },                        params: ["density","scale","width","contrast","threshold","softness"],                 render: renderStone },
  grid:             { label: "Hairline grid",       icon: "bi-grid",                defaults: { density: 0.46, period: 12, width: 1, contrast: 1.2, threshold: 0.2, softness: 0.16 },                          params: ["density","period","width","contrast","threshold","softness"],                render: renderGrid },
  chessboard:       { label: "Micro chessboard",   icon: "bi-columns-gap",          defaults: { density: 0.45, period: 8, contrast: 1, threshold: 0.3, softness: 0.18 },                                       params: ["density","period","contrast","threshold","softness"],                        render: renderChessboard },
  cellular:         { label: "Cellular lace",       icon: "bi-diagram-3",           defaults: { density: 0.43, scale: 1, steps: 4, contrast: 1.3, threshold: 0.42, softness: 0.22 },                           params: ["density","scale","steps","contrast","threshold","softness"],                 render: renderCellular },
  structuredPixels: { label: "Structured pixels",  icon: "bi-bounding-box-circles", defaults: { density: 0.35, scale: 8, width: 4, contrast: 1.25, threshold: 0.38, softness: 0.20 },                          params: ["density","scale","width","contrast","threshold","softness"],                 render: renderStructuredPixels },
  pixelLines:       { label: "Pixel linework",      icon: "bi-distribute-vertical", defaults: { density: 0.36, period: 8, width: 1, length: 18, angle: 0, contrast: 1.3, threshold: 0.34, softness: 0.20 },    params: ["density","period","width","length","angle","contrast","threshold","softness"], render: renderPixelLines },
  gradient:         { label: "Subtle gradient",     icon: "bi-circle-half",         defaults: { density: 0.55, scale: 32, angle: 35, contrast: 0.8, threshold: 0.44, softness: 0.42 },                          params: ["density","scale","angle","contrast","threshold","softness"],                 render: renderGradient },
  sprite:           { label: "Tiny sprite dust",    icon: "bi-stars",               defaults: { density: 0.26, cells: 12, width: 1.5, contrast: 1.2, threshold: 0.24, softness: 0.22 },                         params: ["density","cells","width","contrast","threshold","softness"],                 render: renderSpriteDust },
  // Textile
  scanlines:        { label: "Scanlines",            icon: "bi-list-ul",             defaults: { density: 0.42, period: 6,  width: 1,   angle: 0,  scale: 16, contrast: 1.4,  threshold: 0.38, softness: 0.18 }, params: ["density","period","width","angle","scale","contrast","threshold","softness"],  render: renderScanlines },
  twill:            { label: "Twill weave",          icon: "bi-chevron-bar-right",   defaults: { density: 0.52, period: 8,  width: 1,              contrast: 1.2,  threshold: 0.36, softness: 0.20 },             params: ["density","period","width","contrast","threshold","softness"],                    render: renderTwill },
  herringbone:      { label: "Herringbone",          icon: "bi-chevron-double-right", defaults: { density: 0.48, period: 12, width: 1.2,            contrast: 1.3,  threshold: 0.32, softness: 0.18 },            params: ["density","period","width","contrast","threshold","softness"],                    render: renderHerringbone },
  // Game / Architecture
  hexTile:          { label: "Hex tile",             icon: "bi-hexagon",             defaults: { density: 0.46, period: 14, width: 1.5,            contrast: 1.3,  threshold: 0.30, softness: 0.18 },             params: ["density","period","width","contrast","threshold","softness"],                    render: renderHexTile },
  // Movie / VFX
  filmGrain:        { label: "Film grain",           icon: "bi-camera-reels",        defaults: { density: 0.55, scale: 4,                          contrast: 1.8,  threshold: 0.52, softness: 0.12 },             params: ["density","scale","contrast","threshold","softness"],                             render: renderFilmGrain },
  woodGrain:        { label: "Wood grain",           icon: "bi-water",               defaults: { density: 0.44, period: 8,  scale: 12, width: 1.2, contrast: 1.5,  threshold: 0.42, softness: 0.22 },             params: ["density","period","scale","width","contrast","threshold","softness"],             render: renderWoodGrain },
  concrete:         { label: "Concrete",             icon: "bi-square-half",         defaults: { density: 0.44, scale: 16,                         contrast: 1.5,  threshold: 0.48, softness: 0.20 },             params: ["density","scale","contrast","threshold","softness"],                             render: renderConcrete },
  // Demo-scene / Game FX
  plasma:           { label: "Plasma",               icon: "bi-water",               defaults: { density: 0.50, scale: 20,  angle: 0,              contrast: 1.0,  threshold: 0.44, softness: 0.32 },             params: ["density","scale","angle","contrast","threshold","softness"],                     render: renderPlasma },
  // Geometric
  crosshatch:       { label: "Crosshatch",            icon: "bi-hash",                defaults: { density: 0.44, period: 14, width: 1,              contrast: 1.2,  threshold: 0.30, softness: 0.18 },             params: ["density","period","width","contrast","threshold","softness"],                    render: renderCrosshatch },
  brickwork:        { label: "Brickwork",             icon: "bi-border-outer",        defaults: { density: 0.48, period: 16, width: 1.2,            contrast: 1.35, threshold: 0.34, softness: 0.20 },             params: ["density","period","width","contrast","threshold","softness"],                    render: renderBrickwork }
};
