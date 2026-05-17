import { clamp01, lerp, mod, TAU, hash01, field, sample } from "./core.js";

export function normalizeFilters(filters = {}) {
  return {
    mirror:       { enabled: false, mode: 0,                          ...(filters.mirror       || {}) },
    swirl:        { enabled: false, amount: 90,   radius: 0.5,        ...(filters.swirl        || {}) },
    ripple:       { enabled: false, amount: 6,    frequency: 4,       ...(filters.ripple       || {}) },
    crystal:      { enabled: false, cells: 16,                        ...(filters.crystal      || {}) },
    warp:         { enabled: false, amount: 16,                       ...(filters.warp         || {}) },
    kaleidoscope: { enabled: false, slices: 8,    offset: 0,          ...(filters.kaleidoscope || {}) },
    erosion:      { enabled: false, amount: 0.12, radius: 1,          ...(filters.erosion      || {}) },
    emboss:       { enabled: false, strength: 2,  angle: 135,         ...(filters.emboss       || {}) },
    edge:         { enabled: false, strength: 3,                      ...(filters.edge         || {}) },
    glitch:       { enabled: false, intensity: 0.3, bands: 8,         ...(filters.glitch       || {}) },
    rotate:       { enabled: false, degrees: 0,                       ...(filters.rotate       || {}) },
    quantize:     { enabled: false, levels: 4,                        ...(filters.quantize     || {}) }
  };
}

// ── Coordinate / spatial transforms ──────────────────────────────────────────

function filterMirror(input, size, f) {
  const out  = field(size);
  const mode = Math.round(clamp01((f.mode || 0) / 3) * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let sx = x, sy = y;
    if (mode === 0 || mode === 2) sx = x < size / 2 ? x : size - 1 - x;
    if (mode === 1 || mode === 2) sy = y < size / 2 ? y : size - 1 - y;
    if (mode === 3 && x < y)     { sx = y; sy = x; }
    out[y * size + x] = input[sy * size + sx];
  }
  return out;
}

function filterSwirl(input, size, f) {
  const out    = field(size);
  const amount = (f.amount ?? 90) * Math.PI / 180;
  const radius = clamp01(f.radius ?? 0.5) * size * 0.5;
  const cx     = (size - 1) / 2;
  const cy     = (size - 1) / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx    = x - cx;
    const dy    = y - cy;
    const r     = Math.hypot(dx, dy);
    const twist = amount * Math.max(0, 1 - r / Math.max(1, radius));
    const cos   = Math.cos(twist);
    const sin   = Math.sin(twist);
    out[y * size + x] = sample(input, size, cx + dx * cos - dy * sin, cy + dx * sin + dy * cos);
  }
  return out;
}

function filterRipple(input, size, f) {
  const out    = field(size);
  const amount = f.amount ?? 6;
  const freq   = Math.max(1, Math.round(f.frequency ?? 4));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sx = x + amount * Math.sin(y * freq * TAU / size);
    const sy = y + amount * Math.sin(x * freq * TAU / size);
    out[y * size + x] = sample(input, size, sx, sy);
  }
  return out;
}

// Each pixel snaps to its nearest Voronoi cell center — stained-glass shatter
function filterCrystal(input, size, f, seed) {
  const out   = field(size);
  const gc    = Math.max(2, Math.round(Math.sqrt(Math.max(4, f.cells ?? 16))));
  const cs    = size / gc;
  const cxArr = new Float32Array(gc * gc);
  const cyArr = new Float32Array(gc * gc);
  for (let gy = 0; gy < gc; gy++) for (let gx = 0; gx < gc; gx++) {
    const i    = gy * gc + gx;
    cxArr[i]   = (gx + 0.15 + hash01(gx, gy, seed + 7001) * 0.70) * cs;
    cyArr[i]   = (gy + 0.15 + hash01(gx, gy, seed + 7002) * 0.70) * cs;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const gxi = Math.floor(x / cs);
    const gyi = Math.floor(y / cs);
    let best = Infinity, bi = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const ngx = mod(gxi + dx, gc);
      const ngy = mod(gyi + dy, gc);
      const ni  = ngy * gc + ngx;
      for (let tx = -1; tx <= 1; tx++) for (let ty = -1; ty <= 1; ty++) {
        const d = Math.hypot(x - (cxArr[ni] + tx * size), y - (cyArr[ni] + ty * size));
        if (d < best) { best = d; bi = ni; }
      }
    }
    out[y * size + x] = sample(input, size, cxArr[bi], cyArr[bi]);
  }
  return out;
}

