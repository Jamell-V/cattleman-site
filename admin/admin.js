"use strict";
/* CATTLEMAN Manager: dashboard, products, orders. Talks to Supabase when ../config.js is filled in, otherwise runs a local demo. */
const CFG = window.CATTLEMAN || {};
const REMOTE = !!(CFG.supabaseUrl && CFG.anonKey);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const money = n => "ZMW " + Math.round(+n || 0).toLocaleString("en-US");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const CATLIST = CATS.map(c => ({ id: c.id, n: c.n }));
const catName = id => (CATLIST.find(c => c.id === id) || { n: id }).n;
const SIZESETS = { hats: SZ_HAT, boots: eu(39, 46), shirts: SZ_CL, belts: SZ_BELT, acc: OS };
const TYPE = { hats: "hat", boots: "boot", shirts: "shirt", belts: "belt", acc: "wallet" };
const FAMILIES = ["Black", "Blue", "Brown", "Cream", "Green", "Red", "Silver", "Tan", "White", "Grey", "Pink", "Burgundy"];
const STATUS = ["pending", "confirmed", "delivered", "cancelled"];
const COUNTED = ["confirmed", "delivered"];
const WA_SHOP = "260766127803";
let toastT;
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600) }
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const day = d => { const x = new Date(d); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0") };
const fmtDT = d => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const ago = d => { const m = (Date.now() - new Date(d)) / 60000; return m < 1 ? "just now" : m < 60 ? Math.floor(m) + " min ago" : m < 1440 ? Math.floor(m / 60) + " h ago" : Math.floor(m / 1440) + " d ago" };

/* ---------------- data layer ---------------- */
const api = REMOTE ? (() => {
  let sess = null;
  try { sess = JSON.parse(localStorage.getItem("cm_sess") || "null") } catch (e) { }
  const base = CFG.supabaseUrl.replace(/\/$/, "");
  const store = s => { sess = s; try { s ? localStorage.setItem("cm_sess", JSON.stringify(s)) : localStorage.removeItem("cm_sess") } catch (e) { } };
  async function refresh() {
    if (!sess?.refresh_token) throw new Error("login");
    const r = await fetch(base + "/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: { apikey: CFG.anonKey, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: sess.refresh_token }) });
    if (!r.ok) { store(null); throw new Error("login") }
    const j = await r.json(); store({ access_token: j.access_token, refresh_token: j.refresh_token, email: sess.email });
  }
  async function req(path, o = {}, retry = true) {
    if (!sess) throw new Error("login");
    const h = { apikey: CFG.anonKey, Authorization: "Bearer " + sess.access_token, ...(o.headers || {}) };
    if (o.json !== undefined) { h["Content-Type"] = "application/json"; o.body = JSON.stringify(o.json) }
    const r = await fetch(base + path, { method: o.method || "GET", headers: h, body: o.body });
    if (r.status === 401 && retry) { await refresh(); return req(path, o, false) }
    if (!r.ok) { let m = r.status + ""; try { const j = await r.json(); m = j.message || j.msg || m } catch (e) { } throw new Error(m) }
    const t = await r.text(); return t ? JSON.parse(t) : null;
  }
  const rowToP = r => ({ ...r.data, id: r.id, active: r.active, genders: r.genders || [], stock: r.stock || {}, sort: r.sort });
  return {
    demo: false,
    email: () => sess?.email,
    has: () => !!sess,
    async login(email, password) {
      const r = await fetch(base + "/auth/v1/token?grant_type=password", { method: "POST", headers: { apikey: CFG.anonKey, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error_description || j.msg || "Wrong email or password");
      store({ access_token: j.access_token, refresh_token: j.refresh_token, email });
    },
    logout() { store(null) },
    async products() { return (await req("/rest/v1/products?select=*&order=sort.asc")).map(rowToP) },
    async saveProduct(p) {
      const { id, active, genders, stock, sort, ...data } = p; delete data.i; delete data.out; delete data.genders;
      await req("/rest/v1/products", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, json: { id, data, stock, genders, active, sort: sort ?? 0, updated_at: new Date().toISOString() } });
    },
    async deleteProduct(id) { await req("/rest/v1/products?id=eq." + encodeURIComponent(id), { method: "DELETE" }) },
    async settings() { const r = await req("/rest/v1/settings?select=value&key=eq.site"); return r[0]?.value || {} },
    async saveSettings(v) { await req("/rest/v1/settings", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, json: { key: "site", value: v, updated_at: new Date().toISOString() } }) },
    async orders() { return req("/rest/v1/orders?select=*&order=created_at.desc&limit=2000") },
    async records(kind) { return (await req("/rest/v1/records?select=*&kind=eq." + kind + "&order=created_at.desc&limit=2000")).map(r => ({ ...r.data, id: r.id, created_at: r.created_at })) },
    async saveRecord(kind, r) { const { id, created_at, ...data } = r; if (id) await req("/rest/v1/records?id=eq." + id, { method: "PATCH", headers: { Prefer: "return=minimal" }, json: { data } }); else await req("/rest/v1/records", { method: "POST", headers: { Prefer: "return=minimal" }, json: { kind, data } }) },
    async deleteRecord(id) { await req("/rest/v1/records?id=eq." + id, { method: "DELETE" }) },
    async setStatus(id, status) { await req("/rest/v1/rpc/set_order_status", { method: "POST", json: { oid: id, new_status: status } }) },
    async addSale(o) {
      const r = await req("/rest/v1/orders", { method: "POST", headers: { Prefer: "return=representation" }, json: { ...o, status: "pending", source: "manual" } });
      await this.setStatus(r[0].id, "confirmed");
    },
    async upload(blob) {
      const path = "p/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ".jpg";
      await req("/storage/v1/object/product-photos/" + path, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
      return base + "/storage/v1/object/public/product-photos/" + path;
    }
  };
})() : (() => {
  /* Demo mode: everything lives in this browser only, with sample data so you can try every screen. */
  let db; try { db = JSON.parse(localStorage.getItem("cm_demo") || "null") } catch (e) { }
  if (!db) {
    const products = P.map((p, i) => { const { i: _i, out, ...d } = p; const stock = {}; p.col.forEach((c, ci) => p.sz.forEach(s => { stock[ci + "|" + s] = out.includes(s) ? 0 : 3 + ((i * 7 + ci * 3 + s.length) % 9) })); return { ...d, id: p.id, active: true, genders: p.genders || [], stock, sort: i } });
    const orders = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const names = ["Mwansa K.", "Chanda M.", "Natasha B.", "Joseph P.", "Thandiwe Z.", "Brian S.", "Mutale C.", "Esther L."];
    for (let d = 59; d >= 0; d--) { const n = Math.floor(rnd() * 3) + (d < 20 ? 1 : 0); for (let k = 0; k < n; k++) {
      const items = []; for (let q = Math.ceil(rnd() * 2); q > 0; q--) { const p = products[Math.floor(rnd() * products.length)]; items.push({ id: p.id, name: p.n, cat: p.cat, ci: 0, colour: p.col[0].n, size: p.sz[0], qty: 1 + Math.floor(rnd() * 2), price: p.price }) }
      const sub = items.reduce((s, x) => s + x.qty * x.price, 0), t = new Date(Date.now() - d * 864e5 - rnd() * 6e7);
      const st = d < 2 && rnd() < .5 ? "pending" : rnd() < .08 ? "cancelled" : d > 3 ? "delivered" : "confirmed";
      orders.push({ id: "d" + orders.length, created_at: t.toISOString(), status: st, source: rnd() < .7 ? "website" : "manual", customer_name: names[Math.floor(rnd() * names.length)], phone: "+260 97" + Math.floor(1000000 + rnd() * 8999999), address: "Lusaka", delivery: "lusaka", delivery_fee: 50, subtotal: sub, total: sub + 50, note: "", items, stock_applied: false });
    } }
    const today = Date.now(), dd = n => day(today - n * 864e5);
    const records = [["expense", 1200, "Rent", "Shop rent", 3], ["expense", 450, "Transport", "Courier to Kitwe", 6], ["expense", 300, "Marketing", "Facebook ads", 9], ["expense", 180, "Packaging", "Boxes and tape", 12], ["expense", 900, "Stock", "Restock belts", 20], ["supplier", "Lusaka Leather Works", "+260 97 1234567", "Belts, wallets", 0]].map((r, i) => r[0] === "expense" ? { id: "r" + i, kind: "expense", amount: r[1], cat: r[2], note: r[3], date: dd(r[4]), created_at: new Date(today - r[4] * 864e5).toISOString() } : { id: "r" + i, kind: "supplier", name: r[1], phone: r[2], note: r[3], created_at: new Date().toISOString() });
    products.slice(0, 2).forEach((p, k) => { p.preorder = 1; p.eta = "Jan 2027"; p.cost = Math.round(p.price * .55); p.stock = {} });
    products.slice(2).forEach(p => p.cost = Math.round(p.price * .55));
    db = { products, orders, records };
  }
  const save = () => { try { localStorage.setItem("cm_demo", JSON.stringify(db)) } catch (e) { toast("Browser storage is full. Delete some demo photos.") } };
  const adj = (o, dir) => o.items.forEach(it => { const p = db.products.find(x => x.id === it.id), k = (it.ci || 0) + "|" + it.size; if (p && k in p.stock) p.stock[k] = Math.max(0, p.stock[k] - dir * it.qty) });
  return {
    demo: true, email: () => "demo", has: () => true, async login() { }, logout() { },
    async products() { return structuredClone(db.products) },
    async saveProduct(p) { const i = db.products.findIndex(x => x.id === p.id); const c = structuredClone(p); if (i < 0) { c.sort = db.products.length; db.products.push(c) } else db.products[i] = c; save() },
    async deleteProduct(id) { db.products = db.products.filter(p => p.id !== id); save() },
    async settings() { return structuredClone(db.settings || {}) },
    async saveSettings(v) { db.settings = structuredClone(v); save() },
    async records(kind) { return structuredClone((db.records || []).filter(r => r.kind === kind)).sort((a, b) => b.created_at.localeCompare(a.created_at)) },
    async saveRecord(kind, r) { db.records ||= []; const c = structuredClone(r); if (c.id) { const i = db.records.findIndex(x => x.id === c.id); db.records[i] = { ...db.records[i], ...c } } else db.records.push({ ...c, id: "r" + Date.now(), kind, created_at: new Date().toISOString() }); save() },
    async deleteRecord(id) { db.records = (db.records || []).filter(r => r.id !== id); save() },
    async orders() { return structuredClone(db.orders).sort((a, b) => b.created_at.localeCompare(a.created_at)) },
    async setStatus(id, status) { const o = db.orders.find(x => x.id === id); if (COUNTED.includes(status) && !o.stock_applied) { adj(o, 1); o.stock_applied = true } else if (!COUNTED.includes(status) && o.stock_applied) { adj(o, -1); o.stock_applied = false } o.status = status; save() },
    async addSale(o) { const r = { ...o, id: "m" + Date.now(), created_at: new Date().toISOString(), status: "pending", source: "manual", stock_applied: false }; db.orders.push(r); save(); await this.setStatus(r.id, "confirmed") },
    async upload(blob) { return new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(blob) }) }
  };
})();

/* ---------------- state ---------------- */
const S = { rec: { expense: [], supplier: [] }, recErr: false, page: null, settings: {}, tab: "dash", range: 30, products: [], orders: [], pq: "", cq: "", pcat: "all", ost: "pending", sheet: null, loading: true, err: "" };
const stockTotal = p => Object.values(p.stock || {}).reduce((s, n) => s + (+n || 0), 0);
const tracked = p => p.stock && Object.keys(p.stock).length > 0;
async function load() {
  S.loading = true; render();
  try { [S.products, S.orders] = await Promise.all([api.products(), api.orders()]); S.settings = await api.settings().catch(() => S.settings); S.err = "";
    try { S.rec.expense = await api.records("expense"); S.rec.supplier = await api.records("supplier"); S.recErr = false } catch (e) { S.recErr = true } }
  catch (e) { if (e.message === "login") { api.logout(); } else S.err = "Could not load: " + e.message }
  S.loading = false; render();
}

/* ---------------- icons ---------------- */
const IC = {
  dash: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>', box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>', bag: '<path d="M5 8h14l-1 12H6zM9 8a3 3 0 016 0"/>', home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>', cart: '<path d="M3 4h2l2.4 11h10.2L20 8H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>', wallet: '<path d="M3 7a2 2 0 012-2h13v4M3 7v11a2 2 0 002 2h15V9H5a2 2 0 01-2-2z"/><circle cx="16.5" cy="14.5" r="1.2"/>', grid: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5a3 3 0 010 6M18 14c2 .6 3 2.4 3 5"/>', truck: '<path d="M2 6h11v10H2zM13 9h4l3 3v4h-7"/><circle cx="6" cy="18" r="1.6"/><circle cx="16.5" cy="18" r="1.6"/>', report: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"/>', plus: '<path d="M12 5v14M5 12h14"/>', sync: '<path d="M20 11a8 8 0 00-14-4L4 9M4 4v5h5M4 13a8 8 0 0014 4l2-2M20 20v-5h-5"/>', out: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>', dl: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>', web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', chev: '<path d="M9 5l7 7-7 7"/>', back: '<path d="M15 5l-7 7 7 7"/>', tag: '<path d="M3 12V4h8l10 10-8 8zM7.5 8.5h.01"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'
};
const ic = n => `<svg viewBox="0 0 24 24">${IC[n]}</svg>`;

/* ---------------- charts ---------------- */
function lineChart(vals, labels) {
  const W = 340, H = 170, pl = 8, pr = 8, pt = 12, pb = 22, max = Math.max(1, ...vals) * 1.1, n = vals.length;
  const x = i => pl + (n < 2 ? 0 : i * (W - pl - pr) / (n - 1)), y = v => pt + (H - pt - pb) * (1 - v / max);
  const pts = vals.map((v, i) => [x(i), y(v)]), path = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
  const area = path + `L${x(n - 1)} ${H - pb}L${x(0)} ${H - pb}Z`;
  const grid = [0, .5, 1].map(f => `<line x1="${pl}" x2="${W - pr}" y1="${y(max / 1.1 * f)}" y2="${y(max / 1.1 * f)}" stroke="#eadfce" stroke-dasharray="3 4"/><text x="${pl}" y="${y(max / 1.1 * f) - 3}">${f ? money(max / 1.1 * f).replace("ZMW ", "") : ""}</text>`).join("");
  const step = Math.ceil(n / 5), lab = labels.map((l, i) => i % step === 0 || i === n - 1 ? `<text x="${x(i)}" y="${H - 5}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}">${l}</text>` : "").join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily revenue">${grid}<path d="${area}" fill="#8a5636" opacity=".14"/><path d="${path}" fill="none" stroke="#8a5636" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>${lab}</svg>`;
}

/* ---------------- dashboard ---------------- */
function inRange(o, from, to) { const t = +new Date(o.created_at); return t >= from && t < to }
function quick() {
  const q = [["newsale", "cart", "New sale"], ["newp", "plus", "Add product"], ["newrec:expense", "wallet", "Expense"], ["page:preorder", "clock", "Pre-order"], ["page:customers", "users", "Customers"], ["page:reports", "report", "Reports"]];
  return `<div class="quick">${q.map(([k, i, l]) => { const [ac, v] = k.split(":"); return `<button data-act="${ac}" ${v ? `data-v="${v}"` : ""}><span>${ic(i)}</span>${l}</button>` }).join("")}</div>`;
}
function dashboard() {
  const R = S.range, now = new Date(); now.setHours(23, 59, 59, 999); const end = +now + 1, start = end - R * 864e5, pstart = start - R * 864e5;
  const cur = S.orders.filter(o => COUNTED.includes(o.status) && inRange(o, start, end)), prev = S.orders.filter(o => COUNTED.includes(o.status) && inRange(o, pstart, start));
  const rev = a => a.reduce((s, o) => s + +o.total, 0), units = a => a.reduce((s, o) => s + o.items.reduce((q, i) => q + i.qty, 0), 0);
  const exp = S.rec.expense.filter(x => { const t = +new Date(x.date + "T12:00"); return t >= start && t < end }), expT = exp.reduce((s, x) => s + (+x.amount || 0), 0);
  const cogs = cur.reduce((s, o) => s + o.items.reduce((q, i) => q + i.qty * (+(S.products.find(p => p.id === i.id)?.cost) || 0), 0), 0), profit = rev(cur) - cogs - expT;
  const r1 = rev(cur), r0 = rev(prev), pending = S.orders.filter(o => o.status === "pending");
  const delta = (a, b) => b ? `<i class="${a >= b ? "up" : "down"}">${a >= b ? "▲" : "▼"} ${Math.abs(Math.round((a - b) / b * 100))}% vs previous</i>` : `<i style="color:var(--mute)">no earlier data</i>`;
  const days = [], map = {}; for (let i = R - 1; i >= 0; i--) { const d = day(end - (i + 1) * 864e5 + 1); days.push(d); map[d] = 0 }
  cur.forEach(o => { const d = day(o.created_at); if (d in map) map[d] += +o.total });
  const vals = days.map(d => map[d]), labs = days.map(d => { const x = new Date(d + "T12:00"); return x.getDate() + " " + x.toLocaleString("en-GB", { month: "short" }) });
  const byCat = {}; cur.forEach(o => o.items.forEach(i => byCat[i.cat] = (byCat[i.cat] || 0) + i.qty * i.price));
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]), cmax = cats[0]?.[1] || 1;
  const byP = {}; cur.forEach(o => o.items.forEach(i => { (byP[i.id] ||= { n: i.name, q: 0, r: 0 }); byP[i.id].q += i.qty; byP[i.id].r += i.qty * i.price }));
  const top = Object.entries(byP).sort((a, b) => b[1].q - a[1].q).slice(0, 5);
  const low = S.products.filter(p => tracked(p) && p.active).map(p => ({ p, t: stockTotal(p) })).filter(x => x.t <= 5).sort((a, b) => a.t - b.t).slice(0, 6);
  const lowPre = 0;
  return quick() + `<div class="seg" role="tablist">${[7, 30, 90].map(n => `<button data-act="range" data-v="${n}" class="${R === n ? "on" : ""}">${n} days</button>`).join("")}</div>
  <div class="grid2" style="margin-top:14px">
    <div class="card kpi hero2"><small>Sales</small><b>${money(r1)}</b>${delta(r1, r0)}</div>
    <div class="card kpi hero2 pf"><small>Profit</small><b>${money(profit)}</b><i>after costs and expenses</i></div>
    <div class="card kpi" data-act="goto" data-v="exp"><small>Expenses</small><b>${money(expT)}</b><i style="color:var(--leather)">${exp.length} recorded →</i></div>
    <div class="card kpi"><small>Orders</small><b>${cur.length}</b>${delta(cur.length, prev.length)}</div>
    <div class="card kpi"><small>Items sold</small><b>${units(cur)}</b>${delta(units(cur), units(prev))}</div>
    <div class="card kpi" data-act="goto" data-v="orders"><small>Pending orders for you</small><b>${pending.length}</b><i style="color:var(--leather)">${pending.length ? "Needs your reply →" : "All caught up"}</i></div>
  </div>
  <div class="sec"><h2>Sales over time</h2><div class="card">${r1 || cur.length ? lineChart(vals, labs) : '<div class="empty">No confirmed sales in this period yet.</div>'}<div class="kv t" style="border:0;margin:0;padding-top:6px"><span>Average order</span><span>${cur.length ? money(r1 / cur.length) : "-"}</span></div></div></div>
  <div class="sec"><h2>Sales by category</h2><div class="card">${cats.length ? cats.map(([c, v]) => `<div class="hbar"><span>${esc(catName(c))}</span><span class="t"><i style="width:${v / cmax * 100}%"></i></span><b>${money(v)}</b></div>`).join("") : '<div class="empty">Nothing yet.</div>'}</div></div>
  <div class="sec"><h2>Best sellers</h2><div class="card">${top.length ? top.map(([id, x], i) => `<div class="kv"><span>${i + 1}. ${esc(x.n)}</span><span><b>${x.q}</b> sold · ${money(x.r)}</span></div>`).join("") : '<div class="empty">Nothing yet.</div>'}</div></div>
  <div class="sec"><h2>Low stock <button data-act="goto" data-v="products">All stock</button></h2><div class="card">${low.length ? low.map(x => `<button class="row" data-act="editp" data-id="${esc(x.p.id)}"><span class="th" style="${thumb(x.p)}"></span><span class="m"><b>${esc(x.p.n)}</b><small>${esc(catName(x.p.cat))}</small></span><span class="pill ${x.t ? "low" : "out"}">${x.t ? x.t + " left" : "Sold out"}</span></button>`).join("") : '<div class="empty">Nothing running low.</div>'}</div></div>
  <div class="sec"><h2>Latest orders <button data-act="goto" data-v="orders">See all</button></h2><div class="card">${S.orders.slice(0, 5).map(orderRow).join("") || '<div class="empty">No orders yet.</div>'}</div></div>`;
}
function thumb(p) { const c = p.col?.[0]; const u = c?.img?.[0]; return u ? `background-image:url('${/^(https?:|data:)/.test(u) ? u : "../" + u}')` : `background:${c?.c || "#e8dccb"}` }

