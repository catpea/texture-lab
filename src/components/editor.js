import { AppElement } from "../base.js";
import { selectedLayer, generatorOptions } from "../state.js";
import { Generators, PARAMS } from "../generators.js";
import { escapeHTML, escapeAttribute, rangeControl } from "../dom.js";

export class LayerEditor extends AppElement {
  mount() {
    this.innerHTML = `<div class="editor-body"></div>`;
    this._layerId   = null;
    this._layerType = null;
    this._layerSeed = null;
    this.delegate("input",  "[data-layer-field]", (event, input) => this.updateLayerField(input));
    this.delegate("change", "[data-layer-field]", (event, input) => this.updateLayerField(input));
    this.delegate("input",  "[data-param]",        (event, input) => this.updateParam(input));
    this.watchState(state => this.render(state));
  }

  render(state) {
    const item = selectedLayer(state);
    if (!item) {
      this.$(".editor-body").innerHTML = `<p class="text-muted-soft mb-0">Add a layer to begin.</p>`;
      this._layerId   = null;
      this._layerType = null;
      this._layerSeed = null;
      return;
    }

    // Only rebuild HTML when the selected layer or its type changes.
    // This prevents focus loss while the user types or moves a slider.
    if (item.id === this._layerId && item.type === this._layerType) {
      // Sync the seed input if it was changed externally (e.g. Randomize layer seeds)
      if (item.seed !== this._layerSeed) {
        this._layerSeed = item.seed;
        const seedInput = this.$('[data-layer-field="seed"]');
        if (seedInput && document.activeElement !== seedInput) seedInput.value = item.seed;
      }
      return;
    }
    this._layerId   = item.id;
    this._layerType = item.type;
    this._layerSeed = item.seed;

    const generator    = Generators[item.type] || Generators.noise;
    const paramControls = generator.params.map(key => {
      const meta  = PARAMS[key];
      const value = item.params[key] ?? generator.defaults[key] ?? 0;
      return rangeControl(meta.label, value, meta.min, meta.max, meta.step, `data-param="${key}"`);
    }).join("");

    this.$(".editor-body").innerHTML = `
      <div class="d-grid gap-3">
        <div>
          <label class="form-label small-caps">Layer name</label>
          <input class="form-control" data-layer-field="name" value="${escapeAttribute(item.name || generator.label)}">
        </div>
        <div class="row g-2">
          <div class="col-7">
            <label class="form-label small-caps">Generator</label>
            <select class="form-select" data-layer-field="type">${generatorOptions(item.type)}</select>
          </div>
          <div class="col-5">
            <label class="form-label small-caps">Enabled</label>
            <select class="form-select" data-layer-field="enabled">
              <option value="true"  ${item.enabled  ? "selected" : ""}>Visible</option>
              <option value="false" ${!item.enabled ? "selected" : ""}>Hidden</option>
            </select>
          </div>
        </div>
        ${rangeControl("Layer opacity", item.opacity, 0, 1, 0.01, 'data-layer-field="opacity"')}
        <div>
          <label class="form-label small-caps">Layer seed</label>
          <input class="form-control" type="number" data-layer-field="seed" value="${item.seed}">
        </div>
        <hr class="my-1 border-light border-opacity-10">
        <div>
          <div class="small-caps mb-2">Generator parameters</div>
          <div class="d-grid gap-2">${paramControls}</div>
        </div>
      </div>`;
  }

  updateLayerField(input) {
    const key   = input.dataset.layerField;
    const value = input.value;
    this.commit(draft => {
      const item = selectedLayer(draft);
      if (!item) return;
      if (key === "type") {
        item.type   = value;
        item.name   = Generators[value].label;
        item.params = { ...Generators[value].defaults };
      } else if (key === "enabled") {
        item.enabled = value === "true";
      } else if (key === "opacity" || key === "seed") {
        item[key] = Number(value);
      } else {
        item[key] = value;
      }
    });
  }

  updateParam(input) {
    const key = input.dataset.param;
    this.commit(draft => { const item = selectedLayer(draft); if (item) item.params[key] = Number(input.value); });
  }
}