// Quarter-phase taps feed the displacement so the warp avoids pure self-reference
function filterWarp(input, size, f) {
  const out     = field(size);
  const amount  = f.amount ?? 16;
  const quarter = size * 0.25;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const wx = (sample(input, size, x, y + quarter) - 0.5) * amount;
    const wy = (sample(input, size, x + quarter, y) - 0.5) * amount;
    out[y * size + x] = sample(input, size, x + wx, y + wy);
  }
  return out;
}

function filterKaleidoscope(input, size, f) {
  const out    = field(size);
  const cx     = (size - 1) / 2;
  const cy     = (size - 1) / 2;
  const slices = Math.max(2, Math.round(f.slices || 8));
  const slice  = TAU / slices;
  const offset = (f.offset || 0) * Math.PI / 180;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx     = x - cx;
    const dy     = y - cy;
    const radius = Math.hypot(dx, dy);
    let angle    = mod(Math.atan2(dy, dx) + offset, TAU);
    angle        = mod(angle, slice);
    if (angle > slice / 2) angle = slice - angle;
    out[y * size + x] = sample(input, size, cx + Math.cos(angle - offset) * radius, cy + Math.sin(angle - offset) * radius);
  }
  return out;
}

// ── Pixel-level / convolution filters ────────────────────────────────────────

function filterErosion(input, size, f, seed) {
  const out    = field(size);
  const amount = clamp01(f.amount || 0);
  const radius = Math.max(1, Math.round(f.radius || 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r        = hash01(x, y, seed + 4001);
    const dx       = Math.round((hash01(x, y, seed + 4002) * 2 - 1) * radius);
    const dy       = Math.round((hash01(x, y, seed + 4003) * 2 - 1) * radius);
    const base     = input[y * size + x];
    const neighbor = input[mod(y + dy, size) * size + mod(x + dx, size)];
    const mineral  = hash01(x, y, seed + 4004) > 1 - amount * 0.18 ? hash01(y, x, seed + 4005) : 0;
    out[y * size + x] = clamp01(lerp(base, Math.min(base, neighbor), amount * (0.35 + r * 0.65)) + mineral * amount * 0.45);
  }
  return out;
}

function filterEmboss(input, size, f) {
  const out      = field(size);
  const angle    = (f.angle ?? 135) * Math.PI / 180;
  const strength = f.strength ?? 2;
  const lx       = Math.cos(angle);
  const ly       = Math.sin(angle);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v00 = input[mod(y-1,size)*size + mod(x-1,size)];
    const v01 = input[mod(y-1,size)*size + x];
    const v02 = input[mod(y-1,size)*size + mod(x+1,size)];
    const v10 = input[y*size + mod(x-1,size)];
    const v12 = input[y*size + mod(x+1,size)];
    const v20 = input[mod(y+1,size)*size + mod(x-1,size)];
    const v21 = input[mod(y+1,size)*size + x];
    const v22 = input[mod(y+1,size)*size + mod(x+1,size)];
    const gx  = (-v00 + v02 - 2*v10 + 2*v12 - v20 + v22) * 0.25;
    const gy  = (-v00 - 2*v01 - v02 + v20 + 2*v21 + v22) * 0.25;
    out[y * size + x] = clamp01((gx * lx + gy * ly) * strength + 0.5);
  }
  return out;
}