/* ---------------- products ---------------- */
function products() {
  const q = S.pq.trim().toLowerCase(), list = S.products.filter(p => !p.preorder && (S.pcat === "all" || p.cat === S.pcat) && (!q || (p.n + " " + catName(p.cat)).toLowerCase().includes(q)));
  const tr = S.products.filter(p => !p.preorder && tracked(p)), units = tr.reduce((s, p) => s + stockTotal(p), 0), val = tr.reduce((s, p) => s + stockTotal(p) * (+p.cost || 0), 0), retail = tr.reduce((s, p) => s + stockTotal(p) * (+p.price || 0), 0), lowN = tr.filter(p => stockTotal(p) <= (+p.reorder || 5)).length;
  return `<div class="grid2" style="margin-bottom:12px"><div class="card kpi"><small>Items in stock</small><b>${units}</b><i style="color:var(--mute)">${S.products.filter(p => !p.preorder).length} products</i></div><div class="card kpi"><small>Stock value (cost)</small><b>${money(val)}</b><i style="color:var(--mute)">Retail ${money(retail)}</i></div></div>
  ${lowN ? `<div class="alert">${lowN} product${lowN > 1 ? "s are" : " is"} running low</div>` : ""}
  <input type="search" id="pq" placeholder="Search products…" value="${esc(S.pq)}">
  <div class="chips" style="margin-top:10px"><button class="chip ${S.pcat === "all" ? "on" : ""}" data-act="pcat" data-v="all">All (${S.products.filter(p => !p.preorder).length})</button>${CATLIST.map(c => `<button class="chip ${S.pcat === c.id ? "on" : ""}" data-act="pcat" data-v="${c.id}">${esc(c.n)}</button>`).join("")}</div>
  <div class="card" style="margin-top:12px;padding:6px 16px">${list.map(p => { const t = stockTotal(p); return `<div class="row" data-act="editp" data-id="${esc(p.id)}" role="button" tabindex="0"><span class="th" style="${thumb(p)}"></span><span class="m"><b>${esc(p.n)}</b><small>${money(p.price)} · ${esc(catName(p.cat))}</small><small>${tracked(p) ? (t ? t + " in stock" : "") : "Stock not tracked"} ${!p.active ? '<span class="pill hid">Hidden</span>' : tracked(p) && t === 0 ? '<span class="pill out">Sold out</span>' : tracked(p) && t <= 5 ? '<span class="pill low">Low</span>' : ""}</small></span><span>›</span></div>` }).join("") || '<div class="empty">No products found.</div>'}</div>
  <button class="fab" data-act="newp">＋ Add product</button>`;
}
function blankProduct(cat = "hats") {
  return { id: "", n: "", cat, price: 0, ty: TYPE[cat], isNew: 1, d: "", col: [{ n: "Black", f: "Black", c: "#262320", a: "#a98b5c", img: [] }], sz: [...SIZESETS[cat]], mat: [], care: "", tone: "#e8dccb", active: true, genders: ["men"], stock: {}, cost: 0, reorder: 5, preorder: 0, eta: "", _new: true };
}
function editor(p) {
  const sizeSet = [...new Set([...SIZESETS[p.cat], ...p.sz])];
  return `<div class="bar"><button class="x" data-act="close" aria-label="Close">‹</button><h2>${p._new ? (p.preorder ? "Add pre-order item" : "Add product") : "Edit product"}</h2></div><div class="in">
  <label class="f"><span>Product name</span><input type="text" data-f="n" value="${esc(p.n)}" placeholder="e.g. Rancher Felt Hat"></label>
  <div class="two"><label class="f"><span>Category</span><select data-f="cat">${CATLIST.map(c => `<option value="${c.id}" ${p.cat === c.id ? "selected" : ""}>${esc(c.n)}</option>`).join("")}</select></label>
  <label class="f"><span>Selling price (ZMW)</span><input type="number" inputmode="numeric" min="0" data-f="price" value="${p.price || ""}"></label></div>
  <div class="two"><label class="f"><span>Cost price (ZMW)</span><input type="number" inputmode="numeric" min="0" data-f="cost" value="${p.cost || ""}" placeholder="What you paid"></label>
  <label class="f"><span>Low-stock alert at</span><input type="number" inputmode="numeric" min="0" data-f="reorder" value="${p.reorder ?? 5}"></label></div>
  <div class="row" style="margin-top:10px"><span class="m"><b>Pre-order item</b><small>Not in stock yet. Customers can reserve it on the website.</small></span><button class="switch ${p.preorder ? "on" : ""}" data-act="toggle" data-v="preorder" aria-label="Pre-order"></button></div>
  ${p.preorder ? `<label class="f"><span>Expected arrival (shown on the website)</span><input type="text" data-f="eta" value="${esc(p.eta || "")}" placeholder="e.g. Late January"></label>` : ""}
  <label class="f"><span>Description</span><textarea data-f="d" placeholder="What makes this piece special?">${esc(p.d)}</textarea></label>
  <label class="f"><span>Details (one per line)</span><textarea data-f="mat" placeholder="Felt crown and brim&#10;Leather band">${esc((p.mat || []).join("\n"))}</textarea></label>
  <label class="f"><span>Care</span><input type="text" data-f="care" value="${esc(p.care)}" placeholder="Wipe clean with a damp cloth."></label>
  <div class="f" style="margin-top:14px"><span style="display:block;font-size:13px;font-weight:700;color:var(--mute);margin-bottom:6px">Shows under</span><div class="chips">${["men", "women", "kids"].map(g => `<button class="chip ${p.genders.includes(g) ? "on" : ""}" data-act="gender" data-v="${g}">${g[0].toUpperCase() + g.slice(1)}</button>`).join("")}</div></div>
  <div class="row" style="margin-top:6px"><span class="m"><b>Show "New" badge</b></span><button class="switch ${p.isNew ? "on" : ""}" data-act="toggle" data-v="isNew" aria-label="New badge"></button></div>
  <div class="row" style="margin-top:0"><span class="m"><b>Visible on website</b><small>Turn off to hide it without deleting.</small></span><button class="switch ${p.active ? "on" : ""}" data-act="toggle" data-v="active" aria-label="Visible"></button></div>
  <div class="sec"><h2>${p.preorder ? "Colours and photos" : "Colours, photos and stock"}</h2>
  ${p.col.map((c, ci) => `<div class="cc"><div class="two" style="grid-template-columns:1fr 58px 1fr"><label class="f" style="margin:0"><span>Colour name</span><input type="text" data-cf="${ci}:n" value="${esc(c.n)}"></label><label class="f" style="margin:0"><span>Swatch</span><input class="sw" type="color" data-cf="${ci}:c" value="${c.c}"></label><label class="f" style="margin:0"><span>Filter group</span><select data-cf="${ci}:f">${FAMILIES.map(f => `<option ${c.f === f ? "selected" : ""}>${f}</option>`).join("")}</select></label></div>
   <div class="photos">${(c.img || []).map((u, k) => `<div class="ph" style="background-image:url('${/^(https?:|data:)/.test(u) ? u : "../" + u}')"><button data-act="delph" data-v="${ci}:${k}" aria-label="Remove photo">×</button></div>`).join("")}<label class="add-ph" aria-label="Add photos">＋<input type="file" accept="image/*" multiple data-up="${ci}"></label></div>
   <div style="margin-top:12px;font-size:13px;font-weight:700;color:var(--mute);${p.preorder ? "display:none" : ""}">Stock per size</div><div class="stk" style="${p.preorder ? "display:none" : ""}">${p.sz.map(s => `<label>${esc(s)}<input type="number" inputmode="numeric" min="0" data-st="${ci}|${esc(s)}" value="${p.stock[ci + "|" + s] ?? 0}"></label>`).join("")}</div>
   ${p.col.length > 1 ? `<button class="btn bad sm" style="margin-top:12px" data-act="delcol" data-v="${ci}">Remove this colour</button>` : ""}</div>`).join("")}
  <button class="btn line wide" style="margin-top:12px" data-act="addcol">＋ Add another colour</button></div>
  <div class="sec"><h2>Sizes</h2><div class="sizes">${sizeSet.map(s => `<button class="chip ${p.sz.includes(s) ? "on" : ""}" data-act="size" data-v="${esc(s)}">${esc(s)}</button>`).join("")}</div>
  <div class="two" style="grid-template-columns:1fr auto;margin-top:10px"><input type="text" id="newsz" placeholder="Add a custom size"><button class="btn sm" data-act="addsize">Add</button></div></div>
  ${p._new ? "" : `<button class="btn bad wide" style="margin-top:28px" data-act="delp">Delete this product</button>`}
  </div><div class="foot"><button class="btn line" data-act="close">Cancel</button><button class="btn" data-act="savep">Save product</button></div>`;
}

