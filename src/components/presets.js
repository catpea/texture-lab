import { AppElement } from "../base.js";
import { uid, deepClone, Presets } from "../state.js";
import { escapeHTML } from "../dom.js";

export class PresetPanel extends AppElement {
  mount() {
    this.innerHTML = `<div class="row g-3 presets"></div>`;
    this.delegate("click", "[data-preset]", (event, button) => this.applyPreset(button.dataset.preset));
    this.renderPresets();
  }
  renderPresets() {
    this.$(".presets").innerHTML = Object.entries(Presets).map(([key, preset]) =>
      `<div class="col-sm-6"><button class="btn btn-outline-light w-100 text-start rounded-4 p-3 h-100" data-preset="${key}"><span class="fw-semibold d-block">${escapeHTML(preset.label)}</span><span class="small text-muted-soft">${preset.size}×${preset.size}, ${preset.layers.length} layers, ${preset.inkMode} ink</span></button></div>`
    ).join("");
  }
  applyPreset(key) {
    const preset = Presets[key];
    if (!preset) return;
    this.commit(draft => {
      draft.id             = uid("pattern");
      draft.seed           = `${key}-${Math.floor(Math.random() * 99999).toString(36)}`;
      draft.size           = preset.size;
      draft.baseColor      = preset.baseColor;
      draft.textureOpacity = preset.textureOpacity;
      draft.inkMode        = preset.inkMode;
      draft.layers         = deepClone(preset.layers).map(item => ({ ...item, id: uid("layer"), seed: Math.floor(Math.random() * 1_000_000) }));
      draft.selectedLayerId = draft.layers[0]?.id || null;
    });
  }
}
