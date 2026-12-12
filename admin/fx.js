/* ===== Currency rates (to Kwacha), converter, and business calculators ===== */
const FXTOP = [["USD", "US Dollar", "🇺🇸"], ["EUR", "Euro", "🇪🇺"], ["GBP", "British Pound", "🇬🇧"], ["ZAR", "South African Rand", "🇿🇦"], ["CNY", "Chinese Yuan", "🇨🇳"], ["AED", "UAE Dirham", "🇦🇪"]];
const FXMORE = [["ZMW", "Zambian Kwacha", "🇿🇲"], ["INR", "Indian Rupee", "🇮🇳"], ["KES", "Kenyan Shilling", "🇰🇪"], ["TZS", "Tanzanian Shilling", "🇹🇿"], ["BWP", "Botswana Pula", "🇧🇼"], ["MWK", "Malawian Kwacha", "🇲🇼"], ["NGN", "Nigerian Naira", "🇳🇬"], ["CAD", "Canadian Dollar", "🇨🇦"], ["AUD", "Australian Dollar", "🇦🇺"], ["JPY", "Japanese Yen", "🇯🇵"], ["CHF", "Swiss Franc", "🇨🇭"], ["TRY", "Turkish Lira", "🇹🇷"]];
const FXALL = [FXMORE[0], ...FXTOP, ...FXMORE.slice(1)];
const FXHOUR = 3600e3;
const FX = { tab: "rates", amt: "100", from: "USD", to: "ZMW", calc: { e: "", r: "", h: "" }, bt: "margin", b: {}, loading: false, err: "", rates: null, at: 0, prev: null };
try { const c = JSON.parse(localStorage.getItem("cm_fx") || "null"); if (c && c.rates) { FX.rates = c.rates; FX.at = c.at; FX.prev = c.prev || null } } catch (e) { }
const fxName = c => (FXALL.find(x => x[0] === c) || [c, c, "🏳️"]);
/* units of ZMW for 1 unit of currency c */
const fxZ = (c, R = FX.rates) => R && R.ZMW && R[c] ? R.ZMW / R[c] : 0;
const fxConv = (amt, a, b) => { if (!FX.rates || !FX.rates[a] || !FX.rates[b]) return NaN; return amt / FX.rates[a] * FX.rates[b] };
const fxN = (v, d = 2) => (+v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const fxNum = v => { const n = parseFloat(String(v ?? "").replace(/,/g, "")); return isNaN(n) ? 0 : n };
const fxTime = t => t ? new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "–";
async function fxLoad(force) {
  if (FX.loading) return; if (!force && FX.rates && Date.now() - FX.at < FXHOUR) return;
  if (!force && Date.now() - (FX.tried || 0) < 60e3) return; /* a failed try must not redraw the page over and over */
  FX.tried = Date.now();
  FX.loading = true; FX.err = ""; fxRedraw();
  try {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 12000);
    const r = await fetch("https://open.er-api.com/v6/latest/USD", { signal: ctl.signal }); clearTimeout(tm);
    const j = await r.json(); if (!j || !j.rates || !j.rates.ZMW) throw new Error("bad");
    FX.prev = FX.rates && FX.at && Date.now() - FX.at > 600e3 ? FX.rates : FX.prev; FX.rates = j.rates; FX.at = Date.now();
    try { localStorage.setItem("cm_fx", JSON.stringify({ rates: FX.rates, at: FX.at, prev: FX.prev })) } catch (e) { }
  } catch (e) { FX.err = FX.rates ? "Could not refresh. Showing the last saved rates." : "Could not load rates. Check your internet." }
  FX.loading = false; fxRedraw(); document.dispatchEvent(new Event("fxrates"));
}
function fxRedraw() { if (typeof S !== "undefined" && S.stack?.at(-1)?.id === "fx" && typeof rr === "function") { const y = scrollY; rr(); scrollTo(0, y) } }
/* rates stay fresh everywhere in the app: on opening, on coming back to it, and every hour while it is open */
setTimeout(() => fxLoad(false), 1500);
setInterval(() => { if (!document.hidden) fxLoad(false) }, 60e3);
document.addEventListener("visibilitychange", () => { if (!document.hidden) fxLoad(false) });
addEventListener("online", () => fxLoad(false));

