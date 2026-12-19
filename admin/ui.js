/* Pretty pickers and confirm dialogs: replace the phone's plain system pop-ups */
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let open = null;
  const buzz = () => {  };
  function close(cb) { if (!open) return; const el = open; open = null; el.classList.add("out"); setTimeout(() => { el.remove(); cb && cb() }, 190) }
  function mount(html) { const w = document.createElement("div"); w.className = "pk"; w.innerHTML = html; document.body.appendChild(w); open = w; requestAnimationFrame(() => w.classList.add("in")); return w }
  const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  function pick(sel) {
    if (open) return;
    const lab = sel.closest("label"), title = (lab?.querySelector("span")?.textContent || "Choose").replace(/\s*\*$/, "").trim();
    const opts = [...sel.options].map((o, i) => ({ i, t: o.textContent.trim() || o.value, v: o.value, on: o.selected, dis: o.disabled }));
    const w = mount(`<div class="pkscrim"></div><div class="pksheet" role="dialog" aria-label="${esc(title)}"><div class="pkgrab"></div><div class="pkh">${esc(title)}</div><div class="pkl">${opts.map(o => `<button type="button" class="pko${o.on ? " on" : ""}" data-i="${o.i}"${o.dis ? " disabled" : ""}><span>${esc(o.t)}</span><i>${CHECK}</i></button>`).join("")}</div></div>`);
    w.querySelector(".pkscrim").onclick = () => close();
    w.querySelector(".pkl").onclick = e => {
      const b = e.target.closest(".pko"); if (!b) return; buzz();
      w.querySelectorAll(".pko").forEach(x => x.classList.toggle("on", x === b));
      sel.selectedIndex = +b.dataset.i;
      setTimeout(() => close(() => { sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true })) }), 120);
    };
    const on = w.querySelector(".pko.on"); setTimeout(() => on?.scrollIntoView({ block: "center" }), 30);
  }
  document.addEventListener("mousedown", e => { if (e.target.closest("select:not([multiple])")) e.preventDefault() }, true);
  document.addEventListener("click", e => {
    const s = e.target.closest("select:not([multiple])"); if (!s || s.disabled) return;
    e.preventDefault(); s.blur(); pick(s);
  }, true);
  document.addEventListener("keydown", e => { if (e.key === "Escape") close() });

  window.askConfirm = (msg, ok = "Delete", danger = true) => new Promise(res => {
    if (open) close();
    const w = mount(`<div class="pkscrim"></div><div class="pkdlg" role="alertdialog"><div class="pkdi ${danger ? "r" : ""}"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3"/></svg></div><p>${esc(msg)}</p><div class="pkb"><button type="button" class="pkc">Cancel</button><button type="button" class="pkok${danger ? " r" : ""}">${esc(ok)}</button></div></div>`);
    let done = 0; const fin = v => { if (done) return; done = 1; close(() => res(v)) };
    w.querySelector(".pkscrim").onclick = () => fin(false); w.querySelector(".pkc").onclick = () => fin(false); w.querySelector(".pkok").onclick = () => { buzz(); fin(true) };
  });
})();

/* ===== Phone back button: step back through the app, exit only from Home ===== */
(function () {
  /* the app puts each page back where you left it; the browser must not move it afterwards */
  try { history.scrollRestoration = "manual" } catch (e) { }
  try { history.replaceState({ cm: 0 }, ""); history.pushState({ cm: 1 }, "") } catch (e) { return }
  let leaving = false;
  addEventListener("popstate", () => {
    if (leaving) return;
    const keep = () => { try { history.pushState({ cm: 1 }, "") } catch (e) { } };
    if (typeof S === "undefined") return;
    if (S.modal) { S.modal = null; soft(render); return keep() }
    if (S.sheet) { S.sheet = null; soft(render); return keep() }
    if (S.stack && S.stack.length) { S.stack.pop(); const y = (S.scrAt || {})[S.stack.length] || 0; soft(() => { render(); scrollTo(0, y) }); return keep() }
    if (S.tab && S.tab !== "home") { S.tab = "home"; soft(() => { render(); scrollTo(0, 0) }); return keep() }
    leaving = true; history.back();
  });
})();