function filterEdge(input, size, f) {
  const out      = field(size);
  const strength = f.strength ?? 3;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v00 = input[mod(y-1,size)*size + mod(x-1,size)];
    const v01 = input[mod(y-1,size)*size + x];
    const v02 = input[mod(y-1,size)*size + mod(x+1,size)];
    const v10 = input[y*size + mod(x-1,size)];
    const v12 = input[y*size + mod(x+1,size)];
    const v20 = input[mod(y+1,size)*size + mod(x-1,size)];
    const v21 = input[mod(y+1,size)*size + x];
    const v22 = input[mod(y+1,size)*size + mod(x+1,size)];
    const gx  = (-v00 + v02 - 2*v10 + 2*v12 - v20 + v22) * 0.25;
    const gy  = (-v00 - 2*v01 - v02 + v20 + 2*v21 + v22) * 0.25;
    out[y * size + x] = clamp01(Math.hypot(gx, gy) * strength);
  }
  return out;
}

// Scanline horizontal band offsets — VHS/CRT glitch artifact
function filterGlitch(input, size, f, seed) {
  const out       = field(size);
  const intensity = clamp01(f.intensity ?? 0.3);
  const bands     = Math.max(2, Math.round(f.bands ?? 8));
  const bandH     = Math.max(1, Math.floor(size / bands));
  for (let y = 0; y < size; y++) {
    const band  = Math.floor(y / bandH);
    const shift = hash01(band, 0, seed + 8001) < intensity
      ? Math.round((hash01(band, 1, seed + 8002) * 2 - 1) * size * 0.25)
      : 0;
    for (let x = 0; x < size; x++) {
      out[y * size + x] = input[y * size + mod(x + shift, size)];
    }
  }
  return out;
}

function filterRotate(input, size, degrees) {
  const out     = field(size);
  const radians = degrees * Math.PI / 180;
  const cos     = Math.cos(radians);
  const sin     = Math.sin(radians);
  const cx      = (size - 1) / 2;
  const cy      = (size - 1) / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = x - cx;
    const dy = y - cy;
    out[y * size + x] = sample(input, size, cx + dx * cos + dy * sin, cy - dx * sin + dy * cos);
  }
  return out;
}

function filterQuantize(input, size, levels) {
  const out   = field(size);
  const steps = Math.max(2, Math.round(levels || 4));
  for (let i = 0; i < input.length; i++) out[i] = Math.round(input[i] * (steps - 1)) / (steps - 1);
  return out;
}

export function applyFilters(input, size, layerItem) {
  let out = input;
  const f   = normalizeFilters(layerItem.filters);
  const s   = layerItem.seed;
  if (f.mirror.enabled)                              out = filterMirror(out, size, f.mirror);
  if (f.swirl.enabled)                               out = filterSwirl(out, size, f.swirl);
  if (f.ripple.enabled)                              out = filterRipple(out, size, f.ripple);
  if (f.crystal.enabled)                             out = filterCrystal(out, size, f.crystal, s);
  if (f.warp.enabled)                                out = filterWarp(out, size, f.warp);
  if (f.kaleidoscope.enabled)                        out = filterKaleidoscope(out, size, f.kaleidoscope);
  if (f.erosion.enabled)                             out = filterErosion(out, size, f.erosion, s);
  if (f.emboss.enabled)                              out = filterEmboss(out, size, f.emboss);
  if (f.edge.enabled)                                out = filterEdge(out, size, f.edge);
  if (f.glitch.enabled)                              out = filterGlitch(out, size, f.glitch, s);
  if (f.rotate.enabled && Number(f.rotate.degrees))  out = filterRotate(out, size, f.rotate.degrees);
  if (f.quantize.enabled)                            out = filterQuantize(out, size, f.quantize.levels);
  return out;
}
