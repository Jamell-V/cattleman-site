/* In-app update card, under Smart Analysis. Only shows inside the Android app, when the website holds a newer build. */
(function () {
  const app = window.CMApp;
  let latest = 0, state = "", pct = 0, off = 0;
  try { off = +localStorage.getItem("cm_updoff") || 0 } catch (e) { }
  const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const body = () => {
    if (!latest || latest === off) return "";
    const n = "1.0." + latest;
    const [t, d] = state === "downloading" ? ["Downloading CATTLEMAN Manager " + n, pct + "%"]
      : state === "installing" ? ["Installing " + n, "The app will close. Open it again."]
      : state === "install" ? ["CATTLEMAN Manager " + n + " is ready", "Tap to install"]
      : state === "permission" ? ["Allow installing updates", "Turn it on, come back, then tap here again"]
      : state === "failed" ? ["The update didn't finish", "Tap to try again"]
      : ["CATTLEMAN Manager " + n + " is available", "Tap to update"];
    const busy = state === "downloading" || state === "installing";
    return `<div class="updc"><button class="updgo" data-upd="go"${busy ? " disabled" : ""}>${svg('<circle cx="12" cy="12" r="9"/><path d="M12 16V8M8.5 11.5 12 8l3.500 3.500"/>')}<span><b>${t}</b><small>${d}</small></span></button>`
      + (busy ? `<i class="updbar"><i style="width:${pct}%"></i></i>` : `<button class="updx" data-upd="x" aria-label="Dismiss">${svg('<path d="M6 6l12 12M18 6 6 18"/>')}</button>`) + `</div>`;
  };
  window.updCard = () => `<div id="upd">${body()}</div>`;
  const paint = () => { const e = document.getElementById("upd"); if (e) e.innerHTML = body() };
  /* the app reports download progress here */
  window.cmUpdate = (s, p) => { state = s; pct = p || 0; paint() };
  if (!app || !app.version) return;
  document.addEventListener("click", ev => {
    const b = ev.target.closest && ev.target.closest("[data-upd]"); if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    if (b.dataset.upd === "x") { off = latest; try { localStorage.setItem("cm_updoff", off) } catch (e) { } paint() }
    else if (state !== "downloading" && state !== "installing") app.update();
  }, true);
  let at = 0;
  const check = () => {
    if (Date.now() - at < 60000) return; at = Date.now();
    fetch("../app/version.json?t=" + at, { cache: "no-store" }).then(r => r.ok ? r.json() : null)
      .then(j => { latest = j && j.build > app.version() ? j.build : 0; paint() }).catch(() => { });
  };
  check();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check() });
  document.addEventListener("click", check);
})();
