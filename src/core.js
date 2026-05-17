export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const clamp01 = value => clamp(value, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;
export const mod = (n, m) => ((n % m) + m) % m;

export const smoothstep = (edge0, edge1, x) => {
  const t = clamp01((x - edge0) / Math.max(0.00001, edge1 - edge0));
  return t * t * (3 - 2 * t);
};

export function hash32(x, y = 0, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
export const hash01 = (x, y = 0, seed = 0) => hash32(x, y, seed) / 4294967295;

export function fnv1a(text) {
  let h = 2166136261;
  for (const ch of String(text)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const field = (size, fill = 0) => {
  const out = new Float32Array(size * size);
  if (fill) out.fill(fill);
  return out;
};

export function sample(fieldData, size, x, y) {
  return fieldData[mod(Math.round(y), size) * size + mod(Math.round(x), size)] || 0;
}

export function parseHexColor(hex) {
  const raw = String(hex || "#444545").replace("#", "").trim();
  const safe = /^[0-9a-f]{3}$/i.test(raw)
    ? raw.split("").map(ch => ch + ch).join("")
    : /^[0-9a-f]{6}$/i.test(raw)
      ? raw
      : "444545";
  const n = Number.parseInt(safe, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, hex: `#${safe.toLowerCase()}` };
}

export const relativeLuminance = hex => {
  const { r, g, b } = parseHexColor(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

export class Signal {
  constructor(value) {
    this.value = value;
    this.subscribers = new Set();
  }
  set(next) {
    const previous = this.value;
    this.value = next;
    for (const subscriber of [...this.subscribers]) subscriber(next, previous);
  }
  subscribe(fn, options = {}) {
    this.subscribers.add(fn);
    if (options.immediate !== false) fn(this.value, undefined);
    return () => this.subscribers.delete(fn);
  }
}

export class Concern {
  constructor() {
    this.cleanups = [];
    this.signals = new Map();
  }
  signal(name, value) {
    if (!this.signals.has(name)) this.signals.set(name, new Signal(value));
    else if (arguments.length > 1) this.signals.get(name).set(value);
    return this.signals.get(name);
  }
  subscribe(signal, fn, options) {
    const resolved = signal instanceof Signal ? signal : this.signal(signal);
    const cleanup = resolved.subscribe(fn, options);
    this.cleanups.push(cleanup);
    return cleanup;
  }
  on(target, type, handler, options) {
    if (!target) return;
    target.addEventListener(type, handler, options);
    this.cleanups.push(() => target.removeEventListener(type, handler, options));
  }
  delegate(root, type, selector, handler, options) {
    this.on(root, type, event => {
      const match = event.target.closest?.(selector);
      if (match && root.contains(match)) handler(event, match);
    }, options);
  }
  dispose() {
    for (const cleanup of this.cleanups.splice(0).reverse()) cleanup?.();
  }
}