/* ===== Colour picker: swatch square + hue slider + hex code + common colours ===== */
(function () {
  const COMMON = [["Black", "#1c1917"], ["White", "#ffffff"], ["Brown", "#7a4a2b"], ["Tan", "#c19a6b"], ["Cream", "#f3e9d2"], ["Beige", "#d9c3a0"], ["Red", "#d62828"], ["Burgundy", "#6d1a2a"], ["Pink", "#f4a6c0"], ["Orange", "#f77f00"], ["Yellow", "#f6d845"], ["Gold", "#d4a017"], ["Green", "#2e7d32"], ["Olive", "#6b705c"], ["Turquoise", "#14b8a6"], ["Blue", "#2563eb"], ["Navy", "#1b2a4a"], ["Purple", "#7e3ff2"], ["Grey", "#8d8d8d"], ["Silver", "#c0c0c0"]];
  const hex2rgb = h => { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map(x => x + x).join(""); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] };
  const rgb2hex = (r, g, b) => "#" + [r, g, b].map(x => Math.round(x).toString(16).padStart(2, "0")).join("");
  function rgb2hsv(r, g, b) { r /= 255; g /= 255; b /= 255; const m = Math.max(r, g, b), d = m - Math.min(r, g, b); let h = 0; if (d) { h = m === r ? ((g - b) / d) % 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360 } return [h, m ? d / m : 0, m] }
  function hsv2rgb(h, s, v) { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)) }; return [f(5) * 255, f(3) * 255, f(1) * 255] }
  const valid = h => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(h.trim());
  window.COLOURS = COMMON;
  window.pickColour = (start, cb) => {
    const old = document.querySelector(".cpk"); if (old) old.remove();
    let [h, s, v] = rgb2hsv(...hex2rgb(valid(start || "") ? start : "#1c1917"));
    const w = document.createElement("div"); w.className = "pk cpk";
    w.innerHTML = `<div class="pkscrim"></div><div class="pksheet cps" role="dialog" aria-label="Pick a colour"><div class="pkgrab"></div><div class="pkh">Pick a colour</div>
<div class="cpsv"><div class="cpk-h"></div></div>
<div class="cphue"><div class="cpk-t"></div></div>
<div class="cprow"><span class="cpprev"></span><label class="cphex"><em>#</em><input type="text" maxlength="7" autocapitalize="characters" spellcheck="false" aria-label="Colour code"></label></div>
<div class="cph3">Common colours</div><div class="cpgrid">${COMMON.map(([n, c]) => `<button type="button" class="cpd" data-hx="${c}" style="--c:${c}" aria-label="${n}"><i></i><span>${n}</span></button>`).join("")}</div>
<div class="cpb"><button type="button" class="pkc">Cancel</button><button type="button" class="pkok">Use this colour</button></div></div>`;
    document.body.appendChild(w); requestAnimationFrame(() => w.classList.add("in"));
    const q = x => w.querySelector(x), sv = q(".cpsv"), hue = q(".cphue"), inp = q(".cphex input");
    const cur = () => rgb2hex(...hsv2rgb(h, s, v));
    function paint(skip) {
      const c = cur(); sv.style.background = `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(${h},100%,50%))`;
      q(".cpk-h").style.cssText = `left:${s * 100}%;top:${(1 - v) * 100}%;background:${c}`; q(".cpk-t").style.cssText = `left:${h / 360 * 100}%;background:hsl(${h},100%,50%)`;
      q(".cpprev").style.background = c; if (!skip) inp.value = c.slice(1).toUpperCase();
      w.querySelectorAll(".cpd").forEach(b => b.classList.toggle("on", b.dataset.hx === c));
    }
    function drag(el, fn) { const mv = e => { const r = el.getBoundingClientRect(); fn(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))); paint() }; el.addEventListener("pointerdown", e => { e.preventDefault(); el.setPointerCapture(e.pointerId); mv(e); el.onpointermove = mv; el.onpointerup = el.onpointercancel = () => { el.onpointermove = null } }) }
    drag(sv, (x, y) => { s = x; v = 1 - y }); drag(hue, x => { h = x * 359.99 });
    inp.addEventListener("input", () => { const t = "#" + inp.value.replace(/[^0-9a-f]/gi, ""); if (valid(t) && t.length !== 3 + 1 && t.length !== 5) { [h, s, v] = rgb2hsv(...hex2rgb(t)); paint(true) } });
    w.querySelector(".cpgrid").onclick = e => { const b = e.target.closest(".cpd"); if (!b) return;  [h, s, v] = rgb2hsv(...hex2rgb(b.dataset.hx)); paint() };
    const out = ok => { w.classList.add("out"); setTimeout(() => w.remove(), 190); if (ok) cb(cur()) };
    q(".pkscrim").onclick = q(".pkc").onclick = () => out(false); q(".pkok").onclick = () => out(true);
    paint();
  };

