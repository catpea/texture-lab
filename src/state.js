import { clamp, clamp01, fnv1a, parseHexColor } from "./core.js";
import { Generators, PARAMS } from "./generators.js";
import { normalizeFilters } from "./filters.js";

export const uid = (prefix = "id") => `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
export const deepClone = value => (typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value)));

export function layer(type = "noise", overrides = {}) {
  const generator = Generators[type] || Generators.noise;
  return {
    id:      uid("layer"),
    name:    generator.label,
    type,
    enabled: true,
    seed:    Math.floor(Math.random() * 1_000_000),
    opacity: overrides.opacity ?? 0.18,
    params:  { ...generator.defaults, ...(overrides.params  || {}) },
    filters: normalizeFilters(overrides.filters || {})
  };
}

export function defaultState() {
  const layers = [
    layer("fabric",     { opacity: 0.18 }),
    layer("noise",      { opacity: 0.10, filters: { erosion: { enabled: true, amount: 0.10 } } }),
    layer("pixelLines", { opacity: 0.11 })
  ];
  return {
    id:              uid("pattern"),
    seed:            "silver-meadow",
    size:            128,
    baseColor:       "#444545",
    textureOpacity:  0.62,
    inkMode:         "auto",
    backgroundScale: 1,
    selectedLayerId: layers[0].id,
    layers
  };
}

export function normalizeState(maybeState) {
  const state = maybeState && typeof maybeState === "object" ? maybeState : defaultState();
  state.size            = [4, 8, 16, 32, 64, 128, 256].includes(Number(state.size)) ? Number(state.size) : 128;
  state.textureOpacity  = clamp(Number(state.textureOpacity ?? 0.6), 0.05, 1);
  state.backgroundScale = Number(state.backgroundScale || 1);
  state.baseColor       = parseHexColor(state.baseColor).hex;
  state.inkMode         = ["auto", "dark", "light", "mixed"].includes(state.inkMode) ? state.inkMode : "auto";
  state.seed            = String(state.seed || "silver-meadow");
  state.layers          = Array.isArray(state.layers) ? state.layers : [];
  for (const item of state.layers) {
    const generator = Generators[item.type] || Generators.noise;
    item.type    = Generators[item.type] ? item.type : "noise";
    item.id      = item.id   || uid("layer");
    item.name    = item.name || generator.label;
    item.enabled = item.enabled !== false;
    item.params  = { ...generator.defaults, ...(item.params || {}) };
    item.filters = normalizeFilters(item.filters);
    item.opacity = clamp(Number(item.opacity ?? 0.18), 0, 1);
    item.seed    = Number.isFinite(Number(item.seed)) ? Number(item.seed) : fnv1a(state.seed + item.id);
  }
  if (!state.layers.length) state.layers.push(layer("noise"));
  if (!state.layers.find(item => item.id === state.selectedLayerId)) state.selectedLayerId = state.layers[0]?.id || null;
  return state;
}

export const Presets = {
  fabric:       { label: "Moonlit fabric",       baseColor: "#444545", size: 128, textureOpacity: 0.62, inkMode: "auto",   layers: [layer("fabric",           { opacity: 0.22, params: { period: 8,  width: 1.1, density: 0.62 } }),                                layer("noise",  { opacity: 0.10, params: { scale: 4,  density: 0.34 },              filters: { erosion: { enabled: true, amount: 0.18 } } }), layer("pixelLines", { opacity: 0.12, params: { period: 14, length: 28, density: 0.27 } })] },
  metal:        { label: "Soft brushed metal",   baseColor: "#303638", size: 128, textureOpacity: 0.58, inkMode: "light",  layers: [layer("metal",            { opacity: 0.24, params: { period: 5,  width: 0.8, length: 42, angle: 0 } }),                          layer("noise",  { opacity: 0.08, params: { scale: 16, threshold: 0.50 },           filters: { rotate: { enabled: true, degrees: 90 } } })] },
  stone:        { label: "Precious stone",        baseColor: "#51504b", size: 256, textureOpacity: 0.52, inkMode: "dark",   layers: [layer("stone",            { opacity: 0.20, params: { scale: 24, width: 0.9, contrast: 1.8 } }),                                  layer("cellular", { opacity: 0.12, params: { density: 0.41, steps: 5 },          filters: { erosion: { enabled: true, amount: 0.12 } } })] },
  grid:         { label: "Museum grid",           baseColor: "#3f4448", size: 64,  textureOpacity: 0.46, inkMode: "auto",   layers: [layer("grid",             { opacity: 0.20, params: { period: 16, width: 1 } }),                                                  layer("dither", { opacity: 0.10, params: { density: 0.33, scale: 4 } })] },
  kaleidoscope: { label: "Kaleidoscope lace",    baseColor: "#393b3a", size: 128, textureOpacity: 0.54, inkMode: "light",  layers: [layer("structuredPixels", { opacity: 0.18, params: { scale: 10, width: 3 },             filters: { kaleidoscope: { enabled: true, slices: 10, offset: 0 } } }), layer("sprite", { opacity: 0.12, params: { cells: 18, width: 1.2 },           filters: { erosion: { enabled: true, amount: 0.09 } } })] }
};

export const withSeed      = (state, layerItem) => fnv1a(`${state.seed}:${layerItem.seed}:${layerItem.id}:${layerItem.type}`);
export const selectedLayer = state => normalizeState(state).layers.find(item => item.id === state.selectedLayerId) || state.layers[0] || null;
export const generatorOptions = selected => Object.entries(Generators).map(([key, g]) => `<option value="${key}" ${key === selected ? "selected" : ""}>${g.label}</option>`).join("");

// ── Recipe-based stack generation ─────────────────────────────────────────────

const RECIPES = [
  // ── Textile ────────────────────────────────────────────────────────────────
  { name: "woven-linen",      label: "Woven Linen",
    colors: ["#484440","#403e3a","#3c3a36"], inkMode: "light",  sizes: [128],     opacity: [0.58,0.72],
    layers: [ {type:"twill",       op:[0.18,0.26]},
              {type:"filmGrain",   op:[0.08,0.14]},
              {type:"noise",       op:[0.06,0.10], filters:{erosion:{enabled:true,amount:0.12}}} ] },
  { name: "raw-denim",        label: "Raw Denim",
    colors: ["#2e3a4f","#263040","#222c3c"], inkMode: "light",  sizes: [128],     opacity: [0.62,0.78],
    layers: [ {type:"twill",       op:[0.22,0.30]},
              {type:"scanlines",   op:[0.08,0.14], params:{angle:85,period:4}},
              {type:"filmGrain",   op:[0.06,0.10]} ] },
  { name: "herringbone-wool", label: "Herringbone Wool",
    colors: ["#3a3830","#42403a","#36342e"], inkMode: "auto",   sizes: [128],     opacity: [0.52,0.68],
    layers: [ {type:"herringbone", op:[0.20,0.28]},
              {type:"fabric",      op:[0.10,0.16]},
              {type:"filmGrain",   op:[0.06,0.10]} ] },
  { name: "fine-silk",        label: "Fine Silk",
    colors: ["#404040","#383838","#484848"], inkMode: "light",  sizes: [128],     opacity: [0.48,0.62],
    layers: [ {type:"fabric",      op:[0.16,0.22]},
              {type:"gradient",    op:[0.10,0.16]},
              {type:"filmGrain",   op:[0.05,0.09]} ] },
  // ── Metal / Game industry ──────────────────────────────────────────────────
  { name: "brushed-steel",    label: "Brushed Steel",
    colors: ["#3a3d40","#2e3135","#424548"], inkMode: "light",  sizes: [128],     opacity: [0.52,0.68],
    layers: [ {type:"metal",       op:[0.20,0.28]},
              {type:"scanlines",   op:[0.08,0.14]},
              {type:"filmGrain",   op:[0.05,0.09]} ] },
  { name: "anodized",         label: "Anodized Panel",
    colors: ["#2a3040","#1e2535","#30384a"], inkMode: "light",  sizes: [64,128],  opacity: [0.48,0.62],
    layers: [ {type:"scanlines",   op:[0.16,0.24]},
              {type:"plasma",      op:[0.10,0.16]},
              {type:"filmGrain",   op:[0.04,0.08]} ] },
  { name: "hex-plate",        label: "Hex Armor Plate",
    colors: ["#2e3238","#262b30","#343840"], inkMode: "light",  sizes: [128,256], opacity: [0.52,0.68],
    layers: [ {type:"hexTile",     op:[0.18,0.26]},
              {type:"metal",       op:[0.10,0.16]},
              {type:"filmGrain",   op:[0.04,0.08]} ] },
  { name: "diamond-plate",    label: "Diamond Plate",
    colors: ["#383b3e","#2e3135","#404348"], inkMode: "light",  sizes: [64,128],  opacity: [0.50,0.66],
    layers: [ {type:"grid",        op:[0.18,0.26], params:{period:10}},
              {type:"metal",       op:[0.12,0.18]},
              {type:"noise",       op:[0.06,0.10]} ] },
  // ── Stone / Movie architecture ─────────────────────────────────────────────
  { name: "raw-concrete",     label: "Raw Concrete",
    colors: ["#484644","#3e3c3a","#424040"], inkMode: "dark",   sizes: [256],     opacity: [0.42,0.58],
    layers: [ {type:"concrete",    op:[0.18,0.26]},
              {type:"cellular",    op:[0.10,0.16]},
              {type:"filmGrain",   op:[0.06,0.10]} ] },
  { name: "granite",          label: "Polished Granite",
    colors: ["#4a4845","#3f3e3b","#464442"], inkMode: "auto",   sizes: [256],     opacity: [0.48,0.62],
    layers: [ {type:"stone",       op:[0.18,0.24]},
              {type:"concrete",    op:[0.08,0.14]},
              {type:"noise",       op:[0.05,0.09]} ] },
  { name: "marble",           label: "Carved Marble",
    colors: ["#484848","#404040","#505050"], inkMode: "auto",   sizes: [256],     opacity: [0.50,0.65],
    layers: [ {type:"stone",       op:[0.16,0.24]},
              {type:"woodGrain",   op:[0.10,0.16]},
              {type:"filmGrain",   op:[0.05,0.09]} ] },
  // ── Wood / Game props ──────────────────────────────────────────────────────
  { name: "oak",              label: "Oak Grain",
    colors: ["#4a3e30","#3e3428","#443c30"], inkMode: "auto",   sizes: [128],     opacity: [0.55,0.70],
    layers: [ {type:"woodGrain",   op:[0.22,0.30]},
              {type:"noise",       op:[0.08,0.12]},
              {type:"filmGrain",   op:[0.05,0.08]} ] },
  { name: "dark-walnut",      label: "Dark Walnut",
    colors: ["#2e2820","#28221c","#322c24"], inkMode: "light",  sizes: [128],     opacity: [0.58,0.74],
    layers: [ {type:"woodGrain",   op:[0.24,0.32]},
              {type:"cellular",    op:[0.08,0.14], filters:{erosion:{enabled:true,amount:0.10}}},
              {type:"filmGrain",   op:[0.05,0.08]} ] },
  // ── Sci-fi / Game FX ──────────────────────────────────────────────────────
  { name: "dragon-scale",     label: "Dragon Scale",
    colors: ["#3a2e28","#2e2420","#40342c"], inkMode: "auto",   sizes: [128],     opacity: [0.55,0.72],
    layers: [ {type:"hexTile",     op:[0.18,0.26]},
              {type:"cellular",    op:[0.12,0.18], filters:{erosion:{enabled:true,amount:0.14}}},
              {type:"noise",       op:[0.05,0.09]} ] },
  { name: "plasma-grid",      label: "Plasma Grid",
    colors: ["#1e2535","#1a2030","#1c2238"], inkMode: "mixed",  sizes: [128],     opacity: [0.58,0.78],
    layers: [ {type:"plasma",      op:[0.18,0.26]},
              {type:"hexTile",     op:[0.10,0.16]},
              {type:"sprite",      op:[0.08,0.14]} ] },
  { name: "retro-crt",        label: "Retro CRT",
    colors: ["#282c30","#1e2226","#2c3034"], inkMode: "light",  sizes: [64,128],  opacity: [0.52,0.68],
    layers: [ {type:"scanlines",   op:[0.20,0.28]},
              {type:"dither",      op:[0.10,0.16]},
              {type:"filmGrain",   op:[0.06,0.10]} ] },
  // ── Film / Cinema ──────────────────────────────────────────────────────────
  { name: "silver-halide",    label: "Silver Halide Film",
    colors: ["#444545","#3c3d3d","#484849"], inkMode: "auto",   sizes: [128],     opacity: [0.52,0.68],
    layers: [ {type:"filmGrain",   op:[0.20,0.28]},
              {type:"concrete",    op:[0.08,0.14]},
              {type:"noise",       op:[0.06,0.10], filters:{erosion:{enabled:true,amount:0.08}}} ] },
  // ── Geometric ──────────────────────────────────────────────────────────────
  { name: "crosshatch-linen", label: "Crosshatch Linen",
    colors: ["#3e3c38","#484440","#383632"], inkMode: "light",  sizes: [128],     opacity: [0.50,0.66],
    layers: [ {type:"crosshatch",  op:[0.18,0.26]},
              {type:"filmGrain",   op:[0.06,0.10]},
              {type:"noise",       op:[0.04,0.08], filters:{erosion:{enabled:true,amount:0.10}}} ] },
  { name: "aged-brick",       label: "Aged Brick Wall",
    colors: ["#3e3432","#483c38","#382e2c"], inkMode: "auto",   sizes: [128,256], opacity: [0.52,0.70],
    layers: [ {type:"brickwork",   op:[0.20,0.28]},
              {type:"concrete",    op:[0.08,0.14]},
              {type:"filmGrain",   op:[0.05,0.09]} ] },
  { name: "technical-grid",   label: "Technical Blueprint",
    colors: ["#242c38","#1c2430","#2a3440"], inkMode: "mixed",  sizes: [64,128],  opacity: [0.48,0.64],
    layers: [ {type:"crosshatch",  op:[0.14,0.22], params:{period:32}},
              {type:"grid",        op:[0.12,0.18], params:{period:8}},
              {type:"dither",      op:[0.04,0.08]} ] },
];

export function generateComplexStack() {
  const rng     = () => Math.random();
  const between = (a, b) => a + (b - a) * rng();
  const pick    = arr => arr[Math.floor(rng() * arr.length)];

  const recipe = pick(RECIPES);

  const layers = recipe.layers.map(def => {
    const gen    = Generators[def.type];
    const params = {};
    for (const key of gen.params) {
      const base   = (def.params?.[key] ?? gen.defaults[key]);
      const meta   = PARAMS[key];
      const jitter = base * (1 + (rng() * 2 - 1) * 0.24);
      params[key]  = clamp(jitter, meta.min, meta.max);
    }
    return layer(def.type, { opacity: between(def.op[0], def.op[1]), params, filters: def.filters || {} });
  });

  return {
    id:              uid("pattern"),
    seed:            `${recipe.name}-${Math.random().toString(36).slice(2, 7)}`,
    size:            pick(recipe.sizes),
    baseColor:       pick(recipe.colors),
    textureOpacity:  between(recipe.opacity[0], recipe.opacity[1]),
    inkMode:         recipe.inkMode,
    backgroundScale: 1,
    selectedLayerId: layers[0]?.id || null,
    layers
  };
}
