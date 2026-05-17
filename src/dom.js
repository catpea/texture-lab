export function escapeHTML(value) {
  return String(value).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
}
export function escapeAttribute(value) {
  return escapeHTML(value).replace(/`/g, "&#96;");
}
export function formatNumber(value) {
  const number = Number(value);
  return Number.isInteger(number) ? String(number) : number.toFixed(2);
}
export function approximateBytes(dataUrl) {
  const base64 = dataUrl.split(",")[1] || "";
  const bytes = Math.round(base64.length * 0.75);
  return bytes < 1024 ? `${bytes} bytes` : `${(bytes / 1024).toFixed(1)} KB`;
}

export function rangeControl(label, value, min, max, step, attrs) {
  return `<label class="d-grid gap-1"><span class="d-flex justify-content-between small text-muted-soft"><span>${escapeHTML(label)}</span><span>${formatNumber(value)}</span></span><input class="form-range" type="range" min="${min}" max="${max}" step="${step}" value="${value}" ${attrs}></label>`;
}

export function filterBlock(name, title, filter, rows) {
  const controls = rows.map(([key, label, min, max, step]) =>
    rangeControl(label, filter[key], min, max, step, `data-filter="${name}.${key}"`)
  ).join("");
  return `<section class="p-3 rounded-4 border border-light border-opacity-10 bg-black bg-opacity-10"><div class="form-check form-switch mb-2"><input class="form-check-input" type="checkbox" role="switch" data-filter="${name}.enabled" ${filter.enabled ? "checked" : ""}><label class="form-check-label fw-semibold">${escapeHTML(title)}</label></div><div class="d-grid gap-2 ${filter.enabled ? "" : "opacity-50"}" data-filter-controls="${name}">${controls}</div></section>`;
}