/* ===== Colour names <-> swatch colours ===== */
const CNAMES = { black: "#1a1613", white: "#ffffff", ivory: "#f5efe0", cream: "#f3e9d2", beige: "#d9c7a5", sand: "#cdb68a", tan: "#c19a6b", khaki: "#a8996a", camel: "#b98a52", brown: "#6b4226", chocolate: "#4a2c1a", coffee: "#5b3a29", chestnut: "#7a3b22", cognac: "#9a4a1f", saddle: "#8b5a2b", rust: "#9a3a1e", red: "#c0262b", burgundy: "#6d1a2a", maroon: "#5c1520", wine: "#5e1f33", orange: "#e8742a", gold: "#c9a24a", yellow: "#f2cf3a", mustard: "#d3a21e", olive: "#6b7035", green: "#2f7d46", forest: "#1f4a2e", teal: "#1f7a7a", turquoise: "#2bb5b0", blue: "#2a5db0", sky: "#7db7e6", navy: "#1c2a4a", denim: "#3f5f8a", purple: "#6a3f93", pink: "#e58aa8", blush: "#efc4c0", grey: "#8a8a8a", gray: "#8a8a8a", charcoal: "#3b3b3b", silver: "#c2c2c2" };
const toRgb = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
function hexOfName(t) {
  const w = String(t || "").toLowerCase().split(/[^a-z]+/).filter(Boolean); let hx = "";
  for (const x of w) if (CNAMES[x]) hx = CNAMES[x]; if (!hx) return "";
  const dk = w.includes("dark"), lt = w.includes("light"); if (!dk && !lt) return hx;
  return "#" + toRgb(hx).map(v => Math.max(0, Math.min(255, Math.round(dk ? v * 0.65 : v + (255 - v) * 0.45))).toString(16).padStart(2, "0")).join("");
}
function nameOfHex(hx) {
  const a = toRgb(hx); let best = "", bd = 1e9;
  for (const k in CNAMES) { if (k === "gray") continue; const b = toRgb(CNAMES[k]), d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; if (d < bd) { bd = d; best = k } }
  return best.charAt(0).toUpperCase() + best.slice(1);
}
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-cpick]"); if (!b || typeof S === "undefined" || !S.sheet?.p) return;
    const i = +b.dataset.cpick, c = S.sheet.p.col[i]; pickColour(c.c, hx => {
      c.c = hx; b.style.setProperty("--c", hx);
      const nm = nameOfHex(hx), inp = document.querySelector('[data-cf="' + i + ':n"]'); c.n = nm; if (inp) inp.value = nm;
    });
  });
  document.addEventListener("input", e => {
    const t = e.target; if (!t || !t.matches || !t.matches('[data-cf$=":n"]') || typeof S === "undefined" || !S.sheet?.p) return;
    const i = +t.dataset.cf.split(":")[0], c = S.sheet.p.col[i], hx = hexOfName(t.value); if (!c || !hx) return;
    c.c = hx; const b = document.querySelector('[data-cpick="' + i + '"]'); if (b) b.style.setProperty("--c", hx);
  });
})();

