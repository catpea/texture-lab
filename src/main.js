import { ApplicationContext, AppShell, AppContainer, AppGrid, AppNavbar, HeroSection, UICard } from "./components/shell.js";
import { GlobalControls } from "./components/controls.js";
import { StackPanel }     from "./components/stack.js";
import { LayerEditor }    from "./components/editor.js";
import { FiltersPanel }  from "./components/filters-panel.js";
import { PreviewPanel }   from "./components/preview.js";
import { ExportPanel }    from "./components/export.js";
import { PresetPanel }    from "./components/presets.js";
import { renderTexture }  from "./render.js";
import { defaultState, normalizeState, selectedLayer } from "./state.js";

function runSmokeTests() {
  const assert = (condition, message) => { if (!condition) throw new Error(`Smoke test failed: ${message}`); };
  const state = normalizeState(defaultState());
  assert(state.size === 128,                            "default state has a valid tile size");
  assert(state.layers.length >= 1,                      "default state has layers");
  assert(selectedLayer(state),                          "selected layer resolves");
  const tiny = renderTexture({ ...state, size: 4 });
  assert(tiny.size === 4,                               "renderTexture supports 4×4 tiles");
  assert(tiny.dataUrl.startsWith("data:image/png;base64,"), "renderTexture exports a PNG data URL");
  const recovered = renderTexture(undefined);
  assert(recovered.size === 128,                        "renderTexture safely recovers from undefined state");
  console.info("VeilTexture Forge smoke tests passed.");
}

runSmokeTests();

const definitions = [
  ["application-context", ApplicationContext],
  ["app-shell",           AppShell],
  ["app-container",       AppContainer],
  ["app-grid",            AppGrid],
  ["app-navbar",          AppNavbar],
  ["hero-section",        HeroSection],
  ["ui-card",             UICard],
  ["global-controls",     GlobalControls],
  ["stack-panel",         StackPanel],
  ["layer-editor",        LayerEditor],
  ["filters-panel",       FiltersPanel],
  ["preview-panel",       PreviewPanel],
  ["export-panel",        ExportPanel],
  ["preset-panel",        PresetPanel]
];

for (const [name, klass] of definitions) {
  if (!customElements.get(name)) customElements.define(name, klass);
}
