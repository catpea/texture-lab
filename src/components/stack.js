import { AppElement } from "../base.js";
import { uid, deepClone, layer, generatorOptions } from "../state.js";
import { Generators } from "../generators.js";
import { escapeHTML, escapeAttribute } from "../dom.js";

export class StackPanel extends AppElement {
  mount() {
    this.innerHTML = `<div class="d-grid gap-3"><div class="d-flex gap-2"><select class="form-select form-select-sm generator-select">${generatorOptions("noise")}</select><button class="btn btn-light btn-sm" data-action="add"><i class="bi bi-plus-lg"></i></button></div><div class="layers d-grid gap-2"></div></div>`;
    this.delegate("click", "[data-action]",  (event, button) => this.action(button.dataset.action, button.closest("[data-layer-id]")?.dataset.layerId));
    this.delegate("click", ".layer-row",     (event, row)    => {
      if (event.target.closest("button")) return;
      this.commit(draft => { draft.selectedLayerId = row.dataset.layerId; }, { silentHistory: true });
    });
    this.watchState(state => this.render(state));
  }
  render(state) {
    this.$(".layers").innerHTML = state.layers.map((item, index) => {
      const generator = Generators[item.type] || Gen.noise;
      return `<article class="layer-row p-3 ${item.id === state.selectedLayerId ? "active" : ""} ${item.enabled ? "" : "disabled"}" data-layer-id="${escapeAttribute(item.id)}">
        <div class="d-flex align-items-start justify-content-between gap-2">
          <div class="min-w-0">
            <div class="d-flex align-items-center gap-2 fw-semibold"><i class="bi ${generator.icon}"></i><span>${escapeHTML(item.name || generator.label)}</span></div>
            <div class="small text-muted-soft">${escapeHTML(generator.label)} · ${Math.round(item.opacity * 100)}% · seed ${item.seed}</div>
          </div>
          <div class="btn-group btn-group-sm">
            <button class="btn btn-outline-light" data-action="toggle"   title="Enable/disable"><i class="bi ${item.enabled ? "bi-eye" : "bi-eye-slash"}"></i></button>
            <button class="btn btn-outline-light" data-action="up"   ${index === 0 ? "disabled" : ""} title="Move up"><i class="bi bi-chevron-up"></i></button>
            <button class="btn btn-outline-light" data-action="down" ${index === state.layers.length - 1 ? "disabled" : ""} title="Move down"><i class="bi bi-chevron-down"></i></button>
          </div>
        </div>
        <div class="d-flex gap-2 mt-2">
          <button class="btn btn-outline-light btn-sm flex-fill" data-action="duplicate"><i class="bi bi-copy me-1"></i>Duplicate</button>
          <button class="btn btn-outline-danger btn-sm"          data-action="delete"><i class="bi bi-trash"></i></button>
        </div>
      </article>`;
    }).join("");
  }
  action(action, id) {
    if (action === "add") {
      const type = this.$(".generator-select").value;
      this.commit(draft => { const next = layer(type); draft.layers.unshift(next); draft.selectedLayerId = next.id; });
      return;
    }
    if (!id) return;
    this.commit(draft => {
      const index = draft.layers.findIndex(item => item.id === id);
      if (index < 0) return;
      if (action === "toggle")    draft.layers[index].enabled = !draft.layers[index].enabled;
      if (action === "delete")    draft.layers.splice(index, 1);
      if (action === "duplicate") {
        const copy = deepClone(draft.layers[index]);
        copy.id   = uid("layer");
        copy.name = `${copy.name || Generators[copy.type].label} copy`;
        copy.seed = Math.floor(Math.random() * 1_000_000);
        draft.layers.splice(index, 0, copy);
        draft.selectedLayerId = copy.id;
      }
      if (action === "up"   && index > 0)                          [draft.layers[index - 1], draft.layers[index]] = [draft.layers[index], draft.layers[index - 1]];
      if (action === "down" && index < draft.layers.length - 1)    [draft.layers[index + 1], draft.layers[index]] = [draft.layers[index], draft.layers[index + 1]];
    });
  }
}