/* ===== Swipe left / right to move between sections ===== */
(function () {
  const TABS_ = ["home", "orders", "products", "exp", "more"]; let x0 = 0, y0 = 0, t0 = 0, ok = false;
  const hscroll = el => { for (; el && el !== document.body; el = el.parentElement) { if (el.matches && el.matches("input,textarea,select,[contenteditable],.cpsv,.cphue,.pk,.modal,.sheet,canvas")) return true; const cs = getComputedStyle(el); if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 2) return true } return false };
  addEventListener("touchstart", e => { if (e.touches.length !== 1) { ok = false; return } const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); ok = typeof S !== "undefined" && !S.modal && !S.sheet && !hscroll(e.target) && !document.querySelector(".pk") }, { passive: true });
  addEventListener("touchend", e => {
    if (!ok) return; ok = false; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - t0 > 700) return;
    const dir = dx < 0 ? 1 : -1, app = document.getElementById("app"), top = S.stack[S.stack.length - 1]; let moved = false;
    if (!top) { const i = TABS_.indexOf(S.tab), n = TABS_[i + dir]; if (n) { reset(); S.tab = n; soft(() => { render(); scrollTo(0, 0) }) } }
    else if (top.id === "webedit" && typeof WE !== "undefined") { const ids = WE.map(w => w[0]), i = ids.indexOf(S.we || "banner"), n = ids[i + dir]; if (n) { S.we = n; render(); scrollTo(0, 0); moved = true; setTimeout(() => document.querySelector(".wenav .chip.on")?.scrollIntoView({ inline: "center", block: "nearest" }), 30) } else if (dir < 0) { history.back(); return } }
    else if (dir < 0 && top.id !== "pos") { history.back(); return }
    if (moved && app) { app.classList.remove("swl", "swr"); void app.offsetWidth; app.classList.add(dir > 0 ? "swl" : "swr"); setTimeout(() => app.classList.remove("swl", "swr"), 320);  }
  }, { passive: true });
})();

/* ===== website colour swatches use the new colour picker; analytics arrows ===== */
document.addEventListener("click", e => {
  const c = e.target.closest("[data-cset]");
  if (c && typeof S !== "undefined" && typeof pickColour === "function") { const k = c.dataset.cset, cur = (getPath(S.settings, "theme." + k)) || (COLS.find(x => x[0] === k) || [])[2] || "#8a5636"; pickColour(cur, hx => { setPath(S.settings, "theme." + k, hx); c.style.setProperty("--c", hx); const em = c.parentElement.querySelector("em"); if (em) em.textContent = hx.toUpperCase() }); return }
  const car = document.getElementById("car"); if (!car) return;
  const a = e.target.closest("[data-car]"), d = e.target.closest("[data-cgo]"); if (!a && !d) return;
  const sl = [...car.children], pos = el => el.offsetLeft - sl[0].offsetLeft; let cur = 0, best = 1e9; sl.forEach((el, i) => { const dd = Math.abs(pos(el) - car.scrollLeft); if (dd < best) { best = dd; cur = i } });
  const to = d ? +d.dataset.cgo : Math.max(0, Math.min(sl.length - 1, cur + +a.dataset.car)); car.scrollTo({ left: pos(sl[to]), behavior: "smooth" });
});

/* smooth slide between screens */
window.cmSlide = dir => { const app = document.getElementById("app"); if (!app) return; app.classList.remove("swl", "swr"); void app.offsetWidth; app.classList.add(dir > 0 ? "swl" : "swr"); setTimeout(() => app.classList.remove("swl", "swr"), 340) };
/* analytics cards: if the browser did not scroll them, move one card ourselves */
(function () {
  let sx = 0, sy = 0, sl = 0, on = false;
  addEventListener("touchstart", e => { const c = e.target.closest && e.target.closest("#car"); on = !!c && e.touches.length === 1; if (on) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; sl = c.scrollLeft } }, { passive: true });
  addEventListener("touchend", e => {
    if (!on) return; on = false; const c = document.getElementById("car"); if (!c) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    setTimeout(() => { if (Math.abs(c.scrollLeft - sl) > 20) return; const k = [...c.children], pos = el => el.offsetLeft - k[0].offsetLeft; let cur = 0, best = 1e9; k.forEach((el, i) => { const d = Math.abs(pos(el) - c.scrollLeft); if (d < best) { best = d; cur = i } }); const to = Math.max(0, Math.min(k.length - 1, cur + (dx < 0 ? 1 : -1))); if (to !== cur) c.scrollTo({ left: pos(k[to]), behavior: "smooth" }) }, 260);
  }, { passive: true });
})();

