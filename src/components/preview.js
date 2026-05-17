import { AppElement } from "../base.js";
import { approximateBytes } from "../dom.js";

export class PreviewPanel extends AppElement {
  mount() {
    this.innerHTML = `
      <div class="d-grid gap-3">
        <div class="preview-stage">
          <div class="preview-plate"></div>
        </div>
        <div class="row g-3 align-items-center">
          <div class="col-sm-5 text-center">
            <canvas class="pixel-canvas" width="128" height="128"></canvas>
          </div>
          <div class="col-sm-7">
            <div class="small-caps mb-2">Tile diagnostics</div>
            <dl class="row small mb-0">
              <dt class="col-5 text-muted-soft">PNG size</dt><dd class="col-7 png-size">—</dd>
              <dt class="col-5 text-muted-soft">Tile</dt>    <dd class="col-7 tile-size">—</dd>
              <dt class="col-5 text-muted-soft">Layers</dt>  <dd class="col-7 layer-count">—</dd>
              <dt class="col-5 text-muted-soft">Base</dt>    <dd class="col-7 base-color">—</dd>
            </dl>
          </div>
        </div>
      </div>`;

    const context = this.context;
    if (context?.rendered) {
      this.subscribe(context.rendered, result => { if (result) this.render(result); });
    }
  }

  render(result) {
    const { state: s, canvas, dataUrl, size } = result;
    const pixelCanvas = this.$("canvas");
    pixelCanvas.width  = size;
    pixelCanvas.height = size;
    pixelCanvas.getContext("2d").drawImage(canvas, 0, 0);

    const bgSize = `${size * s.backgroundScale}px ${size * s.backgroundScale}px`;
    for (const el of [this.$(".preview-stage"), this.$(".preview-plate")]) {
      el.style.backgroundColor = s.baseColor;
      el.style.backgroundImage = `url(${dataUrl})`;
      el.style.backgroundSize  = bgSize;
    }

    this.$(".png-size").textContent    = approximateBytes(dataUrl);
    this.$(".tile-size").textContent   = `${size} × ${size}px`;
    this.$(".layer-count").textContent = `${s.layers.filter(l => l.enabled).length} visible / ${s.layers.length} total`;
    this.$(".base-color").textContent  = s.baseColor;
  }
}
