/* Pretty pickers and confirm dialogs: replace the phone's plain system pop-ups */
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let open = null;
  const buzz = () => { try { navigator.vibrate && navigator.vibrate(8) } catch (e) { } };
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
  try { history.replaceState({ cm: 0 }, ""); history.pushState({ cm: 1 }, "") } catch (e) { return }
  let leaving = false;
  addEventListener("popstate", () => {
    if (leaving) return;
    const keep = () => { try { history.pushState({ cm: 1 }, "") } catch (e) { } };
    if (typeof S === "undefined") return;
    if (S.modal) { S.modal = null; render(); return keep() }
    if (S.sheet) { S.sheet = null; render(); return keep() }
    if (S.stack && S.stack.length) { S.stack.pop(); render(); scrollTo(0, 0); return keep() }
    if (S.tab && S.tab !== "home") { S.tab = "home"; render(); scrollTo(0, 0); return keep() }
    leaving = true; history.back();
  });
})();