/* ===== Drag to reorder banner / story photos and videos (hold, then drag; or just drag with a mouse) ===== */
(function () {
  let st = null, timer = null, noClick = 0, sx = 0, sy = 0, pend = null;
  const tileOf = el => { const t = el && el.closest && el.closest(".photos .ph"); return t && t.querySelector('[data-act="delbanner"],[data-act="delstory"]') ? t : null };
  const actOf = t => t.querySelector('[data-act="delbanner"],[data-act="delstory"]').dataset.act;
  const arrOf = act => act === "delbanner" ? (S.settings.banners || []) : (typeof storyEff === "function" ? storyEff() : (S.settings.storyImgs || []));
  function arm(tile, x, y) {
    const r = tile.getBoundingClientRect(), g = tile.cloneNode(true);
    g.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;margin:0;z-index:9999;pointer-events:none;opacity:.95;transform:scale(1.06);box-shadow:0 14px 34px rgba(30,30,60,.35);transition:none`;
    document.body.appendChild(g); tile.style.opacity = ".25";
    st = { tile, g, grid: tile.parentElement, dx: x - r.left, dy: y - r.top, act: actOf(tile) };
    document.body.style.overflow = "hidden"; 
  }
  function move(x, y) {
    st.g.style.left = (x - st.dx) + "px"; st.g.style.top = (y - st.dy) + "px";
    const el = document.elementFromPoint(x, y), t = el && el.closest(".photos .ph");
    if (t && t !== st.tile && t.parentElement === st.grid && t.querySelector('[data-act="' + st.act + '"]')) {
      const kids = [...st.grid.querySelectorAll(".ph")], a = kids.indexOf(st.tile), b = kids.indexOf(t);
      st.grid.insertBefore(st.tile, a < b ? t.nextSibling : t);
    }
    st.edge = y < 150 ? -14 : (y > innerHeight - 170 ? 14 : 0);
  }
  function end(drop) {
    if (!st) return; const s = st; st = null; document.body.style.overflow = ""; s.g.remove(); s.tile.style.opacity = "";
    noClick = Date.now() + 500;
    if (!drop) return;
    const order = [...s.grid.querySelectorAll(".ph")].map(t => +t.querySelector('[data-act="' + s.act + '"]').dataset.v), arr = arrOf(s.act).slice();
    if (order.every((v, i) => v === i)) return;
    const next = order.map(i => arr[i]);
    if (s.act === "delbanner") S.settings.banners = next; else { S.settings.storyImgs = next; delete S.settings.storyImg }
    render(); typeof toast === "function" && toast("Order changed. Press Save to publish.");
  }
  setInterval(() => { if (st && st.edge) scrollBy(0, st.edge) }, 16);
  addEventListener("touchstart", e => {
    clearTimeout(timer); pend = null; if (e.touches.length !== 1) { end(false); return }
    const t = tileOf(e.target); if (!t || e.target.closest("button")) return;
    const p = e.touches[0]; sx = p.clientX; sy = p.clientY; pend = t;
    timer = setTimeout(() => { if (pend) { arm(pend, sx, sy); pend = null } }, 320);
  }, { passive: true });
  addEventListener("touchmove", e => {
    const p = e.touches[0];
    if (st) { e.preventDefault(); move(p.clientX, p.clientY); return }
    if (pend && Math.hypot(p.clientX - sx, p.clientY - sy) > 9) { clearTimeout(timer); pend = null }
  }, { passive: false });
  addEventListener("touchend", () => { clearTimeout(timer); pend = null; end(true) }, { passive: true });
  addEventListener("touchcancel", () => { clearTimeout(timer); pend = null; end(false) }, { passive: true });
  addEventListener("mousedown", e => { if (e.button) return; const t = tileOf(e.target); if (!t || e.target.closest("button")) return; sx = e.clientX; sy = e.clientY; pend = t }, true);
  addEventListener("mousemove", e => {
    if (st) { move(e.clientX, e.clientY); return }
    if (pend && Math.hypot(e.clientX - sx, e.clientY - sy) > 6) { arm(pend, sx, sy); pend = null; move(e.clientX, e.clientY) }
  }, true);
  addEventListener("mouseup", () => { pend = null; end(true) }, true);
  addEventListener("click", e => { if (Date.now() < noClick) { e.stopPropagation(); e.preventDefault() } }, true);
  addEventListener("contextmenu", e => { if (tileOf(e.target)) e.preventDefault() });
})();


/* ===== Keyboard open: hide the floating Save/Cancel bar (it used to ride up over the fields and get stuck) ===== */
(function () {
  const root = document.documentElement; let max = innerHeight;
  const chk = () => { max = Math.max(max, innerHeight); const h = Math.min(innerHeight, (window.visualViewport && visualViewport.height) || innerHeight); const ae = document.activeElement, typing = ae && ae.matches && ae.matches("input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=button]),textarea"); root.classList.toggle("kb", !!typing && h < max - 140) };
  addEventListener("resize", chk); window.visualViewport && visualViewport.addEventListener("resize", chk);
  addEventListener("focusin", () => setTimeout(chk, 350)); addEventListener("focusout", () => setTimeout(chk, 250));
  addEventListener("orientationchange", () => setTimeout(() => { max = innerHeight; chk() }, 500));
  addEventListener("pageshow", () => { max = innerHeight; chk() });
})();

/* Swipe a bottom sheet down to close it */
(function () {
  let d = null;
  addEventListener("touchstart", e => {
    d = null; if (e.touches.length !== 1) return;
    const t = e.target, sh = t.closest && t.closest(".modal,.bsin,.pksheet"); if (!sh) return;
    const handle = !!t.closest(".grab,.pkgrab,.mhead,.xph,.pkh,.bt");
    if (!handle) {
      if (sh.classList.contains("cps") || t.closest("input[type=range],textarea")) return;
      for (let n = t; n && n !== sh.parentElement; n = n.parentElement) if (n.scrollTop > 0) return;
    }
    d = { sh, x: e.touches[0].clientX, y: e.touches[0].clientY, at: e.timeStamp, dy: 0, on: false };
  }, { passive: true });
  addEventListener("touchmove", e => {
    if (!d) return;
    const x = e.touches[0].clientX - d.x, y = e.touches[0].clientY - d.y;
    if (!d.on) {
      if (Math.abs(x) < 8 && Math.abs(y) < 8) { if (y > 0 && e.cancelable) e.preventDefault(); return }
      if (y <= 0 || Math.abs(x) > y) { d = null; return }
      d.on = true; d.sh.style.animation = "none"; d.sh.style.transition = "none";
    }
    if (e.cancelable) e.preventDefault();
    d.dy = Math.max(0, y); d.sh.style.transform = `translateY(${d.dy}px)`;
  }, { passive: false });
  const end = e => {
    const g = d; d = null; if (!g || !g.on) return;
    const sh = g.sh, shut = e.type === "touchend" && (g.dy > Math.min(130, sh.offsetHeight / 3) || (g.dy > 40 && g.dy / (e.timeStamp - g.at) > .55));
    sh.style.transition = "transform .2s ease-out";
    if (!shut) { sh.style.transform = "translateY(0)"; setTimeout(() => { sh.style.transition = ""; sh.style.transform = "" }, 220); return }
    sh.style.transform = "translateY(105%)";
    const bg = sh.closest(".scrim,.sheet,.pk");
    setTimeout(() => { if (!bg || !bg.isConnected) return; (bg.matches(".scrim") ? bg : bg.querySelector(".bsx,.pkscrim"))?.click() }, 180);
  };
  addEventListener("touchend", end); addEventListener("touchcancel", end);
})();

/* Button rows show whole buttons only: group them into sets that fit, stretch each set to the full row, and snap one set per swipe. */
(function () {
  const ROWS = ".chips:not(.tw),.fxchips,.wsrow,.smchips";
  function fit(row) {
    const cs = getComputedStyle(row), pl = parseFloat(cs.paddingLeft) || 0, W = row.clientWidth - pl - (parseFloat(cs.paddingRight) || 0);
    if (W < 40) return; /* not on screen yet */
    const all = [...row.children], gap = parseFloat(cs.columnGap) || 0, half = (W - gap) / 2; /* no button is ever longer than half the row */
    all.forEach(b => Object.assign(b.style, { flex: "0 0 auto", minWidth: "0", maxWidth: "none", marginRight: "", paddingLeft: "", paddingRight: "", whiteSpace: "", lineHeight: "", scrollSnapAlign: "none", scrollSnapStop: "" }));
    const items = all.filter(b => b.offsetWidth), wide = items.map(b => {
      let w = b.getBoundingClientRect().width;
      if (w > half) { Object.assign(b.style, { paddingLeft: "8px", paddingRight: "8px" }); w = b.getBoundingClientRect().width; if (w > half) Object.assign(b.style, { whiteSpace: "normal", lineHeight: "1.2" }) }
      return Math.min(w, half);
    }), sets = [];
    let used = 0;
    items.forEach((b, i) => { const w = wide[i]; if (!sets.length || used + gap + w > W + .5) { sets.push([]); used = w } else used += gap + w; sets[sets.length - 1].push([b, w]) });
    sets.forEach(set => {
      let spare = W - gap * (set.length - 1) - set.reduce((t, x) => t + x[1], 0);
      for (let n = 0; n < 4 && spare > .5; n++) { const room = set.filter(x => x[1] < half - .5); if (!room.length) break; const add = spare / room.length; room.forEach(x => { const a = Math.min(add, half - x[1]); x[1] += a; spare -= a }) }
      set.forEach(([b, w], i) => Object.assign(b.style, { flex: "0 0 " + w + "px", minWidth: w + "px", maxWidth: w + "px", justifyContent: "center", textAlign: "center", scrollSnapAlign: i ? "none" : "start", scrollSnapStop: i ? "" : "always" }));
      if (spare > .5) set[set.length - 1][0].style.marginRight = spare + "px"; /* keeps the next set starting on its own page */
    });
    row.dataset.fit = W; row.style.scrollPaddingLeft = pl + "px";
    /* open on the set that holds the chosen button */
    const at = sets.findIndex(set => set.some(([b]) => b.classList.contains("on")));
    if (at > 0) row.scrollLeft = at * (W + gap);
  }
  window.fitRows = force => document.querySelectorAll(ROWS).forEach(row => { if (force || !row.dataset.fit) { const x = row.scrollLeft; fit(row); if (force) row.scrollLeft = x } });
  /* parts of a screen that redraw by themselves */
  new MutationObserver(() => window.fitRows()).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener("resize", () => window.fitRows(true));
  document.fonts?.ready.then(() => window.fitRows(true));
  document.fonts?.addEventListener?.("loadingdone", () => window.fitRows(true));
})();

/* Nothing is deleted or removed without asking first. */
(function () {
  const ASK = {
    delcol: "Remove this colour and its photos?", delph: "Remove this photo?", delbanner: "Remove this from the banner?", delstory: "Remove this from the story?", rmstory: "Remove the story picture?",
    galdel: "Delete this tile?", catdel: "Delete this category?", dellogo: "Remove the logo?", delreceipt: "Remove this receipt photo?", lrm: "Remove this item from the cart?", lq: "Remove this item from the cart?",
    delheld: "Delete this held cart?", qdel: "Remove this item from the quotation?", revph: "Remove this photo?", stkcolx: "Remove this colour?", layreset: "Reset the layout to the original?", resetdemo: "Reset the demo data?"
  };
  const BACT = { dline: "Remove this item from the purchase?", dcharge: "Remove this cost?" };
  const SEL = "[data-act],[data-bact],[data-smnd],[data-sattx],[data-aidel]";
  const question = el => {
    const d = el.dataset;
    if (d.smnd !== undefined) return "Delete this note?";
    if (d.sattx !== undefined) return "Remove this attachment?";
    if (d.aidel !== undefined) return "Remove the AI key?";
    if (d.bact !== undefined) return BACT[d.bact];
    if (d.act === "lq") { const [i, n] = String(d.v).split(":").map(Number); return n < 0 && S.cart[i] && S.cart[i].qty + n < 1 ? ASK.lq : "" }
    return ASK[d.act];
  };
  let pass = false;
  addEventListener("click", async e => {
    if (pass) return;
    const el = e.target.closest?.(SEL); if (!el) return;
    const q = question(el); if (!q) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const again = el.tagName + [...el.attributes].filter(a => a.name.startsWith("data-")).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join("");
    if (!(await askConfirm(q, /^Reset/.test(q) ? "Reset" : /^Remove/.test(q) ? "Remove" : "Delete"))) return;
    const t = el.isConnected ? el : document.querySelector(again); if (!t) return;
    pass = true; try { t.click() } finally { pass = false }
  }, true);
})();
