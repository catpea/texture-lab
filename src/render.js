import { clamp, clamp01, smoothstep, relativeLuminance } from "./core.js";
import { Generators } from "./generators.js";
import { applyFilters } from "./filters.js";
import { deepClone, defaultState, normalizeState, withSeed } from "./state.js";

function layerToMask(value, p) {
  const contrast  = Number(p.contrast  ?? 1);
  const threshold = Number(p.threshold ?? 0.4);
  const softness  = Math.max(0.001, Number(p.softness ?? 0.2));
  return smoothstep(threshold - softness, threshold + softness, clamp01((value - 0.5) * contrast + 0.5));
}

export function renderTexture(inputState) {
  const state = normalizeState(deepClone(inputState || defaultState()));
  const size   = Number(state.size);
  const alpha  = new Float32Array(size * size);
  const shade  = new Float32Array(size * size);

  for (const layerItem of state.layers) {
    if (!layerItem.enabled) continue;
    const generator = Generators[layerItem.type] || Generators.noise;
    const p = { ...generator.defaults, ...layerItem.params };
    let generated = generator.render(size, p, withSeed(state, layerItem));
    generated = applyFilters(generated, size, layerItem);
    const opacity = clamp01(layerItem.opacity);
    for (let i = 0; i < generated.length; i++) {
      const mask = layerToMask(generated[i], p) * opacity;
      alpha[i] = clamp01(alpha[i] + mask * (1 - alpha[i] * 0.35));
      shade[i] += generated[i] * mask;
    }
  }

  const lum  = relativeLuminance(state.baseColor);
  const mode = state.inkMode === "auto" ? (lum < 0.46 ? "light" : "dark") : state.inkMode;
  const imageData = new ImageData(size, size);
  const data = imageData.data;

  for (let i = 0; i < alpha.length; i++) {
    const a = clamp01(alpha[i] * state.textureOpacity);
    const normalizedShade = alpha[i] > 0.0001 ? clamp01(shade[i] / Math.max(alpha[i], 0.0001)) : 0;
    let gray;
    if (mode === "light")       gray = Math.round(205 + normalizedShade * 50);
    else if (mode === "mixed")  gray = Math.round(42  + normalizedShade * 178);
    else                        gray = Math.round(12  + normalizedShade * 62);
    const j = i * 4;
    data[j] = gray; data[j + 1] = gray; data[j + 2] = gray;
    data[j + 3] = Math.round(a * 255);
  }

  const canvas = document.createElement("canvas");
  canvas.width  = size;
  canvas.height = size;
  canvas.getContext("2d", { willReadFrequently: false }).putImageData(imageData, 0, 0);
  return { canvas, imageData, dataUrl: canvas.toDataURL("image/png"), size, state };
}