/* ---------------- orders ---------------- */
function orderRow(o) {
  const n = o.items.reduce((s, i) => s + i.qty, 0);
  return `<button class="row" data-act="order" data-id="${o.id}"><span class="m"><b>${esc(o.customer_name || "Customer")} · ${money(o.total)}</b><small>${n} item${n > 1 ? "s" : ""} · ${ago(o.created_at)} · ${o.source === "manual" ? "entered by you" : "website"}</small></span><span class="pill ${o.status}">${o.status}</span></button>`;
}
function orders() {
  const cnt = s => S.orders.filter(o => o.status === s).length, list = S.ost === "all" ? S.orders : S.orders.filter(o => o.status === S.ost);
  return `<div class="chips">${["pending", "confirmed", "delivered", "cancelled", "all"].map(s => `<button class="chip ${S.ost === s ? "on" : ""}" data-act="ost" data-v="${s}">${s[0].toUpperCase() + s.slice(1)}${s === "all" ? "" : " (" + cnt(s) + ")"}</button>`).join("")}</div>
  <div class="card" style="margin-top:12px;padding:6px 16px">${list.map(orderRow).join("") || '<div class="empty">No orders here.</div>'}</div>
  <button class="fab" data-act="newsale">＋ Record sale</button>`;
}
function orderSheet(o) {
  const wa = (o.phone || "").replace(/\D/g, ""), next = { pending: [["confirmed", "Confirm order", "ok"], ["cancelled", "Cancel", "bad"]], confirmed: [["delivered", "Mark delivered", "ok"], ["cancelled", "Cancel", "bad"]], delivered: [["confirmed", "Back to confirmed", "line"]], cancelled: [["pending", "Reopen", "line"]] }[o.status];
  return `<div class="bar"><button class="x" data-act="close" aria-label="Close">‹</button><h2>Order</h2><span class="pill ${o.status}">${o.status}</span></div><div class="in">
  <div class="card" style="margin-top:14px"><b style="font-size:18px">${esc(o.customer_name || "Customer")}</b><p style="color:var(--mute)">${fmtDT(o.created_at)} · ${o.source === "manual" ? "entered by you" : "from website"}</p>
  ${o.phone ? `<p style="margin-top:8px">${esc(o.phone)}</p>` : ""}${o.address ? `<p style="color:var(--mute)">${esc(o.address)}</p>` : ""}${o.note ? `<p style="margin-top:8px"><i>${esc(o.note)}</i></p>` : ""}
  ${wa ? `<div class="two" style="margin-top:12px"><a class="btn line sm" href="tel:${esc(o.phone)}">Call</a><a class="btn ok sm" target="_blank" rel="noopener" href="https://wa.me/${wa}">WhatsApp</a></div>` : ""}</div>
  <div class="card" style="margin-top:12px">${o.items.map(i => `<div class="kv"><span>${esc(i.name)}<br><small style="color:var(--mute)">${esc(i.colour)}${i.size && i.size !== "One size" ? " · " + esc(i.size) : ""} × ${i.qty}</small></span><span>${money(i.price * i.qty)}</span></div>`).join("")}
  <div class="kv"><span>Subtotal</span><span>${money(o.subtotal)}</span></div><div class="kv"><span>Delivery</span><span>${o.delivery_fee ? money(o.delivery_fee) : "Free"}</span></div><div class="kv t"><span>Total</span><span>${money(o.total)}</span></div></div>
  <p style="color:var(--mute);font-size:13px;margin-top:10px">${o.stock_applied ? "Stock has been taken off for this order." : "Confirming this order will take the items off your stock."}</p>
  </div><div class="foot">${next.map(([s, l, c]) => `<button class="btn ${c}" data-act="status" data-id="${o.id}" data-v="${s}">${l}</button>`).join("")}</div>`;
}
function saleSheet(d) {
  const prods = S.products.filter(p => p.active);
  const total = d.lines.reduce((s, l) => { const p = S.products.find(x => x.id === l.id); return s + (p ? p.price * l.qty : 0) }, 0);
  return `<div class="bar"><button class="x" data-act="close" aria-label="Close">‹</button><h2>Record a sale</h2></div><div class="in">
  <p style="color:var(--mute);margin-top:14px">For sales you made in person or on WhatsApp. Stock goes down and it counts in your dashboard.</p>
  ${d.lines.map((l, i) => { const p = S.products.find(x => x.id === l.id) || prods[0]; return `<div class="cc"><label class="f" style="margin:0"><span>Product</span><select data-sl="${i}:id">${prods.map(x => `<option value="${esc(x.id)}" ${x.id === p.id ? "selected" : ""}>${esc(x.n)}</option>`).join("")}</select></label>
  <div class="two"><label class="f"><span>Colour</span><select data-sl="${i}:ci">${p.col.map((c, k) => `<option value="${k}" ${+l.ci === k ? "selected" : ""}>${esc(c.n)}</option>`).join("")}</select></label><label class="f"><span>Size</span><select data-sl="${i}:size">${p.sz.map(s => `<option ${l.size === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label></div>
  <div class="two"><label class="f"><span>Quantity</span><input type="number" min="1" inputmode="numeric" data-sl="${i}:qty" value="${l.qty}"></label><div class="f"><span>Line total</span><div style="padding:12px 0;font-weight:800">${money(p.price * l.qty)}</div></div></div>
  ${d.lines.length > 1 ? `<button class="btn bad sm" style="margin-top:10px" data-act="delline" data-v="${i}">Remove</button>` : ""}</div>` }).join("")}
  <button class="btn line wide" style="margin-top:12px" data-act="addline">＋ Add another item</button>
  <label class="f"><span>Customer name (optional)</span><input type="text" data-sf="name" value="${esc(d.name)}"></label>
  <label class="f"><span>Phone (optional)</span><input type="tel" data-sf="phone" value="${esc(d.phone)}"></label>
  </div><div class="foot"><button class="btn line" data-act="close">Cancel</button><button class="btn ok" data-act="savesale">Save sale · ${money(total)}</button></div>`;
}

/* ---------------- settings ---------------- */
function settings() {
  const s = S.settings || {};
  return `<div class="card"><b>Website settings</b><p style="color:var(--mute);margin:4px 0 0">These change cattlemanzm.com as soon as you save.</p>
  <label class="f"><span>Banner photos (they swap every 10 seconds)</span></label><div class="photos" style="margin-top:0">${(s.banners || []).map((u, k) => `<div class="ph" style="background-image:url('${u}')"><button data-act="delbanner" data-v="${k}" aria-label="Remove photo">×</button></div>`).join("")}<label class="add-ph" aria-label="Add banner photo">＋<input type="file" accept="image/*" multiple data-upb="1"></label></div>
  <p style="color:var(--mute);font-size:13px;margin-top:6px">${(s.banners || []).length ? "" : "Using the photos built into the website. Add your own to replace them."} Wide or tall photos both work.</p>
  <label class="f"><span>Top announcement bar (leave empty for the free-delivery message)</span><input type="text" data-set="announce" value="${esc(s.announce || "")}" placeholder="Free Lusaka delivery over ZMW 2,500"></label>
  <label class="f"><span>WhatsApp number for orders (with country code, digits only)</span><input type="tel" inputmode="numeric" data-set="wa" value="${esc(s.wa || "260766127803")}"></label>
  <div class="two"><label class="f"><span>Free Lusaka delivery over (ZMW)</span><input type="number" inputmode="numeric" data-set="freeOver" value="${esc(s.freeOver ?? 2500)}"></label><label class="f"><span>Lusaka delivery fee</span><input type="number" inputmode="numeric" data-set="feeLusaka" value="${esc(s.feeLusaka ?? 50)}"></label></div>
  <label class="f"><span>Nationwide courier fee</span><input type="number" inputmode="numeric" data-set="feeNation" value="${esc(s.feeNation ?? 150)}"></label>
  <label class="f"><span>Instagram link</span><input type="text" data-set="ig" value="${esc(s.ig || "")}" placeholder="https://instagram.com/yourpage"></label>
  <label class="f"><span>Facebook link</span><input type="text" data-set="fb" value="${esc(s.fb || "")}" placeholder="https://facebook.com/yourpage"></label>
  <label class="f"><span>TikTok link</span><input type="text" data-set="tt" value="${esc(s.tt || "")}" placeholder="https://tiktok.com/@yourpage"></label>
  <button class="btn wide" style="margin-top:16px" data-act="saveset">Save website settings</button></div>
  <div class="card" style="margin-top:12px"><b>Connection</b><p style="color:var(--mute);margin-top:4px">${REMOTE ? "Connected to your store database as <b>" + esc(api.email() || "") + "</b>." : "<b>Demo mode.</b> This is practice data stored only on this phone. Add your Supabase keys to connect the real store."}</p></div>
  <div class="card" style="margin-top:12px"><b>Export</b><p style="color:var(--mute);margin:4px 0 12px">Download every order as a spreadsheet file.</p><button class="btn line wide" data-act="csv">Download orders (CSV)</button></div>
  <div class="card" style="margin-top:12px"><b>Install on your phone</b><p style="color:var(--mute);margin-top:4px">Android Chrome: menu ⋮ then <i>Add to Home screen</i> or <i>Install app</i>.<br>iPhone Safari: Share then <i>Add to Home Screen</i>.</p></div>
  ${REMOTE && !S.products.length ? '<div class="card" style="margin-top:12px"><b>Load your starting products</b><p style="color:var(--mute);margin:4px 0 12px">Your store has no products yet. This adds the 32 products from the website, with 10 in stock of every size.</p><button class="btn wide" data-act="seed">Load starting products</button></div>' : ""}
  ${REMOTE ? '<button class="btn bad wide" style="margin-top:12px" data-act="logout">Log out</button>' : '<button class="btn bad wide" style="margin-top:12px" data-act="resetdemo">Reset demo data</button>'}
  <p style="text-align:center;color:var(--mute);font-size:13px;margin-top:18px"><a href="../index.html" style="color:var(--leather)">Open the website</a></p>`;
}

/* ---------------- pre-order ---------------- */
const preItems = () => S.products.filter(p => p.preorder);
const reserved = id => S.orders.filter(o => o.status !== "cancelled").reduce((s, o) => s + o.items.filter(i => i.id === id).reduce((q, i) => q + i.qty, 0), 0);
function preorderPage() {
  const list = preItems(), pre = S.orders.filter(o => o.items.some(i => i.pre || list.some(p => p.id === i.id)));
  const resTotal = list.reduce((s, p) => s + reserved(p.id), 0);
  return `<div class="grid2"><div class="card kpi"><small>Pre-order items</small><b>${list.length}</b><i style="color:var(--mute)">${list.filter(p => p.active).length} visible online</i></div><div class="card kpi"><small>Reserved by customers</small><b>${resTotal}</b><i style="color:var(--mute)">${pre.length} order${pre.length === 1 ? "" : "s"}</i></div></div>
  <p class="hint">Items here show on your website under <b>Pre-order</b> with a "Pre-order" tag, so customers can reserve them before they arrive.</p>
  <div class="sec"><h2>Pre-order items</h2><div class="card" style="padding:6px 16px">${list.map(p => `<div class="row" data-act="editp" data-id="${esc(p.id)}" role="button" tabindex="0"><span class="th" style="${thumb(p)}"></span><span class="m"><b>${esc(p.n)}</b><small>${money(p.price)} · ${esc(catName(p.cat))}</small><small>${p.eta ? "Arriving " + esc(p.eta) : "No arrival date"} · ${reserved(p.id)} reserved ${!p.active ? '<span class="pill hid">Hidden</span>' : ""}</small></span><span>›</span></div>`).join("") || '<div class="empty">No pre-order items yet.<br>Tap "Add pre-order item" below.</div>'}</div></div>
  ${list.length ? `<div class="sec"><h2>Item arrived?</h2><div class="card">${list.map(p => `<div class="kv"><span>${esc(p.n)}</span><button class="btn sm ok" data-act="arrived" data-id="${esc(p.id)}">Move to stock</button></div>`).join("")}</div></div>` : ""}
  <div class="sec"><h2>Customer pre-orders</h2><div class="card" style="padding:6px 16px">${pre.map(orderRow).join("") || '<div class="empty">No customer pre-orders yet.</div>'}</div></div>
  <button class="fab" data-act="newpre">＋ Add pre-order item</button>`;
}
/* ---------------- customers ---------------- */
function customers() {
  const m = {};
  S.orders.forEach(o => { const k = (o.phone || "").replace(/\D/g, "") || (o.customer_name || "").toLowerCase(); if (!k) return; const c = (m[k] ||= { name: o.customer_name || "Customer", phone: o.phone || "", n: 0, spent: 0, last: o.created_at, ids: [] }); c.ids.push(o.id); if (COUNTED.includes(o.status)) { c.n++; c.spent += +o.total } if (o.created_at > c.last) c.last = o.created_at });
  return Object.entries(m).map(([k, c]) => ({ k, ...c })).sort((a, b) => b.spent - a.spent);
}
function customersPage() {
  const q = S.cq.trim().toLowerCase(), all = customers(), list = all.filter(c => !q || (c.name + c.phone).toLowerCase().includes(q));
  return `<div class="grid2"><div class="card kpi"><small>Customers</small><b>${all.length}</b></div><div class="card kpi"><small>Repeat buyers</small><b>${all.filter(c => c.n > 1).length}</b></div></div>
  <input type="search" id="cq" placeholder="Search customers…" value="${esc(S.cq)}" style="margin-top:12px">
  <div class="card" style="margin-top:12px;padding:6px 16px">${list.map(c => `<button class="row" data-act="cust" data-v="${esc(c.k)}"><span class="av">${esc((c.name[0] || "?").toUpperCase())}</span><span class="m"><b>${esc(c.name)}</b><small>${esc(c.phone || "No phone")} · ${c.ids.length} order${c.ids.length > 1 ? "s" : ""}</small></span><span><b>${money(c.spent)}</b></span></button>`).join("") || '<div class="empty">Customers appear here when orders come in.</div>'}</div>`;
}
function custSheet(k) {
  const c = customers().find(x => x.k === k); if (!c) return "";
  const wa = c.phone.replace(/\D/g, "");
  return `<div class="bar"><button class="x" data-act="close" aria-label="Close">${ic("back")}</button><h2>${esc(c.name)}</h2></div><div class="in">
  <div class="card" style="margin-top:14px"><div class="kv"><span>Total spent</span><b>${money(c.spent)}</b></div><div class="kv"><span>Orders</span><b>${c.ids.length}</b></div><div class="kv"><span>Last order</span><b>${fmtDT(c.last)}</b></div>${c.phone ? `<div class="two" style="margin-top:12px"><a class="btn line sm" href="tel:${esc(c.phone)}">Call</a>${wa ? `<a class="btn ok sm" target="_blank" rel="noopener" href="https://wa.me/${wa}">WhatsApp</a>` : ""}</div>` : ""}</div>
  <div class="sec"><h2>Orders</h2><div class="card" style="padding:6px 16px">${c.ids.map(id => S.orders.find(o => o.id === id)).map(orderRow).join("")}</div></div></div>`;
}
/* ---------------- records: expenses & suppliers ---------------- */
const EXPCATS = ["Stock", "Rent", "Transport", "Marketing", "Packaging", "Salaries", "Utilities", "Other"];
const KINDS = {
  expense: { title: "Expense", blank: () => ({ amount: "", cat: "Stock", date: day(Date.now()), note: "" }), fields: [["amount", "Amount (ZMW)", "number"], ["cat", "Category", "select", EXPCATS], ["date", "Date", "date"], ["note", "Note (optional)", "text"]], ok: r => +r.amount > 0 ? "" : "Enter the amount" },
  supplier: { title: "Supplier", blank: () => ({ name: "", phone: "", note: "" }), fields: [["name", "Supplier name", "text"], ["phone", "Phone", "tel"], ["note", "What they supply", "text"]], ok: r => (r.name || "").trim() ? "" : "Enter the supplier name" }
};
function expensesPage() {
  if (S.recErr) return needSql();
  const all = S.rec.expense, now = new Date(), ms = +new Date(now.getFullYear(), now.getMonth(), 1);
  const month = all.filter(x => +new Date(x.date + "T12:00") >= ms), tot = a => a.reduce((s, x) => s + (+x.amount || 0), 0);
  const by = {}; month.forEach(x => by[x.cat] = (by[x.cat] || 0) + (+x.amount || 0)); const cats = Object.entries(by).sort((a, b) => b[1] - a[1]), cmax = cats[0]?.[1] || 1;
  const list = [...all].sort((a, b) => b.date.localeCompare(a.date));
  return `<div class="grid2"><div class="card kpi hero2"><small>This month</small><b>${money(tot(month))}</b><i>${month.length} expenses</i></div><div class="card kpi"><small>All time</small><b>${money(tot(all))}</b><i style="color:var(--mute)">${all.length} recorded</i></div></div>
  <div class="sec"><h2>This month by category</h2><div class="card">${cats.length ? cats.map(([c, v]) => `<div class="hbar"><span>${esc(c)}</span><span class="t"><i style="width:${v / cmax * 100}%"></i></span><b>${money(v)}</b></div>`).join("") : '<div class="empty">Nothing this month.</div>'}</div></div>
  <div class="sec"><h2>All expenses</h2><div class="card" style="padding:6px 16px">${list.map(x => `<button class="row" data-act="editrec" data-k="expense" data-id="${esc(x.id)}"><span class="m"><b>${esc(x.cat)}${x.note ? " · " + esc(x.note) : ""}</b><small>${new Date(x.date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</small></span><b class="neg">−${money(x.amount)}</b></button>`).join("") || '<div class="empty">No expenses yet.</div>'}</div></div>
  <button class="fab" data-act="newrec" data-v="expense">＋ Add expense</button>`;
}
function suppliersPage() {
  if (S.recErr) return needSql();
  const list = S.rec.supplier;
  return `<div class="card" style="padding:6px 16px">${list.map(x => `<button class="row" data-act="editrec" data-k="supplier" data-id="${esc(x.id)}"><span class="av">${esc((x.name[0] || "?").toUpperCase())}</span><span class="m"><b>${esc(x.name)}</b><small>${esc(x.note || "")} ${x.phone ? "· " + esc(x.phone) : ""}</small></span><span>›</span></button>`).join("") || '<div class="empty">Add the people you buy stock from.</div>'}</div>
  <button class="fab" data-act="newrec" data-v="supplier">＋ Add supplier</button>`;
}
const needSql = () => '<div class="card"><b>One more setup step</b><p style="color:var(--mute);margin-top:6px">Expenses and suppliers need a small database table. Run <b>step 3</b> of the setup SQL in Supabase (SQL Editor), then press Refresh.</p></div>';
function recSheet(d) {
  const K = KINDS[d.kind], r = d.r;
  return `<div class="bar"><button class="x" data-act="close" aria-label="Close">${ic("back")}</button><h2>${r.id ? "Edit " : "Add "}${K.title.toLowerCase()}</h2></div><div class="in">
  ${K.fields.map(([k, l, t, o]) => `<label class="f"><span>${l}</span>${t === "select" ? `<select data-rf="${k}">${o.map(x => `<option ${r[k] === x ? "selected" : ""}>${x}</option>`).join("")}</select>` : `<input type="${t}" ${t === "number" ? 'inputmode="numeric" min="0"' : ""} data-rf="${k}" value="${esc(r[k] ?? "")}">`}</label>`).join("")}
  ${r.id ? `<button class="btn bad wide" style="margin-top:26px" data-act="delrec">Delete</button>` : ""}
  </div><div class="foot"><button class="btn line" data-act="close">Cancel</button><button class="btn" data-act="saverec">Save</button></div>`;
}
/* ---------------- reports ---------------- */
function reportsPage() {
  const R = S.range, end = +new Date(new Date().setHours(23, 59, 59, 999)) + 1, start = end - R * 864e5;
  const cur = S.orders.filter(o => COUNTED.includes(o.status) && inRange(o, start, end)), sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const sales = sum(cur, o => +o.total), cogs = sum(cur, o => sum(o.items, i => i.qty * (+(S.products.find(p => p.id === i.id)?.cost) || 0)));
  const exp = S.rec.expense.filter(x => { const t = +new Date(x.date + "T12:00"); return t >= start && t < end }), expT = sum(exp, x => +x.amount || 0);
  const web = sum(cur.filter(o => o.source !== "manual"), o => +o.total), man = sales - web;
  const by = {}; exp.forEach(x => by[x.cat] = (by[x.cat] || 0) + (+x.amount || 0));
  return `<div class="seg">${[7, 30, 90].map(n => `<button data-act="range" data-v="${n}" class="${R === n ? "on" : ""}">${n} days</button>`).join("")}</div>
  <div class="card" style="margin-top:14px"><b>Profit and loss</b>
  <div class="kv"><span>Sales (${cur.length} orders)</span><span>${money(sales)}</span></div><div class="kv"><span>Cost of goods</span><span>−${money(cogs)}</span></div><div class="kv t"><span>Gross profit</span><span>${money(sales - cogs)}</span></div>
  <div class="kv"><span>Expenses</span><span>−${money(expT)}</span></div><div class="kv t"><span>Net profit</span><span class="${sales - cogs - expT >= 0 ? "up" : "down"}">${money(sales - cogs - expT)}</span></div>
  ${cogs ? "" : '<p class="hint" style="margin:8px 0 0">Add a cost price to your products to see accurate profit.</p>'}</div>
  <div class="card" style="margin-top:12px"><b>Where sales came from</b><div class="kv"><span>Website orders</span><span>${money(web)}</span></div><div class="kv"><span>Recorded in the app</span><span>${money(man)}</span></div></div>
  <div class="card" style="margin-top:12px"><b>Expenses by category</b>${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="kv"><span>${esc(c)}</span><span>${money(v)}</span></div>`).join("") || '<p class="hint" style="margin:6px 0 0">No expenses in this period.</p>'}</div>
  <div class="card" style="margin-top:12px"><b>Download</b><div class="two" style="margin-top:10px"><button class="btn line sm" data-act="csv">Orders (CSV)</button><button class="btn line sm" data-act="csvexp">Expenses (CSV)</button></div></div>`;
}
/* ---------------- more menu ---------------- */
function morePage() {
  const pend = preItems().length;
  const grp = (t, items) => `<div class="mg"><h3>${t}</h3><div class="card" style="padding:0 16px">${items.map(([i, l, s, act, v]) => `<button class="mrow" data-act="${act}" data-v="${v}"><span class="mi">${ic(i)}</span><span class="m"><b>${l}</b><small>${s}</small></span>${ic("chev")}</button>`).join("")}</div></div>`;
  return `<div class="profile"><span class="av big">C</span><div><b>CATTLEMAN™</b><small>${REMOTE ? esc(api.email() || "") : "Demo mode"}</small></div></div>
  ${grp("Business", [["clock", "Pre-order", pend + " item" + (pend === 1 ? "" : "s") + " open for pre-order", "page", "preorder"], ["users", "Customers", "Everyone who bought from you", "page", "customers"], ["truck", "Suppliers", "Who you buy stock from", "page", "suppliers"], ["report", "Reports", "Profit, expenses and sales", "page", "reports"]])}
  ${grp("Store", [["box", "Stock and products", "Add, edit and photos", "goto", "products"], ["cart", "Sales and orders", "Website and in-person", "goto", "orders"], ["wallet", "Expenses", "Rent, transport, ads", "goto", "exp"], ["web", "Website settings", "Banner, delivery, contact", "page", "settings"]])}
  ${grp("App", [["phone", "Install on your phone", "Add to home screen", "page", "install"], ["dl", "Export data", "Orders and expenses as CSV", "page", "reports"], ["out", REMOTE ? "Log out" : "Reset demo data", REMOTE ? "Sign out of this device" : "Clear practice data", REMOTE ? "logout" : "resetdemo", ""]])}`;
}
const PAGES = { preorder: ["Pre-order", preorderPage], customers: ["Customers", customersPage], suppliers: ["Suppliers", suppliersPage], reports: ["Reports", reportsPage], settings: ["Website settings", settings], install: ["Install app", () => '<div class="card"><b>Install on your phone</b><p style="color:var(--mute);margin-top:6px">Android Chrome: menu ⋮ then <i>Add to Home screen</i> or <i>Install app</i>.<br><br>iPhone Safari: Share then <i>Add to Home Screen</i>.</p></div>'] };

