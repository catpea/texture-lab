import { AppElement } from "../base.js";
import { uid, deepClone, layer, selectedLayer, normalizeState, defaultState, generateComplexStack } from "../state.js";
import { clamp, clamp01, parseHexColor } from "../core.js";

export class GlobalControls extends AppElement {
  mount() {
    this.innerHTML = `
      <div class="row g-3 align-items-end">
        <div class="col-md-2"><label class="form-label small-caps">Tile size</label><select class="form-select" data-field="size"><option value="4">4 × 4</option><option value="8">8 × 8</option><option value="16">16 × 16</option><option value="32">32 × 32</option><option value="64">64 × 64</option><option value="128">128 × 128</option><option value="256">256 × 256</option></select></div>
        <div class="col-md-2"><label class="form-label small-caps">CSS color</label><input class="form-control form-control-color w-100" type="color" data-field="baseColor"></div>
        <div class="col-md-2"><label class="form-label small-caps">Ink</label><select class="form-select" data-field="inkMode"><option value="auto">Auto</option><option value="dark">Dark grayscale</option><option value="light">Light grayscale</option><option value="mixed">Mixed grayscale</option></select></div>
        <div class="col-md-2"><label class="form-label small-caps">Opacity <span class="opacity-value"></span></label><input class="form-range" type="range" min="0.05" max="1" step="0.01" data-field="textureOpacity"></div>
        <div class="col-md-2"><label class="form-label small-caps">Seed</label><input class="form-control" data-field="seed" spellcheck="false"></div>
        <div class="col-md-2 d-grid gap-2">
          <div class="btn-group"><button class="btn btn-outline-light btn-sm" data-action="undo" title="Undo"><i class="bi bi-arrow-counterclockwise"></i></button><button class="btn btn-outline-light btn-sm" data-action="redo" title="Redo"><i class="bi bi-arrow-clockwise"></i></button></div>
          <button class="btn btn-light btn-sm" data-action="generate"><i class="bi bi-shuffle me-1"></i>Generate</button>
        </div>
        <div class="col-12 d-flex flex-wrap gap-2">
          <button class="btn btn-outline-light btn-sm" data-action="add-pass"><i class="bi bi-plus-square-dotted me-1"></i>Add generated pass</button>
          <button class="btn btn-outline-light btn-sm" data-action="randomize-layers"><i class="bi bi-dice-5 me-1"></i>Randomize layer seeds</button>
          <button class="btn btn-outline-light btn-sm" data-action="delicate"><i class="bi bi-feather me-1"></i>Make more delicate</button>
        </div>
      </div>`;
    this.delegate("input",  "[data-field]",  (event, input)  => this.updateField(input));
    this.delegate("change", "[data-field]",  (event, input)  => this.updateField(input));
    this.delegate("click",  "[data-action]", (event, button) => this.runAction(button.dataset.action));
    this.watchState(state => {
      this.$('[data-field="size"]').value          = String(state.size);
      this.$('[data-field="baseColor"]').value     = parseHexColor(state.baseColor).hex;
      this.$('[data-field="inkMode"]').value       = state.inkMode;
      this.$('[data-field="textureOpacity"]').value = state.textureOpacity;
      this.$('[data-field="seed"]').value          = state.seed;
      this.$(".opacity-value").textContent         = `${Math.round(state.textureOpacity * 100)}%`;
    });
  }
  updateField(input) {
    const fieldName = input.dataset.field;
    const value = input.type === "range" || (input.tagName === "SELECT" && fieldName === "size") ? Number(input.value) : input.value;
    this.commit(draft => { draft[fieldName] = value; });
  }
  runAction(action) {
    if (action === "undo") return this.context.undo();
    if (action === "redo") return this.context.redo();
    if (action === "generate")
      this.commit(draft => { Object.assign(draft, generateComplexStack()); });
    if (action === "randomize-layers")
      this.commit(draft => { for (const item of draft.layers) item.seed = Math.floor(Math.random() * 1_000_000); });
    if (action === "add-pass")
      this.commit(draft => {
        const current = selectedLayer(draft) || layer("noise");
        const pass = deepClone(current);
        pass.id      = uid("layer");
        pass.name    = `${pass.name} pass`;
        pass.seed    = Math.floor(Math.random() * 1_000_000);
        pass.opacity = clamp01(pass.opacity * 0.75);
        draft.layers.unshift(pass);
        draft.selectedLayerId = pass.id;
      });
    if (action === "delicate")
      this.commit(draft => {
        draft.textureOpacity = clamp(draft.textureOpacity * 0.88, 0.05, 1);
        for (const item of draft.layers) item.opacity = clamp(item.opacity * 0.82, 0.01, 1);
      });
  }
}
