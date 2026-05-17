import { AppElement } from "../base.js";

export class ExportPanel extends AppElement {
  mount() {
    this.innerHTML = `
      <div class="d-grid gap-3">
        <div class="row g-3">
          <div class="col-md-4"><div class="texture-chip"></div></div>
          <div class="col-md-8 d-grid gap-2 align-content-start">
            <a class="btn btn-light download" download="pattern.png"><i class="bi bi-download me-1"></i>Download PNG tile</a>
            <button class="btn btn-outline-light copy-css"><i class="bi bi-clipboard me-1"></i>Copy linked CSS</button>
            <button class="btn btn-outline-light copy-base64"><i class="bi bi-clipboard-data me-1"></i>Copy base64 CSS</button>
            <div class="small text-muted-soft copy-status"></div>
          </div>
        </div>
        <div><label class="form-label small-caps">Linked CSS</label><textarea class="form-control code-box linked-css" spellcheck="false"></textarea></div>
        <div><label class="form-label small-caps">Base64 encoded CSS</label><textarea class="form-control code-box base64-css" spellcheck="false"></textarea></div>
      </div>`;

    this.on(this.$(".copy-css"),    "click", () => this.copy(this.$(".linked-css").value));
    this.on(this.$(".copy-base64"), "click", () => this.copy(this.$(".base64-css").value));

    const context = this.context;
    if (context?.rendered) {
      this.subscribe(context.rendered, result => { if (result) this.render(result); });
    }
  }

  render(result) {
    const { state: s, dataUrl, size } = result;
    const safeId    = String(s.id || "pattern").replace(/[^a-z0-9_-]+/gi, "-").toLowerCase();
    const filename  = `${safeId}.png`;
    const bgSize    = `${size * s.backgroundScale}px ${size * s.backgroundScale}px`;
    const linkedCSS = `background-color: ${s.baseColor};\nbackground-image: url("${filename}");\nbackground-repeat: repeat;`;
    const base64CSS = `background-color: ${s.baseColor};\nbackground-image: url("${dataUrl}");\nbackground-repeat: repeat;`;

    this.$(".download").href     = dataUrl;
    this.$(".download").download = filename;
    this.$(".linked-css").value  = linkedCSS;
    this.$(".base64-css").value  = base64CSS;
    const chip = this.$(".texture-chip");
    chip.style.backgroundColor  = s.baseColor;
    chip.style.backgroundImage  = `url(${dataUrl})`;
    chip.style.backgroundSize   = bgSize;
  }

  async copy(text) {
    const status = this.$(".copy-status");
    try { await navigator.clipboard.writeText(text); status.textContent = "Copied."; }
    catch { status.textContent = "Clipboard unavailable. Select the text box and copy manually."; }
  }
}