/* ---------------- shell ---------------- */
function loginView() {
  return `<div class="login"><div class="mono">C</div><h1>CATTLEMAN Manager</h1><p class="s">Sign in to manage your store.</p>
  <label class="f"><span>Email</span><input type="email" id="le" autocomplete="username" inputmode="email"></label>
  <label class="f"><span>Password</span><input type="password" id="lp" autocomplete="current-password"></label>
  <button class="btn wide" style="margin-top:20px" data-act="login">Sign in</button><div class="err" id="lerr">${esc(S.err)}</div></div>`;
}
const TITLES = { dash: "Home", products: "Stock", orders: "Sales", exp: "Expenses", more: "More" };
function sheetHTML() {
  const s = S.sheet; if (!s) return "";
  const h = s.type === "edit" ? editor(s.p) : s.type === "order" ? orderSheet(S.orders.find(o => o.id === s.id)) : s.type === "rec" ? recSheet(s.d) : s.type === "cust" ? custSheet(s.id) : saleSheet(s.d);
  return `<div class="sheet" id="sheet">${h}</div>`;
}
function render() {
  const app = $("#app");
  if (!api.has()) { app.innerHTML = loginView(); return }
  const pg = S.page && PAGES[S.page];
  const body = S.loading && !S.products.length ? '<div class="empty">Loading…</div>' : S.err ? `<div class="empty">${esc(S.err)}<br><br><button class="btn sm" data-act="reload">Try again</button></div>` : pg ? pg[1]() : { dash: dashboard, products, orders, exp: expensesPage, more: morePage }[S.tab]();
  const pend = S.orders.filter(o => o.status === "pending").length;
  const head = pg ? `<button class="hb" data-act="back" aria-label="Back">${ic("back")}</button><h1>${pg[0]}</h1>` : S.tab === "dash" ? `<span class="av">C</span><div class="ttl"><h1>CATTLEMAN™</h1><small>${new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</small></div>` : `<h1>${TITLES[S.tab]}</h1>`;
  app.innerHTML = `${api.demo ? '<div class="demo">Demo mode: practice data on this phone only</div>' : ""}<div class="top">${head}<button class="hb" data-act="reload" aria-label="Refresh">${ic("sync")}</button></div><main>${body}</main>
  <nav class="tabs">${[["dash", "home", "Home"], ["orders", "cart", "Sales" + (pend ? " (" + pend + ")" : "")], ["products", "box", "Stock"], ["exp", "wallet", "Expenses"], ["more", "grid", "More"]].map(t => `<button class="${S.tab === t[0] && !pg ? "on" : ""}" data-act="tab" data-v="${t[0]}">${ic(t[1])}${t[2]}</button>`).join("")}</nav>${sheetHTML()}`;
  document.body.style.overflow = S.sheet ? "hidden" : "";
}

