/* ===== Appearance: Normal / Frosted / Glass for the nav bar and the whole app ===== */
const LOOK_DEF = { nav: "normal", ui: "normal", navOp: 60, navBlur: 18, navShine: 60, uiOp: 55, uiBlur: 14, uiShine: 55 };
let LOOK = { ...LOOK_DEF };
try { LOOK = { ...LOOK_DEF, ...JSON.parse(localStorage.getItem("cm_look") || "{}") } } catch (e) { }
function applyLook() {
  const h = document.documentElement, s = h.style; h.dataset.nav = LOOK.nav; h.dataset.ui = LOOK.ui;
  s.setProperty("--nav-op", LOOK.navOp / 100); s.setProperty("--nav-blur", LOOK.navBlur + "px"); s.setProperty("--nav-shine", LOOK.navShine / 100);
  s.setProperty("--ui-op", LOOK.uiOp / 100); s.setProperty("--ui-blur", LOOK.uiBlur + "px"); s.setProperty("--ui-shine", LOOK.uiShine / 100);
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = LOOK.ui === "normal" ? "#ffffff" : "#eef0fb";
}
const saveLook = () => { try { localStorage.setItem("cm_look", JSON.stringify(LOOK)) } catch (e) { } };
applyLook();
function lookPage() {
  const seg = (g, cur) => `<div class="lseg">${[["normal", "Normal"], ["frosted", "Frosted"], ["glass", "Glass"]].map(([k, l]) => `<button class="${cur === k ? "on" : ""}" data-look="${g}:${k}">${l}</button>`).join("")}</div>`;
  const sl = (k, l, min, max, unit, hint) => `<label class="lsl"><span>${l}<b id="lv_${k}">${LOOK[k]}${unit}</b></span><input type="range" min="${min}" max="${max}" value="${LOOK[k]}" data-lr="${k}"><small>${hint}</small></label>`;
  const grp = (g, title, sub, pre, op, bl, sh) => `<div class="card lgrp"><b>${title}</b><p class="hint">${sub}</p>${seg(g, LOOK[g])}
    ${LOOK[g] === "normal" ? '<p class="hint" style="margin-top:12px">The standard solid look.</p>' : `<div class="lsls">${sl(op, "Opacity", 10, 95, "%", "Lower is more see-through")}${sl(bl, "Blur", 0, 40, "px", "How much the background is frosted")}${LOOK[g] === "glass" ? sl(sh, "Reflection", 0, 100, "%", "Shiny light across the surface") : ""}</div>`}</div>`;
  return `<div class="ph2"><button class="sq" data-act="back" aria-label="Back">${ic("back")}</button><span class="spacer"></span></div><div class="pt"><h1>Appearance</h1><p>Normal, frosted or glass</p></div>
  <main style="padding-top:8px"><div class="lprev"><div class="lbg"></div><div class="lcard">Sample card<small>Your cards use the app style</small></div><div class="lnav"><span>${ic("home")}</span><span>${ic("sales")}</span><span class="m">${ic("stock")}</span><span>${ic("exp")}</span><span>${ic("more")}</span></div></div>
  ${grp("nav", "Navigation bar", "The bar at the bottom of the app.", 0, "navOp", "navBlur", "navShine")}
  ${grp("ui", "Whole app", "Cards, panels, pop-ups and the background.", 0, "uiOp", "uiBlur", "uiShine")}
  <button class="btn wide ghost" style="margin-top:14px" data-look="reset:1">Back to normal</button><p class="hint" style="text-align:center;margin-top:10px">Saved on this phone. Frosted and glass can be a little slower on older phones, so lower the blur if it feels heavy.</p></main>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-look]"); if (!b) return; const [g, v] = b.dataset.look.split(":");
  if (g === "reset") LOOK = { ...LOOK_DEF }; else { LOOK[g] = v }
  applyLook(); saveLook(); if (typeof rr === "function") rr();
});
document.addEventListener("input", e => {
  const k = e.target.dataset.lr; if (!k) return; LOOK[k] = +e.target.value; const u = /Blur/.test(k) ? "px" : "%"; const l = document.getElementById("lv_" + k); if (l) l.textContent = LOOK[k] + u; applyLook(); saveLook();
});