/* ---------- business tools ---------- */
const BT = {
  margin: { n: "Margin & markup", f: [["cost", "Cost price (ZMW)"], ["price", "Selling price (ZMW)"]], run: v => { const c = v.cost, p = v.price; if (!(p > 0)) return null; return [["Profit per item", "ZMW " + fxN(p - c), p - c >= 0 ? "g" : "r"], ["Margin", c || p ? fxN((p - c) / p * 100, 1) + "%" : "–"], ["Markup", c > 0 ? fxN((p - c) / c * 100, 1) + "%" : "–"]] } },
  price: { n: "Price a product", f: [["cost", "Cost price (ZMW)"], ["m", "Margin you want (%)", 45]], run: v => { if (!(v.cost > 0) || v.m >= 100 || v.m < 0) return null; const p = v.cost / (1 - v.m / 100); return [["Selling price", "ZMW " + fxN(p), "g"], ["Rounded up to 10", "ZMW " + fxN(Math.ceil(p / 10) * 10)], ["Profit per item", "ZMW " + fxN(p - v.cost)]] } },
  disc: { n: "Discount", f: [["price", "Price (ZMW)"], ["d", "Discount (%)", 10], ["cost", "Cost price (optional)"]], run: v => { if (!(v.price > 0)) return null; const f = v.price * (1 - v.d / 100), r = [["Customer pays", "ZMW " + fxN(f), "g"], ["Customer saves", "ZMW " + fxN(v.price - f)]]; if (v.cost > 0) r.push(["Profit after discount", "ZMW " + fxN(f - v.cost), f - v.cost >= 0 ? "g" : "r"], ["Margin after discount", fxN((f - v.cost) / f * 100, 1) + "%"]); return r } },
  vat: { n: "VAT (16%)", f: [["a", "Amount (ZMW)"], ["rate", "VAT rate (%)", 16]], sel: ["mode", [["add", "Add VAT"], ["rem", "Remove VAT"]]], run: (v, s) => { if (!(v.a > 0)) return null; const k = v.rate / 100; if (s.mode === "rem") { const net = v.a / (1 + k); return [["Price without VAT", "ZMW " + fxN(net), "g"], ["VAT inside", "ZMW " + fxN(v.a - net)]] } return [["Total with VAT", "ZMW " + fxN(v.a * (1 + k)), "g"], ["VAT", "ZMW " + fxN(v.a * k)]] } },
  imp: { n: "Import cost", f: [["p", "Price per item (foreign)"], ["q", "How many items", 1], ["ship", "Shipping total (ZMW)"], ["duty", "Duty & clearing (%)", 0], ["m", "Margin you want (%)", 45]], cur: 1, run: (v, s) => { const cur = s.cur || "USD", z = fxZ(cur); if (!(v.p > 0) || !z) return z ? null : [["Rates not loaded yet", "Open the Rates tab and refresh", "r"]]; const q = Math.max(1, v.q || 1), base = v.p * z * q, duty = base * v.duty / 100, tot = base + duty + v.ship, per = tot / q, sell = v.m < 100 ? per / (1 - v.m / 100) : 0; return [["Rate used", `1 ${cur} = ZMW ${fxN(z, 3)}`], ["Total landed cost", "ZMW " + fxN(tot)], ["Cost per item", "ZMW " + fxN(per), "g"], ["Sell at (" + v.m + "% margin)", "ZMW " + fxN(Math.ceil(sell / 10) * 10), "g"]] } },
  prof: { n: "Profit & break-even", f: [["u", "Items sold"], ["price", "Selling price (ZMW)"], ["cost", "Cost price (ZMW)"], ["exp", "Other expenses (ZMW)"]], run: v => { if (!(v.u > 0 && v.price > 0)) return null; const rev = v.u * v.price, gp = v.u * (v.price - v.cost), net = gp - v.exp, be = v.price > v.cost ? Math.ceil(v.exp / (v.price - v.cost)) : 0; return [["Revenue", "ZMW " + fxN(rev)], ["Gross profit", "ZMW " + fxN(gp)], ["Net profit", "ZMW " + fxN(net), net >= 0 ? "g" : "r"], ["Break-even", be ? be + " items to cover expenses" : "–"]] } }
};
const fxBV = id => { const t = BT[id], st = (FX.b[id] ||= {}); const v = {}; t.f.forEach(([k, , d]) => v[k] = st[k] === undefined ? (d ?? 0) : fxNum(st[k])); return [v, st] };
function fxBOut(id) { const [v, st] = fxBV(id), r = BT[id].run(v, st); return r ? r.map(([l, x, c]) => `<div class="fxr ${c || ""}"><span>${l}</span><b>${x}</b></div>`).join("") : '<p class="hint" style="margin:0;text-align:center">Fill in the numbers above to see the answer.</p>' }
function fxBusiness() {
  const id = FX.bt, t = BT[id], st = (FX.b[id] ||= {});
  return `<div class="fxchips">${Object.entries(BT).map(([k, x]) => `<button class="${k === id ? "on" : ""}" data-fxa="bt:${k}">${x.n}</button>`).join("")}</div>
  <div class="card fxcard">${t.sel ? `<div class="smseg lay">${t.sel[1].map(([v, l]) => `<button class="${(st[t.sel[0]] || t.sel[1][0][0]) === v ? "on" : ""}" data-fxa="bs:${t.sel[0]}=${v}">${l}</button>`).join("")}</div>` : ""}
  ${t.cur ? `<label class="f"><span>Currency</span><select data-fxs="bcur">${FXALL.filter(c => c[0] !== "ZMW").map(c => `<option value="${c[0]}" ${(st.cur || "USD") === c[0] ? "selected" : ""}>${c[2]} ${c[0]} · ${c[1]}</option>`).join("")}</select></label>` : ""}
  ${t.f.map(([k, l, d]) => `<label class="f"><span>${l}</span><input type="text" inputmode="decimal" data-fxi="b:${k}" value="${esc(st[k] ?? (d !== undefined ? d : ""))}" placeholder="0"></label>`).join("")}</div>
  <div class="card fxres" id="fxout">${fxBOut(id)}</div>`;
}
/* ---------- calculator ---------- */
const FXKEYS = [["AC", "fn"], ["⌫", "fn"], ["%", "fn"], ["÷", "op"], ["7"], ["8"], ["9"], ["×", "op"], ["4"], ["5"], ["6"], ["−", "op"], ["1"], ["2"], ["3"], ["+", "op"], ["0", "z"], [".", ""], ["=", "eq"]];
function fxEval(e) {
  let s = e.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/(\d+(?:\.\d+)?)%/g, "($1/100)"); if (!/^[\d+\-*/.()\s]+$/.test(s) || !s.trim()) return NaN;
  s = s.replace(/[+\-*/.]+$/, ""); try { const r = Function('"use strict";return(' + s + ")")(); return isFinite(r) ? Math.round(r * 1e9) / 1e9 : NaN } catch (x) { return NaN }
}
function fxCalc() {
  const c = FX.calc;
  return `<div class="card fxcalc"><div class="fxd"><small id="fxh">${esc(c.h)}</small><b id="fxe">${esc(c.e || c.r || "0")}</b></div>
  <div class="fxk">${FXKEYS.map(([k, cl]) => `<button class="${cl}" data-fxk="${k}">${k}</button>`).join("")}</div>
  <div class="smact" style="margin-top:12px"><button class="smbtn" data-fxa="tocv">Convert this amount</button></div></div>`;
}
function fxKey(k) {
  const c = FX.calc, ops = "+−×÷";
  if (k === "AC") { c.e = ""; c.r = ""; c.h = "" }
  else if (k === "⌫") c.e = c.e.slice(0, -1);
  else if (k === "=") { const r = fxEval(c.e); if (!isNaN(r)) { c.h = c.e + " ="; c.e = ""; c.r = String(r); c.e = String(r); c.fresh = 1 } }
  else {
    if (c.fresh && !ops.includes(k) && k !== "%") c.e = ""; c.fresh = 0;
    if (ops.includes(k)) { if (!c.e) { if (k === "−") c.e = "−"; return fxCDraw() } if (ops.includes(c.e.slice(-1))) c.e = c.e.slice(0, -1) }
    if (k === "." && /\.\d*$/.test(c.e)) return fxCDraw(); if (k === "%" && !/[\d)]$/.test(c.e)) return fxCDraw();
    c.e += k;
  }
  fxCDraw();
}
function fxCDraw() { const c = FX.calc, e = document.getElementById("fxe"), h = document.getElementById("fxh"); if (e) { e.textContent = c.e ? c.e.replace(/(\d+)(?=(\d{3})+(?!\d))/g, m => m).toString() : "0"; e.scrollLeft = 1e5 } if (h) { const live = c.e && !c.fresh ? fxEval(c.e) : NaN; h.textContent = !isNaN(live) && /[+\-×÷−*/%]/.test(c.e.slice(1)) ? "= " + fxN(live, 2).replace(/\.00$/, "") : c.h } }
/* ---------- tabs ---------- */
function fxRates() {
  const R = FX.rates;
  if (!R) return `<div class="card fxempty">${FX.loading ? "Loading rates…" : esc(FX.err || "No rates yet.")}<br><button class="btn sm" style="margin-top:12px" data-fxa="refresh">Try again</button></div>`;
  return `<div class="fxlist">${FXTOP.map(([c, n, f]) => { const z = fxZ(c), pz = FX.prev ? fxZ(c, FX.prev) : 0, ch = pz ? (z - pz) / pz * 100 : 0; return `<button class="card fxrow" data-fxa="pick:${c}"><span class="fl">${f}</span><span class="m"><b>${c}</b><small>${n}</small></span><span class="v"><b>K ${fxN(z, z < 1 ? 4 : 2)}</b><small class="${ch > 0.005 ? "up" : ch < -0.005 ? "dn" : ""}">${pz && Math.abs(ch) > 0.005 ? (ch > 0 ? "▲ " : "▼ ") + fxN(Math.abs(ch), 2) + "%" : "per 1 " + c}</small></span></button>` }).join("")}</div>
  <p class="hint" style="text-align:center">Rates are for 1 unit of each currency in Kwacha. Tap one to convert.</p>`;
}
function fxConvert() {
  const a = fxNum(FX.amt), out = fxConv(a, FX.from, FX.to), rate = fxConv(1, FX.from, FX.to), opts = s => FXALL.map(c => `<option value="${c[0]}" ${s === c[0] ? "selected" : ""}>${c[2]} ${c[0]} · ${c[1]}</option>`).join("");
  return `<div class="card fxcard"><label class="f"><span>Amount</span><input type="text" inputmode="decimal" data-fxi="amt" value="${esc(FX.amt)}" placeholder="0" style="font-size:26px;font-weight:800"></label>
  <label class="f"><span>From</span><select data-fxs="from">${opts(FX.from)}</select></label>
  <div class="fxswap"><button data-fxa="swap" aria-label="Swap currencies">${ic("sync")}</button></div>
  <label class="f"><span>To</span><select data-fxs="to">${opts(FX.to)}</select></label></div>
  <div class="card fxres"><div class="fxbig" id="fxcv">${isNaN(out) ? "–" : fxN(out, out < 10 ? 4 : 2)}<small>${FX.to}</small></div><p class="hint" id="fxrt" style="text-align:center;margin:4px 0 0">${isNaN(rate) ? "Rates not loaded" : `1 ${FX.from} = ${fxN(rate, rate < 1 ? 4 : 2)} ${FX.to}`}</p></div>
  <div class="fxchips" style="margin-top:12px">${[["USD", "ZMW"], ["ZMW", "USD"], ["EUR", "ZMW"], ["GBP", "ZMW"], ["ZAR", "ZMW"], ["CNY", "ZMW"]].map(([a, b]) => `<button data-fxa="pair:${a}:${b}">${a} → ${b}</button>`).join("")}</div>`;
}
function fxPage() {
  fxLoad(false);
  const tabs = [["rates", "Rates"], ["conv", "Convert"], ["calc", "Calculator"], ["biz", "Business"]], R = FX.rates;
  const body = FX.tab === "rates" ? fxRates() : FX.tab === "conv" ? fxConvert() : FX.tab === "calc" ? fxCalc() : fxBusiness();
  return pageBar("Currency & calculator") + `<main style="padding-top:8px"><div class="fxhead"><div><small>Live rates to Kwacha</small><b>${FX.loading ? "Updating…" : R ? "Updated " + fxTime(FX.at) : "Not loaded"}</b><small class="fxnext">${R && !FX.loading ? "Refreshes every hour" : ""}</small></div><button class="fxref${FX.loading ? " spin" : ""}" data-fxa="refresh" aria-label="Refresh rates">${ic("sync")}</button></div>
  ${FX.err && R ? `<p class="hint" style="color:#e11d48;margin:0 2px 8px">${esc(FX.err)}</p>` : ""}
  <div class="smseg fxtabs">${tabs.map(([k, l]) => `<button class="${FX.tab === k ? "on" : ""}" data-fxa="tab:${k}">${l}</button>`).join("")}</div>${body}</main>`;
}
/* ---------- events ---------- */
document.addEventListener("click", e => {
  const k = e.target.closest("[data-fxk]"); if (k) { fxKey(k.dataset.fxk); return }
  const b = e.target.closest("[data-fxa]"); if (!b) return; const [a, x, y] = b.dataset.fxa.split(":");
  if (a === "tab") { FX.tab = x; rr(); return }
  if (a === "refresh") { fxLoad(true); return }
  if (a === "pick") { FX.from = x; FX.to = "ZMW"; FX.tab = "conv"; rr(); return }
  if (a === "pair") { FX.from = x; FX.to = y; rr(); return }
  if (a === "swap") { [FX.from, FX.to] = [FX.to, FX.from]; rr(); return }
  if (a === "bt") { FX.bt = x; rr(); return }
  if (a === "bs") { const [kk, vv] = x.split("="); (FX.b[FX.bt] ||= {})[kk] = vv; fxBRedraw(); return }
  if (a === "tocv") { const r = FX.calc.fresh ? fxNum(FX.calc.e) : fxEval(FX.calc.e); if (isNaN(r)) return toast("Work out a number first"); FX.amt = String(r); FX.tab = "conv"; rr(); return }
});
function fxBRedraw() { const o = document.getElementById("fxout"); if (o) o.innerHTML = fxBOut(FX.bt); document.querySelectorAll(".fxcard .smseg button").forEach(b => { const [kk, vv] = (b.dataset.fxa || "").slice(3).split("="); if (b.dataset.fxa?.startsWith("bs:")) b.classList.toggle("on", ((FX.b[FX.bt] ||= {})[kk] || BT[FX.bt].sel[1][0][0]) === vv) }) }
document.addEventListener("input", e => {
  const i = e.target.dataset.fxi; if (!i) return;
  if (i === "amt") { FX.amt = e.target.value; const a = fxNum(FX.amt), out = fxConv(a, FX.from, FX.to), el = document.getElementById("fxcv"); if (el) el.innerHTML = (isNaN(out) ? "–" : fxN(out, out < 10 ? 4 : 2)) + `<small>${FX.to}</small>`; return }
  if (i.startsWith("b:")) { (FX.b[FX.bt] ||= {})[i.slice(2)] = e.target.value; const o = document.getElementById("fxout"); if (o) o.innerHTML = fxBOut(FX.bt) }
});
document.addEventListener("change", e => {
  const s = e.target.dataset.fxs; if (!s) return;
  if (s === "from" || s === "to") { FX[s] = e.target.value; rr() } else if (s === "bcur") { (FX.b[FX.bt] ||= {}).cur = e.target.value; fxBRedraw() }
});