/* ---------------- photo resize ---------------- */
function resize(file, big) {
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { const m = big && REMOTE ? big : REMOTE ? 1200 : 700, k = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => b ? res(b) : rej(new Error("photo")), "image/jpeg", .84) };
    img.onerror = () => rej(new Error("That file is not a photo")); img.src = u;
  });
}

/* ---------------- events ---------------- */
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) return; const a = b.dataset.act, v = b.dataset.v, sh = S.sheet;
  try {
    if (a === "login") { const em = $("#le").value.trim(), pw = $("#lp").value; if (!em || !pw) { $("#lerr").textContent = "Enter your email and password."; return } b.disabled = true; try { await api.login(em, pw); S.err = ""; await load() } catch (er) { S.err = er.message; render() } return }
    if (a === "logout") { api.logout(); S.products = []; S.orders = []; render(); return }
    if (a === "seed") { b.disabled = true; toast("Loading products… please wait"); let i = 0; for (const p of P) { const { i: _i, out, ...d } = p; const stock = {}; p.col.forEach((c, ci) => p.sz.forEach(s => { stock[ci + "|" + s] = out.includes(s) ? 0 : 10 })); await api.saveProduct({ ...d, id: p.id, active: true, genders: p.genders || [], stock, sort: i++ }) } S.products = await api.products(); toast("Done. " + S.products.length + " products loaded"); render(); return }
    if (a === "resetdemo") { localStorage.removeItem("cm_demo"); location.reload(); return }
    if (a === "tab") { S.tab = v; S.page = null; S.sheet = null; render(); scrollTo(0, 0) }
    else if (a === "page") { S.page = v; S.sheet = null; render(); scrollTo(0, 0) }
    else if (a === "back") { S.page = null; render(); scrollTo(0, 0) }
    else if (a === "newpre") { const p = blankProduct("hats"); p.preorder = 1; p.isNew = 0; S.sheet = { type: "edit", p }; render() }
    else if (a === "arrived") { const p = structuredClone(S.products.find(x => x.id === b.dataset.id)); p.preorder = 0; p.eta = ""; p.isNew = 1; p.col.forEach((c, ci) => p.sz.forEach(s => { p.stock[ci + "|" + s] = p.stock[ci + "|" + s] || 0 })); await api.saveProduct(p); S.products = await api.products(); S.sheet = { type: "edit", p: structuredClone(S.products.find(x => x.id === p.id)) }; toast("Moved to stock. Set how many you received."); render() }
    else if (a === "cust") { S.sheet = { type: "cust", id: v }; render() }
    else if (a === "newrec") { S.sheet = { type: "rec", d: { kind: v, r: KINDS[v].blank() } }; render() }
    else if (a === "editrec") { S.sheet = { type: "rec", d: { kind: b.dataset.k, r: structuredClone(S.rec[b.dataset.k].find(x => x.id === b.dataset.id)) } }; render() }
    else if (a === "saverec") { const d = S.sheet.d, er = KINDS[d.kind].ok(d.r); if (er) return toast(er); if (d.kind === "expense") d.r.amount = Math.round(+d.r.amount); b.disabled = true; await api.saveRecord(d.kind, d.r); S.rec[d.kind] = await api.records(d.kind); S.sheet = null; toast("Saved"); render() }
    else if (a === "delrec") { if (confirm("Delete this?")) { const d = S.sheet.d; await api.deleteRecord(d.r.id); S.rec[d.kind] = await api.records(d.kind); S.sheet = null; toast("Deleted"); render() } }
    else if (a === "csvexp") csvexp()
    else if (a === "goto") { S.tab = v; S.page = null; S.sheet = null; render(); scrollTo(0, 0) }
    else if (a === "reload") await load();
    else if (a === "delbanner") { S.settings.banners.splice(+v, 1); render() }
    else if (a === "saveset") { const s = S.settings; ["freeOver", "feeLusaka", "feeNation"].forEach(k => { if (s[k] !== undefined && s[k] !== "") s[k] = Math.max(0, Math.round(+s[k])); else delete s[k] }); if (s.wa) s.wa = String(s.wa).replace(/\D/g, ""); if (s.wa) s.waShow = "+" + s.wa.replace(/^(\d{3})(\d{2})(\d{3})(\d{4})$/, "$1 $2 $3 $4"); b.disabled = true; await api.saveSettings(s); toast(REMOTE ? "Saved. Website updated." : "Saved (demo)"); render() }
    else if (a === "range") { S.range = +v; render() }
    else if (a === "pcat") { S.pcat = v; render() }
    else if (a === "ost") { S.ost = v; render() }
    else if (a === "close") { S.sheet = null; render() }
    else if (a === "newp") { S.sheet = { type: "edit", p: blankProduct(S.pcat === "all" ? "hats" : S.pcat) }; render() }
    else if (a === "editp") { S.sheet = { type: "edit", p: structuredClone(S.products.find(p => p.id === b.dataset.id)) }; render() }
    else if (a === "order") { S.sheet = { type: "order", id: b.dataset.id }; render() }
    else if (a === "newsale") { const p = S.products.find(x => x.active); if (!p) { toast("Add a product first"); return } S.sheet = { type: "sale", d: { lines: [{ id: p.id, ci: 0, size: p.sz[0], qty: 1 }], name: "", phone: "" } }; render() }
    else if (a === "status") { b.disabled = true; await api.setStatus(b.dataset.id, v); [S.products, S.orders] = await Promise.all([api.products(), api.orders()]); S.sheet = null; toast("Order " + v); render() }
    else if (sh?.type === "edit") editorAct(a, v, b);
    else if (sh?.type === "sale") await saleAct(a, v);
    else if (a === "csv") csv();
  } catch (er) { if (er.message === "login") { api.logout(); render() } else toast("Error: " + er.message); if (b) b.disabled = false }
});
function editorAct(a, v, b) {
  const p = S.sheet.p;
  const keep = () => { const y = $("#sheet").scrollTop; render(); $("#sheet").scrollTop = y };
  if (a === "gender") { p.genders = p.genders.includes(v) ? p.genders.filter(g => g !== v) : [...p.genders, v]; keep() }
  else if (a === "toggle") { p[v] = p[v] ? 0 : 1; if (v === "active") p.active = !!p.active; keep() }
  else if (a === "addcol") { p.col.push({ n: "New colour", f: "Brown", c: "#7a5a3a", a: "#d3b88c", img: [] }); keep() }
  else if (a === "delcol") { const ci = +v; p.col.splice(ci, 1); const ns = {}; Object.entries(p.stock).forEach(([k, n]) => { const [c, s] = k.split("|"); if (+c < ci) ns[k] = n; else if (+c > ci) ns[(c - 1) + "|" + s] = n }); p.stock = ns; keep() }
  else if (a === "delph") { const [ci, k] = v.split(":").map(Number); p.col[ci].img.splice(k, 1); keep() }
  else if (a === "size") { p.sz = p.sz.includes(v) ? p.sz.filter(s => s !== v) : SIZE_ORDER(p, [...p.sz, v]); keep() }
  else if (a === "addsize") { const t = $("#newsz").value.trim(); if (t && !p.sz.includes(t)) p.sz.push(t); keep() }
  else if (a === "delp") { if (confirm("Delete " + p.n + "? This removes it from the website.")) api.deleteProduct(p.id).then(async () => { S.products = await api.products(); S.sheet = null; toast("Product deleted"); render() }).catch(er => toast("Error: " + er.message)) }
  else if (a === "savep") saveProduct(b);
}
const SIZE_ORDER = (p, arr) => { const all = [...new Set([...SIZESETS[p.cat], ...arr])]; return all.filter(s => arr.includes(s)) };
async function saveProduct(b) {
  const p = S.sheet.p; p.n = p.n.trim();
  if (!p.n) return toast("Please enter a product name");
  if (!(+p.price > 0)) return toast("Please enter a price");
  if (!p.sz.length) return toast("Choose at least one size");
  if (p._new) { let id = slug(p.n) || "product", k = 2; while (S.products.some(x => x.id === id)) id = slug(p.n) + "-" + k++; p.id = id }
  p.ty = TYPE[p.cat]; p.price = Math.round(+p.price); p.tone = p.tone || "#e8dccb";
  p.col.forEach(c => { if (!c.img || !c.img.length) delete c.img });
  p.col.forEach((c, ci) => p.sz.forEach(s => { const k = ci + "|" + s; if (!(k in p.stock)) p.stock[k] = 0 }));
  const out = { ...p }; delete out._new; b.disabled = true;
  await api.saveProduct(out); S.products = await api.products(); S.sheet = null; toast(REMOTE ? "Saved. Website updated." : "Saved (demo)"); render();
}
async function saleAct(a, v) {
  const d = S.sheet.d;
  if (a === "addline") { const p = S.products.find(x => x.active); d.lines.push({ id: p.id, ci: 0, size: p.sz[0], qty: 1 }); render() }
  else if (a === "delline") { d.lines.splice(+v, 1); render() }
  else if (a === "savesale") {
    const items = d.lines.map(l => { const p = S.products.find(x => x.id === l.id); return { id: p.id, name: p.n, cat: p.cat, ci: +l.ci, colour: p.col[+l.ci].n, size: l.size, qty: Math.max(1, +l.qty || 1), price: p.price } });
    const sub = items.reduce((s, i) => s + i.qty * i.price, 0);
    await api.addSale({ customer_name: d.name, phone: d.phone, address: "", delivery: "", delivery_fee: 0, subtotal: sub, total: sub, note: "Recorded in the app", items });
    [S.products, S.orders] = await Promise.all([api.products(), api.orders()]); S.sheet = null; toast("Sale recorded"); render();
  }
}
document.addEventListener("input", e => {
  const t = e.target, sh = S.sheet;
  if (t.dataset.set) { S.settings[t.dataset.set] = t.value; return }
  if (t.id === "cq") { S.cq = t.value; const pos = t.selectionStart; render(); const n = $("#cq"); n.focus(); n.setSelectionRange(pos, pos); return }
  if (sh?.type === "rec" && t.dataset.rf) { sh.d.r[t.dataset.rf] = t.value; return }
  if (t.id === "pq") { S.pq = t.value; const pos = t.selectionStart; render(); const n = $("#pq"); n.focus(); n.setSelectionRange(pos, pos); return }
  if (sh?.type === "edit") {
    const p = sh.p;
    if (t.dataset.f) { const f = t.dataset.f; if (f === "mat") p.mat = t.value.split("\n").map(x => x.trim()).filter(Boolean); else if (f === "price" || f === "cost" || f === "reorder") p[f] = +t.value; else p[f] = t.value; if (f === "cat" && t.tagName === "SELECT") { p.ty = TYPE[p.cat]; if (p._new) p.sz = [...SIZESETS[p.cat]]; p.stock = {}; const y = $("#sheet").scrollTop; render(); $("#sheet").scrollTop = y } }
    else if (t.dataset.cf) { const [ci, k] = t.dataset.cf.split(":"); p.col[+ci][k] = t.value }
    else if (t.dataset.st) p.stock[t.dataset.st] = Math.max(0, Math.floor(+t.value || 0));
  }
  if (sh?.type === "sale") {
    const d = sh.d;
    if (t.dataset.sf) d[t.dataset.sf] = t.value;
    else if (t.dataset.sl) { const [i, k] = t.dataset.sl.split(":"), l = d.lines[+i]; l[k] = t.value; if (k === "id") { const p = S.products.find(x => x.id === t.value); l.ci = 0; l.size = p.sz[0] } if (t.tagName === "SELECT" || k === "qty") { const y = $("#sheet").scrollTop; render(); $("#sheet").scrollTop = y } }
  }
});
document.addEventListener("change", async e => {
  const t = e.target;
  if (t.dataset.upb !== undefined) {
    const files = [...t.files]; if (!files.length) return; toast("Uploading…");
    try { for (const f of files) { const url = await api.upload(await resize(f, 1800)); (S.settings.banners ||= []).push(url) } toast("Photos added. Press Save to publish.") } catch (er) { toast("Upload failed: " + er.message) }
    render(); return;
  }
  if (t.dataset.up !== undefined && S.sheet?.type === "edit") {
    const p = S.sheet.p, ci = +t.dataset.up, files = [...t.files]; if (!files.length) return;
    toast("Uploading " + files.length + " photo" + (files.length > 1 ? "s" : "") + "…");
    try { for (const f of files) { const url = await api.upload(await resize(f)); (p.col[ci].img ||= []).push(url) } toast("Photos added") } catch (er) { toast("Upload failed: " + er.message) }
    const y = $("#sheet").scrollTop; render(); $("#sheet").scrollTop = y;
  }
});
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "lp") $('[data-act="login"]').click(); if (e.key === "Enter" && e.target.dataset?.act) e.target.click() });
function csvexp() {
  const rows = [["Date", "Category", "Note", "Amount"]]; S.rec.expense.forEach(x => rows.push([x.date, x.cat, x.note, x.amount]));
  const txt = rows.map(r => r.map(c => '"' + String(c ?? "").replace(/"/g, '""') + '"').join(",")).join("\n");
  const l = document.createElement("a"); l.href = URL.createObjectURL(new Blob([txt], { type: "text/csv" })); l.download = "cattleman-expenses-" + day(Date.now()) + ".csv"; l.click();
}
function csv() {
  const rows = [["Date", "Status", "Source", "Customer", "Phone", "Address", "Items", "Subtotal", "Delivery", "Total"]];
  S.orders.forEach(o => rows.push([new Date(o.created_at).toISOString(), o.status, o.source, o.customer_name, o.phone, o.address, o.items.map(i => `${i.qty}x ${i.name} (${i.colour}${i.size ? ", " + i.size : ""})`).join("; "), o.subtotal, o.delivery_fee, o.total]));
  const txt = rows.map(r => r.map(c => '"' + String(c ?? "").replace(/"/g, '""') + '"').join(",")).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv" })); a.download = "cattleman-orders-" + day(Date.now()) + ".csv"; a.click();
}

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => { });
api.has() ? load() : render();
