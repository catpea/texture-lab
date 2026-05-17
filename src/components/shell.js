import { AppElement, ReactiveHTMLElement } from "../base.js";
import { deepClone, defaultState, normalizeState } from "../state.js";
import { escapeHTML, escapeAttribute } from "../dom.js";
import { renderTexture } from "../render.js";

export class ApplicationContext extends ReactiveHTMLElement {
  constructor() {
    super();
    this.state     = this.signal("state", normalizeState(defaultState()));
    this.rendered  = this.signal("rendered", null);
    this.undoStack = [];
    this.redoStack = [];
  }
  mount() {
    window.VeilTextureForge = this;
    this.subscribe(this.state, state => {
      this.rendered.set(renderTexture(state));
    });
  }
  commit(mutator, options = {}) {
    const current = normalizeState(deepClone(this.state?.value || defaultState()));
    const draft   = deepClone(current);
    mutator(draft);
    normalizeState(draft);
    if (!options.silentHistory) {
      this.undoStack.push(deepClone(current));
      if (this.undoStack.length > 80) this.undoStack.shift();
      this.redoStack.length = 0;
    }
    this.state.set(draft);
  }
  undo() {
    if (!this.undoStack.length) return;
    this.redoStack.push(deepClone(this.state.value));
    this.state.set(normalizeState(this.undoStack.pop()));
  }
  redo() {
    if (!this.redoStack.length) return;
    this.undoStack.push(deepClone(this.state.value));
    this.state.set(normalizeState(this.redoStack.pop()));
  }
}

export class AppShell extends AppElement {
  mount() {
    const children = [...this.childNodes];
    this.innerHTML = `<div class="vf-shell"></div>`;
    this.$("div").append(...children);
  }
}

export class AppContainer extends AppElement {
  mount() {
    const children = [...this.childNodes];
    this.innerHTML = `<main class="container-xxl py-4 d-grid gap-4"></main>`;
    this.$("main").append(...children);
  }
}

export class AppGrid extends AppElement {
  // Layout is pure CSS via the app-grid[columns] attribute selector in index.html.
  // No DOM manipulation needed — children are direct grid items.
}

export class AppNavbar extends AppElement {
  mount() {
    const brand = this.getAttribute("brand") || "Canvas App";
    this.innerHTML = `
      <nav class="navbar navbar-expand-lg vf-navbar sticky-top bg-dark bg-opacity-75">
        <div class="container-xxl">
          <span class="navbar-brand d-flex align-items-center gap-2 fw-semibold">
            <span class="rounded-4 d-inline-grid px-2 py-1 bg-light bg-opacity-10 border border-light border-opacity-10"><i class="bi bi-layers"></i></span>
            ${escapeHTML(brand)}
          </span>
          <span class="navbar-text small text-muted-soft">Seeded. Tileable. Transparent. CSS-ready.</span>
        </div>
      </nav>`;
  }
}

export class HeroSection extends AppElement {
  mount() {
    const title = this.getAttribute("title") || "Generative texture studio";
    const text  = this.getAttribute("text")  || "";
    this.innerHTML = `
      <section class="vf-hero p-4 p-xl-5">
        <div class="row align-items-center g-4">
          <div class="col-xl-8">
            <div class="small-caps mb-2">Transparent texture workbench</div>
            <h1 class="display-6 fw-semibold mb-3">${escapeHTML(title)}</h1>
            <p class="lead mb-0 text-soft">${escapeHTML(text)}</p>
          </div>
          <div class="col-xl-4">
            <div class="d-flex flex-wrap gap-2 justify-content-xl-end">
              <span class="badge rounded-pill badge-soft">4×4 to 256×256</span>
              <span class="badge rounded-pill badge-soft">Layer stack</span>
              <span class="badge rounded-pill badge-soft">Kaleidoscope</span>
              <span class="badge rounded-pill badge-soft">Erosion noise</span>
              <span class="badge rounded-pill badge-soft">PNG + Base64 CSS</span>
            </div>
          </div>
        </div>
      </section>`;
  }
}

export class UICard extends AppElement {
  mount() {
    const children = [...this.childNodes];
    const title = this.getAttribute("title") || "Card";
    const icon  = this.getAttribute("icon")  || "bi-square";
    this.innerHTML = `
      <section class="card vf-card w-100">
        <header class="card-header bg-transparent py-3 d-flex align-items-center justify-content-between gap-3">
          <div class="d-flex align-items-center gap-2 fw-semibold"><i class="bi ${escapeAttribute(icon)}"></i><span>${escapeHTML(title)}</span></div>
        </header>
        <div class="card-body"></div>
      </section>`;
    this.$(".card-body").append(...children);
  }
}
