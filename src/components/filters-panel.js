import { AppElement } from "../base.js";
import { selectedLayer } from "../state.js";
import { normalizeFilters } from "../filters.js";
import { filterBlock } from "../dom.js";

export class FiltersPanel extends AppElement {
  mount() {
    this.innerHTML = `<div class="filters-grid"></div>`;
    this._layerId = null;
    this.delegate("input",  "[data-filter]", (event, input) => this.updateFilter(input));
    this.delegate("change", "[data-filter]", (event, input) => this.updateFilter(input));
    this.watchState(state => this.render(state));
  }

  render(state) {
    const item = selectedLayer(state);
    if (!item) {
      this.$(".filters-grid").innerHTML = `<p class="text-muted-soft mb-0">Select a layer to edit its filters.</p>`;
      this._layerId = null;
      return;
    }

    // Rebuild only on layer change; sync only the enabled opacity on filter toggle
    if (item.id === this._layerId) {
      this._syncEnabled(item);
      return;
    }
    this._layerId = item.id;

    const f = normalizeFilters(item.filters);
    this.$(".filters-grid").innerHTML = [
      filterBlock("mirror",       "Mirror fold",       f.mirror,       [["mode","Axis  0=H · 1=V · 2=Both · 3=Diag",0,3,1]]),
      filterBlock("swirl",        "Swirl / Pinwheel",  f.swirl,        [["amount","Degrees",-360,360,1],["radius","Radius",0.1,1,0.01]]),
      filterBlock("ripple",       "Ripple warp",       f.ripple,       [["amount","Amount",0,24,0.5],["frequency","Frequency",1,16,1]]),
      filterBlock("crystal",      "Crystal shatter",   f.crystal,      [["cells","Cells",4,64,1]]),
      filterBlock("warp",         "Domain warp",       f.warp,         [["amount","Amount",0,32,0.5]]),
      filterBlock("kaleidoscope", "Kaleidoscope slice",f.kaleidoscope, [["slices","Slices",2,24,1],["offset","Offset",0,360,1]]),
      filterBlock("erosion",      "Erosion noise",     f.erosion,      [["amount","Amount",0,1,0.01],["radius","Radius",1,5,1]]),
      filterBlock("emboss",       "Emboss relief",     f.emboss,       [["strength","Strength",0.5,4,0.1],["angle","Angle",0,360,1]]),
      filterBlock("edge",         "Edge detect",       f.edge,         [["strength","Strength",0.5,6,0.1]]),
      filterBlock("glitch",       "Glitch offset",     f.glitch,       [["intensity","Intensity",0,1,0.01],["bands","Bands",2,32,1]]),
      filterBlock("rotate",       "Rotation",          f.rotate,       [["degrees","Degrees",0,360,1]]),
      filterBlock("quantize",     "Precious quantize", f.quantize,     [["levels","Levels",2,16,1]]),
    ].join("");
  }

  _syncEnabled(item) {
    const f = normalizeFilters(item.filters);
    for (const name of Object.keys(f)) {
      const el = this.$(`[data-filter-controls="${name}"]`);
      if (el) el.classList.toggle("opacity-50", !f[name].enabled);
    }
  }

  updateFilter(input) {
    const [filterName, key] = input.dataset.filter.split(".");
    this.commit(draft => {
      const item = selectedLayer(draft);
      if (!item) return;
      item.filters = normalizeFilters(item.filters);
      item.filters[filterName][key] = input.type === "checkbox" ? input.checked : Number(input.value);
    });
  }
}