/* ---------- cost price paid in dollars or yuan ---------- */
const fcNote = p => !fxZ(p.ccur) && !p.crate ? "Getting today's rate…" : `1 ${p.ccur} = ${fxN(p.crate || fxZ(p.ccur), 4)} ZMW · ${S.sheet?.fxLive ? "updated " + fxTime(FX.at) : "rate saved with this product"}`;
function fcHTML(p) {
  const c = p.ccur || "ZMW";
  return `<div class="fclbl">I paid for it in</div><div class="smseg">${[["ZMW", "Kwacha"], ["USD", "US dollar"], ["CNY", "Yuan"]].map(([k, l]) => `<button type="button" class="${c === k ? "on" : ""}" data-act="ccur" data-v="${k}">${l}</button>`).join("")}</div>
  ${c === "ZMW" ? "" : `<label class="f"><span>Cost price in ${c === "USD" ? "US dollars ($)" : "Chinese yuan (¥)"}</span><input type="number" inputmode="decimal" min="0" data-fc value="${esc(p.cfor ?? "")}" placeholder="0.00"></label><small class="bnote" id="fcnote">${fcNote(p)}</small>`}`;
}
/* work out the kwacha cost from the foreign amount at the newest rate */
function fcApply() {
  const p = S.sheet.p, rate = fxZ(p.ccur); if (!S.sheet.fxLive || !rate) return;
  p.crate = +rate.toFixed(4); p.cost = fxNum(p.cfor) ? +(fxNum(p.cfor) * p.crate).toFixed(2) : 0;
  const box = document.querySelector('#sheet [data-f="cost"]'); if (box) box.value = p.cost || "";
  const n = document.getElementById("fcnote"); if (n) n.textContent = fcNote(p);
}
function fcPick(c) {
  const p = S.sheet.p;
  if (c === "ZMW") { delete p.ccur; delete p.cfor; delete p.crate; S.sheet.fxLive = false; return }
  if (p.ccur === c) return;
  p.ccur = c; delete p.crate; S.sheet.fxLive = true; fxLoad(false); fcApply();
}
document.addEventListener("input", e => {
  if (S.sheet?.type !== "edit") return;
  if (e.target.matches("[data-fc]")) { S.sheet.p.cfor = e.target.value; S.sheet.fxLive = true; fcApply() }
  else if (e.target.matches('#sheet [data-f="cost"]') && S.sheet.p.ccur) { /* typed in kwacha by hand: that wins */
    const p = S.sheet.p; delete p.cfor; delete p.crate; S.sheet.fxLive = false;
    const b = document.querySelector("#sheet [data-fc]"); if (b) b.value = ""; const n = document.getElementById("fcnote"); if (n) n.textContent = "Using the kwacha amount you typed";
  }
});
/* when newer rates arrive, open forms that are not yet saved follow them */
document.addEventListener("fxrates", () => {
  if (S.sheet?.type === "edit" && S.sheet.p.ccur) fcApply();
  const d = S.sheet?.type === "rec" && S.sheet.d, r = d && d.kind === "expense" && d.r;
  if (r && r.cur && r.cur !== "ZMW" && !r.rateOwn && !r.id && fxZ(r.cur)) { r.rate = +fxZ(r.cur).toFixed(4); keepSheet() }
});
