import { Concern } from "./core.js";
import { defaultState, normalizeState } from "./state.js";

export class ReactiveHTMLElement extends HTMLElement {
  constructor() {
    super();
    this.concern = new Concern();
  }
  connectedCallback() {
    if (this.mounted) return;
    this.mounted = true;
    this.mount?.();
  }
  disconnectedCallback() {
    this.unmount?.();
    this.concern.dispose();
  }
  signal(name, value)              { return this.concern.signal(name, value); }
  subscribe(signal, fn, options)   { return this.concern.subscribe(signal, fn, options); }
  on(target, type, handler, opts)  { return this.concern.on(target, type, handler, opts); }
  delegate(type, selector, handler, opts) { return this.concern.delegate(this, type, selector, handler, opts); }
  $(selector)  { return this.querySelector(selector); }
  $$(selector) { return [...this.querySelectorAll(selector)]; }
}

export class AppElement extends ReactiveHTMLElement {
  get context() {
    return this.closest("application-context") || document.querySelector("application-context");
  }
  get state() {
    return normalizeState(this.context?.state?.value || defaultState());
  }
  commit(mutator, options) {
    this.context?.commit(mutator, options);
  }
  watchState(fn) {
    const context = this.context;
    if (!context?.state) {
      fn(normalizeState(defaultState()));
      return () => {};
    }
    return this.subscribe(context.state, value => fn(normalizeState(value || defaultState())));
  }
}
