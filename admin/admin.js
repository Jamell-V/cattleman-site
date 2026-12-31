"use strict";
/* CATTLEMAN Manager: dashboard, products, orders. Talks to Supabase when ../config.js is filled in, otherwise runs a local demo. */
const CFG = window.CATTLEMAN || {};
const REMOTE = !!(CFG.supabaseUrl && CFG.anonKey);
const base0 = () => (CFG.supabaseUrl || "").replace(/\/$/, "");
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const money = n => "ZMW " + Math.round(+n || 0).toLocaleString("en-US");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const CATLIST = CATS.map(c => ({ id: c.id, n: c.n }));
function catsW() { const e = catsEff(); const c = S.settings.cats; if (!c || c.length !== e.length) S.settings.cats = e; return S.settings.cats }
function catsEff() { const s = (typeof S !== "undefined" && S.settings) || {}; const base = CATS.map(c => ({ id: c.id, n: c.n, s: c.s, img: c.img || "" })); if (!s.cats || !s.cats.length) return base; const ids = new Set(s.cats.map(c => c.id)); return [...s.cats, ...base.filter(c => !ids.has(c.id))] }
function syncCats() { CATLIST.length = 0; catsEff().forEach(c => { CATLIST.push({ id: c.id, n: c.n || c.id }); if (!SIZESETS[c.id]) SIZESETS[c.id] = OS; if (!TYPE[c.id]) TYPE[c.id] = "wallet" }) }
const catName = id => (CATLIST.find(c => c.id === id) || { n: id }).n;
const SIZESETS = { hats: SZ_HAT, boots: eu(39, 46), shirts: SZ_CL, belts: SZ_BELT, jeans: SZ_JEANS, acc: OS };
const TYPE = { hats: "hat", boots: "boot", shirts: "shirt", belts: "belt", jeans: "jeans", acc: "wallet" };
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
    if (retry) { try { const ex = JSON.parse(atob(sess.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp; if (ex && ex * 1000 - Date.now() < 90000) await refresh() } catch (e) { if (e && e.message === "login") throw e } }
    const h = { apikey: CFG.anonKey, Authorization: "Bearer " + sess.access_token, ...(o.headers || {}) };
    if (o.json !== undefined) { h["Content-Type"] = "application/json"; o.body = JSON.stringify(o.json) }
    const r = await fetch(base + path, { method: o.method || "GET", headers: h, body: o.body });
    if (r.status === 401 && retry) { await refresh(); return req(path, o, false) }
    if (!r.ok) { let m = r.status + ""; try { const j = await r.json(); m = j.message || j.msg || m } catch (e) { } if (retry && /exp|jwt|token/i.test(m) && r.status < 500) { await refresh(); return req(path, o, false) } throw new Error(m) }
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
    async secret(k) { const r = await req("/rest/v1/secrets?select=value&key=eq." + encodeURIComponent(k)); return r[0]?.value || "" },
    async setSecret(k, v) { await req("/rest/v1/secrets", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, json: { key: k, value: v } }) },
    async delSecret(k) { await req("/rest/v1/secrets?key=eq." + encodeURIComponent(k), { method: "DELETE", headers: { Prefer: "return=minimal" } }) },
    async products() { return (await req("/rest/v1/products?select=*&order=sort.asc")).map(rowToP) },
    async saveProduct(p) {
      const { id, active, genders, stock, sort, ...data } = p; delete data.i; delete data.out; delete data.genders;
      await req("/rest/v1/products", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, json: { id, data, stock, genders, active, sort: sort ?? 0, updated_at: new Date().toISOString() } });
    },
    async deleteProduct(id) { await req("/rest/v1/products?id=eq." + encodeURIComponent(id), { method: "DELETE" }) },
    async settings() { const r = await req("/rest/v1/settings?select=value&key=eq.site"); return r[0]?.value || {} },
    async saveSettings(v) { await req("/rest/v1/settings", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, json: { key: "site", value: v, updated_at: new Date().toISOString() } }) },
    async orders() { return req("/rest/v1/orders?select=*&order=created_at.desc&limit=2000") },
    async reviews() { return req("/rest/v1/reviews?select=*&order=created_at.desc&limit=500") },
    async subs() { return req("/rest/v1/cm_subscribers?select=id,email,created_at,unsubscribed_at&order=created_at.desc&limit=5000") },
    async setSub(id, off) { await req("/rest/v1/cm_subscribers?id=eq." + id, { method: "PATCH", headers: { Prefer: "return=minimal" }, json: { unsubscribed_at: off ? new Date().toISOString() : null } }) },
    async delSub(id) { await req("/rest/v1/cm_subscribers?id=eq." + id, { method: "DELETE", headers: { Prefer: "return=minimal" } }) },
    async nlGet() { const r = await req("/rest/v1/settings?select=value&key=eq.newsletter"); return r[0]?.value || { auto: true } },
    async nlSet(v) { await req("/rest/v1/settings", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, json: { key: "newsletter", value: v, updated_at: new Date().toISOString() } }) },
    async nlInfo() { const c = await req("/rest/v1/cm_campaigns?select=id,items,created_at&order=created_at.desc&limit=5"); let q = []; try { q = await req("/rest/v1/cm_mail_queue?select=id,sent_at,error&limit=5000") } catch (e) { } let cfg = null; try { const r = await fetch(base + "/functions/v1/newsletter?status=1"); cfg = (await r.json()).configured } catch (e) { } return { campaigns: c, sent: q.filter(x => x.sent_at && !x.error).length, waiting: q.filter(x => !x.sent_at).length, configured: cfg } },
    async saveReview(r) { const { id, created_at, ...d } = r; if (id) await req("/rest/v1/reviews?id=eq." + id, { method: "PATCH", headers: { Prefer: "return=minimal" }, json: d }); else await req("/rest/v1/reviews", { method: "POST", headers: { Prefer: "return=minimal" }, json: { ...d, source: "owner" } }) },
    async deleteReview(id) { await req("/rest/v1/reviews?id=eq." + id, { method: "DELETE" }) },
    async webStats(from, to, tz) { return req("/rest/v1/rpc/web_stats", { method: "POST", json: { p_from: from, p_to: to, p_tz: tz } }) },
    async records(kind) { return (await req("/rest/v1/records?select=*&kind=eq." + kind + "&order=created_at.desc&limit=2000")).map(r => ({ ...r.data, id: r.id, created_at: r.created_at })) },
    async saveRecord(kind, r) { const { id, created_at, ...data } = r; if (id) await req("/rest/v1/records?id=eq." + id, { method: "PATCH", headers: { Prefer: "return=minimal" }, json: { data } }); else await req("/rest/v1/records", { method: "POST", headers: { Prefer: "return=minimal" }, json: { kind, data } }) },
    async deleteRecord(id) { await req("/rest/v1/records?id=eq." + id, { method: "DELETE" }) },
    async updateOrder(id, patch) { await req("/rest/v1/orders?id=eq." + id, { method: "PATCH", headers: { Prefer: "return=minimal" }, json: patch }) },
    async setStatus(id, status) { await req("/rest/v1/rpc/set_order_status", { method: "POST", json: { oid: id, new_status: status } }) },
    async addSale(o) {
      const r = await req("/rest/v1/orders", { method: "POST", headers: { Prefer: "return=representation" }, json: { ...o, status: "pending", source: "manual" } });
      await this.setStatus(r[0].id, "confirmed");
    },
    async listPhotos() { let all = [], off = 0; for (;;) { const r = await req("/storage/v1/object/list/product-photos", { method: "POST", json: { prefix: "p", limit: 500, offset: off, sortBy: { column: "name", order: "asc" } } }); all = all.concat(r || []); if (!r || r.length < 500) break; off += 500 } return all },
    async putPhoto(path, blob) { await req("/storage/v1/object/product-photos/p/" + path, { method: "POST", headers: { "Content-Type": "image/jpeg", "x-upsert": "true", "cache-control": "max-age=31536000" }, body: blob }); return base + "/storage/v1/object/public/product-photos/p/" + path },
    async upload(blob) {
      const vid = (blob.type || "").startsWith("video/"), png = blob.type === "image/png", ext = vid ? (/webm/.test(blob.type) ? ".webm" : ".mp4") : (png ? ".png" : ".jpg"), path = "p/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ext;
      const go = () => req("/storage/v1/object/product-photos/" + path, { method: "POST", headers: { "Content-Type": vid ? (/webm/.test(blob.type) ? "video/webm" : "video/mp4") : (png ? "image/png" : "image/jpeg"), "x-upsert": "true", "cache-control": "max-age=31536000" }, body: blob });
      try { await go() } catch (e) { if (/duplicate|exists/i.test(e.message)) { } else { await new Promise(r => setTimeout(r, 900)); await go() } }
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
      const st = d < 2 && rnd() < .5 ? "pending" : rnd() < .08 ? "cancelled" : d > 3 ? "delivered" : "confirmed"; const pr = rnd(), pay = st === "pending" || st === "cancelled" ? undefined : pr < .75 ? { method: "Cash", paid: sub + 50 } : pr < .88 ? { method: "Mobile Money", paid: Math.round(sub / 2) } : { method: "Credit", paid: 0 };
      orders.push({ id: "d" + orders.length, created_at: t.toISOString(), status: st, source: rnd() < .7 ? "website" : "manual", customer_name: names[Math.floor(rnd() * names.length)], phone: "+260 97" + Math.floor(1000000 + rnd() * 8999999), address: "Lusaka", delivery: "lusaka", delivery_fee: 50, subtotal: sub, total: sub + 50, note: "", items, pay, stock_applied: false });
    } }
    const today = Date.now(), dd = n => day(today - n * 864e5);
    const records = [["expense", 1200, "Rent", "Shop rent", 3], ["expense", 450, "Transport", "Courier to Kitwe", 6], ["expense", 300, "Marketing", "Facebook ads", 9], ["expense", 180, "Packaging", "Boxes and tape", 12], ["expense", 900, "Stock", "Restock belts", 20], ["supplier", "Lusaka Leather Works", "+260 97 1234567", "Belts, wallets", 0], ["bill", "Lusaka Leather Works", 1850, "Belts order", -5]].map((r, i) => r[0] === "bill" ? { id: "r" + i, kind: "bill", payee: r[1], amount: r[2], note: r[3], due: dd(r[4]), paid: false, created_at: new Date().toISOString() } : r[0] === "expense" ? { id: "r" + i, kind: "expense", amount: r[1], cat: r[2], note: r[3], date: dd(r[4]), created_at: new Date(today - r[4] * 864e5).toISOString() } : { id: "r" + i, kind: "supplier", name: r[1], phone: r[2], note: r[3], created_at: new Date().toISOString() });
    products.slice(0, 2).forEach((p, k) => { p.preorder = 1; p.eta = "Jan 2027"; p.cost = Math.round(p.price * .55); p.stock = {} });
    products.slice(2).forEach(p => p.cost = Math.round(p.price * .55));
    db = { products, orders, records };
  }
  const save = () => { try { localStorage.setItem("cm_demo", JSON.stringify(db)) } catch (e) { toast("Browser storage is full. Delete some demo photos.") } };
  const adj = (o, dir) => o.items.forEach(it => { const p = db.products.find(x => x.id === it.id), k = (it.ci || 0) + "|" + it.size; if (!it.pre && p && k in p.stock) p.stock[k] = Math.max(0, p.stock[k] - dir * it.qty) });
  return {
    demo: true, email: () => "demo", has: () => true, async login() { }, logout() { }, async secret(k) { throw new Error("demo") }, async setSecret() { throw new Error("demo") }, async delSecret() { throw new Error("demo") },
    async products() { return structuredClone(db.products) },
    async saveProduct(p) { const i = db.products.findIndex(x => x.id === p.id); const c = structuredClone(p); if (i < 0) { c.sort = db.products.length; db.products.push(c) } else db.products[i] = c; save() },
    async deleteProduct(id) { db.products = db.products.filter(p => p.id !== id); save() },
    async settings() { return structuredClone(db.settings || {}) },
    async saveSettings(v) { db.settings = structuredClone(v); save() },
    async records(kind) { return structuredClone((db.records || []).filter(r => r.kind === kind)).sort((a, b) => b.created_at.localeCompare(a.created_at)) },
    async saveRecord(kind, r) { db.records ||= []; const c = structuredClone(r); if (c.id) { const i = db.records.findIndex(x => x.id === c.id); db.records[i] = { ...db.records[i], ...c } } else db.records.push({ ...c, id: "r" + Date.now() + Math.random().toString(36).slice(2, 6), kind, created_at: new Date().toISOString() }); save() },
    async deleteRecord(id) { db.records = (db.records || []).filter(r => r.id !== id); save() },
    async orders() { return structuredClone(db.orders).sort((a, b) => b.created_at.localeCompare(a.created_at)) },
    async updateOrder(id, patch) { const o = db.orders.find(x => x.id === id); Object.assign(o, structuredClone(patch)); save() },
    async setStatus(id, status) { const o = db.orders.find(x => x.id === id); if (COUNTED.includes(status) && !o.stock_applied) { adj(o, 1); o.stock_applied = true } else if (!COUNTED.includes(status) && o.stock_applied) { adj(o, -1); o.stock_applied = false } o.status = status; save() },
    async addSale(o) { const r = { ...o, id: "m" + Date.now(), created_at: o.created_at || new Date().toISOString(), status: "pending", source: "manual", stock_applied: false }; db.orders.push(r); save(); await this.setStatus(r.id, "confirmed") },
    async webStats() { return { totals: { visitors: 0, visits: 0, pageviews: 0, clicks: 0, loves: 0, views: 0, bags: 0, orders: 0 }, days: [], pages: [], items: [], labels: [], demo: true } },
    async reviews() { return (window.__demoRev ||= []).slice() },
    async subs() { return (window.__demoSub ||= [{ id: 1, email: "client@example.com", created_at: new Date().toISOString(), unsubscribed_at: null }]).slice() },
    async setSub(id, off) { const x = (window.__demoSub || []).find(y => y.id === id); if (x) x.unsubscribed_at = off ? new Date().toISOString() : null },
    async delSub(id) { window.__demoSub = (window.__demoSub || []).filter(y => y.id !== id) },
    async nlGet() { return window.__demoNl || { auto: true } },
    async nlSet(v) { window.__demoNl = v },
    async nlInfo() { return { campaigns: [], sent: 0, waiting: 0, configured: null } },
    async saveReview(r) { const L = (window.__demoRev ||= []); if (r.id) { const i = L.findIndex(x => x.id === r.id); if (i > -1) L[i] = { ...L[i], ...r } } else L.unshift({ ...r, id: Date.now(), created_at: new Date().toISOString(), source: "owner" }) },
    async deleteReview(id) { window.__demoRev = (window.__demoRev || []).filter(x => x.id !== id) },
    async upload(blob) { return new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(blob) }) }
  };
})();


/* ---------------- state ---------------- */
const S = { tab: "home", stack: [], sheet: null, modal: null, products: [], orders: [], rec: { expense: [], supplier: [], customer: [], quote: [], bill: [], batch: [], purchase: [] }, recErr: false, settings: {},
  period: "today", stab: "sales", sfilter: "products", hide: false, pq: "", pcat: "all", sq: "all", cq: "", cfilter: "all", pos: { q: "", cat: "all" }, cart: [], held: [], pay: null, ptab: "batches", bfilter: "all", range: "month", loading: true, err: "" };
try { S.hide = localStorage.getItem("cm_hide") === "1"; S.cart = JSON.parse(localStorage.getItem("cm_cart") || "[]"); S.held = JSON.parse(localStorage.getItem("cm_held") || "[]") } catch (e) { }
const persist = () => { try { localStorage.setItem("cm_cart", JSON.stringify(S.cart)); localStorage.setItem("cm_held", JSON.stringify(S.held)); localStorage.setItem("cm_hide", S.hide ? "1" : "0") } catch (e) { } };
const stockTotal = p => Object.values(p.stock || {}).reduce((s, n) => s + (+n || 0), 0);
const tracked = p => p.stock && Object.keys(p.stock).length > 0;
const RK = ["expense", "supplier", "customer", "quote", "bill", "batch", "purchase"];
const CK = "cm_cache1";
function loadCache() { try { const c = JSON.parse(localStorage.getItem(CK) || "null"); if (c && c.p && c.p.length) { S.products = c.p; S.orders = c.o || []; S.settings = c.s || {}; if (c.r) S.rec = { ...S.rec, ...c.r }; syncCats(); return true } } catch (e) { } return false }
function saveCache() { try { localStorage.setItem(CK, JSON.stringify({ p: S.products, o: S.orders, s: S.settings, r: S.rec })) } catch (e) { } }
async function load() {
  const warm = loadCache(); S.loading = !warm; render();
  const snap = () => JSON.stringify([S.products, S.orders, S.settings, S.rec, !!S.recErr, S.err]), before = warm ? snap() : "";
  try { [S.products, S.orders] = await Promise.all([api.products(), api.orders()]); S.settings = await api.settings().catch(() => S.settings); syncCats(); S.err = "";
    try { for (const k of RK) S.rec[k] = await api.records(k); S.recErr = false } catch (e) { S.recErr = true } }
  catch (e) { if (e.message === "login") { api.logout(); } else if (!warm) S.err = "Could not load: " + e.message }
  S.loading = false; if (!S.err) saveCache();
  /* fetch product photos early so New Sale does not open with empty tiles */
  window.__ph = S.products.map(p => { const m = /url\('(.*)'\)/.exec(thumb(p)); if (!m) return null; const i = new Image(); i.src = m[1]; return i });
  if (!warm || !api.has() || snap() !== before) render();
}
const reloadAll = async () => { [S.products, S.orders] = await Promise.all([api.products(), api.orders()]) };
const reloadRec = async k => { S.rec[k] = await api.records(k) };

/* ---------------- helpers ---------------- */
const n2 = x => (+x || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mk = x => S.hide ? "••••" : n2(x);
const sum = (a, f) => a.reduce((s, x) => s + (+f(x) || 0), 0);
const todayStr = () => day(Date.now());
const inRange = (o, from, to) => { const t = +new Date(o.created_at); return t >= from && t < to };
const HPER = { today: "Today", yesterday: "Yesterday", week: "Last 7 days", month: "This month", d30: "Last 30 days", all: "All time", custom: "Custom range" };
const hp = () => S.hp || "today";
const hpLabel = () => hp() === "custom" ? ((S.hcustom?.from || "") + (S.hcustom?.to && S.hcustom.to !== S.hcustom.from ? " → " + S.hcustom.to : "")) : HPER[hp()];
const PERIODS = { today: "Today", week: "Last 7 days", month: "This month", d30: "Last 30 days", all: "All time" };
function prange(k) {
  const e = new Date(); e.setHours(23, 59, 59, 999); const end = +e + 1, s0 = new Date(); s0.setHours(0, 0, 0, 0);
  if (k === "yesterday") return [+s0 - 864e5, +s0]; if (k === "custom") { const c = S.hcustom || {}; const f = new Date((c.from || todayStr()) + "T00:00"), t = new Date((c.to || c.from || todayStr()) + "T23:59:59"); return [+f, +t + 1] }
  return k === "today" ? [+s0, end] : k === "week" ? [end - 7 * 864e5, end] : k === "month" ? [+new Date(s0.getFullYear(), s0.getMonth(), 1), end] : k === "d30" ? [end - 30 * 864e5, end] : [0, end];
}
const prodOf = id => S.products.find(p => p.id === id);
const itemCost = i => +i.cost || +(prodOf(i.id)?.cost) || 0;
/* Gross profit = net sales - cost of goods sold (cost of items sold + product packaging).
   Net profit = gross profit - operating expenses - loan interest - taxes.
   Buying stock is not an expense: it is counted as cost when the item sells. */
const isOpex = x => x.cat !== "Stock" && x.cat !== "Packaging";
const packCost = (a, b) => sum(S.rec.expense.filter(x => { const t = +new Date(x.date + "T12:00"); return x.cat === "Packaging" && t >= a && t < b }), x => +x.amount) + lossCost(a, b);
function stats(k) {
  const [a, b] = prange(k), os = S.orders.filter(o => COUNTED.includes(o.status) && inRange(o, a, b));
  const sales = sum(os, o => +o.total), cost = sum(os, o => sum(o.items, i => i.qty * itemCost(i))) + packCost(a, b);
  const ex = S.rec.expense.filter(x => { const t = +new Date(x.date + "T12:00"); return isOpex(x) && t >= a && t < b }), exp = sum(ex, x => +x.amount);
  const every = S.rec.expense.filter(x => { const t = +new Date(x.date + "T12:00"); return t >= a && t < b }), spent = sum(every, x => +x.amount);
  return { os, sales, cost, gp: sales - cost, exp, ex, every, spent, a, b };
}
const paidOf = o => o.pay && o.pay.paid !== undefined ? +o.pay.paid : (o.status === "delivered" ? +o.total : 0);
const payStatus = o => { const p = paidOf(o); return +o.total > 0 && p >= +o.total ? "paid" : p > 0 ? "partial" : "unpaid" };
const thumb = (p, ci) => { const c = p.col?.[ci] || p.col?.find(x => x.img?.[0]) || p.col?.[0]; const u = c?.img?.[0]; return u ? `background-image:url('${/^(https?:|data:)/.test(u) ? u : "../" + u}')` : `background:${c?.c || "#e8dccb"}` };
const AV = () => S.settings.avatar ? `<img src="${esc(S.settings.avatar)}" alt="">` : LOGO;
const LDTILE = '<div class="ph ld"><svg viewBox="0 0 100 130" preserveAspectRatio="none"><rect x="2" y="2" width="96" height="126" rx="12"/></svg><span class="ldd"><i></i><i></i><i></i></span></div>';
/* floating upload indicator with moving dots */
const upBar = (txt) => { let b = document.getElementById("upbar"); if (!txt) { b && b.classList.remove("on"); return } if (!b) { b = document.createElement("div"); b.id = "upbar"; b.innerHTML = '<span class="ud"><i></i><i></i><i></i><i></i><i></i></span><b></b>'; document.body.appendChild(b) } b.querySelector("b").textContent = txt; requestAnimationFrame(() => b.classList.add("on")) };
const OWNER = () => S.settings.owner || "Vernon Nsofwa";
const BIZ = () => S.settings.biz || "CATTLEMAN";
const greet = () => { const h = new Date().getHours(); return h < 12 ? "Good Morning" : h < 17 ? "Good Afternoon" : "Good Evening" };
const PAYM = ["Cash", "Mobile Money", "Bank Transfer", "Card", "Credit (pay later)"];
const EXPCATS = ["Stock", "Ads", "Rent", "Transport", "Marketing", "Packaging", "Salaries", "Utilities", "Bills", "Loan interest", "Taxes", "Other"];
const waLink = (phone, text) => "https://wa.me/" + (phone || "").replace(/\D/g, "") + "?text=" + encodeURIComponent(text);

/* ---------------- icons ---------------- */
const IC = {
  star: '<path d="M12 3l2.700 5.800 6.300.700-4.700 4.300 1.300 6.200L12 17l-5.600 3 1.300-6.200L3 9.500l6.300-.700z"/>',
  heart: '<path d="M12 20.500S4 15.600 3 10.200A4.900 4.900 0 0112 7.100a4.900 4.900 0 019 3.100C20 15.600 12 20.500 12 20.500z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3M9 21h6"/>', sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 010 6M18.500 6.500a8 8 0 010 11"/>',
  spark: '<path d="M12 3l1.9 5.1L19 10l-5.100 1.900L12 17l-1.900-5.100L5 10l5.100-1.900z"/><path d="M19 16l.8 2.200L22 19l-2.200.8L19 22l-.8-2.200L16 19l2.200-.8z"/>', send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
  diag: '<path d="M7 17L17 7M8 7h9v9"/>', userplus: '<circle cx="9.5" cy="8" r="3.6"/><path d="M3 20c.4-3.6 3.2-5.6 6.5-5.6S15.600 16.400 16 20M18.500 8v6M15.500 11h6"/>',
  mail: '<rect x="3.500" y="5.500" width="17" height="13" rx="2.500"/><path d="M4 7l8 6 8-6"/>', pin: '<path d="M12 21s-6.500-5.800-6.500-11a6.500 6.500 0 0113 0c0 5.200-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.400"/>',
  building: '<rect x="5" y="3.500" width="14" height="17" rx="2"/><path d="M9 8h.01M13 8h.01M9 12h.01M13 12h.01M10 20.500v-4h4v4"/>', contact: '<rect x="4" y="3.500" width="16" height="17" rx="2.500"/><circle cx="12" cy="10" r="2.500"/><path d="M7.500 17c.6-2 2.300-3 4.500-3s3.900 1 4.500 3"/>',
  camera: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  palette: '<path d="M12 3a9 9 0 100 18c1.4 0 2-1 1.5-2-.6-1.2.2-2.5 1.6-2.5H17a4 4 0 004-4c0-5-4-9.5-9-9.5z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  font: '<path d="M5 19L12 5l7 14M8 14h8"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  arrup: '<path d="M12 19V5M6 11l6-6 6 6"/>', arrdn: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  paper: '<path d="M7 3.5h8l4 4V20.5H7z"/><path d="M15 3.5V8h4M10 12h6M10 16h6"/>',
  home: '<rect x="3.5" y="3.5" width="7" height="17" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  sales: '<path d="M8 9V4.5h8V9"/><rect x="3.5" y="9" width="17" height="6" rx="2"/><path d="M6 15l-1.5 5h15L18 15M8 12h.01M12 12h.01M16 12h.01"/>',
  stock: '<rect x="3.5" y="4" width="17" height="5" rx="1.6"/><path d="M5 9v9a2 2 0 002 2h10a2 2 0 002-2V9M10 13h4"/>',
  exp: '<path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21zM9 8h6M9 12h6M9 16h3"/>',
  more: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.1A9.6 9.6 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.2 4M6.5 6.7C3.7 8.5 2 12 2 12s3.6 7 10 7c1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 004.2 4.2"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  up: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>', down: '<path d="M12 4v15M6 13l6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', back: '<path d="M15 5l-7 7 7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', chev: '<path d="M9 5l7 7-7 7"/>', chevd: '<path d="M6 9l6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', cartplus: '<path d="M3 4h2l2.4 11h10.2L20 8H7M12 8v5M9.5 10.5h5"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>', cart: '<path d="M3 4h2l2.4 11h10.2L20 8H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  wallet: '<path d="M3 7a2 2 0 012-2h13v4M3 7v11a2 2 0 002 2h15V9H5a2 2 0 01-2-2z"/><circle cx="16.5" cy="14.5" r="1.2"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.6-3.6 3.6-5.6 7.5-5.6s6.9 2 7.5 5.6"/>', users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5a3 3 0 010 6M18 14c2 .6 3 2.4 3 5"/>',
  truck: '<path d="M2 6h11v10H2zM13 9h4l3 3v4h-7"/><circle cx="6" cy="18" r="1.7"/><circle cx="16.5" cy="18" r="1.7"/>',
  quote: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M12 11v6M14 12.2c-.5-.6-1.2-.8-2-.8-1.2 0-2 .6-2 1.4 0 2 4 .9 4 2.9 0 .8-.8 1.4-2 1.4-.8 0-1.6-.3-2-.9"/>',
  bill: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  store: '<path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 9M10 20v-5h4v5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', report: '<path d="M5 20V10M12 20V4M19 20v-7"/>', daycl: '<path d="M3 18h18M6.5 14.5a5.5 5.5 0 0111 0M12 6.5V9M5.2 9.7l1.7 1.7M18.8 9.7l-1.7 1.7M8 21.5h8"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', alert: '<path d="M12 4l9.5 16h-19zM12 10v4.5M12 17.5h.01"/>', alertc: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16h.01"/>',
  bell: '<path d="M6 17V11a6 6 0 0112 0v6l1.5 2h-15zM10 21h4"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>', trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8zM7.5 8.5h.01"/>', reorder: '<path d="M4 7h16M4 12h10M4 17h6"/>', phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>', call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>',
  dl: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', hold: '<path d="M4 6h12M4 12h8M4 18h6M14.5 16l2.2 2.2 4.3-4.6"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  pickup: '<path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 9"/>', moto: '<circle cx="6" cy="17" r="2.6"/><circle cx="18" cy="17" r="2.6"/><path d="M8.6 17h6.8l-3-7H9M14 7h3l1 4M4 10h3"/>',
  web: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', out: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>', sync: '<path d="M20 11a8 8 0 00-14-4L4 9M4 4v5h5M4 13a8 8 0 0014 4l2-2M20 20v-5h-5"/>',
  box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>', archive: '<rect x="3.5" y="4" width="17" height="5" rx="1.6"/><path d="M5 9v9a2 2 0 002 2h10a2 2 0 002-2V9M10 13h4"/>', share: '<circle cx="6" cy="12" r="2.4"/><circle cx="17.5" cy="6" r="2.4"/><circle cx="17.5" cy="18" r="2.4"/><path d="M8.2 10.8l7-3.6M8.2 13.2l7 3.6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>', print: '<path d="M7 9V3.5h10V9M7 17H4.5v-7h15v7H17M7 14h10v6.5H7z"/>'
};
/* heavy solid menu icons (several from Material Design Icons, Apache 2.0) */
const SOL = {"search":"M9.5 3A6.5 6.5 0 0 1 16 9.5c0 1.61-.59 3.09-1.56 4.23l.27.27h.79l5 5-1.5 1.5-5-5v-.79l-.27-.27A6.52 6.52 0 0 1 9.5 16 6.5 6.5 0 0 1 3 9.5 6.5 6.5 0 0 1 9.5 3m0 2C7 5 5 7 5 9.5S7 14 9.5 14 14 12 14 9.5 12 5 9.5 5","sales":"M7 2h10c1.1 0 2 .9 2 2v2c0 1.1-.9 2-2 2H7c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2zM7.5 4.2v1.6h9V4.2zM2 19h20v1c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2zM7.3 9h9.4c.8 0 1.500.5 1.8 1.200L22 18H2l3.500-7.8C5.800 9.500 6.500 9 7.300 9zM8.2 11.4h1.0a0.5 0.5 0 0 1 0.5 0.5v0.19999999999999996a0.5 0.5 0 0 1 -0.5 0.5h-1.0a0.5 0.5 0 0 1 -0.5 -0.5v-0.19999999999999996a0.5 0.5 0 0 1 0.5 -0.5zM8.2 13.4h1.0a0.5 0.5 0 0 1 0.5 0.5v0.19999999999999996a0.5 0.5 0 0 1 -0.5 0.5h-1.0a0.5 0.5 0 0 1 -0.5 -0.5v-0.19999999999999996a0.5 0.5 0 0 1 0.5 -0.5zM8.2 15.4h1.0a0.5 0.5 0 0 1 0.5 0.5v0.19999999999999996a0.5 0.5 0 0 1 -0.5 0.5h-1.0a0.5 0.5 0 0 1 -0.5 -0.5v-0.19999999999999996a0.5 0.5 0 0 1 0.5 -0.5zM11.5 11.4h1.0a0.5 0.5 0 0 1 0.5 0.5v0.19999999999999996a0.5 0.5 0 0 1 -0.5 0.5h-1.0a0.5 0.5 0 0 1 -0.5 -0.5v-0.19999999999999996a0.5 0.5 0 0 1 0.5 -0.5zM11.5 13.4h1.0a0.5 0.5 0 0 1 0.5 0.5v0.19999999999999996a0.5 0.5 0 0 1 -0.5 0.5h-1.0a0.5 0.5 0 0 1 -0.5 -0.5v-0.19999999999999996a0.5 0.5 0 0 1 0.5 -0.5zM11.5 15.4h1.0a0.5 0.5 0 0 1 0.5 0.5v0.19999999999999996a0.5 0.5 0 0 1 -0.5 0.5h-1.0a0.5 0.5 0 0 1 -0.5 -0.5v-0.19999999999999996a0.5 0.5 0 0 1 0.5 -0.5zM14.8 11.4h1.0a0.5 0.5 0 0 1 0.5 0.5v0.19999999999999996a0.5 0.5 0 0 1 -0.5 0.5h-1.0a0.5 0.5 0 0 1 -0.5 -0.5v-0.19999999999999996a0.5 0.5 0 0 1 0.5 -0.5zM14.8 13.4h1.0a0.5 0.5 0 0 1 0.5 0.5v0.19999999999999996a0.5 0.5 0 0 1 -0.5 0.5h-1.0a0.5 0.5 0 0 1 -0.5 -0.5v-0.19999999999999996a0.5 0.5 0 0 1 0.5 -0.5zM14.8 15.4h1.0a0.5 0.5 0 0 1 0.5 0.5v0.19999999999999996a0.5 0.5 0 0 1 -0.5 0.5h-1.0a0.5 0.5 0 0 1 -0.5 -0.5v-0.19999999999999996a0.5 0.5 0 0 1 0.5 -0.5z","exp":"M19.500 3.500L18 2l-1.500 1.500L15 2l-1.500 1.500L12 2l-1.500 1.500L9 2 7.500 3.500 6 2v14H3v3c0 1.660 1.340 3 3 3h12c1.660 0 3-1.340 3-3V2zM15 20H6c-.550 0-1-.450-1-1v-1h10zm4-1c0 .550-.450 1-1 1s-1-.450-1-1v-3H8V5h11zM9 7h6v2H9zm7 0h2v2h-2zM9 10h6v2H9zm7 0h2v2h-2z","daycl":"M5.5 16a6.5 6.5 0 0 1 13 0zM3.2 17.6h17.6a1.2 1.2 0 0 1 1.2 1.2v0.0a1.2 1.2 0 0 1 -1.2 1.2h-17.6a1.2 1.2 0 0 1 -1.2 -1.2v-0.0a1.2 1.2 0 0 1 1.2 -1.2zM7.1 21.2h9.8a1.1 1.1 0 0 1 1.1 1.1v0.0a1.1 1.1 0 0 1 -1.1 1.1h-9.8a1.1 1.1 0 0 1 -1.1 -1.1v-0.0a1.1 1.1 0 0 1 1.1 -1.1zM13.15 7.50L13.15 3.90L10.85 3.90L10.85 7.50zM18.47 10.66L21.02 8.11L19.39 6.48L16.84 9.03zM7.16 9.03L4.61 6.48L2.98 8.11L5.53 10.66zM20.27 15.45L23.05 15.06L22.74 12.88L19.97 13.27zM4.03 13.27L1.26 12.88L0.95 15.06L3.73 15.45z","users":"M16 17v2H2v-2s0-4 7-4 7 4 7 4m-3.5-9.5A3.5 3.5 0 1 0 9 11a3.5 3.5 0 0 0 3.5-3.5m3.44 5.5A5.32 5.32 0 0 1 18 17v2h4v-2s0-3.63-6.06-4M15 4a3.4 3.4 0 0 0-1.93.59 5 5 0 0 1 0 5.82A3.4 3.4 0 0 0 15 11a3.5 3.5 0 0 0 0-7","truck":"M18 18.5a1.5 1.5 0 0 1-1.5-1.5 1.5 1.5 0 0 1 1.5-1.5 1.5 1.5 0 0 1 1.5 1.5 1.5 1.5 0 0 1-1.5 1.5m1.5-9 1.96 2.5H17V9.5m-11 9A1.5 1.5 0 0 1 4.5 17 1.5 1.5 0 0 1 6 15.5 1.5 1.5 0 0 1 7.5 17 1.5 1.5 0 0 1 6 18.5M20 8h-3V4H3c-1.11 0-2 .89-2 2v11h2a3 3 0 0 0 3 3 3 3 0 0 0 3-3h6a3 3 0 0 0 3 3 3 3 0 0 0 3-3h2v-5z","quote":"M14 2H6c-1.100 0-2 .900-2 2v16c0 1.100.900 2 2 2h12c1.100 0 2-.900 2-2V8zm1 9h-4v1h3c.550 0 1 .450 1 1v3c0 .550-.450 1-1 1h-1v1h-2v-1H9v-2h4v-1h-3c-.550 0-1-.450-1-1v-3c0-.550.450-1 1-1h1V8h2v1h2zm-2-4V3.500L17.500 8H13z","bill":"M13 9h5.5L13 3.5zM6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4c0-1.11.89-2 2-2m9 16v-2H6v2zm3-4v-2H6v2z","store":"M5.06 3c-.43 0-.84.14-1.22.42s-.6.64-.7 1.08L2.11 8.91c-.25 1.09-.05 2.01.58 2.82.12.12.24.24.35.34.59.57 1.24.93 2.18.93s1.69-.41 2.25-.95c.63.62 1.39.95 2.33.95.84 0 1.64-.37 2.2-.93.68.63 1.45.93 2.3.93.87 0 1.61-.33 2.24-.95.57.57 1.32.95 2.27.95s1.62-.35 2.19-.94c.09-.09.18-.19.28-.29.66-.82.86-1.77.61-2.86L20.86 4.5c-.13-.44-.36-.8-.73-1.08A1.88 1.88 0 0 0 18.94 3m-.05 1.97 1.08 4.41c.09.43 0 .82-.28 1.17-.25.31-.56.45-.94.45-.31 0-.58-.1-.8-.34-.22-.23-.34-.5-.37-.82L16.97 5M5.06 5h1.97l-.61 4.84C6.3 10.63 5.91 11 5.25 11c-.41 0-.72-.14-.94-.45-.28-.35-.37-.74-.28-1.17M9.05 5H11v4.7c0 .35-.11.65-.36.92-.25.26-.56.38-.94.38-.34 0-.63-.12-.86-.41S8.5 10 8.5 9.66V9.5M13 5h1.95l.55 4.5c.08.42 0 .77-.29 1.07-.26.3-.6.43-1.01.43-.31 0-.59-.12-.84-.38A1.3 1.3 0 0 1 13 9.7M3 14.03V19c0 1.11.89 2 2 2h14a2 2 0 0 0 2-2v-4.95c-.55.58-1.25.91-2 .95-1 .03-1.75-.26-2.46-.95-.6.6-1.4.95-2.24.95-.9 0-1.7-.36-2.3-.93-.57.57-1.35.93-2.22.93-.91 0-1.71-.35-2.31-.95-.58.59-1.37.95-2.24.95-.9 0-1.57-.35-2.23-.97","home":"M5.2 3h3.5999999999999996a2.2 2.2 0 0 1 2.2 2.2v13.6a2.2 2.2 0 0 1 -2.2 2.2h-3.5999999999999996a2.2 2.2 0 0 1 -2.2 -2.2v-13.6a2.2 2.2 0 0 1 2.2 -2.2zM15.2 3h3.5999999999999996a2.2 2.2 0 0 1 2.2 2.2v3.5999999999999996a2.2 2.2 0 0 1 -2.2 2.2h-3.5999999999999996a2.2 2.2 0 0 1 -2.2 -2.2v-3.5999999999999996a2.2 2.2 0 0 1 2.2 -2.2zM15.2 13h3.5999999999999996a2.2 2.2 0 0 1 2.2 2.2v3.5999999999999996a2.2 2.2 0 0 1 -2.2 2.2h-3.5999999999999996a2.2 2.2 0 0 1 -2.2 -2.2v-3.5999999999999996a2.2 2.2 0 0 1 2.2 -2.2z","stock":"M4 2h16c1.100 0 2 .900 2 2v3c0 .700-.400 1.300-1 1.700V20c0 1.100-1.100 2-2 2H5c-.900 0-2-.900-2-2V8.700C2.400 8.300 2 7.700 2 7V4c0-1.100.900-2 2-2zM4 4v3h16V4zM9 11.500v2.400h6v-2.400z","more":"M5 3h4.4a2 2 0 0 1 2 2v4.4a2 2 0 0 1 -2 2h-4.4a2 2 0 0 1 -2 -2v-4.4a2 2 0 0 1 2 -2zM5.5 5.1h3.4000000000000004a0.4 0.4 0 0 1 0.4 0.4v3.4000000000000004a0.4 0.4 0 0 1 -0.4 0.4h-3.4000000000000004a0.4 0.4 0 0 1 -0.4 -0.4v-3.4000000000000004a0.4 0.4 0 0 1 0.4 -0.4zM14.6 3h4.4a2 2 0 0 1 2 2v4.4a2 2 0 0 1 -2 2h-4.4a2 2 0 0 1 -2 -2v-4.4a2 2 0 0 1 2 -2zM15.1 5.1h3.4000000000000004a0.4 0.4 0 0 1 0.4 0.4v3.4000000000000004a0.4 0.4 0 0 1 -0.4 0.4h-3.4000000000000004a0.4 0.4 0 0 1 -0.4 -0.4v-3.4000000000000004a0.4 0.4 0 0 1 0.4 -0.4zM5 12.6h4.4a2 2 0 0 1 2 2v4.4a2 2 0 0 1 -2 2h-4.4a2 2 0 0 1 -2 -2v-4.4a2 2 0 0 1 2 -2zM5.5 14.7h3.4000000000000004a0.4 0.4 0 0 1 0.4 0.4v3.4000000000000004a0.4 0.4 0 0 1 -0.4 0.4h-3.4000000000000004a0.4 0.4 0 0 1 -0.4 -0.4v-3.4000000000000004a0.4 0.4 0 0 1 0.4 -0.4zM14.6 12.6h4.4a2 2 0 0 1 2 2v4.4a2 2 0 0 1 -2 2h-4.4a2 2 0 0 1 -2 -2v-4.4a2 2 0 0 1 2 -2zM15.1 14.7h3.4000000000000004a0.4 0.4 0 0 1 0.4 0.4v3.4000000000000004a0.4 0.4 0 0 1 -0.4 0.4h-3.4000000000000004a0.4 0.4 0 0 1 -0.4 -0.4v-3.4000000000000004a0.4 0.4 0 0 1 0.4 -0.4z","report":"M6 9h0a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h0a2 2 0 0 1 -2 -2v-8a2 2 0 0 1 2 -2zM12 3h0a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h0a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2zM18 13h0a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h0a2 2 0 0 1 -2 -2v-4a2 2 0 0 1 2 -2z","wallet":"M21 18v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1h-9a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2m0-2h10V8H12m4 5.5a1.5 1.5 0 0 1-1.5-1.5 1.5 1.5 0 0 1 1.5-1.5 1.5 1.5 0 0 1 1.5 1.5 1.5 1.5 0 0 1-1.5 1.5","web":"M16.36 14c.08-.66.14-1.32.14-2s-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2m-5.15 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 0 1-4.33 3.56M14.34 14H9.66c-.1-.66-.16-1.32-.16-2s.06-1.35.16-2h4.68c.09.65.16 1.32.16 2s-.07 1.34-.16 2M12 19.96c-.83-1.2-1.5-2.53-1.91-3.96h3.82c-.41 1.43-1.08 2.76-1.91 3.96M8 8H5.08A7.92 7.92 0 0 1 9.4 4.44C8.8 5.55 8.35 6.75 8 8m-2.92 8H8c.35 1.25.8 2.45 1.4 3.56A8 8 0 0 1 5.08 16m-.82-2C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2s.06 1.34.14 2M12 4.03c.83 1.2 1.5 2.54 1.91 3.97h-3.82c.41-1.43 1.08-2.77 1.91-3.97M18.92 8h-2.95a15.7 15.7 0 0 0-1.38-3.56c1.84.63 3.37 1.9 4.33 3.56M12 2C6.47 2 2 6.5 2 12a10 10 0 0 0 10 10 10 10 0 0 0 10-10A10 10 0 0 0 12 2","bell":"M21 19v1H3v-1l2-2v-6c0-3.1 2.03-5.83 5-6.71V4a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.29c2.97.88 5 3.61 5 6.71v6zm-7 2a2 2 0 0 1-2 2 2 2 0 0 1-2-2","dl":"M5 20h14v-2H5m14-9h-4V3H9v6H5l7 7z","sliders":"M3 17v2h6v-2zM3 5v2h10V5zm10 16v-2h8v-2h-8v-2h-2v6zM7 9v2H3v2h4v2h2V9zm14 4v-2H11v2zm-6-4h2V7h4V5h-4V3h-2z","alert":"M13 14h-2V9h2m0 9h-2v-2h2M1 21h22L12 2z","star":"M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.62L12 2 9.19 8.62 2 9.24l5.45 4.73L5.82 21z","heart":"m12 21.35-1.45-1.32C5.4 15.36 2 12.27 2 8.5 2 5.41 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.08C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.41 22 8.5c0 3.77-3.4 6.86-8.55 11.53z","mic":"M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3 3 3 0 0 1-3-3V5a3 3 0 0 1 3-3m7 9c0 3.53-2.61 6.44-6 6.93V21h-2v-3.07c-3.39-.49-6-3.4-6-6.93h2a5 5 0 0 0 5 5 5 5 0 0 0 5-5z","sound":"M14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.84-5 6.7v2.07c4-.91 7-4.49 7-8.77s-3-7.86-7-8.77M16.5 12c0-1.77-1-3.29-2.5-4.03V16c1.5-.71 2.5-2.24 2.5-4M3 9v6h4l5 5V4L7 9z","spark":"m19 1-1.26 2.75L15 5l2.74 1.26L19 9l1.25-2.74L23 5l-2.75-1.25M9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5M19 15l-1.26 2.74L15 19l2.74 1.25L19 23l1.25-2.75L23 19l-2.75-1.26","send":"m2 21 21-9L2 3v7l15 2-15 2z","userplus":"M15 14c-2.67 0-8 1.33-8 4v2h16v-2c0-2.67-5.33-4-8-4m-9-4V7H4v3H1v2h3v3h2v-3h3v-2m6 2a4 4 0 0 0 4-4 4 4 0 0 0-4-4 4 4 0 0 0-4 4 4 4 0 0 0 4 4","mail":"m20 8-8 5-8-5V6l8 5 8-5m0-2H4c-1.11 0-2 .89-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2","pin":"M12 11.5A2.5 2.5 0 0 1 9.5 9 2.5 2.5 0 0 1 12 6.5 2.5 2.5 0 0 1 14.5 9a2.5 2.5 0 0 1-2.5 2.5M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7","building":"M5 3v18h6v-3.5h2V21h6V3zm2 2h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zM7 9h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zm-8 4h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zm-8 4h2v2H7zm8 0h2v2h-2z","contact":"M2 3h20c1.05 0 2 .95 2 2v14c0 1.05-.95 2-2 2H2c-1.05 0-2-.95-2-2V5c0-1.05.95-2 2-2m12 3v1h8V6zm0 2v1h8V8zm0 2v1h7v-1zm-6 3.91C6 13.91 2 15 2 17v1h12v-1c0-2-4-3.09-6-3.09M8 6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3","camera":"M4 4h3l2-2h6l2 2h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2m8 3a5 5 0 0 0-5 5 5 5 0 0 0 5 5 5 5 0 0 0 5-5 5 5 0 0 0-5-5m0 2a3 3 0 0 1 3 3 3 3 0 0 1-3 3 3 3 0 0 1-3-3 3 3 0 0 1 3-3","palette":"M17.5 12a1.5 1.5 0 0 1-1.5-1.5A1.5 1.5 0 0 1 17.5 9a1.5 1.5 0 0 1 1.5 1.5 1.5 1.5 0 0 1-1.5 1.5m-3-4A1.5 1.5 0 0 1 13 6.5 1.5 1.5 0 0 1 14.5 5 1.5 1.5 0 0 1 16 6.5 1.5 1.5 0 0 1 14.5 8m-5 0A1.5 1.5 0 0 1 8 6.5 1.5 1.5 0 0 1 9.5 5 1.5 1.5 0 0 1 11 6.5 1.5 1.5 0 0 1 9.5 8m-3 4A1.5 1.5 0 0 1 5 10.5 1.5 1.5 0 0 1 6.5 9 1.5 1.5 0 0 1 8 10.5 1.5 1.5 0 0 1 6.5 12M12 3a9 9 0 0 0-9 9 9 9 0 0 0 9 9 1.5 1.5 0 0 0 1.5-1.5c0-.39-.15-.74-.39-1-.23-.27-.38-.62-.38-1a1.5 1.5 0 0 1 1.5-1.5H16a5 5 0 0 0 5-5c0-4.42-4.03-8-9-8","image":"m8.5 13.5 2.5 3 3.5-4.5 4.5 6H5m16 1V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2","grid":"M3 11h8V3H3m0 18h8v-8H3m10 8h8v-8h-8m0-10v8h8V3","paper":"M13 9h5.5L13 3.5zM6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4c0-1.11.89-2 2-2m9 16v-2H6v2zm3-4v-2H6v2z","eye":"M12 9a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3m0 8a5 5 0 0 1-5-5 5 5 0 0 1 5-5 5 5 0 0 1 5 5 5 5 0 0 1-5 5m0-12.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5","eyeoff":"M11.83 9 15 12.16V12a3 3 0 0 0-3-3zm-4.3.8 1.55 1.55c-.05.21-.08.42-.08.65a3 3 0 0 0 3 3c.22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53a5 5 0 0 1-5-5c0-.79.2-1.53.53-2.2M2 4.27l2.28 2.28.45.45C3.08 8.3 1.78 10 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.43.42L19.73 22 21 20.73 3.27 3M12 7a5 5 0 0 1 5 5c0 .64-.13 1.26-.36 1.82l2.93 2.93c1.5-1.25 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-4 .7l2.17 2.15C10.74 7.13 11.35 7 12 7","cal":"M9 10v2H7v-2zm4 0v2h-2v-2zm4 0v2h-2v-2zm2-7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h1V1h2v2h8V1h2v2zm0 16V8H5v11zM9 14v2H7v-2zm4 0v2h-2v-2zm4 0v2h-2v-2z","cartplus":"M11 9h2V6h3V4h-3V1h-2v3H8v2h3M7 18c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m10 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m-9.8-3.2v-.1l.9-1.7h7.4c.7 0 1.4-.4 1.7-1l3.9-7-1.7-1-3.9 7h-7L4.3 2H1v2h2l3.6 7.6L5.2 14c-.1.3-.2.6-.2 1 0 1.1.9 2 2 2h12v-2H7.4c-.1 0-.2-.1-.2-.2","cart":"M17 18c-1.11 0-2 .89-2 2a2 2 0 0 0 2 2 2 2 0 0 0 2-2 2 2 0 0 0-2-2M1 2v2h2l3.6 7.59-1.36 2.45c-.15.28-.24.61-.24.96a2 2 0 0 0 2 2h12v-2H7.42a.25.25 0 0 1-.25-.25q0-.075.03-.12L8.1 13h7.45c.75 0 1.41-.42 1.75-1.03l3.58-6.47c.07-.16.12-.33.12-.5a1 1 0 0 0-1-1H5.21l-.94-2M7 18c-1.11 0-2 .89-2 2a2 2 0 0 0 2 2 2 2 0 0 0 2-2 2 2 0 0 0-2-2","user":"M12 4a4 4 0 0 1 4 4 4 4 0 0 1-4 4 4 4 0 0 1-4-4 4 4 0 0 1 4-4m0 10c4.42 0 8 1.79 8 4v2H4v-2c0-2.21 3.58-4 8-4","clock":"M12 2A10 10 0 0 0 2 12a10 10 0 0 0 10 10 10 10 0 0 0 10-10A10 10 0 0 0 12 2m4.2 14.2L11 13V7h1.5v5.2l4.5 2.7z","alertc":"M13 13h-2V7h2m0 10h-2v-2h2M12 2A10 10 0 0 0 2 12a10 10 0 0 0 10 10 10 10 0 0 0 10-10A10 10 0 0 0 12 2","edit":"M20.71 7.04c.39-.39.39-1.04 0-1.41l-2.34-2.34c-.37-.39-1.02-.39-1.41 0l-1.84 1.83 3.75 3.75M3 17.25V21h3.75L17.81 9.93l-3.75-3.75z","trash":"M19 4h-3.5l-1-1h-5l-1 1H5v2h14M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6z","tag":"M5.5 7A1.5 1.5 0 0 1 4 5.5 1.5 1.5 0 0 1 5.5 4 1.5 1.5 0 0 1 7 5.5 1.5 1.5 0 0 1 5.5 7m15.91 4.58-9-9C12.05 2.22 11.55 2 11 2H4c-1.11 0-2 .89-2 2v7c0 .55.22 1.05.59 1.41l8.99 9c.37.36.87.59 1.42.59s1.05-.23 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.56-.23-1.06-.59-1.42","phone":"M17 19H7V5h10m0-4H7c-1.11 0-2 .89-2 2v18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2","call":"M6.62 10.79c1.44 2.83 3.76 5.15 6.59 6.59l2.2-2.2c.28-.28.67-.36 1.02-.25 1.12.37 2.32.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02z","hold":"M15 16h-2V8h2m-4 8H9V8h2m1-6A10 10 0 0 0 2 12a10 10 0 0 0 10 10 10 10 0 0 0 10-10A10 10 0 0 0 12 2","list":"M7 5h14v2H7zm0 8v-2h14v2zM4 4.5A1.5 1.5 0 0 1 5.5 6 1.5 1.5 0 0 1 4 7.5 1.5 1.5 0 0 1 2.5 6 1.5 1.5 0 0 1 4 4.5m0 6A1.5 1.5 0 0 1 5.5 12 1.5 1.5 0 0 1 4 13.5 1.5 1.5 0 0 1 2.5 12 1.5 1.5 0 0 1 4 10.5M7 19v-2h14v2zm-3-2.5A1.5 1.5 0 0 1 5.5 18 1.5 1.5 0 0 1 4 19.5 1.5 1.5 0 0 1 2.5 18 1.5 1.5 0 0 1 4 16.5","pickup":"M12 18H6v-4h6m9 0v-2l-1-5H4l-1 5v2h1v6h10v-6h4v6h2v-6m0-10H4v2h16z","moto":"m17.42 10-4.01-4H9v2h3.59l2 2H6.5C4 10 2 12 2 14.5S4 19 6.5 19c2.22 0 4.06-1.62 4.42-3.73L13.04 14c-.04.17-.04.33-.04.5 0 2.5 2 4.5 4.5 4.5s4.5-2 4.5-4.5-2-4.5-4.5-4.5m-8.66 5.26C8.5 16.27 7.58 17 6.47 17a2.5 2.5 0 0 1 0-5c1.12 0 2.03.74 2.37 1.75H6v1.5zM17.47 17a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 2.5 2.5 2.5 2.5 0 0 1-2.5 2.5","box":"M21 16.5c0 .38-.21.71-.53.88l-7.9 4.44c-.16.12-.36.18-.57.18s-.41-.06-.57-.18l-7.9-4.44A.99.99 0 0 1 3 16.5v-9c0-.38.21-.71.53-.88l7.9-4.44c.16-.12.36-.18.57-.18s.41.06.57.18l7.9 4.44c.32.17.53.5.53.88zM12 4.15l-1.89 1.07L16 8.61l1.96-1.11zM6.04 7.5 12 10.85l1.96-1.1-5.88-3.4zM5 15.91l6 3.38v-6.71L5 9.21zm14 0v-6.7l-6 3.37v6.71z","archive":"M3 3h18v4H3zm1 5h16v13H4zm5.5 3a.5.5 0 0 0-.5.5V13h6v-1.5a.5.5 0 0 0-.5-.5z","share":"M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81a3 3 0 0 0 3-3 3 3 0 0 0-3-3 3 3 0 0 0-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9a3 3 0 0 0-3 3 3 3 0 0 0 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.15c-.05.21-.08.43-.08.66 0 1.61 1.31 2.91 2.92 2.91s2.92-1.3 2.92-2.91A2.92 2.92 0 0 0 18 16.08","info":"M13 9h-2V7h2m0 10h-2v-6h2m-1-9A10 10 0 0 0 2 12a10 10 0 0 0 10 10 10 10 0 0 0 10-10A10 10 0 0 0 12 2","print":"M18 3H6v4h12m1 5a1 1 0 0 1-1-1 1 1 0 0 1 1-1 1 1 0 0 1 1 1 1 1 0 0 1-1 1m-3 7H8v-5h8m3-6H5a3 3 0 0 0-3 3v6h4v4h12v-4h4v-6a3 3 0 0 0-3-3"};
const ic = n => SOL[n] ? `<svg class="i s" viewBox="0 0 24 24"><path d="${SOL[n]}"/></svg>` : `<svg class="i" viewBox="0 0 24 24">${IC[n] || ""}</svg>`;
const PAT = `<svg class="pat" viewBox="0 0 360 300" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M40 60l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z"/><path d="M250 40c-14 0-22 8-22 18 0 6 5 8 12 8h20c7 0 12-2 12-8 0-10-8-18-22-18zM214 70h72"/><path d="M110 120c-18 4-26 18-22 34s14 24 22 24 18-8 22-24-4-30-22-34zM98 134v26M122 134v26"/><circle cx="300" cy="150" r="22"/><path d="M285 150c0-9 7-14 15-14s15 5 15 14"/><path d="M60 230c10-18 30-18 40 0s30 18 40 0"/><path d="M200 210l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z"/><path d="M320 40l8 8M328 40l-8 8"/><path d="M20 140h30M20 150h22"/><path d="M180 120q10 14 24 4t28 4"/><path d="M270 250q12-30 30-12t26-10"/></svg>`;
const XPAT = `<svg class="pat" viewBox="0 0 360 300" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(12 292 62)"><path d="M270 28h44v68l-7-5-8 5-7-5-8 5-7-5-7 5zM280 44h24M280 56h24M280 68h14"/></g><ellipse cx="206" cy="52" rx="22" ry="8"/><path d="M184 52v24c0 4 10 8 22 8s22-4 22-8V52M184 64c0 4 10 8 22 8s22-4 22-8"/><g transform="rotate(-14 208 150)"><rect x="176" y="132" width="64" height="36" rx="6"/><circle cx="208" cy="150" r="9"/><path d="M185 150h4M227 150h4"/></g><path d="M276 142h24l26 26-24 24-26-26z"/><circle cx="288" cy="154" r="4"/><path d="M117 46h38l4 42h-46zM127 56V44a9 9 0 0118 0v12"/><path d="M104 118h40v24h-40zM144 126h14l10 10v6h-24"/><circle cx="116" cy="146" r="6"/><circle cx="156" cy="146" r="6"/><circle cx="326" cy="236" r="22"/><path d="M326 214v22h22"/><path d="M334 98v14M327 105h14M168 100l8 8M176 100l-8 8M60 70q10-12 20 0t20 0"/></svg>`;
const LOGO = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#fff"/><text x="50" y="47" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-weight="800" font-size="15.5" fill="#9b1c1c" letter-spacing="-.2">CATTLEMAN</text><path d="M30 58h40" stroke="#9b1c1c" stroke-width="1.4"/><text x="50" y="70" text-anchor="middle" font-family="Georgia,serif" font-size="8.5" fill="#9b1c1c" letter-spacing="1.6">WESTERN WEAR</text></svg>`;

function lineChart(vals, labels) {
  const W = 340, H = 170, pl = 8, pr = 8, pt = 12, pb = 22, max = Math.max(1, ...vals) * 1.1, n = vals.length;
  const x = i => pl + (n < 2 ? 0 : i * (W - pl - pr) / (n - 1)), y = v => pt + (H - pt - pb) * (1 - v / max);
  const pts = vals.map((v, i) => [x(i), y(v)]), path = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
  const area = path + `L${x(n - 1)} ${H - pb}L${x(0)} ${H - pb}Z`;
  const grid = [0, .5, 1].map(f => `<line x1="${pl}" x2="${W - pr}" y1="${y(max / 1.1 * f)}" y2="${y(max / 1.1 * f)}" stroke="#e3e6f0" stroke-dasharray="3 4"/><text x="${pl}" y="${y(max / 1.1 * f) - 3}">${f ? money(max / 1.1 * f).replace("ZMW ", "") : ""}</text>`).join("");
  const step = Math.ceil(n / 5), lab = labels.map((l, i) => i % step === 0 || i === n - 1 ? `<text x="${x(i)}" y="${H - 5}" text-anchor="${i === 0 ? "start" : i === n - 1 ? "end" : "middle"}">${l}</text>` : "").join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily revenue">${grid}<path d="${area}" fill="#5b5ce6" opacity=".14"/><path d="${path}" fill="none" stroke="#5b5ce6" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>${lab}</svg>`;
}


function blankProduct(cat = "hats") {
  /* a filter such as All, Low, Out of stock or Hidden is not a category: start a hat, or the first category */
  if (!SIZESETS[cat]) cat = SIZESETS.hats ? "hats" : (CATLIST[0] && CATLIST[0].id) || "hats";
  if (!SIZESETS[cat]) SIZESETS[cat] = OS;
  return { id: "", n: "", cat, price: 0, ty: TYPE[cat], isNew: 1, d: "", col: [{ n: "Black", f: "Black", c: "#262320", a: "#a98b5c", img: [] }], sz: [...SIZESETS[cat]], mat: [], care: "", tone: "#e8dccb", active: true, genders: ["men"], stock: {}, cost: 0, reorder: 5, preorder: 0, eta: "", _new: true };
}
function editor(p) {
  const sizeSet = [...new Set([...(SIZESETS[p.cat] || []), ...p.sz])];
  return `<div class="bar plain"><button class="sq" data-act="close" aria-label="Close">${ic("back")}</button><h1>${p._new ? (p.preorder ? "New Pre-order" : "New Product") : "Edit Product"}</h1></div><div class="in">
  <div class="aibox${S.sheet?.aib ? " busy" : ""}"><span class="aiic">${ic("spark")}</span><div class="aim"><b>Write with AI</b><small>${S.sheet?.aib ? "Reading your photos…" : "Reads your photos, then suggests a title, description and details"}</small></div><button class="aib" data-act="aiwrite" ${S.sheet?.aib ? "disabled" : ""}>${S.sheet?.aib ? '<span class="ldd inl"><i></i><i></i><i></i></span>' : "Generate"}</button></div>
  ${S.sheet?.sug?.length ? `<div class="aisug"><small>Title ideas, tap one:</small><div class="chips">${S.sheet.sug.map((t, i) => `<button class="chip ${p.n === t ? "on" : ""}" data-act="aipick" data-v="${i}">${esc(t)}</button>`).join("")}</div></div>` : ""}
  <h2 class="gh">Basic Information</h2>
  <label class="f"><span>Product name *</span><input type="text" data-f="n" value="${esc(p.n)}" placeholder="e.g. Rancher Felt Hat"></label>
  <label class="f"><span>Description</span><textarea data-f="d" placeholder="What makes this piece special?">${esc(p.d)}</textarea></label>
  <label class="f"><span>Category</span><select data-f="cat">${CATLIST.map(c => `<option value="${c.id}" ${p.cat === c.id ? "selected" : ""}>${esc(c.n)}</option>`).join("")}</select></label>
  <h2 class="gh">Pricing</h2>
  ${fcHTML(p)}
  <div class="two"><label class="f"><span>Cost price (ZMW)</span><input type="number" inputmode="decimal" min="0" data-f="cost" value="${p.cost || ""}" placeholder="0.00"></label>
  <label class="f"><span>Selling price (ZMW) *</span><input type="number" inputmode="decimal" min="0" data-f="price" value="${p.price || ""}" placeholder="0.00"></label></div>
  <label class="f"><span>Minimum selling price (optional)</span><input type="number" inputmode="decimal" min="0" data-f="minp" value="${p.minp || ""}" placeholder="Lowest you will accept"></label>
  <h2 class="gh">Stock Settings</h2>
  <label class="f"><span>Reorder level (low-stock alert at)</span><input type="number" inputmode="numeric" min="0" data-f="reorder" value="${p.reorder ?? 5}"></label>
  <div class="row" style="margin-top:10px"><span class="m"><b>Pre-order item</b><small>Not in stock yet. Customers can reserve it on the website.</small></span><button class="switch ${p.preorder ? "on" : ""}" data-act="toggle" data-v="preorder" aria-label="Pre-order"></button></div>
  ${p.preorder ? `<label class="f"><span>Expected arrival (shown on the website)</span><input type="text" data-f="eta" value="${esc(p.eta || "")}" placeholder="e.g. Late January"></label>` : ""}
  <h2 class="gh">On the website</h2>
  <label class="f"><span>Details (one per line)</span><textarea data-f="mat" placeholder="Felt crown and brim&#10;Leather band">${esc((p.mat || []).join("\n"))}</textarea></label>
  <label class="f"><span>Care</span><input type="text" data-f="care" value="${esc(p.care)}" placeholder="Wipe clean with a damp cloth."></label>
  <div class="f" style="margin-top:14px"><span style="display:block;font-size:13px;font-weight:700;color:var(--mute);margin-bottom:6px">Shows under</span><div class="chips">${["men", "women", "kids"].map(g => `<button class="chip ${p.genders.includes(g) ? "on" : ""}" data-act="gender" data-v="${g}">${g[0].toUpperCase() + g.slice(1)}</button>`).join("")}</div></div>
  <div class="row" style="margin-top:6px"><span class="m"><b>Best seller</b><small>Shows on the Best sellers page, opened from the banner button.</small></span><button class="switch ${p.best ? "on" : ""}" data-act="toggle" data-v="best" aria-label="Best seller"></button></div>
  <div class="row" style="margin-top:6px"><span class="m"><b>Show "Available" badge</b></span><button class="switch ${p.isNew ? "on" : ""}" data-act="toggle" data-v="isNew" aria-label="Available badge"></button></div>
  <div class="row" style="margin-top:0"><span class="m"><b>Visible on website</b><small>Turn off to hide it without deleting.</small></span><button class="switch ${p.active ? "on" : ""}" data-act="toggle" data-v="active" aria-label="Visible"></button></div>
  <div class="sec"><h2>${p.preorder ? "Colours and photos" : "Colours, photos and stock"}</h2>
  ${p.col.map((c, ci) => `<div class="cc"><div class="two" style="grid-template-columns:1fr 58px 1fr"><label class="f" style="margin:0"><span>Colour name</span><input type="text" data-cf="${ci}:n" value="${esc(c.n)}"></label><label class="f" style="margin:0"><span>Swatch</span><button type="button" class="sw2" data-cpick="${ci}" style="--c:${c.c}" aria-label="Choose colour"><i></i></button></label><label class="f" style="margin:0"><span>Filter group</span><select data-cf="${ci}:f">${FAMILIES.map(f => `<option ${c.f === f ? "selected" : ""}>${f}</option>`).join("")}</select></label></div>
   <div class="photos">${(c.img || []).map((u, k) => `<div class="ph" style="background-image:url('${/^(https?:|data:)/.test(u) ? u : "../" + u}')"><button data-act="delph" data-v="${ci}:${k}" aria-label="Remove photo">×</button></div>`).join("")}${S.upn && +S.upci === ci ? Array.from({ length: S.upn }, () => LDTILE).join("") : ""}<label class="add-ph" aria-label="Add photos">${ic("plus")}<input type="file" accept="image/*" multiple data-up="${ci}"></label></div>
   <div style="margin-top:12px;font-size:13px;font-weight:700;color:var(--mute);${p.preorder ? "display:none" : ""}">Stock per size</div><div class="stk" style="${p.preorder ? "display:none" : ""}">${colSizes(p, ci).map(s => `<label>${esc(s)}<input type="number" inputmode="numeric" min="0" data-st="${ci}|${esc(s)}" value="${p.stock[ci + "|" + s] ?? 0}"></label>`).join("")}</div>
   ${p.col.length > 1 ? `<button class="btn bad sm" style="margin-top:12px" data-act="delcol" data-v="${ci}">Remove this colour</button>` : ""}</div>`).join("")}
  <button class="btn line wide" style="margin-top:12px" data-act="addcol">＋ Add another colour</button></div>
  <div class="sec"><h2>Sizes</h2><div class="sizes">${sizeSet.map(s => `<button class="chip ${p.sz.includes(s) ? "on" : ""}" data-act="size" data-v="${esc(s)}">${esc(s)}</button>`).join("")}</div>
  <div class="two" style="grid-template-columns:1fr auto;margin-top:10px"><input type="text" id="newsz" placeholder="Add a custom size"><button class="btn sm" data-act="addsize">Add</button></div></div>
  ${p._new ? "" : `<button class="btn bad wide" style="margin-top:28px" data-act="delp">Delete this product</button>`}
  </div><div class="foot"><div class="btns"><button class="b-line" data-act="close">Cancel</button><button class="b-main" data-act="savep">${p._new ? "Add Product" : "Save Product"}</button></div></div>`;
}


/* ---------------- photo resize ---------------- */
/* logo: remove the background (and any circle) around it, keep only the logo, crop tight, save as transparent PNG */
function logoPng(file, big) {
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, (big || 900) / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k), c = document.createElement("canvas"); c.width = w; c.height = h;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(u);
      const d = x.getImageData(0, 0, w, h), p = d.data, g = (i) => [p[i], p[i + 1], p[i + 2], p[i + 3]];
      const cn = [g(0), g((w - 1) * 4), g((h - 1) * w * 4), g(((h - 1) * w + w - 1) * 4)], bg = [0, 1, 2].map(j => Math.round(cn.reduce((s, q) => s + q[j], 0) / 4)), transp = cn.every(q => q[3] < 20);
      const dist = (r, gg, b, ref) => Math.hypot(r - ref[0], gg - ref[1], b - ref[2]);
      let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let i = 0, n = w * h; i < n; i++) {
        const o = i * 4, r = p[o], gg = p[o + 1], b = p[o + 2];
        let a = p[o + 3] / 255;
        if (a > 0) { let dm; if (transp) dm = dist(r, gg, b, [255, 255, 255]); else { const vx = 255 - bg[0], vy = 255 - bg[1], vz = 255 - bg[2], L2 = vx * vx + vy * vy + vz * vz || 1, tt = Math.max(0, Math.min(1, ((r - bg[0]) * vx + (gg - bg[1]) * vy + (b - bg[2]) * vz) / L2)); dm = dist(r, gg, b, [bg[0] + vx * tt, bg[1] + vy * tt, bg[2] + vz * tt]) } const t = Math.max(0, Math.min(1, (dm - 30) / 90)); a *= t }
        p[o + 3] = Math.round(a * 255);
        if (p[o + 3] > 24) { const px = i % w, py = (i / w) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py }
      }
      if (x1 <= x0 || y1 <= y0) { rej(new Error("Could not find the logo in that picture")); return }
      x.putImageData(d, 0, 0); const m = 4, cw = x1 - x0 + 1 + m * 2, ch = y1 - y0 + 1 + m * 2, o2 = document.createElement("canvas"); o2.width = cw; o2.height = ch;
      o2.getContext("2d").drawImage(c, x0 - m, y0 - m, cw, ch, 0, 0, cw, ch); o2.toBlob(b => b ? res(b) : rej(new Error("logo")), "image/png");
    };
    img.onerror = () => rej(new Error("That file is not a picture")); img.src = u;
  });
}
function resize(file, big) {
  const m = big && REMOTE ? big : REMOTE ? 1000 : 700;
  const draw = (src, w, h) => new Promise((res, rej) => {
    const k = Math.min(1, m / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, c.width, c.height);
    c.toBlob(b => b ? res(b) : rej(new Error("photo")), "image/jpeg", .8)
  });
  const viaImg = () => new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(u); draw(img, img.naturalWidth || img.width, img.naturalHeight || img.height).then(res, rej) };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error("That photo type is not supported here. Save it as a JPG or PNG (or take a screenshot of it) and try again.")) };
    img.src = u;
  });
  if (window.createImageBitmap) return createImageBitmap(file, { imageOrientation: "from-image" }).then(bm => draw(bm, bm.width, bm.height).finally(() => bm.close && bm.close())).catch(() => viaImg());
  return viaImg();
}


function editorAct(a, v, b) {
  const p = S.sheet.p;
  const keep = () => { const y = $("#sheet").scrollTop; render(); $("#sheet").scrollTop = y };
  if (a === "ccur") { fcPick(v); keep() }
  else if (a === "gender") { p.genders = p.genders.includes(v) ? p.genders.filter(g => g !== v) : [...p.genders, v]; keep() }
  else if (a === "toggle") { p[v] = p[v] ? 0 : 1; if (v === "active") p.active = !!p.active; keep() }
  else if (a === "addcol") { p.col.push({ n: "New colour", f: "Brown", c: "#7a5a3a", a: "#d3b88c", img: [] }); keep() }
  else if (a === "delcol") { const ci = +v; p.col.splice(ci, 1); const ns = {}; Object.entries(p.stock).forEach(([k, n]) => { const [c, s] = k.split("|"); if (+c < ci) ns[k] = n; else if (+c > ci) ns[(c - 1) + "|" + s] = n }); p.stock = ns; keep() }
  else if (a === "delph") { const [ci, k] = v.split(":").map(Number); p.col[ci].img.splice(k, 1); keep() }
  else if (a === "size") { p.sz = p.sz.includes(v) ? p.sz.filter(s => s !== v) : SIZE_ORDER(p, [...p.sz, v]); if (p.sz.includes(v)) p.col.forEach(c => { if (c.sz && !c.sz.includes(v)) c.sz.push(v) }); keep() }
  else if (a === "addsize") { const t = $("#newsz").value.trim(); if (t && !p.sz.includes(t)) { p.sz.push(t); p.col.forEach(c => { if (c.sz) c.sz.push(t) }) } keep() }
  else if (a === "delp") { askConfirm("Delete " + p.n + "? This removes it from the website.").then(ok => { if (ok) api.deleteProduct(p.id).then(async () => { S.products = await api.products(); S.sheet = null; if (S.stack.at(-1)?.id === "product") S.stack.pop(); toast("Product deleted"); render() }).catch(er => toast("Error: " + er.message)) }) }
  else if (a === "savep") saveProduct(b);
}
const SIZE_ORDER = (p, arr) => { const all = [...new Set([...(SIZESETS[p.cat] || []), ...arr])]; return all.filter(s => arr.includes(s)) };
async function saveProduct(b) {
  const p = S.sheet.p; p.n = p.n.trim();
  if (!p.n) return toast("Please enter a product name");
  if (!(+p.price > 0)) return toast("Please enter a price");
  if (!p.sz.length) return toast("Choose at least one size");
  if (p._new) { let id = slug(p.n) || "product", k = 2; while (S.products.some(x => x.id === id)) id = slug(p.n) + "-" + k++; p.id = id }
  p.ty = TYPE[p.cat]; p.price = Math.round(+p.price); p.tone = p.tone || "#e8dccb";
  p.col.forEach(c => { if (!c.img || !c.img.length) delete c.img });
  p.col.forEach((c, ci) => colSizes(p, ci).forEach(s => { const k = ci + "|" + s; if (!(k in p.stock)) p.stock[k] = 0 }));
  const out = { ...p }; delete out._new; b.disabled = true;
  await api.saveProduct(out); S.products = await api.products(); S.sheet = null; toast(REMOTE ? "Saved. Website updated." : "Saved (demo)"); render();
}

/* ---------------- settings ---------------- */
function settings() {
  const s = S.settings || {};
  return `<div class="card"><b>Website settings</b><p style="color:var(--mute);margin:4px 0 0">These change cattlemanzm.com as soon as you save.</p>
  <label class="f"><span>Banner photos (they swap every 10 seconds)</span></label><div class="photos big" style="margin-top:0">${(s.banners || []).map((u, k) => `<div class="ph bnr" style="background-image:url('${u}')"><button data-act="delbanner" data-v="${k}" aria-label="Remove photo">×</button></div>`).join("")}<label class="add-ph" aria-label="Add banner photo">${ic("plus")}<input type="file" accept="image/*" multiple data-upb="1"></label></div>
  <p style="color:var(--mute);font-size:13px;margin-top:6px">${(s.banners || []).length ? "" : "Using the photos built into the website. Add your own to replace them."} Wide or tall photos both work.</p>
  <label class="f"><span>Your name (shown on Home)</span><input type="text" data-set="owner" value="${esc(s.owner || "")}" placeholder="Vernon Nsofwa"></label>
  <label class="f"><span>Business name (shown on Home)</span><input type="text" data-set="biz" value="${esc(s.biz || "")}" placeholder="CATTLEMAN"></label>
  <label class="f"><span>Top announcement bar (leave empty for the free-delivery message)</span><input type="text" data-set="announce" value="${esc(s.announce || "")}" placeholder="Free Lusaka delivery over ZMW 2,500"></label>
  <label class="f"><span>WhatsApp number for orders (with country code, digits only)</span><input type="tel" inputmode="numeric" data-set="wa" value="${esc(s.wa || "260766127803")}"></label>
  <div class="two"><label class="f"><span>Free Lusaka delivery over (ZMW)</span><input type="number" inputmode="numeric" data-set="freeOver" value="${esc(s.freeOver ?? 2500)}"></label><label class="f"><span>Lusaka delivery fee</span><input type="number" inputmode="numeric" data-set="feeLusaka" value="${esc(s.feeLusaka ?? 80)}"></label></div>
  <label class="f"><span>Nationwide courier fee</span><input type="number" inputmode="numeric" data-set="feeNation" value="${esc(s.feeNation ?? 150)}"></label>
  <label class="f"><span>Instagram link</span><input type="text" data-set="ig" value="${esc(s.ig || "")}" placeholder="https://instagram.com/yourpage"></label>
  <label class="f"><span>Facebook link</span><input type="text" data-set="fb" value="${esc(s.fb || "")}" placeholder="https://facebook.com/yourpage"></label>
  <label class="f"><span>TikTok link</span><input type="text" data-set="tt" value="${esc(s.tt || "")}" placeholder="https://tiktok.com/@yourpage"></label>
  <div style="border-top:1.5px solid var(--line,#e6e6f0);margin:18px 0 6px;padding-top:14px"><b style="font-size:18px">Checkout payments</b><p class="hint" style="margin:4px 0 10px">What customers see on the website checkout page. Leave a box empty to hide that option.</p></div>
  <label class="f"><span>Account name (shown to customers)</span><input type="text" data-set="pay.accName" value="${esc(getPath(s, "pay.accName") || "")}" placeholder="Vernon Nsofwa"></label>
  <label class="f"><span>MTN MoMo number</span><input type="text" inputmode="tel" data-set="pay.mtn" value="${esc(getPath(s, "pay.mtn") || "")}" placeholder="096 000 0000"></label>
  <label class="f"><span>Airtel Money number</span><input type="text" inputmode="tel" data-set="pay.airtel" value="${esc(getPath(s, "pay.airtel") || "")}" placeholder="097 000 0000"></label>
  <label class="f"><span>Zamtel Kwacha number</span><input type="text" inputmode="tel" data-set="pay.zamtel" value="${esc(getPath(s, "pay.zamtel") || "")}" placeholder="095 000 0000"></label>
  <div class="two"><label class="f"><span>Bank name</span><input type="text" data-set="pay.bankName" value="${esc(getPath(s, "pay.bankName") || "")}" placeholder="e.g. Zanaco"></label><label class="f"><span>Branch</span><input type="text" data-set="pay.bankBranch" value="${esc(getPath(s, "pay.bankBranch") || "")}"></label></div>
  <label class="f"><span>Bank account number</span><input type="text" data-set="pay.bankAcc" value="${esc(getPath(s, "pay.bankAcc") || "")}"></label>
  <label class="f"><span>Online payment link (card or mobile money)</span><input type="text" data-set="pay.linkUrl" value="${esc(getPath(s, "pay.linkUrl") || "")}" placeholder="https://pay.example.com/your-link?amount={amount}&ref={order}"></label>
  <label class="f"><span>Online payment button name</span><input type="text" data-set="pay.linkLabel" value="${esc(getPath(s, "pay.linkLabel") || "")}" placeholder="Card or online payment"></label>
  <p class="hint" style="margin:-4px 0 6px">Paste a payment link from a provider such as Lenco, Flutterwave, DPO Pay or Paystack. You can put {amount}, {order}, {name} or {phone} in it and the checkout fills them in.</p>
  <div class="row"><span class="m"><b>Hide mobile money</b></span><button class="switch ${getPath(s, "pay.noMomo") ? "on" : ""}" data-act="tgset" data-v="pay.noMomo" aria-label="Hide mobile money"></button></div>
  <button class="btn wide" style="margin-top:16px" data-act="saveset">Save website settings</button></div>
  <div class="card" style="margin-top:12px"><b>Connection</b><p style="color:var(--mute);margin-top:4px">${REMOTE ? "Connected to your store database as <b>" + esc(api.email() || "") + "</b>." : "<b>Demo mode.</b> This is practice data stored only on this phone. Add your Supabase keys to connect the real store."}</p></div>
  <div class="card" style="margin-top:12px"><b>Export</b><p style="color:var(--mute);margin:4px 0 12px">Download every order as a spreadsheet file.</p><button class="btn line wide" data-act="csv">Download orders (CSV)</button></div>
  <div class="card" style="margin-top:12px"><b>Install on your phone</b><p style="color:var(--mute);margin-top:4px">Android Chrome: menu ⋮ then <i>Add to Home screen</i> or <i>Install app</i>.<br>iPhone Safari: Share then <i>Add to Home Screen</i>.</p></div>
  ${REMOTE && !S.products.length ? '<div class="card" style="margin-top:12px"><b>Load your starting products</b><p style="color:var(--mute);margin:4px 0 12px">Your store has no products yet. This adds the 32 products from the website, with 10 in stock of every size.</p><button class="btn wide" data-act="seed">Load starting products</button></div>' : ""}
  ${REMOTE ? '<button class="btn bad wide" style="margin-top:12px" data-act="logout">Log out</button>' : '<button class="btn bad wide" style="margin-top:12px" data-act="resetdemo">Reset demo data</button>'}
  <p style="text-align:center;color:var(--mute);font-size:13px;margin-top:18px"><a href="../index.html" style="color:var(--leather)">Open the website</a></p>`;
}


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


/* ---------------- shared UI bits ---------------- */
const eye = () => `<button data-act="eye" aria-label="Show or hide amounts">${ic(S.hide ? "eyeoff" : "eye")}</button>`;
const emptyBox = (icon, t, s) => `<div class="empty"><div class="eb">${ic(icon)}</div><b>${t}</b>${s || ""}</div>`;
const pageBar = (title, right = "") => `<div class="bar plain"><button class="sq" data-act="back" aria-label="Back">${ic("back")}</button><h1>${title}</h1>${right}</div>`;
const pending = () => S.orders.filter(o => o.status === "pending");
const lowList = () => S.products.filter(p => p.active && !p.preorder && tracked(p) && stockTotal(p) <= (+p.reorder || 5));
const billsDue = () => S.rec.bill.filter(b => !b.paid && b.due && b.due <= day(Date.now() + 3 * 864e5));
const notifCount = () => pending().length + lowList().length + billsDue().length;

/* ---------------- HOME ---------------- */
/* ---- helpers added in v5 ---- */
const rr = () => { const y = scrollY; render(); scrollTo(0, y) };
const setPath = (o, path, v) => { const ks = path.split("."); let c = o; ks.slice(0, -1).forEach(k => c = (c[k] ||= {})); const l = ks[ks.length - 1]; if (v === "" && ks.length > 1) delete c[l]; else c[l] = v };
const getPath = (o, path) => path.split(".").reduce((c, k) => c == null ? c : c[k], o);
const imgSrc = u => /^(https?:|data:)/.test(u || "") ? u : "../" + (u || "");
function topo(w = 360, h = 200) {
  let d = "";
  for (let i = 0; i < 11; i++) { const r = 14 + i * 17, pts = []; for (let k = 0; k <= 48; k++) { const t = k / 48 * Math.PI * 2, wob = 1 + .16 * Math.sin(t * 3 + i * .7) + .09 * Math.cos(t * 5 - i); pts.push([w * .72 + Math.cos(t) * r * 1.5 * wob, h * .35 + Math.sin(t) * r * wob]) } d += `<path d="M${pts.map(p => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L")}Z"/>` }
  return `<svg class="topo" viewBox="0 0 ${w} ${h}" fill="none" stroke="#fff" stroke-width="1.4" preserveAspectRatio="xMidYMid slice">${d}</svg>`;
}
function donut(parts) {
  const R = 52, C = 2 * Math.PI * R, tot = sum(parts, p => p.v); let off = 0;
  const segs = tot > 0 ? parts.filter(p => p.v > 0).map(p => { const len = p.v / tot * C, e = `<circle cx="80" cy="80" r="${R}" fill="none" stroke="${p.c}" stroke-width="24" stroke-dasharray="${Math.max(0, len - 2).toFixed(1)} ${(C - Math.max(0, len - 2)).toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" transform="rotate(-90 80 80)"/>`; off += len; return e }).join("") : "";
  return `<svg class="donut" viewBox="0 0 160 160"><circle cx="80" cy="80" r="${R}" fill="none" stroke="#eceef6" stroke-width="24"/>${segs}</svg>`;
}
/* ---------- v6 shared pieces ---------- */
const AVC = [["#6c6cf0", "#9a7cf5"], ["#2f8cf0", "#5aa9ff"], ["#f5a623", "#f7c04a"], ["#12b886", "#40d6a8"], ["#e5484d", "#ff7a7e"], ["#8e5cf0", "#b48cff"]];
const gav = n => { const h = [...(n || "?")].reduce((s, c) => s + c.charCodeAt(0), 0) % AVC.length; return `background:linear-gradient(150deg,${AVC[h][0]},${AVC[h][1]})` };
const inits = n => ((n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("") || "?").toUpperCase();
const FOLDER = `<svg class="fold" viewBox="0 0 140 130"><defs><linearGradient id="fg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3dd7a"/><stop offset="1" stop-color="#d9a92c"/></linearGradient><linearGradient id="fg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbeb9a"/><stop offset="1" stop-color="#e8b93a"/></linearGradient><linearGradient id="fg3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e5565d"/><stop offset="1" stop-color="#b92b3c"/></linearGradient></defs><ellipse cx="70" cy="118" rx="42" ry="6" fill="#000" opacity=".08"/><path d="M26 22q0-8 8-8h26l10 11h34q8 0 8 8v66q0 8-8 8H34q-8 0-8-8z" fill="url(#fg1)"/><path d="M38 40q0-6 6-6h62q6 0 6 6v58q0 8-8 8H46q-8 0-8-8z" fill="url(#fg2)"/><path d="M50 56h30M50 66h22" stroke="#b7d3e6" stroke-width="4" stroke-linecap="round"/><circle cx="92" cy="96" r="17" fill="url(#fg3)" stroke="#fff" stroke-width="3"/><path d="M82 106l20-20" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="92" cy="96" r="10" fill="none" stroke="#fff" stroke-width="4"/></svg>`;
const emptyFolder = (t, s, btn = "") => `<div class="empty3">${FOLDER}<b>${t}</b><p>${s}</p>${btn}</div>`;
const pgHead = (title, sub, acts = "") => `<div class="ph2"><button class="sq" data-act="back" aria-label="Back">${ic("back")}</button><span class="spacer"></span>${acts}</div><div class="pt"><h1>${title}</h1><p>${sub}</p></div>`;
const addBtn = (icon, label, act, v) => `<button class="pbtn" data-act="${act}" ${v ? `data-v="${v}"` : ""}>${ic(icon)}${label}</button>`;
const sbar = (id, ph, val) => `<label class="sbar">${ic("search")}<input id="${id}" type="search" placeholder="${ph}" value="${esc(val)}"></label>`;
const SX = id => (S.sx ||= {})[id] || "";
const crow = (act, attrs, avatar, title, sub, right) => `<button class="crd" data-act="${act}" ${attrs}>${avatar}<span class="m"><b>${title}</b><small>${sub}</small></span>${right || ""}${ic("chev")}</button>`;
const dchip = (id, l, cur, act, dot) => `<button class="chip ${cur === id ? "on" : ""}" data-act="${act}" data-v="${id}">${dot ? `<i class="dot" style="background:${dot}"></i>` : ""}${l}${dot === "cnt" ? "" : ""}</button>`;
function wcard(unit, label, val, mode, act, a, b) {
  return `<div class="wcard ${mode === b[0] ? "or" : ""}"><div class="wt"><div><small>${unit}</small><b>${mk(val)}</b><span>${label}</span></div><span class="wi">${ic(mode === b[0] ? "diag" : "wallet")}</span></div><div class="wb"><button class="${mode !== b[0] ? "on" : ""}" data-act="${act}" data-v="${a[0]}">${ic("wallet")}${a[1]}</button><button class="${mode === b[0] ? "on or" : ""}" data-act="${act}" data-v="${b[0]}">${ic("diag")}${b[1]}</button></div></div>`;
}
const hcard = (title, pill, val, segs, cur, act, tail = "") => `<div class="hgrad"><div class="ht"><span>${title}</span><i>${pill}</i></div><b class="hv">${mk(val)}</b><div class="hseg">${segs.map(([k, l]) => `<button class="${cur === k ? "on" : ""}" data-act="${act}" data-v="${k}">${l}</button>`).join("")}${tail}</div></div>`;
const dl = (name, rows) => { const csv = rows.map(r => r.map(c => '"' + String(c ?? "").replace(/"/g, '""') + '"').join(",")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })); a.download = name; document.body.appendChild(a); a.click(); a.remove() };
const EXPER = { month: "This month", d30: "Last 30 days", m3: "Last 3 months", year: "This year", all: "All time" };
function perRange(k) { const e = new Date(); e.setHours(23, 59, 59, 999); const end = +e + 1, s0 = new Date(); s0.setHours(0, 0, 0, 0); return k === "month" ? [+new Date(s0.getFullYear(), s0.getMonth(), 1), end] : k === "d30" ? [end - 30 * 864e5, end] : k === "m3" ? [end - 91 * 864e5, end] : k === "year" ? [+new Date(s0.getFullYear(), 0, 1), end] : [0, end] }
function exportModal(m) {
  return `<div class="grab"></div><div class="exm"><span class="exi">${ic("dl")}</span><h3>Export Customers</h3><p>Name, phone, orders, spent and what each customer owes you.</p><h4 class="up">Period</h4><div class="perg">${Object.entries(EXPER).map(([k, l]) => `<button class="${m.per === k ? "on" : ""}" data-act="expper" data-v="${k}"><i></i>${l}</button>`).join("")}</div><div class="btns"><button class="b-line" data-act="mclose">Cancel</button><button class="b-main" data-act="doexport">Download Excel</button></div></div>`;
}
function cashModal(m) {
  const d = S.cday || todayStr(), os = S.orders.filter(o => COUNTED.includes(o.status) && day(o.created_at) === d);
  const cashIn = sum(os.filter(o => (o.pay?.method || "Cash") === "Cash"), paidOf), cashOut = sum(S.rec.expense.filter(x => x.date === d && (x.method || "Cash") === "Cash"), x => +x.amount), exp = cashIn - cashOut, c = +m.amt || 0, diff = c - exp;
  return `<div class="grab"></div><div class="exm"><span class="exi g">${ic("daycl")}</span><h3>Close the day</h3><p>Count the cash in your till and see if it matches.</p>
  <div class="kv"><span>Cash sales</span><b>${n2(cashIn)}</b></div><div class="kv"><span>Cash expenses</span><b>−${n2(cashOut)}</b></div><div class="kv t"><span>Cash you should have</span><b>${n2(exp)}</b></div>
  <label class="f"><span>Cash you counted (ZMW)</span><input id="cashamt" type="number" inputmode="decimal" data-m="amt" value="${esc(m.amt || "")}" placeholder="0.00"></label>
  <div class="sumbox"><span class="l">${diff === 0 ? "Matches" : diff > 0 ? "Extra" : "Short"}</span><b class="t" id="cdiff" style="color:${diff === 0 ? "var(--ok)" : diff > 0 ? "var(--warn)" : "var(--bad)"}">${m.amt === "" || m.amt == null ? "—" : n2(Math.abs(diff))}</b></div>
  <div class="btns"><button class="b-main" data-act="mclose">Done</button></div></div>`;
}
/* ---------- CUSTOMERS ---------- */
function customersPage() {
  const q = S.cq.trim().toLowerCase(), all = customers(), mode = S.cmode || "spent", f = S.cfilter;
  const list = all.filter(c => (!q || (c.name + c.phone).toLowerCase().includes(q)) && (f === "all" || (f === "debt" ? c.owed > 0 : c.owed <= 0)));
  return pgHead("Customers", all.length + " customers", `<button class="sq" data-act="exportc" aria-label="Export">${ic("print")}</button>${addBtn("userplus", "Add", "newrec", "customer")}`) + `<main>
  ${wcard("ZMW", mode === "debt" ? "Owe you" : "Total spent", mode === "debt" ? sum(all, c => c.owed) : sum(all, c => c.spent), mode, "cmode", ["spent", "Spent"], ["debt", "Debt"])}
  ${sbar("cq", "Search by name or phone…", S.cq)}
  <div class="chips" style="margin-top:14px">${[["all", "All", all.length, ""], ["paid", "Paid up", all.filter(c => c.owed <= 0).length, "#12b886"], ["debt", "With Debt", all.filter(c => c.owed > 0).length, "#e5484d"]].map(([k, l, n, c]) => `<button class="chip ${f === k ? "on" : ""}" data-act="cfilter" data-v="${k}">${c ? `<i class="dot" style="background:${c}"></i>` : ""}${l}${k === "all" ? `<span class="n">${n}</span>` : ""}</button>`).join("")}</div>
  <div class="clist">${list.map(c => crow("cust", `data-v="${esc(c.k)}"`, `<span class="gav" style="${gav(c.name)}">${esc(inits(c.name))}</span>`, esc(c.name), `${ic("call")}${esc(c.phone || "No phone")}`, c.owed ? `<span class="rtx"><span class="pill unpaid">Owes ${n2(c.owed)}</span></span>` : "")).join("") || emptyFolder("No customers yet", "They appear here after their first sale, or add one yourself.")}</div></main>`;
}
/* ---------- SUPPLIERS ---------- */
function suppliersPage() {
  if (S.recErr) return pgHead("Suppliers", "") + `<main>${needSql()}</main>`;
  const mode = S.smode || "bought", q = SX("s_sup").trim().toLowerCase(), f = S.sfil || "all";
  const sup = S.rec.supplier.map(x => ({ ...x, bought: sum(S.rec.batch.filter(b => b.supplier === x.name), b => b.qty * b.cost) }));
  const owed = sum(S.rec.bill.filter(b => !b.paid), b => +b.amount), list = sup.filter(x => (!q || (x.name + (x.phone || "")).toLowerCase().includes(q)) && (f === "all" || x.bought > 0));
  return pgHead("Suppliers", sup.length + " supplier" + (sup.length === 1 ? "" : "s"), addBtn("truck", "Add", "newrec", "supplier")) + `<main>
  ${wcard("ZMW", mode === "owed" ? "Unpaid bills" : "Bought from suppliers", mode === "owed" ? owed : sum(sup, x => x.bought), mode, "smode", ["bought", "Bought"], ["owed", "Owed"])}
  ${sbar("s_sup", "Search by name or phone…", SX("s_sup"))}
  <div class="chips" style="margin-top:14px">${[["all", "All", ""], ["active", "With purchases", "#12b886"]].map(([k, l, c]) => `<button class="chip ${f === k ? "on" : ""}" data-act="sfil" data-v="${k}">${c ? `<i class="dot" style="background:${c}"></i>` : ""}${l}</button>`).join("")}</div>
  <div class="clist">${list.map(x => crow("editrec", `data-k="supplier" data-id="${esc(x.id)}"`, `<span class="gav" style="${gav(x.name)}">${esc(inits(x.name))}</span>`, esc(x.name), `${ic("call")}${esc(x.phone || x.note || "No phone")}`, x.bought ? `<span class="rtx"><b>${n2(x.bought)}</b><small>bought</small></span>` : "")).join("") || emptyFolder("No suppliers yet", "Add your first supplier to get started")}</div></main>`;
}
/* ---------- BILLS ---------- */
function billsPage() {
  if (S.recErr) return pgHead("Bills", "") + `<main>${needSql()}</main>`;
  const seg = S.bseg || "all", f = S.bfilter, q = SX("s_bill").trim().toLowerCase(), T = todayStr();
  const inSeg = b => seg === "all" || (b.due && (seg === "week" ? b.due >= T && b.due <= day(Date.now() + 7 * 864e5) : b.due.slice(0, 7) === T.slice(0, 7)));
  const st = b => b.paid ? "paid" : b.due && b.due < T ? "over" : "open";
  const base = S.rec.bill.filter(b => inSeg(b) && (!q || (b.payee + (b.note || "")).toLowerCase().includes(q))), list = base.filter(b => f === "all" || (f === "open" ? st(b) !== "paid" : st(b) === f)).sort((a, b) => (a.due || "").localeCompare(b.due || ""));
  return pgHead("Bills", S.rec.bill.length + " bill" + (S.rec.bill.length === 1 ? "" : "s"), addBtn("plus", "Bill", "newrec", "bill")) + `<main>
  ${hcard("Total Bills", base.length + " bills", sum(base, b => +b.amount), [["all", "All"], ["week", "This Week"], ["month", "This Month"]], seg, "bseg")}
  ${sbar("s_bill", "Search bills…", SX("s_bill"))}
  <div class="chips" style="margin-top:14px">${[["all", "All", ""], ["open", "Pending", "#f59f00"], ["paid", "Completed", "#12b886"], ["over", "Overdue", "#e5484d"]].map(([k, l, c]) => `<button class="chip ${f === k ? "on" : ""}" data-act="bfilter" data-v="${k}">${c ? `<i class="dot" style="background:${c}"></i>` : ""}${l}</button>`).join("")}</div>
  <div class="clist">${list.map(b => { const s = st(b); return crow("editrec", `data-k="bill" data-id="${esc(b.id)}"`, `<span class="gav sq2" style="background:linear-gradient(150deg,#2f8cf0,#5aa9ff)">${ic("bill")}</span>`, esc(b.payee), b.paid ? "Paid " + esc(b.paidOn || "") : "Due " + new Date(b.due + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + (b.note ? " · " + esc(b.note) : ""), `<span class="rtx"><b>${n2(b.amount)}</b><span class="pill ${s === "paid" ? "paid" : s === "over" ? "over" : "unpaid"}">${s === "paid" ? "Paid" : s === "over" ? "Overdue" : "Pending"}</span></span>`) }).join("") || emptyFolder("No Bills", "Create your first bill to get started", `<button class="btn" data-act="newrec" data-v="bill">${ic("plus")}Add Bill</button>`)}</div></main>`;
}
/* ---------- QUOTATIONS ---------- */
const qst = x => !x.status || x.status === "open" ? "sent" : x.status;
function quotesPage() {
  if (S.recErr) return pgHead("Quotations", "") + `<main>${needSql()}</main>`;
  const seg = S.qseg || "all", f = S.qchip || "all", q = SX("s_quote").trim().toLowerCase(), all = S.rec.quote;
  const segList = all.filter(x => seg === "all" || (seg === "accepted" ? qst(x) === "accepted" : qst(x) === "converted"));
  const list = all.filter(x => (f === "all" || qst(x) === f) && (!q || ((x.customer || "") + (x.phone || "")).toLowerCase().includes(q)));
  const LBL = { sent: "Sent", accepted: "Accepted", rejected: "Rejected", converted: "Sold" }, CLS = { sent: "blue", accepted: "paid", rejected: "over", converted: "paid" };
  return pgHead("Quotations", all.length + " quotation" + (all.length === 1 ? "" : "s"), addBtn("plus", "Quote", "newquote")) + `<main>
  ${hcard("Total Value", segList.length + " quotes", sum(segList, x => +x.total), [["all", "Total Value"], ["accepted", "Accepted"], ["converted", "Converted"]], seg, "qseg")}
  ${sbar("s_quote", "Search by customer or phone…", SX("s_quote"))}
  <div class="chips" style="margin-top:14px">${[["all", "All", ""], ["sent", "Sent", "#5aa9ff"], ["accepted", "Accepted", "#12b886"], ["rejected", "Rejected", "#e5484d"], ["converted", "Sold", "#8e5cf0"]].map(([k, l, c]) => `<button class="chip ${f === k ? "on" : ""}" data-act="qchip" data-v="${k}">${c ? `<i class="dot" style="background:${c}"></i>` : ""}${l}</button>`).join("")}</div>
  <div class="clist">${list.map(x => crow("editquote", `data-id="${esc(x.id)}"`, `<span class="gav sq2" style="background:linear-gradient(150deg,#12b886,#40d6a8)">${ic("quote")}</span>`, esc(x.customer || "Customer"), `${x.lines.length} item${x.lines.length > 1 ? "s" : ""} · ${new Date(x.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`, `<span class="rtx"><b>${n2(x.total)}</b><span class="pill ${CLS[qst(x)]}">${LBL[qst(x)]}</span></span>`)).join("") || emptyFolder("No Quotations Yet", "Create your first quotation to get started", `<button class="btn" data-act="newquote">${ic("plus")}Create Quotation</button>`)}</div></main>`;
}
/* ---------- product picker (shared by POS and quotation) ---------- */
function prodPicker({ title, hint, itemAct, extraTop, endBtn }) {
  const pm = itemAct === "addcart", wantPre = pm && !!S.pos.pre, isOk = p => pm ? !!p.preorder === wantPre : !p.preorder, q = S.pos.q.trim().toLowerCase(), list = S.products.filter(p => (pm || p.active) && isOk(p) && (S.pos.cat === "all" || p.cat === S.pos.cat) && (!q || p.n.toLowerCase().includes(q))), lv = S.pview === "list";
  const card = p => { const t = stockTotal(p), tr = tracked(p), out = tr && t <= 0, low = tr && !out && t <= (+p.reorder || 5), act = out && !p.preorder ? 'data-act="oos"' : `data-act="${itemAct}" data-id="${esc(p.id)}"`;
    return lv ? `<button class="pcl ${low ? "low" : ""}" ${act}><span class="th" style="${thumb(p)}"></span><span class="m"><b>${esc(p.n)}</b><small>${p.preorder ? "Pre-order" + (p.eta ? " · " + esc(p.eta) : "") : tr ? (out ? "Out of stock" : n2(t).replace(/\.00$/, "") + " in stock") : "Not tracked"}</small></span><strong>${n2(p.price)}</strong><span class="add">${ic("cartplus")}</span></button>`
      : `<button class="pc ${low ? "low" : ""}" ${act}><div class="im" style="${thumb(p)}">${tr ? `<span class="sb ${out ? "rd" : low ? "y" : "g"}">${ic(out ? "alertc" : low ? "alert" : "check")}${n2(t).replace(/\.00$/, ".0")}</span>` : ""}${out ? '<div class="oos">OUT OF STOCK</div>' : ""}</div><div class="bd"><b>${esc(p.n)}</b>${p.preorder ? '<small style="color:#9a5b00;font-weight:800">PRE-ORDER' + (p.eta ? " · " + esc(p.eta) : "") + "</small>" : ""}<div class="pr"><strong>${n2(p.price)}</strong><span class="add">${ic("cartplus")}</span></div></div></button>` };
  return `<div class="pos"><div class="ph2"><button class="sq" data-act="back" aria-label="Back">${ic("back")}</button>${extraTop || ""}<span class="spacer"></span><div class="vt"><button class="${lv ? "on" : ""}" data-act="pview" data-v="list" aria-label="List">${ic("list")}</button><button class="${lv ? "" : "on"}" data-act="pview" data-v="grid" aria-label="Grid">${ic("grid")}</button></div></div>
  <main><p class="phint">${hint}</p>${pm ? `<div class="chips blue" style="margin-top:6px"><button class="chip ${wantPre ? "" : "on"}" data-act="pospre" data-v="0">In stock</button><button class="chip ${wantPre ? "on" : ""}" data-act="pospre" data-v="1">Pre-order</button></div>` : ""}
  <div class="search"><label class="sbar" style="margin:0;flex:1">${ic("search")}<input id="posq" type="search" placeholder="Search by name…" value="${esc(S.pos.q)}"></label>${endBtn}</div>
  <div class="chips blue" style="margin-top:14px"><button class="chip ${S.pos.cat === "all" ? "on" : ""}" data-act="poscat" data-v="all">All</button>${CATLIST.filter(c => S.products.some(p => p.cat === c.id && isOk(p))).map(c => `<button class="chip ${S.pos.cat === c.id ? "on" : ""}" data-act="poscat" data-v="${c.id}">${esc(c.n)}</button>`).join("")}</div>
  <div class="${lv ? "plist" : "pgrid"}">${list.map(card).join("")}</div>${list.length ? "" : emptyBox("box", "No products found")}</main></div>`;
}
function posScreen() { const cn = S.cart.reduce((s, l) => s + l.qty, 0); return prodPicker({ hint: "Select products to add to cart", itemAct: "addcart", extraTop: `<button class="heldb" data-act="heldlist">${ic("hold")}Held${S.held.length ? ` (${S.held.length})` : ""}</button>`, endBtn: `<button class="cartb" data-act="opencart" aria-label="Cart">${ic("cart")}${cn ? `<i>${cn}</i>` : ""}</button>` }) }
function pickqScreen() { return prodPicker({ hint: "Select products to add to quotation", itemAct: "qpick", endBtn: `<button class="cartb" data-act="qcontinue" aria-label="Continue">${ic("cart")}${S.qd.lines.length ? `<i>${S.qd.lines.length}</i>` : ""}</button>` }) }
/* ---------- DAILY SUMMARY ---------- */
function closePage() {
  const d = S.cday || todayStr(), os = S.orders.filter(o => COUNTED.includes(o.status) && day(o.created_at) === d), exs = S.rec.expense.filter(x => x.date === d), exp = sum(exs, x => +x.amount);
  const bt = S.rec.batch.filter(b => b.date === d), buy = sum(bt, b => b.qty * b.cost), by = {}; os.forEach(o => { const m = o.pay?.method || "Other"; by[m] = (by[m] || 0) + paidOf(o) });
  const sales = sum(os, o => +o.total), paid = sum(os, paidOf), credit = Math.max(0, sales - paid), disc = sum(os, o => sum(o.items, i => +i.disc || 0)), out = exp + buy;
  const custs = new Set(os.map(o => (o.phone || o.customer_name || "").toLowerCase()).filter(Boolean)).size, newc = S.rec.customer.filter(c => day(c.created_at) === d).length, low = lowList().length;
  const nice = new Date(d + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  const txt = `*${BIZ()} · day summary*\n${nice}\n\nSales: ZMW ${n2(sales)} (${os.length})\nCollected: ZMW ${n2(paid)}\n${Object.entries(by).map(([k, v]) => `  ${k}: ${n2(v)}`).join("\n")}\nOn credit: ZMW ${n2(credit)}\nExpenses: ZMW ${n2(exp)}\nStock bought: ZMW ${n2(buy)}`;
  const pct = v => sales ? Math.round(v / sales * 100) : 0, isT = d >= todayStr();
  const sec = (ico, tone, title, pill, body) => `<div class="dcard"><div class="dh"><span class="di ${tone}">${ic(ico)}</span><b>${title}</b>${pill != null ? `<i class="dp ${tone}">${mk(pill)}</i>` : ""}</div>${body}</div>`;
  const empty = t => `<div class="dnone">${t}</div>`;
  const byE = {}; exs.forEach(x => byE[x.cat] = (byE[x.cat] || 0) + (+x.amount));
  return `<div class="dsh">${PAT}<div class="dtop"><button class="back2" data-act="back" aria-label="Back">${ic("back")}</button><h1>Daily Summary</h1><a class="pdf" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}" aria-label="Share">${ic("share")}</a></div>
  <div class="dnav"><button data-act="cday" data-v="-1" aria-label="Previous day">${ic("back")}</button><span>${ic("cal")}${nice}</span><button data-act="cday" data-v="1" ${isT ? "disabled" : ""} aria-label="Next day"><svg class="i" viewBox="0 0 24 24" style="transform:scaleX(-1)">${IC.back}</svg></button></div>
  <div class="min"><div class="mt"><span class="mi2">${ic("down")}</span><b>Money In</b><i>${mk(paid)}</i></div><div class="mg2"><div><small>Today's Sales</small><b>${mk(paid)}</b><span class="bar2"><i style="width:${pct(paid)}%"></i></span><em>${pct(paid)}%</em></div><div><small>On credit</small><b>${mk(credit)}</b><span class="bar2"><i style="width:${pct(credit)}%"></i></span><em>${pct(credit)}%</em></div></div></div>
  <div class="mout"><span class="mi2">${ic("up")}</span><b>Money Out</b><i>${mk(out)}</i></div></div>
  <main><button class="cdbtn" data-act="cashcount"><span class="di t">${ic("daycl")}</span><span class="m"><b>Close the day</b><small>Count the cash and see if it matches.</small></span>${ic("chev")}</button>
  <div class="dtwo"><button class="dmini" data-act="gosales"><div class="dtl"><span class="di p">${ic("sales")}</span>${ic("chev")}</div><small>Total Sales</small><b class="pc1">${mk(sales)}</b><em>${os.length} orders</em></button><div class="dmini"><div class="dtl"><span class="di o">${ic("tag")}</span></div><small>Discounts</small><b class="pc2">${mk(disc)}</b><em>Total given</em></div></div>
  ${sec("exp", "p", "Money Flow Details", null, `<div class="flow"><div class="g"><span>${ic("down")}Today's Sales</span><b>${mk(paid)}</b></div><div class="b"><span>${ic("clock")}Credit (not yet paid)</span><b>${mk(credit)}</b></div><div class="r"><span>${ic("up")}Money Out</span><b>${mk(out)}</b></div></div>`)}
  ${sec("wallet", "p", "Payment Methods", null, Object.keys(by).length ? Object.entries(by).map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${mk(v)}</b></div>`).join("") : empty("No payments recorded"))}
  ${sec("bill", "o", "Credit & Collections", null, `<div class="dtwo in"><div class="cc1 o"><small>${ic("cartplus")}Credit Sales</small><b>${mk(credit)}</b><em>Outstanding: ${mk(S.orders.filter(o => COUNTED.includes(o.status)).reduce((s, o) => s + Math.max(0, +o.total - paidOf(o)), 0))}</em></div><div class="cc1 g"><small>${ic("wallet")}Collected</small><b>${mk(paid)}</b><em>${os.length} orders</em></div></div>`)}
  ${sec("exp", "r", "Expenses", exp, Object.keys(byE).length ? Object.entries(byE).map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${mk(v)}</b></div>`).join("") : empty("No expenses recorded"))}
  ${sec("archive", "k", "Stock Purchases", buy, `<div class="kv"><span>Items bought</span><b>${sum(bt, b => +b.qty)}</b></div>${bt.map(b => `<div class="kv"><span>${esc(b.colour || "")} ${esc(b.size || "")}</span><b>${mk(b.qty * b.cost)}</b></div>`).join("")}`)}
  <div class="dtwo"><div class="dmini row2"><span class="di p">${ic("users")}</span><div><b class="pc1">${custs}</b><small>Customers served</small></div></div><div class="dmini row2"><span class="di t">${ic("userplus")}</span><div><b class="pc3">${newc}</b><small>New customers</small></div></div></div>
  ${sec("bell", "r", "Alerts", null, low ? `<button class="alrt" data-act="gostock" data-v="low"><span class="di o">${ic("alert")}</span><span class="m"><b>Low Stock</b><small>${low} item${low > 1 ? "s" : ""} – Tap for details</small></span>${ic("chev")}</button>` : empty("Nothing needs attention"))}</main>`;
}
/* ---------- HOME ANALYTICS ---------- */
function analytics() {
  const st = stats(hp()), profit = Math.max(0, st.gp - st.exp), tot = profit + st.exp + st.cost;
  const parts = [{ n: "Profit", v: profit, c: "#12b886" }, { n: "Running costs", v: st.exp, c: "#e5484d" }, { n: "Cost", v: st.cost, c: "#5b5ce6" }];
  const dparts = tot > 0 ? parts : parts.map(p => ({ ...p, v: 1 }));
  const comp = st.os.filter(o => payStatus(o) === "paid").length, part = st.os.filter(o => payStatus(o) === "partial").length, pend = pending().filter(o => inRange(o, ...prange(hp()))).length;
  const bars = [["Completed", comp, "#12b886"], ["Pending", pend, "#f59f00"], ["Partial", part, "#8e5cf0"]], bm = Math.max(3, ...bars.map(b => b[1]));
  const bsvg = `<svg class="chart" viewBox="0 0 320 190">${[0, 1, 2, 3].map(i => { const y = 20 + i * 42; return `<line x1="30" x2="312" y1="${y}" y2="${y}" stroke="#e3e6f0" stroke-dasharray="4 5"/><text x="8" y="${y + 4}">${Math.round(bm * (1 - i / 3))}</text>` }).join("")}${bars.map((b, i) => { const h = b[1] / bm * 126, x = 54 + i * 90; return `<rect x="${x}" y="${146 - h}" width="42" height="${h}" rx="9" fill="${b[2]}"/><text x="${x + 21}" y="172" text-anchor="middle">${b[0]}</text>` }).join("")}</svg>`;
  const units = sum(st.os, o => sum(o.items, i => +i.qty)), byE = {}; st.every.forEach(x => byE[x.cat] = (byE[x.cat] || 0) + (+x.amount));
  const days = [], map = {}; for (let i = 13; i >= 0; i--) { const k = day(Date.now() - i * 864e5); days.push(k); map[k] = 0 } S.orders.filter(o => COUNTED.includes(o.status)).forEach(o => { const k = day(o.created_at); if (k in map) map[k] += +o.total });
  const labs = days.map(k => { const x = new Date(k + "T12:00"); return x.getDate() + " " + x.toLocaleString("en-GB", { month: "short" }) });
  const pd = {}, pdays = days.slice(-14); S.orders.filter(o => COUNTED.includes(o.status)).forEach(o => { const k = day(o.created_at); if (!pdays.includes(k)) return; o.items.forEach(i => { const e = (pd[i.name] ||= { n: i.name, t: 0, v: pdays.map(() => 0) }); const v = i.qty * i.price; e.v[pdays.indexOf(k)] += v; e.t += v }) });
  const pl = Object.values(pd).sort((a, b) => b.t - a.t).slice(0, 4), PC = ["#5b5ce6", "#12b886", "#f59f00", "#e5484d"], pMax = Math.max(1, ...pl.flatMap(p => p.v));
  const PX = i => 38 + i * (270 / 13), PY = v => 150 - v / pMax * 128;
  const smooth = pts => pts.map((p, i) => (i ? "L" : "M") + p[0] + "," + p[1]).join(" ");
  const catBars = pl.length ? `<svg class="chart" viewBox="0 0 320 214">${[0, 1, 2, 3].map(i => { const y = 22 + i * 42.7; return `<line x1="34" x2="312" y1="${y}" y2="${y}" stroke="#e3e6f0" stroke-dasharray="3 6"/><text x="2" y="${y + 4}" style="font-size:10px">${pMax * (1 - i / 3) >= 1000 ? Math.round(pMax * (1 - i / 3) / 100) / 10 + "k" : Math.round(pMax * (1 - i / 3))}</text>` }).join("")}${[0, 3, 6, 9, 13].map(i => `<text x="${PX(i)}" y="170" text-anchor="middle" style="font-size:10px">${labs[labs.length - 14 + i]}</text>`).join("")}${pl.map((p, n) => { const pts = p.v.map((v, i) => [PX(i), PY(v)]); return `<path d="${smooth(pts)}" fill="none" stroke="${PC[n]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/>${pts.map((q, i) => p.v[i] > 0 ? `<circle cx="${q[0]}" cy="${q[1]}" r="4.2" fill="#fff" stroke="${PC[n]}" stroke-width="2.6"/>` : `<circle cx="${q[0]}" cy="${q[1]}" r="2" fill="${PC[n]}" opacity=".45"/>`).join("")}` }).join("")}</svg><div class="plg">${pl.map((p, n) => `<span><i style="background:${PC[n]}"></i>${esc(p.n.length > 18 ? p.n.slice(0, 17) + "…" : p.n)}</span>`).join("")}</div>` : `<div class="enone">No product sales in the last 14 days</div>`;
  const dw = [0, 0, 0, 0, 0, 0, 0], DN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]; st.os.forEach(o => { const d = (new Date(o.created_at).getDay() + 6) % 7; dw[d] += +o.total }); const dMax = Math.max(1, ...dw), dTop = dw.indexOf(Math.max(...dw)), dowBest = Math.max(...dw) > 0 ? DN[dTop] + " is best" : "";
  const dowSvg = Math.max(...dw) > 0 ? `<svg class="chart" viewBox="0 0 320 190"><defs><linearGradient id="dwg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14b8a6"/><stop offset="1" stop-color="#5eead4"/></linearGradient></defs>${dw.map((v, i) => { const h = Math.max(4, v / dMax * 130), x = 14 + i * 43; return `<rect x="${x}" y="${150 - h}" width="30" height="${h}" rx="10" fill="${i === dTop ? "url(#dwg)" : "#d9ecea"}"/><text x="${x + 15}" y="176" text-anchor="middle" style="font-weight:800">${DN[i]}</text>${i === dTop ? `<text x="${x + 15}" y="${142 - h}" text-anchor="middle" style="fill:#0f8f80;font-weight:900;font-size:12px">${n2(Math.round(v))}</text>` : ""}` }).join("")}</svg>` : `<div class="enone">No sales yet</div>`;
  const kf = v => v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e4 ? Math.round(v / 1e3) + "k" : v >= 1e3 ? (v / 1e3).toFixed(1) + "k" : n2(Math.round(v));
  const em = {}; days.forEach(k => em[k] = 0); S.rec.expense.forEach(x => { if (x.date in em) em[x.date] += +x.amount || 0 });
  const ev = days.map(k => em[k]), eMax = Math.max(1, ...ev), ek = v => v >= 1000 ? Math.round(v / 100) / 10 + "k" : Math.round(v), EY = v => 150 - v / eMax * 128, eTot14 = sum(ev, x => x), eTop = Object.entries(byE).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const expSvg = eTot14 > 0 ? `<svg class="chart" viewBox="0 0 320 214">${[0, 1, 2, 3].map(i => { const y = 22 + i * 42.7; return `<line x1="34" x2="312" y1="${y}" y2="${y}" stroke="#e3e6f0" stroke-dasharray="3 6"/><text x="2" y="${y + 4}" style="font-size:10px">${ek(eMax * (1 - i / 3))}</text>` }).join("")}${[0, 3, 6, 9, 13].map(i => `<text x="${PX(i)}" y="170" text-anchor="middle" style="font-size:10px">${labs[i]}</text>`).join("")}<path d="${smooth(ev.map((v, i) => [PX(i), EY(v)]))}" fill="none" stroke="#e5484d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>${ev.map((v, i) => v > 0 ? `<circle cx="${PX(i)}" cy="${EY(v)}" r="4.4" fill="#fff" stroke="#e5484d" stroke-width="2.6"/>` : `<circle cx="${PX(i)}" cy="${EY(v)}" r="2" fill="#e5484d" opacity=".45"/>`).join("")}</svg>${eTop.length ? `<div class="lg3 lgt">${eTop.map(([k, v]) => `<div><span><i style="background:#e5484d"></i>${esc(k.length > 12 ? k.slice(0, 11) + "…" : k)}</span><b>${kf(v)}</b></div>`).join("")}</div>` : ""}` : `<div class="enone">No expenses in the last 14 days</div>`;
  const SD = smData(), stkAll = S.products.filter(p => p.active && !p.preorder && tracked(p)), stkOut = stkAll.filter(p => stockTotal(p) === 0).length, stkLow = SD.low.length, stkOk = Math.max(0, stkAll.length - stkOut - stkLow), stkTot = stkAll.length;
  const stkParts = [{ n: "Healthy", v: stkOk, c: "#12b886" }, { n: "Low", v: stkLow, c: "#f59f00" }, { n: "Sold out", v: stkOut, c: "#e5484d" }];
  const stkBody = `<div class="dwrap">${donut(stkTot ? stkParts : stkParts.map(p => ({ ...p, v: 1 })))}<div class="dc"><small>Products</small><b>${stkTot}</b></div></div><div class="lg3">${stkParts.map(p => `<div><span><i style="background:${p.c}"></i>${p.n}</span><b>${p.v}</b></div>`).join("")}</div>`;
  const pmE = Object.entries(SD.pm).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3), pmMax = pmE[0]?.[1] || 1, PMC = ["#12b886", "#5b5ce6", "#f59f00", "#2f8cf0", "#8e5cf0"];
  const payBody = `<div class="cbars" style="min-height:0">${pmE.length ? pmE.map(([n, v], i) => `<div class="cb"><div class="cbt"><span>${esc(n)}</span><b>${mk(v)}</b></div><div class="cbr"><i style="width:${Math.max(4, v / pmMax * 100)}%;background:linear-gradient(90deg,${PMC[i % 5]},${PMC[i % 5]}bb)"></i></div></div>`).join("") : `<div class="enone">No payments received yet</div>`}</div><div class="lg3 lgt"><div><span>Owed to you</span><b>${kf(SD.owed)}</b></div><div><span>Your bills</span><b>${kf(SD.billsOpen)}</b></div><div><span>Unpaid orders</span><b>${SD.owers.length}</b></div></div>`;
  const sl = (c, t, r, body) => `<div class="slide card"><div class="sh"><i style="background:${c}"></i><b>${t}</b><span>${r}</span></div>${body}</div>`;
  const slides = [
    sl("#5b5ce6", "Revenue", "", `<div class="dwrap">${donut(dparts)}<div class="dc"><small>Total</small><b>${mk(st.sales)}</b></div></div><div class="lg3">${parts.map(p => `<div><span><i style="background:${p.c}"></i>${p.n}</span><b>${mk(p.v)}</b></div>`).join("")}</div>`),
    sl("#2f8cf0", "Orders", st.os.length + pend + " total", bsvg),
    sl("#12b886", "Sales", mk(st.sales), `<div class="t4"><div class="b1"><span>${ic("cart")}</span><b>${st.os.length}</b><small>Orders</small></div><div class="b2"><span>${ic("up")}</span><b>${mk(st.os.length ? st.sales / st.os.length : 0)}</b><small>Avg Value</small></div><div class="b3"><span>${ic("tag")}</span><b>${mk(sum(st.os, o => sum(o.items, i => +i.disc || 0)))}</b><small>Discounts</small></div><div class="b4"><span>${ic("archive")}</span><b>${units}</b><small>Products</small></div></div>`),
    sl("#e5484d", "Expenses", mk(st.spent), expSvg),
    sl("#14b8a6", "Stock health", "worth " + kf(SD.stockRetail), stkBody),
    sl("#8e5cf0", "Product sales", "last 14 days", catBars),
    sl("#14b8a6", "Busiest days", dowBest, dowSvg),
    sl("#2f8cf0", "Payments & debts", "all time", payBody)
  ];
  const byP = {}; st.os.forEach(o => o.items.forEach(i => { (byP[i.id] ||= { id: i.id, n: i.name, q: 0, r: 0 }); byP[i.id].q += i.qty; byP[i.id].r += i.qty * i.price })); const top = Object.values(byP).sort((a, b) => b.r - a.r).slice(0, 5);
  return `<div class="sech"><h2>Analytics</h2><button class="lnk" data-act="page" data-v="reports">Details ${ic("chev")}</button></div>
  <div class="car" id="car">${slides.join("")}</div><div class="dots" id="dots">${slides.map((_, i) => `<i class="${i ? "" : "on"}" data-cgo="${i}"></i>`).join("")}</div>
  <div class="sech"><h2>Top Products</h2></div>
  ${top.length ? `<div class="card flush">${top.map((x, i) => { const p = prodOf(x.id); return `<div class="row"><span class="rk">${i + 1}</span>${p ? `<span class="th" style="${thumb(p)}"></span>` : ""}<span class="m"><b>${esc(x.n)}</b><small>${x.q} sold</small></span><span class="r"><b>${mk(x.r)}</b></span></div>` }).join("")}</div>` : `<div class="card nosale"><span class="exi">${ic("cart")}</span><b>No Sales Yet</b><p>Start selling to see activity here</p></div>`}`;
}

/* ---- HOME ---- */
function homeTab() {
  const st = stats(hp()), nc = notifCount();
  const Q = [["newsale", "", "sales", "New Sale", "t-g"], ["newrec", "expense", "exp", "Expense", "t-r"], ["page", "close", "daycl", "Close the day", "t-t"], ["page", "customers", "users", "Customers", "t-p"],
    ["page", "suppliers", "truck", "Suppliers", "t-v"], ["page", "quotes", "quote", "Quotations", "t-q"], ["page", "bills", "bill", "Bills", "t-b"], ["page", "preorder", "store", "Pre-order", "t-o"]];
  const pend = pending().length, low = lowList().length;
  return `<div class="hhead">${PAT}<div class="hrow"><button class="logo" data-act="page" data-v="profile" aria-label="My profile">${AV()}</button><button class="who" data-act="page" data-v="profile"><b>${greet()} 👋</b><small>${esc(OWNER())}</small></button><button class="bell" data-act="page" data-v="notifs" aria-label="Notifications">${ic("bell")}${nc ? `<i>${nc > 9 ? "9+" : nc}</i>` : ""}</button></div></div>
  <div class="today"><div class="top"><span class="chip-s">${esc(BIZ())}</span><button class="chip-d" data-act="hpick">${ic("cal")}${hp() === "today" ? new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(/^(\w+) /, "$1, ") : esc(hpLabel())}${ic("chevd")}</button></div>
  <div class="lbl">${hp() === "today" ? "Today's Net Profit" : "Net Profit · " + esc(hpLabel())} ${eye()}</div><div class="big" style="${st.gp - st.exp < 0 ? "color:#e0394a" : ""}">${mk(st.gp - st.exp)}</div>
  <div class="spentpill">${ic("wallet")}<span>Money spent</span><b>${mk(st.spent)}</b></div>
  <div class="duo trio"><div><span class="ic g">${ic("up")}</span><b>${mk(st.gp)}</b><small>Gross Profit</small></div><div><span class="ic r">${ic("down")}</span><b>${mk(st.exp)}</b><small>Running costs</small></div><div><span class="ic p">${ic("box")}</span><b>${mk(st.spent - st.exp)}</b><small>${st.every.some(x => x.cat === "Packaging") ? "Stock &amp; packing" : "Stock bought"}</small></div></div></div>
  <main><div class="sech"><h2>Quick Actions</h2></div>
  <div class="qgrid">${Q.map(([a, v, i, l, t]) => `<button class="qa" data-act="${a}" ${v ? `data-v="${v}"` : ""}><span class="${t}">${ic(i)}</span>${l}</button>`).join("")}</div>
  ${pend || low || billsDue().length ? `<div class="sech"><h2>Needs attention</h2></div>` : ""}
  ${pend ? `<button class="note" data-act="gosales" data-v="pending"><span class="ic t-o">${ic("web")}</span><span><b>${pend} website order${pend > 1 ? "s" : ""} waiting</b><small>Confirm them so stock updates</small></span>${ic("chev")}</button>` : ""}
  ${low ? `<button class="note" data-act="gostock" data-v="low"><span class="ic t-r">${ic("alert")}</span><span><b>${low} product${low > 1 ? "s are" : " is"} running low</b><small>Time to restock</small></span>${ic("chev")}</button>` : ""}
  ${bHomeNote()}
  ${billsDue().length ? `<button class="note" data-act="page" data-v="bills"><span class="ic t-b">${ic("bill")}</span><span><b>${billsDue().length} bill${billsDue().length > 1 ? "s" : ""} due soon</b><small>Tap to see them</small></span>${ic("chev")}</button>` : ""}
  ${analytics()}
  </main>`;
}

/* what the customer chose at website checkout, read from the order note */
const webPay = o => {
  if (o.source === "manual") return null; const m = /(?:^| · )Pay: ([^·]+?)(?: · Ref ([^·]+?))?(?= · |$)/.exec(o.note || ""); if (!m) return null;
  const how = m[1].trim(); return { how, name: (/ · MM name ([^·]+?)(?= · |$)/.exec(o.note || "")?.[1] || "").trim(), ref: (o.pay?.ref || m[2] || "").trim(), method: /^Mobile/i.test(how) ? "Mobile Money" : /^Bank/i.test(how) ? "Bank Transfer" : /card|online/i.test(how) ? "Card" : "Cash" };
};
const webPayCard = o => {
  const w = webPay(o); if (!w || o.status === "cancelled") return ""; const done = payStatus(o) === "paid";
  return `<div class="card wpay" style="margin-top:12px"><div class="kv" style="padding-top:0"><span>Customer chose</span><b>${esc(w.how)}</b></div>
  <div class="wpid ${w.ref ? "" : "none"}"><div><small>Transaction ID</small><b>${w.ref ? esc(w.ref) : "Not given yet"}</b></div>${w.ref ? `<button data-act="copyref" data-v="${esc(w.ref)}">Copy</button>` : ""}</div>
  ${w.name ? `<div class="kv"><span>Mobile Money name</span><b>${esc(w.name)}</b></div>` : ""}
  ${o.pay?.auto ? `<p class="hint">✓ Matched with your money message.${o.status === "pending" ? " Tap Confirm order below." : ""}</p>` : ""}
  ${o.status === "pending" && !done ? `<p class="hint">Check the money arrived on your phone first.</p><div class="btns"><button class="b-main b-sm fit" data-act="webpaid" data-id="${o.id}">Confirm Payment</button></div>` : ""}</div>`;
};
/* ---------------- SALES ---------------- */
function orderRow(o) {
  const n = o.items.reduce((s, i) => s + i.qty, 0), ps = payStatus(o), web = o.source !== "manual";
  return `<button class="row" data-act="order" data-id="${o.id}"><span class="av">${esc((o.customer_name || "W")[0].toUpperCase())}</span><span class="m"><b>${esc(o.customer_name || "Walk-in Customer")}</b><small>${n} item${n > 1 ? "s" : ""} · ${ago(o.created_at)}${web ? " · website" : ""}${o.items.some(i => i.pre) ? " · " + o.items.filter(i => i.pre).reduce((t, i) => t + i.qty, 0) + " pre-order" : ""}${o.status === "pending" && webPay(o)?.ref ? (o.pay?.auto ? " · payment matched" : " · payment ID sent") : ""}</small></span><span class="r"><b>${n2(o.total)}</b>${o.status === "pending" ? '<span class="pill pending">Pending</span>' : o.status === "cancelled" ? '<span class="pill cancelled">Cancelled</span>' : `<span class="pill ${ps}">${ps[0].toUpperCase() + ps.slice(1)}</span>`}</span></button>`;
}
function salesTab() {
  const st = stats(S.period), v = S.stab, num = v === "sales" ? st.sales : v === "cost" ? st.cost : st.gp;
  const counted = st.os, pc = pending().length;
  let list;
  if (S.sfilter === "products") {
    const m = {}; counted.forEach(o => o.items.forEach(i => { const x = (m[i.id] ||= { id: i.id, n: i.name, q: 0, r: 0 }); x.q += i.qty; x.r += i.qty * i.price }));
    const rows = sortProducts(Object.values(m));
    list = rows.length ? `<div class="card flush">${rows.map(x => { const p = prodOf(x.id); return `<button class="row" ${p ? `data-act="prod" data-id="${esc(x.id)}"` : ""}><span class="th" style="${p ? thumb(p) : ""}"></span><span class="m"><b>${esc(x.n)}</b><small>${x.q} sold</small></span><span class="r"><b>${n2(x.r)}</b></span></button>` }).join("")}</div>` : emptyBox("box", "No Products Sold");
  } else {
    const f = S.sfilter, rows = sortOrders(f === "pending" ? pending() : counted.filter(o => payStatus(o) === f));
    list = rows.length ? `<div class="card flush">${rows.map(orderRow).join("")}</div>` : emptyBox("sales", f === "pending" ? "No pending orders" : "No " + f + " sales", f === "pending" ? "<p>New website orders show up here.</p>" : "");
  }
  const chip = (id, l, dot, n) => `<button class="chip ${S.sfilter === id ? "on" : ""}" data-act="sfilter" data-v="${id}">${dot ? `<span class="dot" style="background:${dot}"></span>` : ""}${l}${n ? `<span class="n">${n}</span>` : ""}</button>`;
  return `<div class="bar"><span class="spacer"></span><button class="sq" data-act="csv" aria-label="Download sales">${ic("dl")}</button><button class="pbtn" data-act="newsale">${ic("plus")}Sale</button></div>
  <main><button class="period" data-act="periodpick">${PERIODS[S.period]} ${ic("chevd")}</button>
  <div class="hero">${PAT.replace('class="pat"', 'class="pat"')}<div class="lbl">${{ sales: "Total Sales", cost: "Cost of goods", gp: "Gross Profit" }[v]} ${eye()}</div><div class="big">${mk(num)}</div>
  <div class="tabs3">${[["sales", "Total Sales"], ["cost", "Cost"], ["gp", "Gross Profit"]].map(([k, l]) => `<button class="${v === k ? "on" : ""}" data-act="stab" data-v="${k}">${l}</button>`).join("")}<button class="flt" data-act="sortpick" aria-label="Sort">${ic("sliders")}</button></div></div>
  <div class="chips three">${chip("products", "Products")}${chip("pending", "Pending", "", pc)}${chip("paid", "Paid", "#12b886")}${chip("unpaid", "Unpaid", "#f59f00")}${chip("partial", "Partial", "#f59f00")}</div>
  <div style="margin-top:16px">${list}</div></main>`;
}

/* ---------------- STOCK ---------------- */
const stockPill = p => { const t = stockTotal(p); return !tracked(p) ? "" : t <= 0 ? '<span class="pill out">Out of stock</span>' : t <= (+p.reorder || 5) ? '<span class="pill low">Low Stock</span>' : '<span class="pill ok">In stock</span>' };
/* ---- STOCK ---- */
function stockTab() {
  const items = S.products, tr = items.filter(p => !p.preorder && tracked(p));
  const sell = sum(tr, p => stockTotal(p) * (+p.price || 0)), cost = sum(tr, p => stockTotal(p) * (+p.cost || 0)), lowN = lowList().length;
  const q = S.pq.trim().toLowerCase(), cc = S.pc2 || "all";
  const isIn = p => !p.preorder && tracked(p) && stockTotal(p) > 0;
  const isLow = p => !p.preorder && tracked(p) && stockTotal(p) <= (+p.reorder || 5) && stockTotal(p) > 0, isOut = p => !p.preorder && tracked(p) && stockTotal(p) <= 0;
  const seg = S.pcat === "in" || S.pcat === "low" || S.pcat === "out" || S.pcat === "pre" || S.pcat === "hid" ? S.pcat : "all";
  if (seg === "hid") requestAnimationFrame(() => { const e = document.querySelector(".segs"); if (e) e.scrollLeft = e.scrollWidth });
  let list = items.filter(p => (seg === "all" || (seg === "in" ? isIn(p) : seg === "low" ? isLow(p) : seg === "out" ? isOut(p) : seg === "pre" ? !!p.preorder : !p.active)) && (cc === "all" || p.cat === cc) && (!q || (p.n + " " + catName(p.cat)).toLowerCase().includes(q)));
  if (S.psort === "az") list = [...list].sort((a, b) => a.n.localeCompare(b.n)); else if (S.psort === "qty") list = [...list].sort((a, b) => stockTotal(a) - stockTotal(b));
  const sg = (id, l) => `<button class="${seg === id ? "on" : ""}" data-act="pcat" data-v="${id}">${l}</button>`;
  const chip = (id, l, n) => `<button class="chip ${cc === id ? "on" : ""}" data-act="pcc" data-v="${id}">${l}<span class="n">${n}</span></button>`;
  const sel = S.sel; S.shown = list.map(p => String(p.id));
  return `${sel ? `<div class="bar"><button class="sq" data-act="selend" aria-label="Cancel selection">${ic("back")}</button><h1>${sel.length} selected</h1><button class="selbtn" data-act="selall">Select all</button></div>` : `<div class="bar"><h1>Stock</h1>${items.length ? `<button class="selbtn" data-act="selstart">Select</button>` : ""}<button class="pbtn g" data-act="newp">${ic("plus")}Product</button></div>`}
  <main class="gv"><div class="hero g">${PAT}<div class="hl"><div><div class="lbl">Selling Value ${eye()}</div><div class="big">${mk(sell)}</div></div>${lowN ? `<button class="lowp" data-act="pcat" data-v="low">${lowN} Low</button>` : ""}</div>
  <div class="cost"><span>Cost</span><b>${mk(cost)}</b></div></div>
  ${bCard()}
  <div class="seg4 segs">${sg("all", "All")}${sg("in", "In Stock")}${sg("out", "Out of Stock")}${sg("pre", "Pre-order")}${sg("low", "Low Stock")}${sg("hid", "Hidden")}</div>
  <div class="chips" style="margin-top:14px">${chip("all", "All", items.length)}${CATLIST.map(c => chip(c.id, esc(c.n), items.filter(p => p.cat === c.id).length)).join("")}</div>
  <div class="search"><label>${ic("search")}<input id="pq" type="search" placeholder="Search products…" value="${esc(S.pq)}"></label><button class="cartb flt" data-act="psort" aria-label="Sort">${ic("sliders")}</button></div>
  <div class="card flush" style="margin-top:14px">${list.map(p => { const t = stockTotal(p); const on = sel && sel.includes(String(p.id)); return `<button class="row prow${on ? " picked" : ""}" data-act="${sel ? "selone" : "prod"}" data-id="${esc(p.id)}"${sel ? ` aria-pressed="${!!on}"` : ""}>${sel ? `<i class="tick">${on ? "✓" : ""}</i>` : ""}<span class="th" style="${thumb(p)}"></span><span class="m"><b class="pn">${esc(p.n)}</b><small>${p.preorder ? '<span class="sb p">Pre-order</span>' : tracked(p) ? `<span class="sb ${t <= 0 ? "o" : t <= (+p.reorder || 5) ? "l" : "g"}">${t <= 0 ? "Out of stock" : n2(t).replace(/\.00$/, "") + " in stock"}</span>` : "Not tracked"}${!p.active ? ' <span class="sb h">Hidden</span>' : ""}</small></span><span class="r"><b>${n2(p.price)}</b><small>${esc(catName(p.cat))}</small></span></button>` }).join("") || emptyBox("box", "No products found")}</div></main>${sel ? `<div class="selbar"><button class="selbtn" data-act="selend">Cancel</button><button class="seldel" data-act="seldel"${sel.length ? "" : " disabled"}>Delete${sel.length ? " " + sel.length : ""}</button></div>` : ""}`;
}

/* ---------------- EXPENSES ---------------- */
function expensesTab() {
  const X = S.xper ||= { per: "month" }, [a0, b0] = xpRange(X), all = [...S.rec.expense].sort((a, b) => b.date.localeCompare(a.date));
  const cur = all.filter(x => { const t = +new Date(x.date + "T12:00:00"); return t >= a0 && t < b0 }), tot = sum(cur, x => +x.amount), lbl = (XPER.find(p => p[0] === X.per) || [0, "This month"])[1] + (X.per === "custom" ? "" : "");
  const by = {}; cur.forEach(x => by[x.cat] = (by[x.cat] || 0) + (+x.amount)); const cats = Object.entries(by).sort((a, b) => b[1] - a[1]), cm = cats[0]?.[1] || 1;
  return `<div class="bar"><h1>Expenses</h1><button class="sq" data-act="exportx" aria-label="Download expenses">${ic("dl")}</button><button class="pbtn" data-act="newrec" data-v="expense">${ic("plus")}Expense</button></div>
  <main>${S.recErr ? needSql() : `<div class="hero xh">${XPAT}<div class="lbl"><button class="perpill" data-act="expper" aria-label="Choose period">${X.per === "custom" ? esc(xpPerName(X)) : lbl}${ic("chevd")}</button>${eye()}</div><div class="big">${mk(tot)}</div><div class="stats" style="grid-template-columns:1fr 1fr"><div>${ic("exp")}<b>${cur.length}</b><small>Expenses</small></div><div>${ic("wallet")}<b>${mk(sum(all, x => +x.amount))}</b><small>All time</small></div></div></div>
  ${cats.length ? `<div class="card" style="margin-top:16px">${cats.map(([c, v]) => `<div class="hbar"><span>${esc(c)}</span><span class="t"><i style="width:${v / cm * 100}%"></i></span><b>${n2(v)}</b></div>`).join("")}</div>` : ""}
  ${bCard()}
  <div class="sech"><h2>Expenses</h2></div>
  <div class="card flush">${cur.map(x => `<button class="row" data-act="editrec" data-k="expense" data-id="${esc(x.id)}"><span class="av t-r" style="background:var(--bad-soft);color:var(--bad)">${ic("exp")}</span><span class="m"><b>${esc(x.cat)}${x.note ? " · " + esc(x.note) : ""}</b><small>${new Date(x.date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</small></span><span class="r"><b class="neg">−${n2(x.amount)}</b>${x.cur ? `<small>${bCurN(x.cur, x.famt)}</small>` : ""}</span></button>`).join("") || (all.length ? emptyBox("exp", "Nothing in this period", "<p>Tap the period at the top to look further back.</p>") : emptyBox("exp", "No expenses yet", "<p>Tap + Expense to add one.</p>"))}</div>`}</main>`;
}
const needSql = () => '<div class="card"><b>One more setup step</b><p style="color:var(--mute);margin-top:6px">This needs a small database update. Run <b>step 3</b> of the setup SQL in Supabase (SQL Editor), then press Refresh.</p><button class="btn sm" style="margin-top:12px" data-act="reload">Refresh</button></div>';

/* ---------------- MORE ---------------- */
/* ---- MORE ---- */
function builtBy() { return '<div class="built"><small>Made by</small><b>Cattleman Western Wear</b></div>' }
function moreTab() {
  const grp = (t, items) => `<div class="mg"><h3>${t}</h3><div class="card flush">${items.map(([i, l, s, act, v, tone]) => `<button class="mrow" data-act="${act}" data-v="${v}"><span class="mi ${tone}">${ic(i)}</span><span class="m"><b>${l}</b><small>${s}</small></span>${ic("chev")}</button>`).join("")}</div></div>`;
  return `<div class="bar"><h1>More</h1></div><main><div class="bizcard">${topo()}<div class="bc-in"><label class="bav" aria-label="Change profile picture"><span class="logo">${AV()}</span><span class="cam">${ic("camera")}</span><input type="file" accept="image/*" data-upav="1"></label>
  <div class="bc-t"><b>${esc(BIZ())}</b><small>${ic("pickup")}${esc(S.settings.loc || "Lusaka, Zambia")}</small><span class="own">Owner</span></div></div>
  <div class="bc-f"><span>${esc(OWNER())}</span><small>${REMOTE ? esc(api.email() || "") : "Demo mode"}</small></div></div>
  <button class="smcard" data-act="page" data-v="smart"><span class="smic">${ic("spark")}</span><span class="m"><b>Smart Analysis</b><small>Add products by photo, log expenses, get long reports</small></span>${ic("chev")}</button>
  ${window.updCard ? updCard() : ""}
  ${grp("Business", [["search", "Search", "Find products, customers, orders and pages", "page", "gsearch", "t-p"], ["report", "Currency & calculator", "Live rates to Kwacha, converter, calculators", "page", "fx", "t-g"]])}
  ${grp("Stock & Sales", [["sales", "Transactions", "Every sale and order", "gosales", "", "t-g"], ["truck", "Stock purchases", "Money spent on stock, goods on the way", "page", "buys", "t-v"], ["reorder", "Reorder suggestions", "Products running low", "gostock", "low", "t-r"], ["report", "Reports", "Profit, sales and payments", "page", "reports", "t-s"], ["dl", "Export Data", "Orders as a spreadsheet", "csv", "", "t-t"]])}
  ${grp("Website", [["web", "Website Editor", "Banner, categories, words, colours, font, menu", "page", "webedit", "t-p"], ["report", "Website analytics", "Visitors, clicks and views", "page", "webstats", "t-g"], ["star", "Customer reviews", "Approve, edit and add reviews", "page", "reviews", "t-o"], ["bell", "Newsletter & subscribers", "Emails, automatic sending on/off", "page", "subs", "t-b"], ["sliders", "Store settings", "Delivery fees, WhatsApp, social links", "page", "settings", "t-o"], ["bell", "Notifications", notifCount() + " things need attention", "page", "notifs", "t-r"]])}
  ${grp("App", [["sliders", "Appearance", "Normal, frosted or glass look", "page", "look", "t-v"], ["dl", "Backup & restore", "Save all your settings to a file", "page", "backup", "t-s"], ["out", REMOTE ? "Log out" : "Reset demo data", REMOTE ? "Sign out of this device" : "Clear practice data", REMOTE ? "logout" : "resetdemo", "", "t-r"]])}${builtBy()}</main>`;
}
const TABS = { home: homeTab, orders: salesTab, products: stockTab, exp: expensesTab, more: moreTab };


/* ---------------- WEBSITE ANALYTICS ---------------- */
const WS_SQL = `-- Run once in Supabase > SQL Editor. Adds website analytics (visitors, clicks, loves).
-- The public website can only ADD anonymous events. Only a logged-in manager can read the numbers.
create table if not exists web_events (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  kind text not null,           -- visit, page, click, love, view, bag, order
  vid text,                     -- random anonymous visitor id (no names, no IP)
  page text,
  item text,                    -- product id when relevant
  label text                    -- what was clicked
);
create index if not exists web_events_time on web_events (created_at);
alter table web_events enable row level security;
drop policy if exists "admin reads web events" on web_events;
create policy "admin reads web events" on web_events for select to authenticated using (true);

create or replace function track_event(e jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if e is null or (e->>'k') is null or (e->>'k') not in ('visit','page','click','love','view','bag','order') then return; end if;
  insert into web_events (kind, vid, page, item, label)
  values (e->>'k', left(e->>'v', 40), left(e->>'p', 120), left(e->>'i', 80), left(e->>'l', 80));
end $$;
grant execute on function track_event(jsonb) to anon, authenticated;

create or replace function web_stats(p_from timestamptz, p_to timestamptz, p_tz text default 'Africa/Lusaka') returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if auth.role() is distinct from 'authenticated' then raise exception 'login'; end if;
  with e as (select * from web_events where created_at >= p_from and created_at < p_to),
  dd as (select to_char(created_at at time zone p_tz, 'YYYY-MM-DD') as d, count(distinct vid) as visitors,
                count(*) filter (where kind = 'click') as clicks, count(*) filter (where kind = 'love') as loves from e group by 1),
  pgs as (select page as p, count(*) as n from e where kind = 'page' and page is not null group by 1 order by 2 desc limit 8),
  its as (select item as i, count(*) filter (where kind = 'view') as views, count(*) filter (where kind = 'love') as loves,
                 count(*) filter (where kind = 'click') as clicks, count(*) filter (where kind = 'bag') as bags
          from e where item is not null group by 1 order by 2 desc, 3 desc limit 10),
  lbs as (select label as l, count(*) as n from e where kind in ('click','order') and label is not null group by 1 order by 2 desc limit 10)
  select jsonb_build_object(
    'totals', (select jsonb_build_object('visitors', count(distinct vid), 'visits', count(*) filter (where kind = 'visit'),
        'pageviews', count(*) filter (where kind = 'page'), 'clicks', count(*) filter (where kind = 'click'),
        'loves', count(*) filter (where kind = 'love'), 'views', count(*) filter (where kind = 'view'),
        'bags', count(*) filter (where kind = 'bag'), 'orders', count(*) filter (where kind = 'order')) from e),
    'days',  coalesce((select jsonb_agg(to_jsonb(dd) order by dd.d) from dd), '[]'::jsonb),
    'pages', coalesce((select jsonb_agg(to_jsonb(pgs) order by pgs.n desc) from pgs), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(to_jsonb(its) order by its.views desc, its.loves desc) from its), '[]'::jsonb),
    'labels',coalesce((select jsonb_agg(to_jsonb(lbs) order by lbs.n desc) from lbs), '[]'::jsonb)
  ) into r;
  return r;
end $$;
grant execute on function web_stats(timestamptz, timestamptz, text) to authenticated;
`;
const WS_PER = [["today", "Today"], ["7d", "7 days"], ["30d", "30 days"], ["month", "This month"], ["all", "All time"]];
function wsRange(per) {
  const n = new Date(), d0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()), day = 864e5, end = new Date(d0.getTime() + day);
  const st = { today: d0, "7d": new Date(d0.getTime() - 6 * day), "30d": new Date(d0.getTime() - 29 * day), month: new Date(n.getFullYear(), n.getMonth(), 1), all: new Date(2020, 0, 1) }[per] || d0;
  return [st, end];
}
const wsKey = per => "cm_ws_" + per;
const wsTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Lusaka";
function wsCached(per) { try { const c = JSON.parse(localStorage.getItem(wsKey(per)) || "null"); return c && c.d && Date.now() - c.t < 7 * 864e5 ? c : null } catch (e) { return null } }
async function wsFetch(per) { const [a, b] = wsRange(per), r = await api.webStats(a.toISOString(), b.toISOString(), wsTz()); try { localStorage.setItem(wsKey(per), JSON.stringify({ t: Date.now(), d: r })) } catch (e) { } return { data: r, per, a, b } }
async function wsLoad() {
  const per = S.wsper || (S.wsper = "today"), [a, b] = wsRange(per), c = wsCached(per);
  if (c) S.ws = { data: c.d, per, a, b, stale: true }; else S.ws = { loading: true, per };
  render();
  try { const r = await wsFetch(per); if ((S.wsper || "today") === per) S.ws = r }
  catch (e) { if (!c) S.ws = { err: e.message || "error", per, setup: /404|PGRST202|web_stats|function|schema cache/i.test(e.message || "") } }
  render();
  WS_PER.forEach(([k]) => { if (k !== per) setTimeout(() => { wsFetch(k).catch(() => { }) }, 400) });
}
function webstatsPage() {
  const per = S.wsper || "today";
  if (!S.ws || S.ws.per !== per) { const c = wsCached(per), [a, b] = wsRange(per); S.ws = c ? { data: c.d, per, a, b, stale: true } : { loading: true, per }; if (!S.__wsk) { S.__wsk = 1; setTimeout(() => { S.__wsk = 0; wsLoad() }, 0) } }
  const w = S.ws || {}, nf = x => (+x || 0).toLocaleString("en-US");
  const chips = `<div class="wsper"><div class="wsrow">${WS_PER.map(([k, l]) => `<button class="${per === k ? "on" : ""}" data-act="wsper" data-v="${k}">${l}</button>`).join("")}</div></div>`;
  let body;
  if (!w.data && !w.err) body = `<div class="wsload"><i></i><i></i><i></i></div><p style="text-align:center;color:var(--mute);font-weight:600;margin-top:10px">Loading your numbers…</p>`;
  else if (w.err) body = `<div class="wscard"><div class="wsh"><span class="wsi" style="background:#5b5ce61f;color:#5b5ce6">${ic("info")}</span><b>${w.setup ? "One quick setup is needed" : "Could not load the numbers"}</b></div>
    <p class="wsp">${w.setup ? "Your website database needs the analytics tables once. Tap <b>Copy the setup text</b>, open <b>Supabase</b> in your browser, go to <b>SQL Editor</b>, paste it and press <b>Run</b>. Then come back here and tap <b>Check again</b>." : esc(w.err)}</p>
    ${w.setup ? `<button class="btn" data-act="wscopy" style="width:100%">Copy the setup text</button><button class="btn line" data-act="wsper" data-v="${per}" style="width:100%;margin-top:10px">Check again</button><textarea readonly class="wssql">${esc(WS_SQL)}</textarea>` : `<button class="btn" data-act="wsper" data-v="${per}" style="width:100%">Try again</button>`}</div>`;
  else {
    const d = w.data, t = d.totals || {}, days = d.days || [];
    const map = {}; days.forEach(x => map[x.d] = x); const series = []; const last = new Date(w.b.getTime() - 864e5), lim = per === "all" ? 90 : 366;
    let cur = new Date(w.a); if (per === "all" && days.length) { cur = new Date(days[0].d + "T00:00:00"); const mx = new Date(last.getTime() - 89 * 864e5); if (cur < mx) cur = mx }
    for (let i = 0; i < lim && cur <= last; i++) { const k = cur.getFullYear() + "-" + String(cur.getMonth() + 1).padStart(2, "0") + "-" + String(cur.getDate()).padStart(2, "0"); series.push({ k, v: (map[k] || {}).visitors || 0, c: (map[k] || {}).clicks || 0, l: (map[k] || {}).loves || 0, dt: new Date(cur) }); cur = new Date(cur.getTime() + 864e5) }
    const mxv = Math.max(1, ...series.map(x => x.v)), many = series.length > 14;
    const bars = series.length ? `<div class="wsbars">${series.map(x => `<span title="${x.k}: ${x.v} visitors"><i style="height:${Math.max(x.v ? 8 : 3, Math.round(x.v / mxv * 100))}%"></i>${many ? "" : `<em>${series.length <= 8 ? x.dt.toLocaleDateString("en-GB", { weekday: "short" }) : x.dt.getDate()}</em>`}</span>`).join("")}</div>` : "";
    const tile = (l, v, c, ic_, m) => m ? `<button class="wst tap" data-act="wsmet" data-v="${m}"><span class="wsi" style="background:${c}1c;color:${c}">${ic(ic_)}</span><b>${nf(v)}</b><small>${l}</small><span class="wsgo">${ic("chev")}</span></button>` : `<div class="wst"><span class="wsi" style="background:${c}1c;color:${c}">${ic(ic_)}</span><b>${nf(v)}</b><small>${l}</small></div>`;
    const nm = id => (S.products.find(p => p.id === id) || {}).n || id;
    const rank = (arr, name, val, sub, empty, pid) => { if (!arr.length) return `<p class="wsp" style="margin:8px 0 0">${empty}</p>`; const m = Math.max(1, ...arr.map(val)); return arr.map((x, k) => `<${pid && S.products.some(p => p.id === x.i) ? 'button data-act="prod" data-id="' + esc(x.i) + '"' : "div"} class="wsk${pid ? " tap" : ""}"><span class="wsn">${k + 1}</span><div class="wsm"><div class="wsl"><b>${esc(name(x))}</b><small>${sub(x)}</small></div><div class="wsb"><i style="width:${Math.max(6, Math.round(val(x) / m * 100))}%"></i></div></div>${pid ? '<span class="wsgo2">' + ic("chev") + "</span>" : ""}</${pid && S.products.some(p => p.id === x.i) ? "button" : "div"}>`).join("") };
    body = `<div class="wshero"><div class="wsht"><span>Visitors</span><em>${WS_PER.find(x => x[0] === per)[1]}</em></div><b>${nf(t.visitors)}</b><p>${nf(t.visits)} visits · ${nf(t.pageviews)} pages opened</p>${bars}</div>
    <div class="wsg">${tile("Clicks", t.clicks, "#f59e0b", "spark", "clicks")}${tile("Product views", t.views, "#0ea5e9", "eye", "views")}${tile("Added to bag", t.bags, "#8b5cf6", "cart", "bags")}</div>
    <div class="wsorder"><span class="wsi" style="background:#0e9f6e1c;color:#0e9f6e">${ic("check")}</span><div><b>${nf(t.orders)}</b><small>order taps (WhatsApp or Place order)</small></div></div>
    <div class="wscard"><div class="wsh"><b>Most popular products</b></div>${rank((d.items || []).filter(x => +x.views || +x.clicks), x => nm(x.i), x => +x.views + +x.clicks, x => `${nf(x.views)} views · ${nf(x.clicks)} clicks`, "Nothing yet for this period.", 1)}</div>
    <div class="wscard"><div class="wsh"><b>Most tapped buttons</b></div>${rank(d.labels || [], x => x.l, x => x.n, x => nf(x.n), "Nothing yet for this period.")}</div>
    <div class="wscard"><div class="wsh"><b>Most visited pages</b></div>${rank(d.pages || [], x => x.p, x => x.n, x => nf(x.n), "Nothing yet for this period.")}</div>
    <p class="wsfoot">Counts are anonymous (no names or phone numbers). Your own visits are not counted while you are signed in to this app on this phone.${api.demo ? " Demo mode shows no numbers." : ""}</p>`;
  }
  return pageBar("Website analytics") + `<main class="wsmain" style="padding-top:12px">${chips}${body}</main>`;
}

const WS_MET = { clicks: ["Most clicked products", "clicks", "#f59e0b", "spark", "clicks"], views: ["Most viewed products", "views", "#0ea5e9", "eye", "views"], bags: ["Most added to bag", "bags", "#8b5cf6", "cart", "added to bag"] };
function wsMetPage(top) {
  const m = WS_MET[top.m] || WS_MET.clicks, w = S.ws || {}, per = WS_PER.find(x => x[0] === (S.wsper || "today"))[1];
  if (!w.data && !w.err && !w.loading) setTimeout(wsLoad, 0);
  let body;
  if (!w.data) body = w.err ? `<div class="wscard"><p class="wsp" style="margin:0">Could not load the numbers.</p></div>` : `<div class="wsload"><i></i><i></i><i></i></div>`;
  else {
    const arr = (w.data.items || []).filter(x => +x[top.m] > 0).sort((a, b) => b[top.m] - a[top.m]), mx = Math.max(1, ...arr.map(x => x[top.m])), total = (w.data.totals || {})[top.m] || 0;
    body = `<div class="wsorder"><span class="wsi" style="background:${m[2]}1c;color:${m[2]}">${ic(m[3])}</span><div><b>${(+total).toLocaleString("en-US")}</b><small>${m[4]} · ${per}</small></div></div>
    <div class="wscard"><div class="wsh"><b>${m[0]}</b></div>${arr.length ? arr.map((x, k) => { const p = S.products.find(q => q.id === x.i); return `<${p ? 'button data-act="prod" data-id="' + esc(x.i) + '"' : "div"} class="wsk${p ? " tap" : ""}"><span class="wsn">${k + 1}</span>${p ? `<span class="wsth" style="${thumb(p)}"></span>` : ""}<div class="wsm"><div class="wsl"><b>${esc(p ? p.n : x.i)}</b><small>${(+x[top.m]).toLocaleString("en-US")}</small></div><div class="wsb"><i style="width:${Math.max(6, Math.round(x[top.m] / mx * 100))}%"></i></div></div>${p ? '<span class="wsgo2">' + ic("chev") + "</span>" : ""}</${p ? "button" : "div"}>` }).join("") : `<p class="wsp" style="margin:8px 0 0">Nothing yet for this period.</p>`}</div>
    <p class="wsfoot">Tap a product to open it.</p>`;
  }
  return pageBar(m[0]) + `<main class="wsmain" style="padding-top:12px">${body}</main>`;
}

/* ---------------- shell ---------------- */
function loginView() {
  return `<div class="login"><div class="logo">${AV()}</div><h1>CATTLEMAN Manager</h1><p class="s">Sign in to manage your store.</p>
  <label class="fl"><span>Email</span><input type="email" id="le" autocomplete="username" inputmode="email"></label>
  <label class="fl"><span>Password</span><input type="password" id="lp" autocomplete="current-password"></label>
  <div class="btns"><button class="b-main" data-act="login">Sign in</button></div><div class="err" id="lerr">${esc(S.err)}</div></div>`;
}
function navHTML() {
  const pc = pending().length;
  const it = (id, ic_, l, mid) => `<button class="${mid ? "mid " : ""}${S.tab === id ? "on" : ""}" data-act="tab" data-v="${id}">${mid ? `<span>${ic(ic_)}</span>` : ic(ic_)}${l}${id === "orders" && pc ? `<i class="badge">${pc}</i>` : ""}</button>`;
  return `<nav class="nav">${it("home", "home", "Home")}${it("orders", "sales", "Sales")}${it("products", "stock", "Stock", 1)}${it("exp", "exp", "Expenses")}${it("more", "more", "More")}</nav>`;
}
function sheetHTML() {
  const s = S.sheet; if (!s) return "";
  const h = s.type === "edit" ? editor(s.p) : s.type === "order" ? orderSheet(S.orders.find(o => o.id === s.id)) : s.type === "rec" ? recSheet(s.d) : s.type === "cust" ? custSheet(s.id) : s.type === "quote" ? quoteSheet(s.d) : "";
  const bs = s.type === "rec" && s.d.kind !== "expense"; return `<div class="sheet${s.type === "edit" ? " grn" : s.type === "rec" && s.d.kind === "expense" ? " red" : ""}${bs ? " bs" : ""}" id="sheet">${bs ? '<div class="bsx" data-act="close"></div>' : ""}${h}</div>`;
}
/* keep the cursor where the user is typing, even when the screen redraws */
const FKEYS = ["id", "data-fc", "data-set", "data-f", "data-m", "data-rf", "data-bf", "data-pay", "data-op", "data-qf", "data-ql", "data-cat", "data-cf", "data-st", "data-dr", "data-rv"];
function focusKey() {
  const n = document.activeElement; if (!n || !/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName) || n.type === "file" || n.type === "checkbox") return null;
  const q = FKEYS.filter(k => n.hasAttribute(k)).map(k => `[${k}="${CSS.escape(n.getAttribute(k))}"]`).join(""); if (!q) return null;
  let s = null, e = null; try { s = n.selectionStart; e = n.selectionEnd } catch (x) { }
  return { q: n.tagName.toLowerCase() + q, s, e, num: n.type === "number" };
}
function restoreFocus(k) {
  if (!k) return; const n = document.querySelector(k.q); if (!n) return; n.focus({ preventScroll: true });
  try { if (k.s != null && !k.num) n.setSelectionRange(k.s, k.e); else { const v = n.value; n.value = ""; n.value = v } } catch (x) { }
}
function render() {
  const app = $("#app");
  if (!api.has()) { app.innerHTML = loginView(); window.hideSplash && hideSplash(); return }
  const top = S.stack[S.stack.length - 1];
  let body;
  if (S.loading && !S.products.length) body = "<main></main>";
  else if (S.err) body = `<main style="padding-top:80px"><div class="empty">${esc(S.err)}<br><br><button class="btn sm" data-act="reload">Try again</button></div></main>`;
  else body = top ? SCREENS[top.id](top) : TABS[S.tab]();
  document.documentElement.classList.toggle("nun", !top && S.tab === "home");
  const cb = top && top.id === "pos" && S.cart.length && !S.modal ? `<button class="cbar" data-act="opencart">${ic("cart")}<span>View cart · ${S.cart.reduce((s, l) => s + l.qty, 0)} item${S.cart.reduce((s, l) => s + l.qty, 0) > 1 ? "s" : ""}</span><b>${n2(cartSub())}</b></button>` : "";
  const fk = focusKey();
  const nk = top ? top.id : S.tab, sk = (S.sheet ? 1 : 0) + (S.modal ? 2 : 0), opening = sk && sk !== S.__sk, entering = nk !== S.__nk;
  S.__sk = sk; S.__nk = nk;
  /* keep photos that are already showing, so they never go blank for a moment when the page is redrawn */
  const oldImg = {}; app.querySelectorAll("img").forEach(i => { (oldImg[i.getAttribute("src")] ||= []).push(i) });
  const keepImg = (window.__keepImg ||= new Map()); for (const [k, v] of keepImg) if (!oldImg[k]) oldImg[k] = [v];
  app.innerHTML = `${api.demo ? '<div class="demo">Demo mode: practice data on this phone only</div>' : ""}${body}${top ? "" : navHTML()}${cb}${sheetHTML()}${modalHTML()}`;
  document.body.style.overflow = S.sheet || S.modal ? "hidden" : "";
  app.classList.toggle("opening", !!opening); app.classList.toggle("entering", !!entering && !opening); app.classList.toggle("push", !!top);
  app.querySelectorAll("img").forEach(n => { const o = (oldImg[n.getAttribute("src")] || []).shift(); if (o && o.complete && o.naturalWidth) { o.className = n.className; o.alt = n.alt; o.style.cssText = n.style.cssText; n.replaceWith(o) } });
  app.querySelectorAll("img").forEach(i => { const k = i.getAttribute("src"); if (k && k.length < 3e6 && !keepImg.has(k)) { if (keepImg.size > 30) keepImg.delete(keepImg.keys().next().value); keepImg.set(k, i) } });
  restoreFocus(fk); typeof themeBar === "function" && themeBar(); typeof fitRows === "function" && fitRows();
  if (!(S.loading && !S.products.length) && window.hideSplash) hideSplash();
}
/* ---------------- POINT OF SALE ---------------- */
const cartSub = () => sum(S.cart, l => Math.max(0, l.qty * l.price - (+l.disc || 0)));
const varStock = (p, ci, s) => tracked(p) && !p.preorder ? +(p.stock[ci + "|" + s] || 0) : Infinity;
function modalHTML() {
  const m = S.modal; if (!m) return "";
  const body = { addcart: addCartModal, cart: cartModal, held: heldModal, cust: custPickModal, receipt: receiptModal, addstock: addStockModal, pstock: pstockModal, pval: pvalModal, bpick: bpickModal, brecv: brecvModal, bpay: bpayModal, bcost: bcostModal, period: periodModal, ssort: ssortModal, export: exportModal, xp: xpModal, eper: eperModal, cash: cashModal, hper: hperModal }[m.type](m);
  return `<div class="scrim" data-act="scrim"><div class="modal ${m.tall ? "tall" : ""} ${m.pos ? "pos" : ""}" role="dialog">${body}</div></div>`;
}
const mhead = (t, extra = "") => `<div class="grab"></div><div class="mhead"><h3>${t}</h3>${extra}<button class="x" data-act="mclose" aria-label="Close">${ic("x")}</button></div>`;
function addCartModal(m) {
  const p = m.p, st = varStock(p, m.ci, m.size), tot = Math.max(0, (+m.qty || 0) * (+m.price || 0) - (+m.disc || 0)), multi = p.col.length > 1 || (p.sz.length > 1);
  return `<div class="grab"></div><div class="pmini"><div class="th" style="${thumb(p)}"></div><div><b>${esc(p.n)}</b><small>Stock: ${st === Infinity ? "not tracked" : n2(st).replace(/\.00$/, ".0")}</small></div></div>
  ${multi ? `<div class="${p.col.length > 1 && p.sz.length > 1 ? "two" : ""}">${p.col.length > 1 ? `<label class="fl sel"><span>Colour</span><select data-m="ci">${p.col.map((c, i) => `<option value="${i}" ${+m.ci === i ? "selected" : ""}>${esc(c.n)}</option>`).join("")}</select></label>` : ""}${p.sz.length > 1 ? `<label class="fl sel"><span>Size</span><select data-m="size">${colSizes(p, m.ci).map(s => `<option ${m.size === s ? "selected" : ""} ${varStock(p, m.ci, s) <= 0 ? "disabled" : ""}>${esc(s)}</option>`).join("")}</select></label>` : ""}</div>` : ""}
  <label class="fl"><span>Quantity</span><input type="number" inputmode="numeric" min="1" data-m="qty" value="${m.qty}"></label>
  <label class="fl"><span>Price per Unit</span><input type="number" inputmode="decimal" min="0" data-m="price" value="${m.price}"></label><p class="help">Original: ${n2(p.price)}</p>
  <label class="fl" style="margin-top:8px"><span>Discount (Total)</span><input type="number" inputmode="decimal" min="0" data-m="disc" value="${m.disc}"></label><p class="help">Enter total discount - divides among units</p>
  <div class="sumbox"><div><span class="l">Total</span><small id="mt-s">${m.qty || 0} × ${n2(m.price)}</small></div><b class="t" id="mt">${n2(tot)}</b></div>
  <div class="btns"><button class="b-line" data-act="mclose">Cancel</button><button class="b-main pos" data-act="cartok">${m.idx !== undefined ? "Update Cart" : "Add to Cart"}</button></div>`;
}
function cartModal() {
  const lines = S.cart.map((l, i) => { const p = prodOf(l.id); if (!p) return ""; return `<div class="cline"><span class="th" style="${thumb(p, +l.ci)};width:52px;height:52px"></span><span class="m"><b>${esc(p.n)}</b><small>${esc(p.col[l.ci]?.n || "")}${l.size && l.size !== "One size" ? " · " + esc(l.size) : ""} · ${n2(l.price)}${+l.disc ? " − " + n2(l.disc) : ""}</small></span><span class="qty"><button type="button" class="stb" data-act="lq" data-v="${i}:-1" aria-label="Less">${ic("minus")}</button><output>${l.qty}</output><button type="button" class="stb add" data-act="lq" data-v="${i}:1" aria-label="More">${ic("plus")}</button></span><button class="sq bad" style="width:38px;height:38px;border-radius:12px" data-act="lrm" data-v="${i}" aria-label="Remove">${ic("trash")}</button></div>` }).join("");
  return mhead("Cart") + (S.cart.length ? `<div>${lines}</div><div class="sumbox"><span class="l">Subtotal</span><b class="t">${n2(cartSub())}</b></div>
  <div class="btns"><button class="b-line" data-act="holdcart">Hold</button><button class="b-main pos" data-act="checkout">Checkout</button></div><button class="btn line wide" style="margin-top:12px" data-act="rcdraft" data-v="cart">${ic("print")} Receipt</button>` : emptyBox("cart", "Cart is empty", "<p>Tap a product to add it.</p>"));
}
function heldModal() {
  return mhead("Held carts") + (S.held.length ? S.held.map((h, i) => `<div class="cline"><span class="m"><b>${h.cart.reduce((s, l) => s + l.qty, 0)} items · ${n2(sum(h.cart, l => Math.max(0, l.qty * l.price - (+l.disc || 0))))}</b><small>${fmtDT(h.t)}</small></span><button class="btn sm" data-act="resume" data-v="${i}">Resume</button><button class="sq bad" style="width:38px;height:38px;border-radius:12px" data-act="delheld" data-v="${i}">${ic("trash")}</button></div>`).join("") : emptyBox("hold", "Nothing on hold", "<p>Hold a cart to serve another customer first.</p>"));
}
function hperModal(m) {
  return mhead("Choose period") + Object.entries(HPER).filter(([k]) => k !== "custom").map(([k, l]) => `<button class="pick ${hp() === k ? "on" : ""}" data-act="sethp" data-v="${k}"><span class="av">${ic(k === "today" || k === "yesterday" ? "clock" : "cal")}</span><span class="m"><b>${l}</b></span>${hp() === k ? `<span class="ck">${ic("check")}</span>` : ""}</button>`).join("") +
  `<div class="h4">Custom range</div><div class="two"><label class="f" style="margin:0"><span>From</span><input type="date" data-m="from" value="${esc(m.from || "")}"></label><label class="f" style="margin:0"><span>To</span><input type="date" data-m="to" value="${esc(m.to || "")}"></label></div><button class="b-main bfull" style="margin-top:18px" data-act="hcustom">Apply range</button>`;
}
function eperModal(m) {
  const X = S.xper || { per: "month" };
  return mhead("Show expenses for") + XPER.map(([k, l]) => `<button class="pick ${X.per === k ? "on" : ""}" data-act="seper" data-v="${k}"><span class="m"><b>${l}</b></span>${X.per === k ? `<span class="ck">${ic("check")}</span>` : ""}</button>`).join("") + (X.per === "custom" ? `<div class="two xpdates" style="margin-top:12px"><label class="f"><span>From</span><input type="date" data-xed="from" value="${esc(X.from || "")}"></label><label class="f"><span>To</span><input type="date" data-xed="to" value="${esc(X.to || "")}"></label></div><div class="btns"><button class="b-main" data-act="mclose">Show these dates</button></div>` : "");
}
/* ---------------- SALES SORTING ---------------- */
const SSORT = {
  p: [["rev", "wallet", "Top revenue", "Biggest earners first"], ["qty", "report", "Most sold", "Highest quantity first"], ["low", "down", "Least sold", "Slow movers first"], ["az", "list", "Name A to Z", "Alphabetical"]],
  o: [["new", "clock", "Newest first", "Latest sales on top"], ["old", "cal", "Oldest first", "Earliest sales on top"], ["high", "up", "Highest amount", "Biggest sales first"], ["lowest", "down", "Lowest amount", "Smallest sales first"], ["az", "user", "Customer A to Z", "Alphabetical"]]
};
const ssKind = () => S.sfilter === "products" ? "p" : "o";
const ssCur = k => { const v = k === "p" ? S.ssp : S.sso; return SSORT[k].some(x => x[0] === v) ? v : SSORT[k][0][0] };
const sortProducts = rows => { const v = ssCur("p"); return rows.sort((a, b) => v === "qty" ? b.q - a.q : v === "low" ? a.q - b.q : v === "az" ? String(a.n).localeCompare(String(b.n)) : b.r - a.r) };
const sortOrders = rows => { const v = ssCur("o"), t = o => +new Date(o.created_at); return [...rows].sort((a, b) => v === "old" ? t(a) - t(b) : v === "high" ? b.total - a.total : v === "lowest" ? a.total - b.total : v === "az" ? String(a.customer_name || "Walk-in").localeCompare(String(b.customer_name || "Walk-in")) : t(b) - t(a)) };
function ssortModal() {
  const k = ssKind(), cur = ssCur(k);
  return mhead(k === "p" ? "Sort products" : "Sort sales") + `<div class="srt">${SSORT[k].map(([v, i, l, sub]) => `<button class="${cur === v ? "on" : ""}" data-act="setssort" data-v="${v}"><span class="si">${ic(i)}</span><span class="m"><b>${l}</b><small>${sub}</small></span><span class="rd">${cur === v ? ic("check") : ""}</span></button>`).join("")}</div>`;
}
function periodModal() {
  return mhead("Show sales for") + Object.entries(PERIODS).map(([k, l]) => `<button class="pick ${S.period === k ? "on" : ""}" data-act="setperiod" data-v="${k}"><span class="m"><b>${l}</b></span>${S.period === k ? `<span class="ck">${ic("check")}</span>` : ""}</button>`).join("");
}

/* ---------------- COMPLETE PAYMENT ---------------- */
const payCalc = () => { const P = S.pay, sub = cartSub(), fee = P.delivery === "delivery" ? (+P.fee || 0) : 0, disc = Math.min(sub + fee, Math.max(0, +P.disc || 0)), total = sub + fee - disc, paid = P.paid !== "" ? Math.min(total, Math.max(0, +P.paid || 0)) : !P.method ? 0 : P.method.startsWith("Credit") ? 0 : total; return { sub, fee, disc, total, paid, rem: Math.max(0, total - paid) } };
function payScreen() {
  const P = S.pay, c = payCalc();
  return `<div class="pos"><div class="bar plain"><button class="sq" style="background:none" data-act="back" aria-label="Back">${ic("back")}</button><h1 style="font-weight:600">Complete Payment</h1></div>
  <main><div class="h4" style="margin-top:22px">Customer</div><button class="pickrow" data-act="pickcust">${ic("user")}<span style="color:${P.cust ? "var(--ink)" : "#6c758c"}">${esc(P.cust ? P.cust.name : "Walk-in Customer")}</span>${ic("chev")}</button>
  <div class="h4">How does the customer get it?</div><div class="seg2"><button class="opt ${P.delivery === "pickup" ? "on" : ""}" data-act="deliv" data-v="pickup">${ic("pickup")}Pickup</button><button class="opt ${P.delivery === "delivery" ? "on" : ""}" data-act="deliv" data-v="delivery">${ic("moto")}Delivery</button></div>
  ${P.delivery === "delivery" ? `<label class="fl"><span>Delivery fee</span><input type="number" inputmode="decimal" data-pay="fee" value="${esc(P.fee)}"></label>` : ""}
  <div class="h4">Sale Date</div><label class="pickrow" style="position:relative">${ic("cal")}<span>${new Date(P.date + "T12:00").toLocaleDateString("en-GB")}</span>${ic("chev")}<input type="date" data-pay="date" value="${P.date}" max="${todayStr()}" style="position:absolute;inset:0;opacity:0;width:100%"></label>
  <div class="h4">Payment Method</div><label class="fl sel" style="margin-top:0"><select data-pay="method" style="background:#fff;font-size:19px;color:${P.method ? "var(--ink)" : "#6c758c"}"><option value="">Select payment method</option>${PAYM.map(m => `<option ${P.method === m ? "selected" : ""}>${m}</option>`).join("")}</select></label>
  ${true ? `<label class="fl"><span>${S.cart.some(l => l.pre) || (P.method || "").startsWith("Credit") ? "Amount paid now (deposit)" : "Amount paid"}</span><input type="number" inputmode="decimal" data-pay="paid" placeholder="${n2(c.total)}" value="${esc(P.paid)}"></label><p class="help">Type what the customer has paid so far, even a part payment or down payment. The balance stays open and you can record it later from the order. Leave it empty if they paid in full.</p>` : ""}
  <label class="fl"><span>Discount (ZMW, optional)</span><input type="number" inputmode="decimal" min="0" data-pay="disc" placeholder="0" value="${esc(P.disc || "")}"></label>
  <div class="prrow"><span class="pri2">${ic("print")}</span><span class="m"><b>Print receipt</b><small>Open a printable receipt after the sale</small></span><button class="switch ${P.print ? "on" : ""}" data-act="paytogprint" aria-label="Print receipt"></button></div>
  <button class="acc" style="margin-top:22px" data-act="paymore">${ic("plus")}Add Extra Details <small>(optional)</small>${ic(P.more ? "chevd" : "chevd")}</button>
  ${P.more ? `<label class="fl"><span>Note</span><input type="text" data-pay="note" value="${esc(P.note)}"></label>${P.delivery === "delivery" ? `<label class="fl"><span>Delivery address</span><input type="text" data-pay="addr" value="${esc(P.addr)}"></label>` : ""}` : ""}
  <div style="height:200px"></div></main>
  <div class="foot" style="background:#fff"><div class="sumcard"><div class="kv"><span>Subtotal</span><b style="font-weight:500">${n2(c.sub)}</b></div>${c.fee ? `<div class="kv"><span>Delivery</span><b style="font-weight:500">${n2(c.fee)}</b></div>` : ""}<div class="kv" id="dscrow" style="${c.disc ? "" : "display:none"}"><span>Discount</span><b style="font-weight:500">−${n2(c.disc)}</b></div><div class="kv rem"><span>Remaining</span><b style="font-weight:500">${n2(c.rem)}</b></div><div class="kv t"><span>Total</span><b>${n2(c.total)}</b></div></div>
  <div class="btns" style="margin-top:0"><button class="b-line" data-act="back">Back</button><button class="b-main pos" data-act="completepay" ${P.method ? "" : "disabled"}>Complete Payment</button></div><button class="btn line wide" style="margin-top:10px;height:46px" data-act="rcdraft" data-v="pay">${ic("print")} Receipt</button></div></div>`;
}
/* ---------------- customers (shared) ---------------- */
function customers() {
  const m = {}, key = (ph, n) => (ph || "").replace(/\D/g, "").slice(-9) || (n || "").toLowerCase();
  S.rec.customer.forEach(r => { const k = key(r.phone, r.name); if (k) m[k] = { k, id: r.id, name: r.name, phone: r.phone || "", ids: [], n: 0, spent: 0, owed: 0, last: r.created_at } });
  S.orders.forEach(o => { if (!o.customer_name && !o.phone) return; if (/walk-in/i.test(o.customer_name || "")) return; const k = key(o.phone, o.customer_name); const c = (m[k] ||= { k, name: o.customer_name || "Customer", phone: o.phone || "", ids: [], n: 0, spent: 0, owed: 0, last: o.created_at }); c.ids.push(o.id); if (COUNTED.includes(o.status)) { c.n++; c.spent += +o.total; c.owed += Math.max(0, +o.total - paidOf(o)) } if (o.created_at > c.last) c.last = o.created_at });
  return Object.values(m).sort((a, b) => a.name.localeCompare(b.name));
}
function custPickModal(m) {
  const q = (m.q || "").toLowerCase(), f = m.f || "all", all = customers();
  let list = all.filter(c => !q || (c.name + c.phone).toLowerCase().includes(q));
  if (f === "debt") list = list.filter(c => c.owed > 0); if (f === "recent") list = [...list].sort((a, b) => b.last.localeCompare(a.last)).slice(0, 10);
  const sel = S.pay.cust;
  return `<div class="grab"></div><div class="mhead"><h3>Select Customer</h3><button class="nw" data-act="newcust">${ic("plus")}New</button><button class="x" data-act="mclose">${ic("x")}</button></div>
  <div class="search" style="margin-top:0"><label>${ic("search")}<input id="cpq" type="search" placeholder="Search by name or phone..." value="${esc(m.q || "")}"></label></div>
  <div class="chips blue" style="margin-top:14px">${[["all", "All"], ["debt", "Debt"], ["recent", "Recent"]].map(([k, l]) => `<button class="chip ${f === k ? "on" : ""}" data-act="custf" data-v="${k}">${l}</button>`).join("")}</div>
  <button class="pick ${!sel ? "on" : ""}" data-act="pickc" data-v=""><span class="av">${ic("user")}</span><span><b>Walk-in Customer</b><small>No customer record</small></span>${!sel ? `<span class="ck">${ic("check")}</span>` : ""}</button>
  <p style="color:var(--mute);font-size:18px;margin:20px 0 4px">${list.length} customer${list.length === 1 ? "" : "s"}</p>
  ${list.map(c => `<button class="pick ${sel && sel.k === c.k ? "on" : ""}" data-act="pickc" data-v="${esc(c.k)}"><span class="av">${esc((c.name[0] || "?").toUpperCase())}</span><span><b>${esc(c.name)}</b><small>${c.phone ? ic("call") + esc(c.phone) : "No phone"}${c.owed ? ` · owes ${n2(c.owed)}` : ""}</small></span>${sel && sel.k === c.k ? `<span class="ck">${ic("check")}</span>` : ""}</button>`).join("")}`;
}
function receiptModal(m) {
  const o = m.o;
  return `<div class="grab"></div><div style="text-align:center;margin:6px 0 16px"><div class="av" style="margin:0 auto 10px;width:64px;height:64px;border-radius:50%;background:var(--ok-soft);color:var(--ok)">${ic("check")}</div><h3 style="font-size:24px;font-weight:800">${m.draft ? "Receipt ready" : o.items.some(i => i.pre) ? "Pre-order recorded" : "Sale recorded"}</h3><p style="color:var(--mute)">${esc(o.customer_name)}${o.pay.method ? " · " + o.pay.method : ""}${m.draft ? " · not recorded as a sale" : ""}</p></div>
  <div class="card">${o.items.map(i => `<div class="kv"><span>${i.qty} × ${esc(i.name)}</span><b>${n2(i.qty * i.price)}</b></div>`).join("")}${+o.pay?.discount ? `<div class="kv"><span>Discount</span><b>−${n2(o.pay.discount)}</b></div>` : ""}<div class="kv t"><span>Total</span><b>${n2(o.total)}</b></div><div class="kv"><span>Paid</span><b>${n2(o.pay.paid)}</b></div>${o.pay.paid < o.total ? `<div class="kv"><span>Balance</span><b class="down">${n2(o.total - o.pay.paid)}</b></div>` : ""}</div>
  <div class="btns"><button class="b-line" data-act="rcshare">${ic("share")}Share PDF</button><button class="b-line" data-act="rcprint">${ic("print")}Print</button></div><div class="btns" style="margin-top:12px"><button class="b-main" data-act="mclose">Done</button></div>`;
}
function receiptText(o) {
  return `*${BIZ()}™ receipt*\n${new Date(o.created_at).toLocaleDateString("en-GB")}\n\n` + o.items.map(i => `${i.qty} × ${i.name}${i.size && i.size !== "One size" ? " (" + i.size + ")" : ""} — ZMW ${n2(i.qty * i.price)}`).join("\n") + `${+o.pay?.discount ? "\n\nDiscount: ZMW " + n2(o.pay.discount) : ""}\n\nTotal: ZMW ${n2(o.total)}\nPaid: ZMW ${n2(o.pay.paid)}${o.pay.paid < o.total ? "\nBalance: ZMW " + n2(o.total - o.pay.paid) : ""}\n\nThank you for shopping with us!`;
}

/* ---------------- PRODUCT DETAIL ---------------- */
function batchesOf(p) {
  const bs = S.rec.batch.filter(b => b.pid === p.id).sort((a, b) => (b.date + b.created_at).localeCompare(a.date + a.created_at));
  let rem = tracked(p) ? stockTotal(p) : 0; const out = bs.map(b => { const av = Math.min(+b.qty, rem); rem -= av; return { ...b, avail: av } });
  if (rem > 0 || !bs.length) out.push({ id: "open", date: "", qty: rem, avail: rem, cost: +p.cost || 0, opening: true });
  return out;
}
function productScreen(sc) {
  const p = prodOf(sc.pid); if (!p) return pageBar("Product");
  const t = stockTotal(p), bs = batchesOf(p), val = sum(bs, b => b.avail * (+b.cost || 0));
  const tab = S.ptab, nb = bs.length;
  const chip = (id, l, ico, n) => `<button class="chip ${tab === id ? "on" : ""}" data-act="ptab" data-v="${id}">${ico ? ic(ico) : ""}${l}${n ? `<span class="n">${n}</span>` : ""}</button>`;
  let content = "";
  if (tab === "batches") content = bs.map(b => `<div class="batch ${b.avail > 0 ? "act" : ""}"><span class="bi">${ic("archive")}</span><span class="bm"><b>${b.opening ? "Opening stock" : new Date(b.date + "T12:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</b><span class="tags"><span class="tg">Restocked <b>${n2(b.qty)}</b></span><span class="tg ${b.avail > 0 ? "ok" : "off"}">Available <b>${n2(b.avail)}</b></span></span><span class="per">${n2(b.cost)}/unit${b.colour && p.col.length > 1 ? " · " + esc(b.colour) + (b.size && b.size !== "One size" ? ", " + esc(b.size) : "") : ""}</span></span><span class="bv"><b>${n2(b.avail * b.cost)}</b><br><span class="pill ${b.avail > 0 ? "active" : "grey"}">${b.avail > 0 ? "Active" : "Depleted"}</span></span></div>`).join("");
  else if (tab === "details") content = `<div class="card" style="margin-top:14px"><div class="kv"><span>Category</span><b>${esc(catName(p.cat))}</b></div><div class="kv"><span>Selling price</span><b>${n2(p.price)}</b></div><div class="kv"><span>Cost price</span><b>${n2(p.cost)}</b></div><div class="kv"><span>Profit per unit</span><b class="up">${n2(p.price - (+p.cost || 0))}</b></div><div class="kv"><span>Reorder level</span><b>${p.reorder ?? 5}</b></div><div class="kv"><span>On website</span><b>${p.active ? "Visible" : "Hidden"}</b></div></div>
  ${p.d ? `<div class="card" style="margin-top:12px"><p style="color:var(--mute)">${esc(p.d)}</p></div>` : ""}
  ${p.col.map((c, ci) => `<div class="card" style="margin-top:12px"><b>${esc(c.n)}</b><div class="tags">${colSizes(p, ci).map(s => `<span class="tg ${+(p.stock?.[ci + "|" + s]) > 0 ? "ok" : "off"}">${esc(s)}: <b>${tracked(p) ? p.stock[ci + "|" + s] ?? 0 : "-"}</b></span>`).join("")}</div></div>`).join("")}`;
  else if (tab === "report") { const lines = S.orders.filter(o => COUNTED.includes(o.status)).flatMap(o => o.items.filter(i => i.id === p.id).map(i => ({ ...i, o }))), q = sum(lines, l => l.qty), r = sum(lines, l => l.qty * l.price), c = sum(lines, l => l.qty * itemCost(l));
    content = `<div class="mini" style="margin-top:14px"><div class="card"><small>Units sold</small><b>${q}</b></div><div class="card"><small>Revenue</small><b>${n2(r)}</b></div><div class="card"><small>Cost</small><b>${n2(c)}</b></div><div class="card"><small>Profit</small><b class="${r - c >= 0 ? "up" : "down"}">${n2(r - c)}</b></div></div>${r ? `<p class="hint">Margin ${Math.round((r - c) / r * 100)}%</p>` : ""}`; }
  else { const ev = [...S.orders.filter(o => o.status !== "cancelled").flatMap(o => o.items.filter(i => i.id === p.id).map(i => ({ t: o.created_at, l: `Sold ${i.qty} × ${n2(i.price)}`, who: o.customer_name || "Walk-in", v: i.qty * i.price, o }))), ...S.rec.batch.filter(b => b.pid === p.id).map(b => ({ t: b.date + "T12:00", l: `Restocked ${b.qty}`, who: b.supplier || "", v: -b.qty * b.cost }))].sort((a, b) => b.t.localeCompare(a.t)).slice(0, 60);
    content = ev.length ? `<div class="card flush" style="margin-top:14px">${ev.map(e => `<div class="row"><span class="av" style="${e.v < 0 ? "" : "background:var(--ok-soft);color:var(--ok)"}">${ic(e.v < 0 ? "archive" : "sales")}</span><span class="m"><b>${e.l}</b><small>${fmtDT(e.t)}${e.who ? " · " + esc(e.who) : ""}</small></span><span class="r"><b class="${e.v < 0 ? "neg" : ""}">${e.v < 0 ? "−" : ""}${n2(Math.abs(e.v))}</b></span></div>`).join("")}</div>` : emptyBox("clock", "No history yet"); }
  return `<div class="bar" style="gap:8px"><button class="sq" data-act="back" aria-label="Back">${ic("back")}</button><span class="spacer"></span><button class="pbtn" data-act="addstock" data-id="${esc(p.id)}">${ic("plus")}Add Stock</button><button class="sq" data-act="editp" data-id="${esc(p.id)}" aria-label="Edit">${ic("edit")}</button><button class="sq bad" data-act="delprod" data-id="${esc(p.id)}" aria-label="Delete">${ic("trash")}</button></div>
  <main><div class="pcard"><div class="th" style="${thumb(p)}"></div><h2>${esc(p.n)}</h2>${stockPill(p)}</div>
  <div class="hero" style="margin-top:18px"><div class="lbl">${ic("wallet")} Stock Value</div><div class="big">${mk(val)}</div><div class="stats"><button class="sx" data-act="pstock" data-id="${esc(p.id)}">${ic("archive")}<b>${tracked(p) ? n2(t).replace(/\.00$/, ".0") + " Pcs" : "—"}</b><small>Stock</small></button><button class="sx" data-act="pval" data-v="price" data-id="${esc(p.id)}">${ic("tag")}<b>${n2(p.price)}</b><small>Sell Price</small></button><button class="sx" data-act="pval" data-v="reorder" data-id="${esc(p.id)}">${ic("reorder")}<b>${p.reorder ?? 5}</b><small>Reorder</small></button></div></div>
  <div class="chips" style="margin-top:18px">${chip("batches", "Batches", "", nb)}${chip("details", "Details")}${chip("report", "Report", "report")}${chip("history", "History", "clock")}</div>${content}</main>`;
}
/* sizes a colour comes in: its own list when it has one, otherwise all of the product's sizes */
const colSizes = (p, ci) => { const own = p.col[ci]?.sz; return own && own.length ? p.sz.filter(s => own.includes(s)) : p.sz };
const hexRGB = h => { const n = parseInt(String(h).replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] };
const nearColour = hex => { const a = hexRGB(hex); return (window.COLOURS || [["Brown", "#7a4a2b"]]).map(([n, c]) => ({ n, d: hexRGB(c).reduce((t, v, i) => t + (v - a[i]) ** 2, 0) })).sort((x, y) => x.d - y.d)[0].n };
const namedColour = name => { const t = String(name).trim().toLowerCase(), all = window.COLOURS || []; return all.find(c => c[0].toLowerCase() === t) || all.find(c => t.split(/[^a-z]+/).includes(c[0].toLowerCase())) };
const familyOf = n => FAMILIES.includes(n) ? n : ({ Beige: "Cream", Gold: "Tan", Orange: "Tan", Yellow: "Cream", Olive: "Green", Turquoise: "Blue", Navy: "Blue", Purple: "Burgundy" })[n] || "Brown";
function pstockState(p) {
  return { type: "pstock", pid: p.id, add: null, cols: p.col.map((c, ci) => ({ c: structuredClone(c), sz: [...colSizes(p, ci)], st: Object.fromEntries(p.sz.map(z => [z, +(p.stock || {})[ci + "|" + z] || 0])) })) };
}
const pstockTotal = m => m.cols.reduce((a, x) => a + x.sz.reduce((b, z) => b + (+x.st[z] || 0), 0), 0);
function pstockModal(m) {
  const p = prodOf(m.pid), one = p.sz.length === 1 && p.sz[0] === "One size", sizes = SIZE_ORDER(p, [...new Set([...p.sz, ...m.cols.flatMap(x => x.sz)])]);
  const row = (x, ci, z) => `<div class="stp"><span class="nm"><b>${esc(one ? "Quantity" : z)}</b></span><span class="ctl"><button type="button" class="stb" data-act="stk" data-ci="${ci}" data-sz="${esc(z)}" data-v="-1" aria-label="Less">${ic("minus")}</button><input type="number" inputmode="numeric" min="0" data-stk="${ci}" data-sz="${esc(z)}" value="${+x.st[z] || 0}"><button type="button" class="stb add" data-act="stk" data-ci="${ci}" data-sz="${esc(z)}" data-v="1" aria-label="More">${ic("plus")}</button></span>${!one && x.sz.length > 1 ? `<button type="button" class="szx" data-act="stkszx" data-ci="${ci}" data-sz="${esc(z)}" aria-label="Remove size ${esc(z)}">${ic("x")}</button>` : ""}</div>`;
  const block = (x, ci) => { const left = sizes.filter(z => !x.sz.includes(z));
    return `<div class="colb"><div class="colh"><button type="button" class="dot" data-act="stkwheel" data-ci="${ci}" style="--c:${x.c.c}" aria-label="Change shade"></button><input type="text" data-stcol="${ci}" value="${esc(x.c.n)}" aria-label="Colour name">${m.cols.length > 1 ? `<button type="button" class="colx" data-act="stkcolx" data-ci="${ci}">Remove</button>` : ""}</div>
    ${x.sz.map(z => row(x, ci, z)).join("")}
    ${!one && left.length ? `<div class="szadd"><span>Add size</span>${left.map(z => `<button type="button" class="chip" data-act="stkszadd" data-ci="${ci}" data-sz="${esc(z)}">${esc(z)}</button>`).join("")}</div>` : ""}</div>` };
  const a = m.add, adder = a ? `<div class="coladd"><label class="fl"><span>Colour name</span><input type="text" data-stnew="1" value="${esc(a.n)}" placeholder="e.g. Brown"></label>
    <button type="button" class="wheel" data-act="stkwheel" data-ci="new"><i style="--c:${a.c || "#e6e9f1"}" id="newdot"></i>Choose from colour wheel</button>
    <div class="btns"><button type="button" class="b-line" data-act="stkcoladdx">Not now</button><button type="button" class="b-main" data-act="stkcoladd">Add colour</button></div></div>`
    : `<button type="button" class="colnew" data-act="stkcolnew">${ic("plus")} Add another colour</button>`;
  return mhead("Change stock") + `<div class="pmini"><div class="th" style="${thumb(p)}"></div><div><b>${esc(p.n)}</b><small>Tap + or − to change how many you have</small></div></div>
  ${m.cols.map(block).join("")}${adder}
  <div class="sumbox"><span class="l">Total in stock</span><b class="t" id="stt">${pstockTotal(m)}</b></div>
  <div class="btns"><button class="b-line" data-act="mclose">Cancel</button><button class="b-main" data-act="savepstock">Save</button></div>`;
}
function pstockAct(a, v, b) {
  const m = S.modal, ci = b.dataset.ci, z = b.dataset.sz, x = m.cols[ci];
  const keep = () => { const y = $(".modal")?.scrollTop || 0; render(); const el = $(".modal"); if (el) el.scrollTop = y };
  if (a === "stk") x.st[z] = Math.max(0, (+x.st[z] || 0) + (+v));
  else if (a === "stkszx") x.sz = x.sz.filter(s => s !== z);
  else if (a === "stkszadd") { x.sz = SIZE_ORDER(prodOf(m.pid), [...x.sz, z]); if (!x.sz.includes(z)) x.sz.push(z); x.st[z] ||= 0 }
  else if (a === "stkcolx") m.cols.splice(+ci, 1);
  else if (a === "stkcolnew") m.add = { n: "", c: "" };
  else if (a === "stkcoladdx") m.add = null;
  else if (a === "stkwheel") {
    const isNew = ci === "new", start = isNew ? (m.add.c || namedColour(m.add.n)?.[1]) : x.c.c;
    pickColour(start, hx => { if (isNew) { m.add.c = hx; if (!m.add.n.trim()) m.add.n = nearColour(hx) } else x.c.c = hx; keep() }); return;
  }
  else if (a === "stkcoladd") {
    const n = m.add.n.trim(); if (!n) return toast("Type a colour name or choose from the colour wheel");
    if (m.cols.some(y => y.c.n.trim().toLowerCase() === n.toLowerCase())) return toast("That colour is already on the list");
    const hex = m.add.c || namedColour(n)?.[1]; if (!hex) return toast("Choose its shade on the colour wheel");
    const sz = [...new Set(m.cols.flatMap(y => y.sz))];
    m.cols.push({ c: { n, f: familyOf(namedColour(n)?.[0] || nearColour(hex)), c: hex, a: "#d3b88c", img: [] }, sz: SIZE_ORDER(prodOf(m.pid), sz), st: {} }); m.add = null;
  }
  keep();
}
async function savePstock(b) {
  const m = S.modal, p = structuredClone(prodOf(m.pid));
  if (m.cols.some(x => !x.c.n.trim())) return toast("Every colour needs a name");
  if (m.add && m.add.n.trim()) return toast("Tap Add colour first, or Not now");
  b.disabled = true;
  p.sz = SIZE_ORDER(p, [...new Set(m.cols.flatMap(x => x.sz))]); p.stock = {};
  p.col = m.cols.map((x, ci) => { const c = { ...x.c, n: x.c.n.trim() }; if (x.sz.length < p.sz.length) c.sz = p.sz.filter(z => x.sz.includes(z)); else delete c.sz; x.sz.forEach(z => { p.stock[ci + "|" + z] = Math.max(0, Math.floor(+x.st[z] || 0)) }); return c });
  try { await api.saveProduct(p) } catch (e) { b.disabled = false; return toast("Error: " + e.message) }
  await reloadAll(); S.modal = null; render(); toast("Stock updated. Website updated.");
}
function pvalModal(m) {
  const p = prodOf(m.pid), price = m.f === "price";
  return mhead(price ? "Selling price" : "Reorder level") + `<div class="pmini"><div class="th" style="${thumb(p)}"></div><div><b>${esc(p.n)}</b><small>${price ? "What customers pay, in ZMW" : "You get a low-stock alert when stock drops to this number"}</small></div></div>
  <label class="fl"><span>${price ? "Sell price (ZMW)" : "Reorder level (pieces)"}</span><input type="number" inputmode="${price ? "decimal" : "numeric"}" min="0" data-m="v" value="${m.v}" id="pvin"></label>
  <div class="btns"><button class="b-line" data-act="mclose">Cancel</button><button class="b-main" data-act="savepval">Save</button></div>`;
}
function addStockModal(m) {
  const p = prodOf(m.pid), tot = (+m.qty || 0) * (+m.cost || 0);
  return mhead("Add Stock") + `<div class="pmini"><div class="th" style="${thumb(p)}"></div><div><b>${esc(p.n)}</b><small>Now: ${n2(stockTotal(p)).replace(/\.00$/, "")} pcs</small></div></div>
  ${p.col.length > 1 || p.sz.length > 1 ? `<div class="two">${p.col.length > 1 ? `<label class="fl sel"><span>Colour</span><select data-m="ci">${p.col.map((c, i) => `<option value="${i}" ${+m.ci === i ? "selected" : ""}>${esc(c.n)}</option>`).join("")}</select></label>` : "<span></span>"}${p.sz.length > 1 ? `<label class="fl sel"><span>Size</span><select data-m="size">${colSizes(p, m.ci).map(s => `<option ${m.size === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label>` : "<span></span>"}</div>` : ""}
  <label class="fl"><span>Quantity received</span><input type="number" inputmode="numeric" min="1" data-m="qty" value="${m.qty}"></label>
  <label class="fl"><span>Cost per unit</span><input type="number" inputmode="decimal" min="0" data-m="cost" value="${m.cost}"></label>
  <label class="fl"><span>Date</span><input type="date" data-m="date" value="${m.date}" max="${todayStr()}"></label>
  <label class="fl sel"><span>Supplier (optional)</span><select data-m="supplier"><option value="">None</option>${S.rec.supplier.map(s => `<option ${m.supplier === s.name ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></label>
  <div class="sumbox"><span class="l">Batch value</span><b class="t" id="mt">${n2(tot)}</b></div>
  <div class="btns"><button class="b-line" data-act="mclose">Cancel</button><button class="b-main" data-act="savestock">Save Stock</button></div>`;
}
/* ---------------- ORDER SHEET ---------------- */
function orderSheet(o) {
  const wa = (o.phone || "").replace(/\D/g, ""), paid = paidOf(o), bal = Math.max(0, +o.total - paid), ps = payStatus(o);
  const next = { pending: [["confirmed", "Confirm order", "b-main"], ["cancelled", "Cancel", "b-bad"]], confirmed: [["delivered", "Mark delivered", "b-ok"], ["cancelled", "Cancel", "b-bad"]], delivered: [["confirmed", "Back to confirmed", "b-line"]], cancelled: [["pending", "Reopen", "b-line"]] }[o.status];
  return `<div class="bar plain"><button class="sq" data-act="close" aria-label="Close">${ic("back")}</button><h1>Order</h1><span class="pill ${o.status}">${o.status}</span></div><div class="in">
  <div class="card" style="margin-top:14px"><b style="font-size:19px">${esc(o.customer_name || "Walk-in Customer")}</b><p style="color:var(--mute)">${fmtDT(o.created_at)} · ${o.source === "manual" ? "entered by you" : "from website"}</p>
  ${o.phone ? `<p style="margin-top:8px">${esc(o.phone)}</p>` : ""}${o.address ? `<p style="color:var(--mute)">${esc(o.address)}</p>` : ""}${o.note ? `<p style="margin-top:8px"><i>${esc(o.note)}</i></p>` : ""}
  ${wa ? `<div class="two" style="margin-top:12px"><a class="btn line sm" href="tel:${esc(o.phone)}">Call</a><a class="btn ok sm" target="_blank" rel="noopener" href="https://wa.me/${wa}">WhatsApp</a></div>` : ""}</div>
  ${webPayCard(o)}
  ${o.items.some(i => i.pre) && o.items.some(i => i.split) ? `<div class="card" style="margin-top:12px;border-left:4px solid #7a2218"><b>Not all in stock</b><p style="color:var(--mute);font-size:13px;margin:4px 0 0">${o.items.filter(i => i.split).map(i => `${esc(i.name)}${i.size && i.size !== "One size" ? " (" + esc(i.size) + ")" : ""}: ${i.pre ? i.qty + " to pre-order" : i.qty + " from stock"}`).join(" · ")}. The customer was told, and pays for everything.</p></div>` : ""}<div class="card" style="margin-top:12px">${o.items.map(i => `<div class="kv"><span style="color:var(--ink)">${esc(i.name)}${i.pre ? ' <span class="pill blue">Pre-order</span>' : ""}<br><small style="color:var(--mute)">${esc(i.colour)}${i.size && i.size !== "One size" ? " · " + esc(i.size) : ""} × ${i.qty}${i.eta ? " · ready " + esc(i.eta) : ""}</small></span><b>${n2(i.price * i.qty)}</b></div>`).join("")}
  <div class="kv"><span>Subtotal</span><b>${n2(o.subtotal)}</b></div><div class="kv"><span>Delivery</span><b>${o.delivery_fee ? n2(o.delivery_fee) : "Free"}</b></div>${+o.pay?.discount ? `<div class="kv"><span>Discount</span><b>−${n2(o.pay.discount)}</b></div>` : ""}<div class="kv t"><span>Total</span><b>${n2(o.total)}</b></div></div>
  <div class="foot flow"><div class="btns">${next.map(([s, l, c]) => `<button class="${c}" data-act="status" data-id="${o.id}" data-v="${s}">${l}</button>`).join("")}</div></div>
  ${COUNTED.includes(o.status) ? `<div class="card" style="margin-top:12px"><div class="kv" style="padding-top:0"><span>Payment${o.pay?.method ? " · " + esc(o.pay.method) : ""}</span><span class="pill ${ps}">${ps}</span></div><div class="kv"><span>Paid</span><b>${n2(paid)}</b></div><div class="kv"><span>Balance</span><b class="${bal ? "down" : ""}">${n2(bal)}</b></div>
  ${bal ? `<label class="fl"><span>Amount received now</span><input type="number" inputmode="decimal" data-op value="${S.sheet.amt ?? bal}"></label><div class="btns"><button class="b-main b-sm" style="flex:1;height:50px" data-act="recpay" data-id="${o.id}">Record payment</button></div>` : ""}</div>` : ""}
  <div class="two" style="margin-top:12px"><button class="btn line" data-act="rcshare" data-id="${o.id}">${ic("share")} Share PDF</button><button class="btn line" data-act="rcprint" data-id="${o.id}">${ic("print")} Print</button></div>
  <button class="btn line wide" style="margin-top:12px" data-act="rcsave" data-id="${o.id}">${ic("dl")} Save PDF to phone</button>
  <p style="color:var(--mute);font-size:13px;margin-top:10px">${o.stock_applied ? "Stock has been taken off for this order." : "Confirming this order will take the items off your stock."}</p>
  </div>`;
}
/* ---------------- generic records ---------------- */
const KINDS = {
  expense: { title: "Expense", blank: () => ({ amount: "", cat: "Stock", date: todayStr(), method: "Cash", note: "" }), fields: [["amount", "Amount (ZMW)", "number"], ["cat", "Category", "select", EXPCATS], ["date", "Date", "date"], ["note", "Note (optional)", "text"]], ok: r => +r.amount > 0 ? "" : "Enter the amount" },
  supplier: { title: "Supplier", blank: () => ({ name: "", phone: "", note: "" }), fields: [["name", "Supplier name", "text"], ["phone", "Phone", "tel"], ["note", "What they supply", "text"]], ok: r => (r.name || "").trim() ? "" : "Enter the supplier name" },
  customer: { title: "Customer", blank: () => ({ name: "", phone: "", address: "" }), fields: [["name", "Customer name", "text"], ["phone", "Phone", "tel"], ["address", "Address / town", "text"]], ok: r => (r.name || "").trim() ? "" : "Enter the customer name" },
  bill: { title: "Bill", blank: () => ({ payee: "", amount: "", due: todayStr(), note: "", paid: false }), fields: [["payee", "Who do you owe?", "text"], ["amount", "Amount (ZMW)", "number"], ["due", "Due date", "date"], ["note", "Note (optional)", "text"]], ok: r => !(r.payee || "").trim() ? "Enter who the bill is for" : +r.amount > 0 ? "" : "Enter the amount" }
};
function recSheet(d) {
  const K = KINDS[d.kind], r = d.r;
  if (d.kind === "expense") { bInit(d); return `<div class="bar plain"><button class="sq" data-act="close" aria-label="Close">${ic("back")}</button><h1>${r.id ? "Edit expense" : "Add Expense"}</h1></div><div class="in">
  ${bAmountHTML(d)}
  <label class="f"><span>Category</span><select data-rf="cat">${EXPCATS.map(x => `<option ${r.cat === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
  ${bItemsHTML(d)}
  <label class="f"><span>Date</span><input type="date" data-rf="date" value="${esc(r.date || "")}"></label>
  <label class="f"><span>Paid with</span><select data-rf="method">${["Cash", "Mobile Money", "Bank Transfer", "Card"].map(x => `<option ${(r.method || "Cash") === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>
  <label class="f"><span>Description (optional)</span><textarea data-rf="note" placeholder="What was this for?">${esc(r.note || "")}</textarea></label>
  <div class="f" style="margin-top:16px"><span style="display:block;font-size:13px;font-weight:700;color:var(--mute);margin-bottom:8px">Receipt (optional)</span>${r.receipt ? `<div class="photos"><div class="ph" style="background-image:url('${esc(r.receipt)}')"><button data-act="delreceipt" aria-label="Remove">×</button></div></div>` : `<label class="attach">${ic("camera")}Attach receipt photo<input type="file" accept="image/*" data-upr="1"></label>`}</div>
  ${r.id ? `<button class="btn bad wide" style="margin-top:22px" data-act="delrec">Delete expense</button>` : ""}
  </div><div class="foot"><div class="btns"><button class="b-main" data-act="saverec">${r.id ? "Save changes" : "Add Expense"}</button></div></div>` }
  const LF = (icn, ph, k, t = "text", req) => `<label class="lf">${ic(icn)}<input type="${t}" ${t === "number" ? 'inputmode="decimal" min="0"' : ""} data-rf="${k}" value="${esc(r[k] ?? "")}" placeholder="${ph}${req ? " *" : ""}"></label>`;
  const del = r.id ? `<button class="btn bad wide" style="margin-top:12px" data-act="delrec">Delete</button>` : "";
  if (d.kind === "customer") return `<div class="bsin"><div class="grab"></div><h2 class="bt">${r.id ? "Edit Customer" : "New Customer"}</h2><p class="bsub">${r.id ? "Update customer details" : "Add customer details"}</p>
  ${r.id ? "" : `<div class="chips tw"><button class="chip on" data-act="fromcontact">${ic("contact")}From Contact</button><button class="chip gr" data-act="importmany">${ic("userplus")}Import Multiple</button></div>`}
  ${LF("user", "Customer name", "name", "text", 1)}${LF("call", "Phone number", "phone", "tel")}${LF("mail", "Email address", "email", "email")}
  <button class="expd" data-act="tgmore"><span>${ic("chevd")}</span>Add address, TIN &amp; VAT</button>${d.more || r.address || r.tin || r.vat ? `${LF("pin", "Address / town", "address")}${LF("tag", "TIN", "tin")}${LF("tag", "VAT number", "vat")}` : ""}
  <button class="b-main bfull" data-act="saverec">Save Customer</button>${del}</div>`;
  if (d.kind === "supplier") return `<div class="bsin"><div class="grab"></div><div class="bic">${ic("truck")}</div><h2 class="bt c">${r.id ? "Edit Supplier" : "Add Supplier"}</h2><p class="bsub c">Enter supplier details</p>
  ${LF("building", "Supplier Name", "name", "text", 1)}${LF("call", "Phone", "phone", "tel")}${LF("mail", "Email", "email", "email")}${LF("pin", "Address", "address")}${LF("quote", "What they supply", "note")}
  <div style="text-align:center"><button class="chip" style="margin:6px auto 0" data-act="tgmore">+ Tax details</button></div>${d.more || r.tin ? LF("tag", "TIN", "tin") : ""}
  <button class="b-main bfull" data-act="saverec">${r.id ? "Save Supplier" : "Add Supplier"}</button>${del}</div>`;
  return `<div class="bsin"><div class="grab"></div><div class="bic">${ic("bill")}</div><h2 class="bt c">${r.id ? "Edit Bill" : "Add Bill"}</h2><p class="bsub c">Money you owe someone</p>
  ${LF("user", "Who do you owe?", "payee", "text", 1)}${LF("wallet", "Amount (ZMW)", "amount", "number", 1)}${LF("cal", "Due date", "due", "date")}${LF("paper", "Note (optional)", "note")}
  ${r.id && !r.paid ? `<button class="btn ok wide" style="margin-top:16px" data-act="paybill">${ic("check")} Mark as paid (adds an expense)</button>` : ""}${r.paid ? `<p class="hint">Paid ${r.paidOn || ""}</p>` : ""}
  <button class="b-main bfull" data-act="saverec">${r.id ? "Save Bill" : "Add Bill"}</button>${del}</div>`;
}
/* ---------------- WEBSITE EDITOR ---------------- */
const WE = [["banner", "Banner", "image"], ["cats", "Categories", "grid"], ["text", "Words", "paper"], ["look", "Colours & font", "palette"], ["photos", "Photos", "camera"], ["layout", "Layout", "grid"], ["reviews", "Reviews", "star"], ["menu", "Menu & logo", "menu"]];
const SECS = [["shop", "The store", "Search, tabs and product grid"], ["categories", "Collections", "The category tiles"], ["about", "Our story", "Story, photo and quote"], ["why", "Four promises", "Why CATTLEMAN"], ["community", "Worn by you", "Customer photo gallery"]];
const GALCAP = ["#OwnYourWestern", "Boots, broken in", "Pearl snap Sundays", "Belt and buckle", "Neck-tied"];
const galEff = () => { const g = S.settings.gal; return Array.isArray(g) && g.length ? g : GALCAP.map(c => ({ img: "", cap: c })) };
const secEff = () => { const o = S.settings.order || [], ids = SECS.map(x => x[0]); return [...o.filter(x => ids.includes(x)), ...ids.filter(x => !o.includes(x))] };
const phTile = (img, attr, label, sq) => `<label class="cimg${sq ? " sq" : ""}" style="${img ? `background-image:url('${esc(imgSrc(img))}')` : ""}" aria-label="${label}">${img ? "" : ic("image")}<span class="cam">${ic("camera")}</span><input type="file" accept="image/*" ${attr}></label>`;
const WTEXT = [
  ["Collections", [["catEyebrow", "Section name", "Collections"], ["catLink", "Link", "View everything"]]],
  ["The store", [["shopEyebrow", "Section name", "The store"], ["searchPh", "Search box words", "Search hats, boots, belts..."]]],
  ["Reviews band", [["rvSlideTitle", "Heading", "Reviews"]]],
  ["Newsletter box (footer)", [["nlTitle", "Heading", "Join our newsletter"], ["nlText", "Words", "New arrivals, restocks and offers, straight to your inbox."]]],
  ["Order from home panel (WhatsApp)", [["rustTitle", "Heading", "Order from home, delivered to you"], ["rustText", "Sentence", "Chat with us on WhatsApp for sizes, colours and stock. We deliver across Zambia.", 1], ["rustBtn", "Button", "Chat on WhatsApp"]]],
  ["Our story", [["storyEyebrow", "Small label", "Our story"], ["storyTitle", "Heading", "The quality you can trust."], ["story1", "First paragraph", "CATTLEMAN™ was born from a deep love for Western outfits. What started as a passion for hats, boots and leather has grown into a Zambian brand dedicated to quality Western wear.", 1], ["story2", "Second paragraph", "Every piece in the store is chosen for how it is made and how long it lasts. Real leather, honest fabrics and classic cuts that look better the more you wear them.", 1], ["storyBadge", "Badge on the story photo", "Proudly Zambian"], ["storyBtn", "Button", "Explore products"]]],
  ["Why us / Community", [["whyEyebrow", "Why: small label", "Why CATTLEMAN"], ["whyTitle", "Why: heading", "Built on four promises"], ["comEyebrow", "Community: small label", "Community"], ["comTitle", "Community: heading", "Worn by you"], ["comLead", "Community: sentence", "Real customers, real style. Tag us to be featured.", 1]]],
  ["Four promises", [["why1t", "1: title", "Quality you can feel"], ["why1d", "1: sentence", "Real leather, solid stitching and fabrics that hold their shape season after season.", 1], ["why2t", "2: title", "Carefully selected"], ["why2d", "2: sentence", "Every product is chosen by hand. If we would not wear it ourselves, it does not make the store.", 1], ["why3t", "3: title", "Real people, on WhatsApp"], ["why3d", "3: sentence", "Ask about fit, colour or stock and get an answer from a person, not a chatbot.", 1], ["why4t", "4: title", "Shopping made easy"], ["why4d", "4: sentence", "Order in minutes, collect in Lusaka or have it delivered anywhere in Zambia.", 1]]],
  ["Gallery card (dark box)", [["ctaTitle", "Heading", "Wearing CATTLEMAN™?"], ["ctaText", "Sentence", "Tag us on Instagram and Facebook with #OwnYourWestern and we will feature you.", 1], ["ctaBtn", "Button", "Share on Instagram"], ["ctaBtn2", "Facebook button", "Share on Facebook"]]],
  ["Shop words (tags and buttons)", [["featChip", "Home tab 1", "Featured"], ["tabNew", "Home tab 2", "New Arrivals"], ["tabBest", "Home tab 3", "Best Sellers"], ["freshLine", "Line above the products", "A fresh mix for you · pick a category to see everything", 1], ["tagNew", "Tag on available products", "Available"], ["tagSold", "Sold-out label", "Sold out"], ["tagPre", "Pre-order label", "Pre-order"], ["addBag", "Add to bag button", "Add to bag"], ["tilePieces", "Word after the count on category tiles", "pieces"]]],
  ["Footer", [["footAbout", "About text", "Proudly Zambian Western wear. Hats, boots, shirts and leather goods with authentic cowboy roots.", 1], ["footShopH", "Shop heading", "Shop"], ["footSupH", "Support heading", "Support"], ["footConH", "Contact heading", "Contact"], ["footMail", "Email", "cattlemanwear@gmail.com"], ["footLoc", "Location", "Lusaka, Zambia"], ["footHours", "Opening hours", "Mon–Sat · 09:00–18:00"], ["legal1", "Copyright line", "© 2026 CATTLEMAN™. All rights reserved."], ["legal2", "Currency line", "Prices in Zambian Kwacha (ZMW)"]]]
];
const COLS = [["leather", "Accent (buttons, links)", "#8a5636"], ["leatherD", "Accent, darker", "#5e3a22"], ["paper", "Page background", "#fbf8f3"], ["cream", "Soft background", "#f4ede2"], ["sand", "Cards and tiles", "#e8dccb"], ["ink", "Text and dark areas", "#1f1b18"]];
const PRESETS = { Saddle: {}, Midnight: { leather: "#c8a36b", leatherD: "#9a7a47", paper: "#17140f", cream: "#211d17", sand: "#2c2720", ink: "#f4ede2" }, Forest: { leather: "#2f6b4a", leatherD: "#1f4a33", paper: "#f7f8f3", cream: "#ecefe4", sand: "#dfe5d2", ink: "#17231c" }, Desert: { leather: "#b4532a", leatherD: "#82371a", paper: "#fdf6ee", cream: "#f6e8d6", sand: "#efd7b8", ink: "#2a1a10" }, Black: { leather: "#111111", leatherD: "#000000", paper: "#ffffff", cream: "#f3f3f3", sand: "#e4e4e4", ink: "#111111" } };
const FONT_GROUPS = [
  ["Apple style (iPhone look)", ["Apple System", "Apple Rounded", "Apple Serif", "Inter", "Instrument Sans", "Hanken Grotesk", "Public Sans", "Figtree", "Manrope", "Plus Jakarta Sans", "Outfit", "Urbanist", "Albert Sans", "DM Sans", "Sora"]],
  ["Clean and friendly", ["Nunito", "Lexend", "Poppins", "Montserrat", "Rubik", "Raleway", "Work Sans", "Quicksand"]],
  ["Classic and elegant", ["Playfair Display", "Cormorant Garamond", "Fraunces", "Libre Baskerville", "Lora", "Cinzel", "Roboto Slab"]],
  ["Bold and Western", ["Barlow Condensed", "DM Serif Display", "Oswald", "Bebas Neue", "Rye", "Ultra", "Abril Fatface", "Anton"]]];
const FONTS = FONT_GROUPS.flatMap(g => g[1]);
const FONT_CSS = "https://fonts.googleapis.com/css2?" + FONTS.filter(f => !f.startsWith("Apple")).map(f => "family=" + f.replace(/ /g, "+")).join("&") + "&display=swap";
const fontStack = f => f === "Apple Rounded" ? 'ui-rounded,"SF Pro Rounded",-apple-system,system-ui,sans-serif' : f === "Apple Serif" ? 'ui-serif,"New York",Georgia,serif' : f === "Apple System" ? '-apple-system,BlinkMacSystemFont,"SF Pro Display","Helvetica Neue",system-ui,sans-serif' : `"${f}",system-ui,sans-serif`;
const fontOpts = cur => FONT_GROUPS.map(([g, fs]) => `<optgroup label="${g}">${fs.map(f => `<option value="${f}" ${cur === f ? "selected" : ""}>${f === "Apple System" ? "Apple System (SF Pro on iPhone)" : f === "Apple Rounded" ? "Apple Rounded (SF Rounded on iPhone)" : f === "Apple Serif" ? "Apple Serif (New York on iPhone)" : f}</option>`).join("")}</optgroup>`).join("");
const storyEff = () => Array.isArray(S.settings.storyImgs) ? S.settings.storyImgs : (S.settings.storyImg ? [S.settings.storyImg] : []);
async function fillBannerR() { const s = S.settings, m = s.bannerR = s.bannerR || {}; const keep = {}; for (const u of s.banners || []) { if (m[u] > 0) { keep[u] = m[u]; continue } try { const im = new Image(); im.crossOrigin = "anonymous"; await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = imgSrc(u) }); if (im.naturalWidth) keep[u] = im.naturalWidth / im.naturalHeight } catch (e) { } } s.bannerR = keep }
function webeditPage() {
  const s = S.settings, sec = S.we || "banner", g = (p, d = "") => esc(getPath(s, p) ?? d);
  const inp = (path, label, ph = "", area) => `<label class="f"><span>${label}</span>${area ? `<textarea data-set="${path}" placeholder="${esc(ph)}">${g(path)}</textarea>` : `<input type="text" data-set="${path}" value="${g(path)}" placeholder="${esc(ph)}">`}</label>`;
  const tg = (path, title, sub) => `<div class="row"><span class="m"><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}</span><button class="switch ${getPath(s, path) ? "on" : ""}" data-act="tgset" data-v="${path}" aria-label="${title}"></button></div>`;
  let h = "";
  if (sec === "banner") h = `<div class="card"><b>Banner photos</b><p class="hint" style="margin:4px 0 0">Photos swap every 5 seconds, videos every 9. Wide photos look best. <b>Hold a photo or video, then drag it to a new place to change the order.</b></p><div class="photos big">${(s.banners || []).map((u, k) => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u) ? `<div class="ph bnr" style="background:#1f1b18"><video src="${esc(u)}#t=0.5" muted playsinline preload="metadata" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;pointer-events:none"></video><span style="position:absolute;left:6px;bottom:6px;background:#fff;color:#111;border-radius:99px;font-size:11px;font-weight:800;padding:2px 8px">VIDEO</span><button data-act="delbanner" data-v="${k}" aria-label="Remove video">×</button></div>` : `<div class="ph bnr" style="background-image:url('${esc(imgSrc(u))}')"><button data-act="delbanner" data-v="${k}" aria-label="Remove photo">×</button></div>`).join("")}<label class="add-ph" aria-label="Add banner photo or video">${ic("plus")}<input type="file" accept="image/*,video/mp4,video/webm,video/quicktime" multiple data-upb="1"></label></div>
  <label class="f" style="margin-top:12px"><span>Or paste a video link (direct .mp4 address)</span><input type="url" id="bannerVidUrl" placeholder="https://.../video.mp4"></label><button class="btn sm" data-act="addbannervid" style="margin-top:8px">Add video link</button>
  <p class="hint" style="margin:10px 0 0">Photos and videos shuffle and fade into each other. Videos play silently and loop. Keep each video short (10 to 20 seconds, landscape) and under 45 MB. Only use videos you own or that are free for business use (for example from Pexels or Pixabay).</p>
  <p class="hint">${(s.banners || []).length ? "" : "Using the photos built into the website. Add your own to replace them."}</p></div>
  <div class="card" style="margin-top:12px"><b>Banner words</b>${inp("hero.title", "Big headline (new line = new row)", "OWN YOUR\nWESTERN.", 1)}${inp("hero.lead", "Sentence under it", "Discover timeless Western style with CATTLEMAN™.", 1)}${inp("hero.btn", "Button", "Shop Now")}</div>
  <div class="card" style="margin-top:12px"><b>Top announcement bar</b>${inp("announce", "Words (empty = free-delivery message)", "Free Lusaka delivery over ZMW 2,500")}${tg("announceHide", "Hide the bar", "Removes it from every page")}</div>`;
  else if (sec === "cats") { const cs = catsEff(); h = `<p class="hint" style="margin:0 2px 4px">These are the tiles under the banner. Change the photo and the name, reorder, hide, or add new ones.</p>${cs.map((c, i) => `<div class="card catc ${c.hide ? "off" : ""}"><div class="ctop"><label class="cimg" style="${c.img ? `background-image:url('${esc(imgSrc(c.img))}')` : ""}" aria-label="Change photo">${c.img ? "" : ic("image")}<span class="cam">${ic("camera")}</span><input type="file" accept="image/*" data-upc="${i}"></label>
  <div class="cf"><label class="f" style="margin:0"><span>Name on the tile</span><input type="text" data-cat="${i}:n" value="${esc(c.n || "")}"></label><label class="f" style="margin:10px 0 0"><span>Short name (filter buttons)</span><input type="text" data-cat="${i}:s" value="${esc(c.s || "")}"></label></div></div>
  <div class="cact"><button class="sq" data-act="catup" data-v="${i}" ${i ? "" : "disabled"} aria-label="Move up">${ic("arrup")}</button><button class="sq" data-act="catdn" data-v="${i}" ${i < cs.length - 1 ? "" : "disabled"} aria-label="Move down">${ic("arrdn")}</button><button class="sq ${c.hide ? "pri" : ""}" data-act="cathide" data-v="${i}" aria-label="Show or hide">${ic(c.hide ? "eyeoff" : "eye")}</button><span class="spacer"></span>${CATS.some(x => x.id === c.id) ? "" : `<button class="sq bad" data-act="catdel" data-v="${i}" aria-label="Delete">${ic("trash")}</button>`}</div></div>`).join("")}
  <div class="card" style="margin-top:12px"><b>Add a new category</b><div class="two" style="grid-template-columns:1fr auto;margin-top:10px;align-items:center"><input type="text" id="newcat" placeholder="e.g. Spurs"><button class="btn sm" data-act="addcat">Add</button></div><p class="hint">After adding it, give it a photo, then choose it when you add products.</p></div>` }
  else if (sec === "reviews") { const n = (S.revs || []).length, w = (S.revs || []).filter(x => !x.approved).length; h = `<div class="card"><b>Customer reviews</b><p class="hint" style="margin:4px 0 12px">Customers can write reviews and add photos on every product page. New ones wait here for you to approve. You can also add real reviews yourself, for example ones sent to you on WhatsApp.</p><button class="btn wide" data-act="page" data-v="reviews">Open reviews${w ? " · " + w + " waiting" : ""}</button></div>`; }
  else if (sec === "photos") { const gal = galEff(); h = `<div class="card"><b>Our story photos</b><p class="hint" style="margin:4px 0 0">Fills the picture area above "Our story". Add several and they play one after another, starting at a different one on every visit. Hold a photo or video, then drag it to a new place to change the order. With none, the hat and boot drawing shows. Change the badge words in Words.</p><div class="photos big">${storyEff().map((u, k) => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u) ? `<div class="ph" style="background:#1f1b18"><video src="${esc(u)}#t=0.5" muted playsinline preload="metadata" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;pointer-events:none"></video><span style="position:absolute;left:6px;bottom:6px;background:#fff;color:#111;border-radius:99px;font-size:11px;font-weight:800;padding:2px 8px">VIDEO</span><button data-act="delstory" data-v="${k}" aria-label="Remove video">×</button></div>` : `<div class="ph" style="background-image:url('${esc(imgSrc(u))}')"><button data-act="delstory" data-v="${k}" aria-label="Remove photo">×</button></div>`).join("")}<label class="add-ph" aria-label="Add story photo or video">${ic("plus")}<input type="file" accept="image/*,video/mp4,video/webm,video/quicktime" multiple data-ups="1"></label></div>
  <label class="f" style="margin-top:12px"><span>Or paste a video link (direct .mp4 address)</span><input type="url" id="storyVidUrl" placeholder="https://.../video.mp4"></label><button class="btn sm" data-act="addstoryvid" style="margin-top:8px">Add video link</button>
  <p class="hint" style="margin:10px 0 0">Videos play silently, fade into the next photo or video, and loop. Keep each one short (10 to 20 seconds) and under 45 MB so the site stays fast. Only use videos you own or that are free for business use (for example from Pexels or Pixabay).</p></div>
  <div class="card" style="margin-top:12px"><b>Customer gallery ("Worn by you")</b><p class="hint" style="margin:4px 0 0">These are the picture tiles above the dark box (the hat, boot, shirt, belt and bandana drawings). Tap a tile to put your own photo in it, and change its caption. The first tile is the big one.</p></div>
  ${gal.map((g, i) => `<div class="card catc"><div class="ctop">${phTile(g.img, `data-upx="gal:${i}"`, "Change photo")}<div class="cf"><label class="f" style="margin:0"><span>Caption</span><input type="text" data-galcap="${i}" value="${esc(g.cap || "")}"></label>${g.img ? `<button class="btn line sm" style="margin-top:10px" data-act="galclr" data-v="${i}">Remove photo</button>` : ""}</div></div><div class="cact"><button class="sq" data-act="galup" data-v="${i}" ${i ? "" : "disabled"} aria-label="Move up">${ic("arrup")}</button><button class="sq" data-act="galdn" data-v="${i}" ${i < gal.length - 1 ? "" : "disabled"} aria-label="Move down">${ic("arrdn")}</button><span class="spacer"></span><button class="sq bad" data-act="galdel" data-v="${i}" aria-label="Delete tile">${ic("trash")}</button></div></div>`).join("")}
  <button class="btn line" style="margin-top:12px;width:100%" data-act="galadd">Add another photo tile</button>
  <p class="hint">Category photos are in <b>Categories</b>, and banner photos in <b>Banner</b>. Product photos come from Stock.</p>`; }
  else if (sec === "layout") { const L = s.layout || {}, ord = secEff(), hid = s.hideSec || {}, seg = (k, opts, d) => `<div class="smseg lay">${opts.map(([v, l]) => `<button class="${String(L[k] ?? d) === v ? "on" : ""}" data-act="lay" data-v="${k}=${v}">${l}</button>`).join("")}</div>`;
  h = `<div class="card"><b>Order of sections</b><p class="hint" style="margin:4px 0 10px">Move sections up or down, or hide them. The banner always stays on top.</p>${ord.map((id, i) => { const x = SECS.find(y => y[0] === id); return `<div class="row ${hid[id] ? "dim" : ""}"><span class="m"><b>${x[1]}</b><small>${x[2]}</small></span><button class="sq" data-act="secup" data-v="${id}" ${i ? "" : "disabled"} aria-label="Move up">${ic("arrup")}</button><button class="sq" data-act="secdn" data-v="${id}" ${i < ord.length - 1 ? "" : "disabled"} aria-label="Move down">${ic("arrdn")}</button><button class="sq ${hid[id] ? "pri" : ""}" data-act="sechide" data-v="${id}" aria-label="Show or hide">${ic(hid[id] ? "eyeoff" : "eye")}</button></div>`}).join("")}</div>
  <div class="card" style="margin-top:12px"><b>Space under the banner</b><p class="hint" style="margin:4px 0 8px">The gap between the banner and the store.</p>${seg("gapBanner", [["0", "None"], ["24", "Small"], ["48", "Medium"], ["68", "Normal"], ["104", "Large"], ["150", "Huge"]], "24")}</div>
  <div class="card" style="margin-top:12px"><b>Space between sections</b><p class="hint" style="margin:4px 0 8px">The gap above every section below the store.</p>${seg("gapSec", [["0", "None"], ["24", "Small"], ["48", "Medium"], ["68", "Normal"], ["104", "Large"], ["150", "Huge"]], "68")}</div>
  <div class="card" style="margin-top:12px"><b>Featured products shown</b><p class="hint" style="margin:4px 0 8px">How many pieces appear in the Featured mix on the home page. Customers tap a category to see everything.</p>${seg("featN", [["8", "8"], ["10", "10"], ["14", "14"], ["20", "20"], ["32", "All"]], "14")}</div>
  <div class="card" style="margin-top:12px"><b>Banner shade</b><p class="hint" style="margin:4px 0 8px">The dark fade behind the banner words. Less shade shows more of your photo.</p>${seg("dim", [["0", "None"], ["0.5", "Light"], ["1", "Normal"]], "1")}</div>
  <div class="card" style="margin-top:12px"><b>Banner height</b><p class="hint" style="margin:4px 0 8px">Drag to choose your own size. It stays exactly this height and never grows or shrinks.</p>
  <label class="lsl"><span>On phones<b>${+L.bannerH || 380}px</b></span><input type="range" min="340" max="640" step="10" value="${+L.bannerH || 380}" data-set="layout.bannerH" oninput="this.previousElementSibling.querySelector('b').textContent=this.value+'px'"></label>
  <label class="lsl" style="margin-top:10px"><span>On computers and tablets<b>${+L.bannerHD || 460}px</b></span><input type="range" min="380" max="760" step="10" value="${+L.bannerHD || 460}" data-set="layout.bannerHD" oninput="this.previousElementSibling.querySelector('b').textContent=this.value+'px'"></label></div>
  <div class="card" style="margin-top:12px"><b>Banner width</b><p class="hint" style="margin:4px 0 8px">How wide the banner is. Only the banner changes. Height is set above.</p>
  <label class="lsl"><span>Width<b>${+L.bannerW || 100}%</b></span><input type="range" min="70" max="100" step="1" value="${+L.bannerW || 100}" data-set="layout.bannerW" oninput="this.previousElementSibling.querySelector('b').textContent=this.value+'%'"></label></div>
  <div class="card" style="margin-top:12px"><b>Product pages</b><p class="hint" style="margin:4px 0 8px">Applies to every product page: the picture size, the writing size and the font. Nothing else on the site changes.</p>
  <label class="lsl"><span>Picture size<b>${+L.pdpImg || 100}%</b></span><input type="range" min="40" max="100" step="1" value="${+L.pdpImg || 100}" data-set="layout.pdpImg" oninput="this.previousElementSibling.querySelector('b').textContent=this.value+'%'"></label>
  <label class="lsl"><span>Writing size<b>${+L.pdpFs || 118}%</b></span><input type="range" min="80" max="160" step="2" value="${+L.pdpFs || 118}" data-set="layout.pdpFs" oninput="this.previousElementSibling.querySelector('b').textContent=this.value+'%'"></label>
  <label class="f"><span>Customer reviews shown on each product page</span><select data-set="layout.rvMax">${[["3","3 reviews"],["1","1 review"],["2","2 reviews"],["5","5 reviews"],["8","8 reviews"],["10","10 reviews"],["0","All reviews"]].map(o=>`<option value="${o[0]}" ${String(L.rvMax==null||L.rvMax===""?3:L.rvMax)===o[0]?"selected":""}>${o[1]}</option>`).join("")}</select><small class="hint">The rest stay hidden behind a Show all button.</small></label>
  <label class="f"><span>Product page font</span><select data-set="layout.pdpFont"><option value="">Same as main font</option>${fontOpts(L.pdpFont || "")}</select></label></div>
  <div class="card" style="margin-top:12px"><b>Line between sections</b><p class="hint" style="margin:4px 0 8px">A decorative divider, for example between Featured and the categories. Pick a style or switch it off.</p>${seg("divider", [["none", "Off"], ["line", "Line"], ["stitch", "Stitch"], ["dots", "Dots"], ["star", "Star"]], "stitch")}
  <p class="hint" style="margin:12px 0 8px">Where to show it</p>${seg("divScope", [["shop", "Featured and categories only"], ["all", "Between all sections"]], "shop")}</div>
  <div class="card" style="margin-top:12px"><b>Products per row (phones)</b><p class="hint" style="margin:4px 0 0">One big product or two side by side.</p>${seg("cols", [["1", "1"], ["2", "2"]], "2")}</div>
  <div class="card" style="margin-top:12px"><b>Category tiles per row (phones)</b>${seg("tcols", [["1", "1"], ["2", "2"], ["3", "3"]], "2")}</div>
  <div class="card" style="margin-top:12px"><b>Product name pills (Featured)</b><p class="hint" style="margin:4px 0 8px">The rounded pill under each product photo in the store.</p>${seg("pillStyle", [["glass", "Glass"], ["plain", "Plain ring"]], "glass")}
  <label class="lsl"><span>Glass strength (fill)<b>${L.pillOp != null && L.pillOp !== "" ? +L.pillOp : 34}%</b></span><input type="range" min="0" max="90" step="2" value="${L.pillOp != null && L.pillOp !== "" ? +L.pillOp : 34}" data-set="layout.pillOp" oninput="this.previousElementSibling.querySelector('b').textContent=this.value+'%'"></label>
  <label class="lsl"><span>Frost (blur)<b>${L.pillBlur != null && L.pillBlur !== "" ? +L.pillBlur : 20}px</b></span><input type="range" min="0" max="40" step="2" value="${L.pillBlur != null && L.pillBlur !== "" ? +L.pillBlur : 20}" data-set="layout.pillBlur" oninput="this.previousElementSibling.querySelector('b').textContent=this.value+'px'"></label>
  <label class="lsl"><span>Outline thickness<b>${L.pillLine != null && L.pillLine !== "" ? +L.pillLine : 1}px</b></span><input type="range" min="0" max="4" step="0.5" value="${L.pillLine != null && L.pillLine !== "" ? +L.pillLine : 1}" data-set="layout.pillLine" oninput="this.previousElementSibling.querySelector('b').textContent=this.value+'px'"></label>
  <label class="lsl"><span>Pill height<b>${+L.pillH || 46}px</b></span><input type="range" min="34" max="64" step="2" value="${+L.pillH || 46}" data-set="layout.pillH" oninput="this.previousElementSibling.querySelector('b').textContent=this.value+'px'"></label>
  <p class="hint" style="margin:14px 0 8px">Outline and word colour</p>${seg("pillClr", [["black", "Black"], ["brown", "Brown"], ["white", "White"]], "black")}
  <p class="hint" style="margin:12px 0 8px">Glass shadow</p>${seg("pillShadow", [["off", "None"], ["soft", "Soft"], ["strong", "Strong"]], "soft")}</div>
  <div class="card" style="margin-top:12px"><b>Space under the menu (inner pages)</b><p class="hint" style="margin:4px 0 8px">The gap between the top menu and the page title on category, All products, Best sellers and product pages.</p><label class="lsl"><span>Gap<b>${L.pageGap != null && L.pageGap !== "" ? +L.pageGap : 4}px</b></span><input type="range" min="0" max="80" step="2" value="${L.pageGap != null && L.pageGap !== "" ? +L.pageGap : 4}" data-set="layout.pageGap" oninput="this.previousElementSibling.querySelector('b').textContent=this.value+'px'"></label></div>
  <div class="card" style="margin-top:12px"><b>Corners</b>${seg("radius", [["square", "Square"], ["soft", "Soft"], ["round", "Round"]], "soft")}</div>
  <button class="btn line" style="margin-top:12px;width:100%" data-act="layreset">Reset layout</button>`; }
  else if (sec === "text") h = WTEXT.map(([t, fs]) => `<div class="card" style="margin-top:12px"><b>${t}</b>${fs.map(([k, l, d, a]) => inp("texts." + k, l, d, a)).join("")}</div>`).join("") + `<p class="hint">Leave a box empty to keep the original words.</p>`;
  else if (sec === "look") { const th = s.theme || {}; h = `<div class="card"><b>Colour themes</b><div class="chips" style="margin-top:12px">${Object.keys(PRESETS).map(n => `<button class="chip" data-act="preset" data-v="${n}">${n}</button>`).join("")}</div></div>
  <div class="card" style="margin-top:12px"><b>Colours</b>${COLS.map(([k, l, d]) => { const v = th[k] || d; return `<div class="colr"><span>${l}<em>${String(v).toUpperCase()}</em></span><button type="button" class="swc" data-cset="${k}" style="--c:${v}" aria-label="Change ${esc(l)}"><i></i></button></div>` }).join("")}<button class="btn line sm" style="margin-top:12px" data-act="preset" data-v="Saddle">Back to original colours</button></div>
  <div class="card" style="margin-top:12px"><b>Font</b><p class="hint" style="margin:4px 0 0">"Apple System" shows the real iPhone font on iPhones and a close match on other phones.</p>
  <label class="f"><span>Main font (all text)</span><select data-set="font.name">${fontOpts(getPath(s, "font.name") || "Nunito")}</select></label>
  <label class="f"><span>Headings font (optional)</span><select data-set="font.head"><option value="">Same as main font</option>${fontOpts(getPath(s, "font.head") || "")}</select></label>
  <label class="f"><span>Text size</span><select data-set="font.scale">${[["0.9", "Smaller"], ["1", "Normal"], ["1.1", "Bigger"], ["1.2", "Largest"]].map(([v, l]) => `<option value="${v}" ${String(getPath(s, "font.scale") || "1") === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
  <link rel="stylesheet" href="${FONT_CSS}">
  <div class="fsamples">${[getPath(s, "font.head") || getPath(s, "font.name") || "Nunito"].map(f => `<div class="fsamp" style="font-family:${fontStack(f)}"><b style="font-size:28px;line-height:1.15;display:block">OWN YOUR WESTERN.</b><span style="font-size:16px">Hats, boots, shirts and leather goods, priced in Zambian Kwacha. 0123456789</span></div>`).join("")}</div>
  <p class="hint">Tap Save, then open the website to see the new font. Preview above shows your headings font.</p></div>`; }
  else h = `<div class="card"><b>Logo</b><p class="hint" style="margin:4px 0 0">The logo in the website header. Upload your logo on any background: the background and any circle around it are removed automatically, and only the logo is kept.</p><div class="photos">${s.logo ? `<div class="ph" style="background-image:url('${esc(imgSrc(s.logo))}');background-size:contain;background-repeat:no-repeat;background-position:center;background-color:#fff"><button data-act="dellogo" aria-label="Remove">×</button></div>` : ""}<label class="add-ph" aria-label="Upload logo">${ic("plus")}<input type="file" accept="image/*" data-upl="1"></label></div>${inp("brand", "Brand name in the header", "CATTLEMAN")}</div>
  <div class="card" style="margin-top:12px"><b>Menu names</b><p class="hint" style="margin:4px 0 0">Rename the links in the website menu (top bar and the side menu), or hide one.</p>${[["home", "Home"], ["newArr", "New Arrivals"], ["best", "Best Sellers"], ["men", "Men"], ["women", "Women"], ["kids", "Kids"], ["pre", "Pre-order"]].map(([k, d]) => inp("nav." + k, d + " link", d) + (k === "home" ? "" : tg("nav." + k + "Hide", "Hide " + d, ""))).join("")}</div>
  <div class="card" style="margin-top:12px"><b>Contact</b>${inp("loc", "Business location (shown in the app)", "Lusaka, Zambia")}</div>`;
  return pageBar("Website editor") + `<div class="wenav"><div class="chips">${WE.map(([k, l, i]) => `<button class="chip ${sec === k ? "on" : ""}" data-act="we" data-v="${k}">${ic(i)}${l}</button>`).join("")}</div></div><main style="padding-top:8px">${h}</main>
  <div class="foot"><div class="btns"><a class="b-line" href="../index.html" target="_blank" rel="noopener">View site</a><button class="b-main" data-act="saveset">Save &amp; publish</button></div></div>`;
}

/* ---------------- pages ---------------- */
const reserved = id => S.orders.filter(o => o.status !== "cancelled").reduce((s, o) => s + o.items.filter(i => i.id === id).reduce((q, i) => q + i.qty, 0), 0);
function preorderPage() {
  const list = S.products.filter(p => p.preorder), pre = S.orders.filter(o => o.items.some(i => i.pre || list.some(p => p.id === i.id)));
  return pageBar("Pre-order", `<button class="pbtn" data-act="newpre">${ic("plus")}Add</button>`) + `<main style="padding-top:16px"><div class="mini"><div class="card"><small>Pre-order items</small><b>${list.length}</b></div><div class="card"><small>Reserved by customers</small><b>${sum(list, p => reserved(p.id))}</b></div></div>
  <p class="hint">Items here show on your website under <b>Pre-order</b> with a "Pre-order" tag, so customers can reserve them before they arrive.</p>
  <div class="sech" style="margin-top:14px"><h2 style="font-size:19px">Pre-order items</h2></div><div class="card flush">${list.map(p => `<div class="preit"><button class="row" data-act="editp" data-id="${esc(p.id)}"><span class="th" style="${thumb(p)}"></span><span class="m"><b>${esc(p.n)}</b><small>${n2(p.price)} · ${p.eta ? "Arriving " + esc(p.eta) : "No arrival date"} · ${reserved(p.id)} reserved</small></span>${!p.active ? '<span class="pill hid">Hidden</span>' : ""}</button><button class="arrbtn" data-act="arrived" data-id="${esc(p.id)}">${ic("check")}Mark as arrived</button></div>`).join("") || emptyBox("store", "No pre-order items", "<p>Tap Add to create one.</p>")}</div>
  <div class="sech"><h2 style="font-size:19px">Customer pre-orders</h2></div><div class="card flush">${pre.map(orderRow).join("") || emptyBox("sales", "No customer pre-orders yet")}</div></main>`;
}
function custSheet(k) {
  const c = customers().find(x => x.k === k); if (!c) return "";
  const wa = c.phone.replace(/\D/g, "");
  return `<div class="bar plain"><button class="sq" data-act="close" aria-label="Close">${ic("back")}</button><h1>${esc(c.name)}</h1>${c.id ? `<button class="sq" data-act="editrec" data-k="customer" data-id="${esc(c.id)}">${ic("edit")}</button>` : ""}</div><div class="in">
  <div class="card" style="margin-top:14px"><div class="kv"><span>Total spent</span><b>${n2(c.spent)}</b></div><div class="kv"><span>Orders</span><b>${c.ids.length}</b></div><div class="kv"><span>Owes you</span><b class="${c.owed ? "down" : ""}">${n2(c.owed)}</b></div>${c.phone ? `<div class="two" style="margin-top:12px"><a class="btn line sm" href="tel:${esc(c.phone)}">Call</a>${wa ? `<a class="btn ok sm" target="_blank" rel="noopener" href="https://wa.me/${wa}">WhatsApp</a>` : ""}</div>` : ""}</div>
  <div class="sec"><h2>Orders</h2><div class="card flush">${c.ids.map(id => S.orders.find(o => o.id === id)).map(orderRow).join("") || '<div class="empty">No orders yet.</div>'}</div></div></div>`;
}
function quoteSheet(d) {
  const prods = S.products.filter(p => p.active && !p.preorder), total = sum(d.lines, l => l.qty * l.price);
  return `<div class="bar plain"><button class="sq" data-act="close" aria-label="Close">${ic("back")}</button><h1>${d.id ? "Quotation" : "New quotation"}</h1></div><div class="in">
  <label class="fl"><span>Customer name</span><input type="text" data-qf="customer" value="${esc(d.customer)}"></label><label class="fl"><span>Phone</span><input type="tel" data-qf="phone" value="${esc(d.phone)}"></label>
  ${d.lines.map((l, i) => { const p = prodOf(l.id) || prods[0]; return `<div class="cc"><label class="fl sel" style="margin-top:8px"><span>Product</span><select data-ql="${i}:id">${prods.map(x => `<option value="${esc(x.id)}" ${x.id === p.id ? "selected" : ""}>${esc(x.n)}</option>`).join("")}</select></label>
  <div class="two"><label class="fl sel"><span>Colour</span><select data-ql="${i}:ci">${p.col.map((c, k) => `<option value="${k}" ${+l.ci === k ? "selected" : ""}>${esc(c.n)}</option>`).join("")}</select></label><label class="fl sel"><span>Size</span><select data-ql="${i}:size">${colSizes(p, l.ci).map(s => `<option ${l.size === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label></div>
  <div class="two"><label class="fl"><span>Qty</span><input type="number" min="1" inputmode="numeric" data-ql="${i}:qty" value="${l.qty}"></label><label class="fl"><span>Price each</span><input type="number" inputmode="decimal" data-ql="${i}:price" value="${l.price}"></label></div>
  ${d.lines.length > 1 ? `<button class="btn bad sm" style="margin-top:12px" data-act="qdel" data-v="${i}">Remove</button>` : ""}</div>` }).join("")}
  <button class="btn line wide" style="margin-top:12px" data-act="qadd">${ic("plus")} Add another item</button>
  <label class="fl sel"><span>Status</span><select data-qf="status">${[["sent", "Sent"], ["accepted", "Accepted"], ["rejected", "Rejected"], ["converted", "Sold"]].map(([k, l]) => `<option value="${k}" ${qst(d) === k ? "selected" : ""}>${l}</option>`).join("")}</select></label><label class="fl"><span>Valid until</span><input type="date" data-qf="valid" value="${esc(d.valid || "")}"></label><label class="fl"><span>Note</span><input type="text" data-qf="note" value="${esc(d.note || "")}"></label>
  <div class="sumbox"><span class="l">Total</span><b class="t">${n2(total)}</b></div>
  ${d.id ? `<div class="two" style="margin-top:16px"><a class="btn line" target="_blank" rel="noopener" href="${waLink(d.phone, quoteText(d))}">${ic("share")} Share</a><button class="btn ok" data-act="qconvert">Make a sale</button></div><button class="btn bad wide" style="margin-top:12px" data-act="qdelete">Delete quotation</button>` : ""}
  </div><div class="foot"><div class="btns"><button class="b-line" data-act="close">Cancel</button><button class="b-main" data-act="qsave">Save quotation</button></div></div>`;
}
function quoteText(d) {
  return `*${BIZ()}™ quotation*\nFor: ${d.customer || "Customer"}\n\n` + d.lines.map(l => { const p = prodOf(l.id); return `${l.qty} × ${p?.n || l.id}${l.size && l.size !== "One size" ? " (" + l.size + ")" : ""} — ZMW ${n2(l.qty * l.price)}` }).join("\n") + `\n\nTotal: ZMW ${n2(sum(d.lines, l => l.qty * l.price))}${d.valid ? "\nValid until " + new Date(d.valid + "T12:00").toLocaleDateString("en-GB") : ""}${d.note ? "\n" + d.note : ""}`;
}
function reportsPage() {
  const R = S.range, st = stats(R), d = R === "all" ? 90 : Math.min(90, Math.ceil((st.b - st.a) / 864e5));
  const days = [], map = {}; for (let i = d - 1; i >= 0; i--) { const k = day(st.b - (i + 1) * 864e5 + 1); days.push(k); map[k] = 0 } st.os.forEach(o => { const k = day(o.created_at); if (k in map) map[k] += +o.total });
  const labs = days.map(k => { const x = new Date(k + "T12:00"); return x.getDate() + " " + x.toLocaleString("en-GB", { month: "short" }) });
  const byCat = {}; st.os.forEach(o => o.items.forEach(i => byCat[i.cat] = (byCat[i.cat] || 0) + i.qty * i.price)); const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]), cm = cats[0]?.[1] || 1;
  const byP = {}; st.os.forEach(o => o.items.forEach(i => { (byP[i.id] ||= { n: i.name, q: 0, r: 0 }); byP[i.id].q += i.qty; byP[i.id].r += i.qty * i.price })); const top = Object.values(byP).sort((a, b) => b.q - a.q).slice(0, 5);
  const byM = {}; st.os.forEach(o => { const m = o.pay?.method || "Other"; byM[m] = (byM[m] || 0) + paidOf(o) });
  const owed = sum(S.orders.filter(o => COUNTED.includes(o.status)), o => Math.max(0, +o.total - paidOf(o))), net = st.gp - st.exp;
  return pageBar("Summary", `<button class="sq" data-act="csv" aria-label="Download">${ic("dl")}</button>`) + `<main style="padding-top:16px"><div class="card smrc" style="margin-bottom:16px">${smReportCard()}</div><div class="seg">${Object.entries(PERIODS).filter(([k]) => k !== "d30").map(([k, l]) => `<button data-act="rrange" data-v="${k}" class="${R === k ? "on" : ""}">${l.replace("Last ", "").replace("This month", "Month")}</button>`).join("")}</div>
  <div class="hero" style="margin-top:16px"><div class="lbl">Net profit ${eye()}</div><div class="big">${mk(net)}</div><div class="stats"><div>${ic("sales")}<b>${mk(st.sales)}</b><small>Sales</small></div><div>${ic("up")}<b>${mk(st.gp)}</b><small>Gross profit</small></div><div>${ic("down")}<b>${mk(st.exp)}</b><small>Expenses</small></div></div></div>
  <div class="card" style="margin-top:16px"><b>Sales over time</b>${st.sales ? lineChart(days.map(k => map[k]), labs) : '<div class="empty">No sales in this period.</div>'}</div>
  <div class="card" style="margin-top:12px"><b>By category</b>${cats.map(([c, v]) => `<div class="hbar"><span>${esc(catName(c))}</span><span class="t"><i style="width:${v / cm * 100}%"></i></span><b>${n2(v)}</b></div>`).join("") || '<p class="hint">Nothing yet.</p>'}</div>
  <div class="card" style="margin-top:12px"><b>Best sellers</b>${top.map((x, i) => `<div class="kv"><span style="color:var(--ink)">${i + 1}. ${esc(x.n)}</span><span><b>${x.q}</b> sold · ${n2(x.r)}</span></div>`).join("") || '<p class="hint">Nothing yet.</p>'}</div>
  <div class="card" style="margin-top:12px"><b>Money received by method</b>${Object.entries(byM).map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b>${n2(v)}</b></div>`).join("") || '<p class="hint">Nothing yet.</p>'}<div class="kv t"><span>Customers still owe you</span><b class="${owed ? "down" : ""}">${n2(owed)}</b></div></div></main>`;
}
function notifsPage() {
  const p = pending(), l = lowList(), b = billsDue(), pre = p.filter(o => o.items.some(i => i.pre));
  const sec = (t, h) => h ? `<div class="sech" style="margin:20px 0 10px"><h2 style="font-size:18px">${t}</h2></div><div class="card flush">${h}</div>` : "";
  return pageBar("Notifications") + `<main style="padding-top:12px">${sec("Pre-order requests", pre.map(orderRow).join(""))}${sec("Website orders waiting", p.filter(o => !pre.includes(o)).map(orderRow).join(""))}${sec("Running low", l.map(x => `<button class="row" data-act="prod" data-id="${esc(x.id)}"><span class="th" style="${thumb(x)}"></span><span class="m"><b>${esc(x.n)}</b><small>${n2(stockTotal(x))} left</small></span>${stockPill(x)}</button>`).join(""))}${sec("Bills due soon", b.map(x => `<button class="row" data-act="editrec" data-k="bill" data-id="${esc(x.id)}"><span class="m"><b>${esc(x.payee)}</b><small>Due ${x.due}</small></span><b>${n2(x.amount)}</b></button>`).join(""))}
  ${p.length || l.length || b.length ? "" : emptyBox("bell", "All caught up", "<p>Nothing needs your attention.</p>")}</main>`;
}
const installPage = () => pageBar("Install app") + '<main style="padding-top:16px"><div class="card"><b>Install on your phone</b><p style="color:var(--mute);margin-top:6px">Android Chrome: menu ⋮ then <i>Add to Home screen</i> or <i>Install app</i>.<br><br>iPhone Safari: Share then <i>Add to Home Screen</i>.</p></div></main>';
const BKKEYS = ["cm_look", "cm_fx", "cm_vlang", "cm_hide", "cm_smnotes", "cm_gmodel"];
const bkMake = () => { const prefs = {}; BKKEYS.forEach(k => { try { const v = localStorage.getItem(k); if (v !== null) prefs[k] = v } catch (e) { } }); return { app: "CATTLEMAN", kind: "settings-backup", v: 1, at: new Date().toISOString(), site: S.settings || {}, prefs } };
const bkLast = () => { try { return localStorage.getItem("cm_bkat") || "" } catch (e) { return "" } };
const backupPage = () => { const last = bkLast(), n = Object.keys(S.settings || {}).length;
  return pageBar("Backup & restore") + `<main style="padding-top:16px">
  <div class="card"><b style="font-size:19px">Back up your settings</b><p style="color:var(--mute);margin:6px 0 14px">Saves your website settings, colours, banners, words, delivery fees, social links and app preferences into one file. Your phone then asks where to keep it: choose <b>Save to device</b>, <b>Files</b> or <b>Drive</b>.</p>
  <button class="btn" data-act="bkdl" style="width:100%">${ic("dl")} Back up now</button>
  <p style="color:var(--mute);margin-top:10px;font-size:13.5px">${last ? "Last backup: " + esc(new Date(last).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })) : "No backup made on this phone yet."}</p></div>
  <div class="card" style="margin-top:12px"><b style="font-size:19px">Make photos load faster</b><p style="color:var(--mute);margin:6px 0 14px">Shrinks the big photos already online so the website and banner show instantly. Same look, far smaller files. Keep this screen open until it says done. Safe to run again.</p>
  <button class="btn" data-act="optph" style="width:100%">${ic("image")} Make photos faster</button><p id="optmsg" style="color:var(--mute);margin-top:10px;font-size:13.5px"></p></div>
  <div class="card" style="margin-top:12px"><b style="font-size:19px">Restore from a backup</b><p style="color:var(--mute);margin:6px 0 14px">Tap the button and your phone's Files opens. Find your CATTLEMAN backup file and pick it. Your current settings are replaced by the ones in the file.</p>
  <label class="btn" style="width:100%;cursor:pointer"><span style="display:inline-flex;transform:rotate(180deg)">${ic("dl")}</span> Restore backup<input type="file" accept=".json,application/json,*/*" data-bkrestore hidden></label></div>
  <div class="card" style="margin-top:12px"><b>What is included</b><p style="color:var(--mute);margin-top:6px">${n} website setting${n === 1 ? "" : "s"}, appearance, currency choices and AI notes.<br>Not included: products, orders and photos (they stay safe online), your login, and your Gemini key, for your safety.</p></div></main>` };
const settingsPage = () => pageBar("Website settings") + `<main style="padding-top:16px">${settings()}</main>`;
function profilePage() {
  const s = S.settings;
  return pgHead("My Profile", "Your details and settings") + `<main><div class="bizcard">${topo()}<div class="bc-in"><label class="bav" aria-label="Change profile picture"><span class="logo">${AV()}</span><span class="cam">${ic("camera")}</span><input type="file" accept="image/*" data-upav="1"></label><div class="bc-t"><b>${esc(OWNER())}</b><small>${ic("mail")}${REMOTE ? esc(api.email() || "") : "Demo mode"}</small><span class="own">Owner</span></div></div></div>
  <div class="card" style="margin-top:18px"><b>Your details</b>
  <label class="f"><span>Your name</span><input type="text" data-set="owner" value="${esc(s.owner || "")}" placeholder="Vernon Nsofwa"></label>
  <label class="f"><span>Business name</span><input type="text" data-set="biz" value="${esc(s.biz || "")}" placeholder="CATTLEMAN"></label>
  <label class="f"><span>Location</span><input type="text" data-set="loc" value="${esc(s.loc || "")}" placeholder="Lusaka, Zambia"></label>
  <button class="b-main bfull" data-act="saveset" style="margin-top:20px">Save profile</button></div>
  <div class="mg"><h3>Settings</h3><div class="card flush">${[["web", "Website Editor", "Banner, categories, words, colours, font, menu", "webedit", "t-p"], ["sliders", "Store settings", "Delivery fees, WhatsApp, social links", "settings", "t-o"], ["bell", "Notifications", notifCount() + " things need attention", "notifs", "t-r"], ["phone", "Install on your phone", "Add to home screen", "install", "t-s"]].map(([i, l, sub, p, t]) => `<button class="mrow" data-act="page" data-v="${p}"><span class="mi ${t}">${ic(i)}</span><span class="m"><b>${l}</b><small>${sub}</small></span>${ic("chev")}</button>`).join("")}</div></div>
  <a class="btn line wide" style="margin-top:16px" href="../index.html" target="_blank" rel="noopener">${ic("web")} View website</a>
  ${REMOTE ? '<button class="btn bad wide" style="margin-top:12px" data-act="logout">Log out</button>' : '<button class="btn bad wide" style="margin-top:12px" data-act="resetdemo">Reset demo data</button>'}${builtBy()}</main>`;
}

async function revLoad() { try { S.revErr = 0; S.revs = await api.reviews() } catch (e) { S.revs = S.revs || []; S.revErr = (e && e.message) || "error" } render() }
const revStars = n => '<span class="rvstars">' + [1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? "on" : ""}"></i>`).join("") + "</span>";
const revProd = pid => (S.products.find(p => p.id === pid) || {}).n || pid;
function reviewsPage() {
  if (S.revErr) return pgHead("Reviews", "") + `<main><div class="card"><b>One more setup step</b><p style="color:var(--mute);margin-top:6px">Reviews need a small database update. In Supabase, open <b>SQL Editor</b> and run the reviews setup SQL, then press Refresh.</p><p style="color:var(--mute);margin-top:8px;font-size:12px">Details: ${String(S.revErr).replace(/</g,"&lt;")}</p><button class="btn sm" style="margin-top:12px" data-act="revreload">Refresh</button></div></main>`;
  if (!S.revs) { if (!S.revLoading) { S.revLoading = 1; revLoad().finally(() => S.revLoading = 0) } return pgHead("Reviews", "Loading…") + "<main></main>" }
  const L = S.revs, w = L.filter(x => !x.approved).length;
  return pgHead("Customer reviews", L.length + " review" + (L.length === 1 ? "" : "s") + (w ? " · " + w + " waiting" : ""), addBtn("star", "Add", "revnew")) + `<main>
  <p class="hint" style="margin:0 4px 14px">New reviews from the website wait for your approval. Add real reviews you receive from customers, for example on WhatsApp, with the <b>Add</b> button.</p>
  ${L.length ? L.map(r => `<div class="card rvc"><div class="rvc1">${revStars(r.rating)}<span class="rvchip ${r.approved ? "ok" : "wait"}">${r.approved ? "Showing" : "Waiting"}</span></div><b>${esc(r.name)}</b><small>${esc(revProd(r.pid))} · ${new Date(r.created_at || Date.now()).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}${r.source === "owner" ? " · added by you" : ""}</small>${r.body ? `<p>${esc(r.body)}</p>` : ""}${(r.photos || []).length ? `<div class="rvph">${r.photos.map(u => `<i style="background-image:url('${esc(u)}')"></i>`).join("")}</div>` : ""}
  <div class="rvbtns"><button class="btn sm ${r.approved ? "b-line" : ""}" data-act="revtog" data-id="${r.id}">${r.approved ? "Hide" : "Approve"}</button><button class="btn sm b-line" data-act="revedit" data-id="${r.id}">Edit</button><button class="btn sm bad" data-act="revdel" data-id="${r.id}">Delete</button></div></div>`).join("") : '<div class="card"><p style="color:var(--mute)">No reviews yet. When customers send reviews from product pages, they will appear here.</p></div>'}
  </main>`;
}
async function subLoad() { try { S.subErr = 0; const [l, n, i] = await Promise.all([api.subs(), api.nlGet(), api.nlInfo().catch(() => null)]); S.subs = l; S.nl = n || { auto: true }; S.nlInfo = i } catch (e) { S.subs = S.subs || []; S.subErr = (e && e.message) || "error" } render() }
function subsPage() {
  if (S.subErr) return pgHead("Newsletter", "") + `<main><div class="card"><b>Could not load</b><p style="color:var(--mute);margin-top:6px">${esc(S.subErr)}</p><button class="btn sm" style="margin-top:12px" data-act="subreload">Try again</button></div></main>`;
  if (!S.subs) { if (!S.subLoading) { S.subLoading = 1; subLoad().finally(() => S.subLoading = 0) } return pgHead("Newsletter", "Loading…") + "<main></main>" }
  const L = S.subs, on = L.filter(x => !x.unsubscribed_at).length, q = (S.subq || "").toLowerCase().trim(), shown = q ? L.filter(x => x.email.toLowerCase().includes(q)) : L, auto = S.nl?.auto !== false, I = S.nlInfo;
  const dt = d => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const st = I ? (I.configured === false ? `<p class="hint" style="margin:10px 0 0;color:#b3261e"><b>Email sending is not connected yet.</b> Subscribers are saved, but no email goes out until the sending account is added in Supabase (Edge Functions, Secrets).</p>` : I.configured ? `<p class="hint" style="margin:10px 0 0">Email sending is connected. Sent so far: <b>${I.sent}</b> · waiting: <b>${I.waiting}</b>.</p>` : "") : "";
  return pgHead("Newsletter", on + " active · " + L.length + " total") + `<main>
  <div class="card"><b>Automatic emails</b><p class="hint" style="margin:4px 0 12px">When you add new products, every active subscriber gets a nicely written email with the new pieces, prices and links. It goes out about 20 minutes after your last new product, so several products travel in one email.</p>
  <button class="btn wide ${auto ? "" : "b-line"}" data-act="nlauto">${auto ? "Automatic sending is ON (tap to turn off)" : "Automatic sending is OFF (tap to turn on)"}</button>${st}
  ${I && I.campaigns.length ? `<p class="hint" style="margin:12px 0 0">Last email: ${dt(I.campaigns[0].created_at)} · ${(I.campaigns[0].items || []).map(x => esc(x.name)).join(", ")}</p>` : ""}</div>
  <div class="card" style="margin-top:12px"><b>Subscribers</b><label class="f" style="margin-top:10px"><span>Search</span><input id="subq_in" data-subq value="${esc(S.subq || "")}" placeholder="Find an email" autocomplete="off"></label>
  ${shown.length ? shown.map(x => `<div class="subr" style="display:flex;align-items:center;gap:10px;padding:12px 0;border-top:1px solid var(--line,#e5e0d8)"><div style="flex:1;min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;font-size:15px;${x.unsubscribed_at ? "opacity:.5;text-decoration:line-through" : ""}">${esc(x.email)}</b><small style="color:var(--mute)">${x.unsubscribed_at ? "Off since " + dt(x.unsubscribed_at) : "Joined " + dt(x.created_at)}</small></div><button class="btn sm ${x.unsubscribed_at ? "" : "b-line"}" data-act="subtog" data-id="${x.id}">${x.unsubscribed_at ? "Switch on" : "Switch off"}</button><button class="btn sm bad" data-act="subdel" data-id="${x.id}" aria-label="Delete">×</button></div>`).join("") : `<p style="color:var(--mute);margin-top:12px">${L.length ? "No match." : "No subscribers yet. When someone joins from the website footer, their email appears here."}</p>`}</div></main>`;
}
function revEditPage() {
  const r = S.rv; if (!r) return pageBar("Review") + "<main></main>";
  return pageBar(r.id ? "Edit review" : "Add review") + `<main class="in">
  <label class="f"><span>Product</span><select data-rv="pid">${S.products.map(p => `<option value="${esc(p.id)}" ${p.id === r.pid ? "selected" : ""}>${esc(p.n)}</option>`).join("")}</select></label>
  <label class="f"><span>Reviewer's name</span><input data-rv="name" value="${esc(r.name || "")}" placeholder="Name"></label>
  <div class="f"><span style="display:block;font-size:13px;font-weight:700;color:var(--mute);margin-bottom:8px">Stars</span><div class="rvpickA">${[1, 2, 3, 4, 5].map(i => `<button class="${i <= r.rating ? "on" : ""}" data-act="revstar" data-v="${i}" aria-label="${i} stars"></button>`).join("")}</div></div>
  <label class="f"><span>Review</span><textarea data-rv="body" rows="5" placeholder="What the customer said">${esc(r.body || "")}</textarea></label>
  <div class="f"><span style="display:block;font-size:13px;font-weight:700;color:var(--mute);margin-bottom:8px">Photos</span><div class="photos">${(r.photos || []).map((u, i) => `<div class="ph" style="background-image:url('${esc(u)}')"><button data-act="revph" data-v="${i}" aria-label="Remove">×</button></div>`).join("")}</div><label class="attach">${ic("camera")}Add photo<input type="file" accept="image/*" data-uprv hidden></label></div>
  <button class="btn wide ${r.approved ? "" : "b-line"}" style="margin-top:16px" data-act="revapp">${r.approved ? "Showing on the website (tap to hide)" : "Hidden (tap to show on the website)"}</button>
  ${r.id ? `<button class="btn bad wide" style="margin-top:12px" data-act="revdel" data-id="${r.id}">Delete review</button>` : ""}
  </main><div class="foot"><div class="btns"><button class="b-main" data-act="revsave">Save review</button></div></div>`;
}
const SCREENS = { buys: buysPage, buy: buyPage, reviews: reviewsPage, subs: subsPage, revedit: revEditPage, webstats: webstatsPage, wsmet: wsMetPage, smhist: smHistPage, gsearch: gsPage, fx: fxPage, look: lookPage, smart: smartPage, profile: profilePage, pickq: pickqScreen, webedit: webeditPage, pos: posScreen, pay: payScreen, product: productScreen, preorder: preorderPage, customers: customersPage, suppliers: suppliersPage, bills: billsPage, quotes: quotesPage, close: closePage, reports: reportsPage, notifs: notifsPage, install: installPage, backup: backupPage, settings: settingsPage };
/* ---------------- events ---------------- */
/* pages switch in one step: a see-through blend between two pages looked like a flash on the phone */
const soft = fn => fn();
const push = s => { (S.scrAt ||= {})[S.stack.length] = scrollY; S.stack.push(s); S.sheet = null; S.modal = null; soft(() => { render(); scrollTo(0, 0) }) };
document.addEventListener("contextmenu", e => {
  const r = e.target.closest && e.target.closest(".prow[data-id]"); if (!r || S.tab !== "products") return;
  e.preventDefault(); const k = String(r.dataset.id); S.sel ||= []; if (!S.sel.includes(k)) S.sel.push(k); render();
});
const reset = () => { S.scrAt = {}; S.stack = []; S.sheet = null; S.modal = null; S.sel = null };
function firstVariant(p) { for (let ci = 0; ci < p.col.length; ci++) for (const s of colSizes(p, ci)) if (varStock(p, ci, s) > 0) return [ci, s]; return [0, colSizes(p, 0)[0]] }
function refocus(id) { const n = $("#" + id); if (n && document.activeElement !== n) { n.focus({ preventScroll: true }); const v = n.value; try { n.setSelectionRange(v.length, v.length) } catch (e) { n.value = ""; n.value = v } } }
const keepSheet = () => { const y = $("#sheet")?.scrollTop; render(); if ($("#sheet")) $("#sheet").scrollTop = y };
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) return; const a = b.dataset.act, v = b.dataset.v, sh = S.sheet, id = b.dataset.id;
  if (a === "scrim" && e.target !== b) return;
  try {
    switch (a) {
      case "scrim": case "mclose": S.modal = null; render(); return;
      case "login": { const em = $("#le").value.trim(), pw = $("#lp").value; if (!em || !pw) { $("#lerr").textContent = "Enter your email and password."; return } b.disabled = true; try { await api.login(em, pw); S.err = ""; await load() } catch (er) { S.err = er.message; render() } return }
      case "logout": try { localStorage.removeItem("cm_notrack"); WS_PER.forEach(([k]) => localStorage.removeItem(wsKey(k))) } catch (e) { } api.logout(); S.products = []; S.orders = []; reset(); render(); return;
      case "optph": {
        if (!REMOTE) { toast("Sign in first"); return }
        const msg = $("#optmsg"), say = t => { if (msg) msg.textContent = t }; b.disabled = true;
        try {
          say("Checking photos…"); const L = (await api.listPhotos()).filter(o => o.name && /\.jpe?g$/i.test(o.name) && ((o.metadata || {}).size || 0) > 130000);
          let done = 0, saved = 0, fail = 0;
          for (const o of L) {
            say("Shrinking " + (done + 1) + " of " + L.length + "…");
            try {
              const r = await fetch(base0() + "/storage/v1/object/public/product-photos/p/" + o.name + "?x=" + Date.now(), { cache: "reload" }); const ob = await r.blob();
              const nb = await resize(new File([ob], o.name, { type: "image/jpeg" }), 1000);
              if (nb.size < ob.size * 0.85) { await api.putPhoto(o.name, nb); saved += ob.size - nb.size }
            } catch (e) { fail++ }
            done++
          }
          say("Done. " + L.length + " photo" + (L.length === 1 ? "" : "s") + " checked, " + (saved / 1048576).toFixed(1) + " MB saved" + (fail ? ", " + fail + " skipped" : "") + ".")
        } catch (e) { say("Could not finish: " + e.message) }
        b.disabled = false; return
      }
      case "bkdl": {
        const b = bkMake(), d = new Date(), nm = "CATTLEMAN-backup-" + d.toISOString().slice(0, 10) + ".json", json = JSON.stringify(b, null, 2), file = new File([json], nm, { type: "application/json" });
        const mark = () => { try { localStorage.setItem("cm_bkat", b.at) } catch (e) { } };
        const dl = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = nm; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1500); mark(); toast("Backup saved to your Downloads: " + nm); rr() };
        try {
          if (window.showSaveFilePicker) { const h = await showSaveFilePicker({ suggestedName: nm, types: [{ description: "CATTLEMAN backup", accept: { "application/json": [".json"] } }] }); const w = await h.createWritable(); await w.write(json); await w.close(); mark(); toast("Backup saved to your files: " + nm); rr() }
          else if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: nm }); mark(); toast("Backup saved: " + nm); rr() }
          else dl();
        } catch (er) { if (er && er.name === "AbortError") { toast("Backup cancelled"); break } dl() }
        break
      }
      case "resetdemo": localStorage.removeItem("cm_demo"); localStorage.removeItem("cm_cart"); localStorage.removeItem("cm_held"); location.reload(); return;
      case "reload": await load(); return;
      case "seed": { b.disabled = true; toast("Loading products… please wait"); let i = 0; for (const p of P) { const { i: _i, out, ...d } = p; const stock = {}; p.col.forEach((c, ci) => p.sz.forEach(s => { stock[ci + "|" + s] = out.includes(s) ? 0 : 10 })); await api.saveProduct({ ...d, id: p.id, active: true, genders: p.genders || [], stock, sort: i++ }) } S.products = await api.products(); toast("Done. " + S.products.length + " products loaded"); render(); return }
      case "eye": S.hide = !S.hide; persist(); render(); return;
      case "tab": { const TO = ["home", "orders", "products", "exp", "more"], dd = TO.indexOf(v) - TO.indexOf(S.tab); reset(); S.tab = v; if (dd) soft(() => { render(); scrollTo(0, 0) }); else { render(); scrollTo(0, 0) } } return;
      case "revreload": S.revs = null; S.revErr = 0; render(); return;
      case "revnew": S.rv = { pid: (S.products[0] || {}).id || "", name: "", rating: 5, body: "", photos: [], approved: true }; push({ id: "revedit" }); return;
      case "revedit": S.rv = structuredClone(S.revs.find(x => String(x.id) === String(id))); push({ id: "revedit" }); return;
      case "revstar": S.rv.rating = +v; render(); return;
      case "revapp": S.rv.approved = !S.rv.approved; render(); return;
      case "revph": S.rv.photos.splice(+v, 1); render(); return;
      case "nlauto": { const nv = { ...(S.nl || {}), auto: !(S.nl?.auto !== false) }; try { await api.nlSet(nv); S.nl = nv; toast(nv.auto ? "Automatic emails ON" : "Automatic emails OFF") } catch (e) { toast("Could not save: " + e.message) } render(); return }
      case "subtog": { const x = S.subs.find(y => String(y.id) === String(id)); try { await api.setSub(x.id, !x.unsubscribed_at); x.unsubscribed_at = x.unsubscribed_at ? null : new Date().toISOString(); toast(x.unsubscribed_at ? "Switched off" : "Switched on") } catch (e) { toast("Could not save: " + e.message) } render(); return }
      case "subdel": { const x = S.subs.find(y => String(y.id) === String(id)); if (!x || !confirm("Delete " + x.email + " from the list?")) return; try { await api.delSub(x.id); S.subs = S.subs.filter(y => y !== x); toast("Deleted") } catch (e) { toast("Could not delete: " + e.message) } render(); return }
      case "subreload": S.subs = null; S.subErr = 0; render(); return;
      case "revtog": { const r = S.revs.find(x => String(x.id) === String(id)); await api.saveReview({ id: r.id, approved: !r.approved }); r.approved = !r.approved; toast(r.approved ? "Now showing on the website" : "Hidden from the website"); render(); return }
      case "revsave": { const r = S.rv; if (!(r.name || "").trim()) return toast("Enter the reviewer's name"); if (!r.pid) return toast("Choose the product"); b.disabled = true; try { await api.saveReview({ id: r.id, pid: r.pid, name: r.name.trim(), rating: +r.rating || 5, body: r.body || "", photos: r.photos || [], approved: !!r.approved }); await revLoad(); S.stack.pop(); toast("Review saved"); render() } catch (e) { toast("Could not save: " + e.message); b.disabled = false } return }
      case "revdel": if (await askConfirm("Delete this review?")) { const rid = id || S.rv?.id; await api.deleteReview(rid); S.revs = S.revs.filter(x => String(x.id) !== String(rid)); if (S.stack.at(-1)?.id === "revedit") S.stack.pop(); toast("Deleted"); render() } return;
      case "page": if (v === "webstats") S.wsper = "today"; push({ id: v }); if (v === "webstats") wsLoad(); if (v === "reviews") revLoad(); if (v === "subs") { S.subs = null; S.subq = ""; S.subErr = 0 } return;
      case "wsper": S.wsper = v; wsLoad(); return;
      case "wsmet": push({ id: "wsmet", m: v }); return;
      case "wscopy": { try { await navigator.clipboard.writeText(WS_SQL); toast("SQL copied. Paste it in Supabase, SQL Editor, then Run.") } catch (e) { toast("Could not copy. Press and hold the box to copy.") } return }
      case "back": if (S.pay && S.stack.at(-1)?.id === "pay") { } S.stack.pop(); S.modal = null; { const y = (S.scrAt || {})[S.stack.length] || 0; soft(() => { render(); scrollTo(0, y) }) } return;
      case "close": S.sheet = null; render(); return;
      case "gosales": reset(); S.tab = "orders"; if (v) S.sfilter = v; render(); scrollTo(0, 0); return;
      case "gostock": reset(); S.tab = "products"; if (v) S.pcat = v; render(); scrollTo(0, 0); return;
      case "hpick": S.modal = { type: "hper", from: S.hcustom?.from || todayStr(), to: S.hcustom?.to || todayStr() }; render(); return;
      case "sethp": S.hp = v; S.modal = null; render(); return;
      case "hcustom": { const m = S.modal; if (!m.from) return toast("Pick the start date"); let f = m.from, t = m.to || m.from; if (t < f) [f, t] = [t, f]; S.hcustom = { from: f, to: t }; S.hp = "custom"; S.modal = null; render(); return }
      case "periodpick": S.modal = { type: "period" }; render(); return;
      case "expper": S.modal = { type: "eper" }; render(); return;
      case "seper": (S.xper ||= {}).per = v; if (v === "custom") render(); else { S.modal = null; render() } return;
      case "setperiod": S.period = v; S.modal = null; render(); return;
      case "sortpick": S.modal = { type: "ssort" }; render(); return;
      case "setssort": if (ssKind() === "p") S.ssp = v; else S.sso = v; S.modal = null; render(); return;
      case "stab": S.stab = v; render(); return;
      case "sfilter": S.sfilter = v; render(); return;
      case "pcat": S.pcat = v; render(); return;
      case "selstart": S.sel = []; render(); return;
      case "selend": S.sel = null; render(); return;
      case "selone": { const k = String(id), i = S.sel.indexOf(k); if (i < 0) S.sel.push(k); else S.sel.splice(i, 1); render(); return }
      case "selall": S.sel = S.shown.every(k => S.sel.includes(k)) ? [] : [...S.shown]; render(); return;
      case "seldel": {
        const ids = [...S.sel], n = ids.length; if (!n) return;
        const what = n === 1 ? (prodOf(ids[0])?.n || "this product") : n + " products";
        if (!await askConfirm("Delete " + what + "? This removes " + (n === 1 ? "it" : "them") + " from the website.")) return;
        let done = 0, bad = "";
        for (const k of ids) { try { await api.deleteProduct(k); done++ } catch (e) { bad = e.message } }
        S.sel = null; try { await reloadAll(); saveCache() } catch (e) { }
        toast(bad ? "Deleted " + done + " of " + n + ". " + bad : done === 1 ? "Product deleted" : done + " products deleted"); render(); return
      }
      case "poscat": S.pos.cat = v; render(); return;
      case "ptab": S.ptab = v; render(); return;
      case "cfilter": S.cfilter = v; render(); return;
      case "bfilter": S.bfilter = v; render(); return;
      case "rrange": S.range = v; render(); return;
      case "exportx": S.modal = { type: "xp", set: "expenses", per: "month", fmt: "pdf" }; render(); return;
      case "csv": S.modal = { type: "xp", set: "orders", per: "month", fmt: "pdf" }; render(); return;
      case "delbanner": S.settings.banners.splice(+v, 1); render(); return;
      case "saveset": { await fillBannerR(); const s = S.settings; ["freeOver", "feeLusaka", "feeNation"].forEach(k => { if (s[k] !== undefined && s[k] !== "") s[k] = Math.max(0, Math.round(+s[k])); else delete s[k] }); if (s.wa) s.wa = String(s.wa).replace(/\D/g, ""); if (s.wa) s.waShow = "+" + s.wa.replace(/^(\d{3})(\d{2})(\d{3})(\d{4})$/, "$1 $2 $3 $4"); b.disabled = true; await api.saveSettings(s); toast(REMOTE ? "Saved. Website updated." : "Saved (demo)"); syncCats(); b.disabled = false; rr(); return }
      case "we": S.we = v; rr(); scrollTo(0, 0); return;
      case "tgset": setPath(S.settings, v, !getPath(S.settings, v)); rr(); return;
      case "pcc": S.pc2 = v; render(); return;
      case "psort": S.psort = S.psort === "az" ? "qty" : S.psort === "qty" ? "" : "az"; toast(S.psort === "az" ? "Sorted A–Z" : S.psort === "qty" ? "Lowest stock first" : "Default order"); render(); return;
      case "preset": { const pr = PRESETS[v]; if (!Object.keys(pr).length) delete S.settings.theme; else S.settings.theme = { ...pr }; rr(); toast("Colours changed. Press Save & publish."); return }
      case "addcat": { const inp = $("#newcat"), n = (inp?.value || "").trim(); if (!n) { toast("Type the category name first"); return } const id = slug(n); const cs = catsW(); if (cs.some(c => c.id === id)) { toast("That category already exists"); return } cs.push({ id, n, s: n, img: "" }); syncCats(); rr(); return }
      case "addbannervid": { const u = (document.getElementById("bannerVidUrl")?.value || "").trim(); if (!/^https:\/\/.+\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(u)) { toast("Paste a direct link that starts with https:// and ends in .mp4"); return } (S.settings.banners ||= []).push(u); render(); toast("Video added. Press Save to publish."); return }
      case "addstoryvid": { const u = (document.getElementById("storyVidUrl")?.value || "").trim(); if (!/^https:\/\/.+\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(u)) { toast("Paste a direct link that starts with https:// and ends in .mp4"); return } const l = storyEff().slice(); l.push(u); S.settings.storyImgs = l; delete S.settings.storyImg; render(); toast("Video added. Press Save to publish."); return }
      case "delstory": { const l = storyEff().slice(); l.splice(+v, 1); S.settings.storyImgs = l; delete S.settings.storyImg; render(); return }
      case "rmstory": delete S.settings.storyImg; rr(); return;
      case "galadd": { const g = S.settings.gal = structuredClone(galEff()); if (g.length >= 10) { toast("Up to 10 tiles"); return } g.push({ img: "", cap: "New photo" }); rr(); return }
      case "galdel": { const g = S.settings.gal = structuredClone(galEff()); g.splice(+v, 1); rr(); return }
      case "galclr": { const g = S.settings.gal = structuredClone(galEff()); g[+v].img = ""; rr(); return }
      case "galup": case "galdn": { const g = S.settings.gal = structuredClone(galEff()), i = +v, j = a === "galup" ? i - 1 : i + 1; if (j < 0 || j >= g.length) return; [g[i], g[j]] = [g[j], g[i]]; rr(); return }
      case "secup": case "secdn": { const o = secEff(), i = o.indexOf(v), j = a === "secup" ? i - 1 : i + 1; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; S.settings.order = o; S.settings.orderV = 2; rr(); return }
      case "sechide": { const h = S.settings.hideSec ||= {}; if (h[v]) delete h[v]; else h[v] = 1; rr(); return }
      case "lay": { const [k, val] = v.split("="); (S.settings.layout ||= {})[k] = val; rr(); return }
      case "layreset": delete S.settings.layout; delete S.settings.order; delete S.settings.orderV; delete S.settings.hideSec; rr(); return;
      case "catup": case "catdn": { const cs = catsW(), i = +v, j = a === "catup" ? i - 1 : i + 1; if (j < 0 || j >= cs.length) return; [cs[i], cs[j]] = [cs[j], cs[i]]; rr(); return }
      case "cathide": { const c = catsW()[+v]; c.hide = !c.hide; rr(); return }
      case "catdel": { const cs = catsW(); if (S.products.some(p => p.cat === cs[+v].id)) { toast("Move its products to another category first"); return } cs.splice(+v, 1); syncCats(); rr(); return }
      case "dellogo": delete S.settings.logo; delete S.settings.logoV; rr(); return;
      case "delreceipt": if (S.sheet?.d) { delete S.sheet.d.r.receipt; keepSheet() } return;
      case "newsale": push({ id: "pos" }); return;
      case "prod": S.ptab = "batches"; push({ id: "product", pid: id }); return;
      case "oos": toast("This item is out of stock"); return;
      /* ---- cart ---- */
      case "addcart": { const p = prodOf(id), [ci, size] = firstVariant(p); S.modal = { type: "addcart", p, ci, size, qty: 1, price: p.price, disc: 0, pos: 1 }; render(); return }
      case "cartok": { const m = S.modal, p = m.p, q = Math.floor(+m.qty); if (!(q >= 1)) return toast("Enter a quantity"); const st = varStock(p, m.ci, m.size), have = S.cart.filter(l => l.id === p.id && +l.ci === +m.ci && l.size === m.size).reduce((s, l) => s + l.qty, 0);
        if (have + q > st) return toast("Only " + st + " in stock"); const ex = S.cart.find(l => l.id === p.id && +l.ci === +m.ci && l.size === m.size && +l.price === +m.price);
        if (ex) { ex.qty += q; ex.disc = (+ex.disc || 0) + (+m.disc || 0) } else S.cart.push({ id: p.id, ci: +m.ci, size: m.size, qty: q, price: +m.price || 0, disc: +m.disc || 0, pre: p.preorder ? 1 : 0 });
        persist(); S.modal = null; render(); toast("Added to cart"); return }
      case "rcdraft": {
        if (!S.cart.length) return toast("Cart is empty");
        const P = v === "pay" && S.pay ? S.pay : { cust: null, delivery: "pickup", fee: 0, date: todayStr(), method: "", paid: "", note: "", addr: "" }, c = v === "pay" && S.pay ? payCalc() : { sub: cartSub(), fee: 0, total: cartSub(), paid: 0 };
        const items = S.cart.map(l => { const p = prodOf(l.id), tot = Math.max(0, l.qty * l.price - (+l.disc || 0)); return { id: p.id, name: p.n, cat: p.cat, ci: +l.ci, colour: p.col[l.ci].n, size: l.size, qty: l.qty, price: tot / l.qty, cost: +p.cost || 0, ...(p.preorder ? { pre: true, eta: p.eta || "" } : {}) } });
        const o = { id: "draft" + Date.now(), customer_name: P.cust ? P.cust.name : "Walk-in Customer", phone: P.cust?.phone || "", address: P.addr || "", delivery: P.delivery === "delivery" ? "lusaka" : "pickup", delivery_fee: c.fee, subtotal: c.sub, total: c.total, note: P.note || "", items, status: "confirmed", source: "manual", pay: { method: P.method || "", paid: c.paid, ...(c.disc ? { discount: c.disc } : {}) }, created_at: P.date === todayStr() ? new Date().toISOString() : new Date(P.date + "T12:00").toISOString() };
        S.modal = { type: "receipt", o, draft: 1 }; render(); return }
      case "pospre": S.pos.pre = v === "1"; S.pos.cat = "all"; render(); return;
      case "opencart": S.modal = { type: "cart", pos: 1 }; render(); return;
      case "lq": { const [i, d] = v.split(":").map(Number), l = S.cart[i], p = prodOf(l.id), nq = l.qty + d; if (nq < 1) S.cart.splice(i, 1); else if (nq > varStock(p, l.ci, l.size)) toast("Only " + varStock(p, l.ci, l.size) + " in stock"); else { l.disc = l.disc ? (+l.disc / l.qty) * nq : 0; l.qty = nq } persist(); render(); return }
      case "lrm": S.cart.splice(+v, 1); persist(); render(); return;
      case "holdcart": if (!S.cart.length) return; S.held.unshift({ t: new Date().toISOString(), cart: S.cart }); S.cart = []; persist(); S.modal = null; render(); toast("Cart put on hold"); return;
      case "heldlist": S.modal = { type: "held", pos: 1 }; render(); return;
      case "resume": { const h = S.held.splice(+v, 1)[0]; if (S.cart.length) S.held.unshift({ t: new Date().toISOString(), cart: S.cart }); S.cart = h.cart; persist(); S.modal = null; render(); return }
      case "delheld": S.held.splice(+v, 1); persist(); render(); return;
      case "checkout": S.pay = { print: (() => { try { return localStorage.getItem("cm_prrc") !== "0" } catch (e) { return true } })(), cust: null, delivery: "pickup", fee: S.settings.feeLusaka ?? 80, date: todayStr(), method: "", paid: "", note: "", addr: "", more: false }; S.modal = null; S.stack.push({ id: "pay" }); render(); scrollTo(0, 0); return;
      case "pickcust": S.modal = { type: "cust", q: "", f: "all", tall: 1, pos: 1 }; render(); return;
      case "custf": S.modal.f = v; render(); return;
      case "pickc": S.pay.cust = v ? customers().find(c => c.k === v) : null; S.modal = null; render(); return;
      case "newcust": S.modal = null; S.sheet = { type: "rec", d: { kind: "customer", r: KINDS.customer.blank() } }; render(); return;
      case "deliv": S.pay.delivery = v; render(); return;
      case "paytogprint": S.pay.print = !S.pay.print; try { localStorage.setItem("cm_prrc", S.pay.print ? "1" : "0") } catch (e) { } render(); return;
      case "rcsave": rcSave(S.orders.find(x => x.id === id)); return;
      case "rcshare": rcShare(id ? S.orders.find(x => x.id === id) : S.modal?.o); return;
      case "rcprint": rcPrint(id ? S.orders.find(x => x.id === id) : S.modal?.o); return;
      case "aiwrite": aiWrite(); return;
      case "aipick": if (S.sheet?.sug) { S.sheet.p.n = S.sheet.sug[+v]; keepSheet() } return;
      case "paymore": S.pay.more = !S.pay.more; render(); return;
      case "completepay": {
        const P = S.pay, c = payCalc(); if (!P.method) return; b.disabled = true;
        const items = S.cart.map(l => { const p = prodOf(l.id), tot = Math.max(0, l.qty * l.price - (+l.disc || 0)); return { id: p.id, name: p.n, cat: p.cat, ci: +l.ci, colour: p.col[l.ci].n, size: l.size, qty: l.qty, price: tot / l.qty, cost: +p.cost || 0, ...(p.preorder ? { pre: true, eta: p.eta || "" } : {}) } });
        const o = { customer_name: P.cust ? P.cust.name : "Walk-in Customer", phone: P.cust?.phone || "", address: P.addr || "", delivery: P.delivery === "delivery" ? "lusaka" : "pickup", delivery_fee: c.fee, subtotal: c.sub, total: c.total, note: P.note || "Recorded in the app", items, pay: { method: P.method, paid: c.paid, ...(c.disc ? { discount: c.disc } : {}) }, created_at: P.date === todayStr() ? new Date().toISOString() : new Date(P.date + "T12:00").toISOString() };
        try { await api.addSale(o) } catch (er) { b.disabled = false; return toast(/pay/.test(er.message) ? "Run the step 3 SQL in Supabase first" : "Error: " + er.message) }
        S.cart = []; persist(); await reloadAll(); reset(); S.tab = "orders"; S.sfilter = payStatus(o) === "paid" ? "paid" : payStatus(o); S.period = "today"; S.modal = { type: "receipt", o }; render(); scrollTo(0, 0); if (P.print) setTimeout(() => rcPrint(o), 600); return }
      /* ---- stock ---- */
      case "pstock": S.modal = pstockState(prodOf(id)); render(); return;
      case "stk": case "stkszx": case "stkszadd": case "stkcolx": case "stkcolnew": case "stkcoladdx": case "stkcoladd": case "stkwheel": pstockAct(a, v, b); return;
      case "savepstock": await savePstock(b); return;
      case "pval": { const p = prodOf(id); S.modal = { type: "pval", pid: id, f: v, v: v === "price" ? (p.price ?? "") : (p.reorder ?? 5) }; render(); return }
      case "savepval": { const m = S.modal, p = structuredClone(prodOf(m.pid)), n = +m.v; if (m.v === "" || !(n >= 0)) return toast("Enter a number"); b.disabled = true; if (m.f === "price") p.price = n; else p.reorder = Math.floor(n); await api.saveProduct(p); await reloadAll(); S.modal = null; render(); toast(m.f === "price" ? "Price updated. Website updated." : "Reorder level saved."); return }
      case "addstock": { const p = prodOf(id), [ci, size] = [0, colSizes(p, 0)[0]]; S.modal = { type: "addstock", pid: id, ci, size, qty: "", cost: p.cost || "", date: todayStr(), supplier: "" }; render(); return }
      case "savestock": {
        const m = S.modal, p = structuredClone(prodOf(m.pid)), q = Math.floor(+m.qty); if (!(q > 0)) return toast("Enter how many you received"); b.disabled = true;
        if (!tracked(p)) p.col.forEach((c, ci) => p.sz.forEach(s => { p.stock[ci + "|" + s] = 0 }));
        const k = m.ci + "|" + m.size; p.stock[k] = (+p.stock[k] || 0) + q; if (+m.cost > 0) p.cost = +m.cost;
        await api.saveProduct(p);
        try { await api.saveRecord("batch", { pid: p.id, ci: +m.ci, colour: p.col[m.ci].n, size: m.size, qty: q, cost: +m.cost || 0, date: m.date, supplier: m.supplier }); await reloadRec("batch") } catch (er) { toast("Stock added. Batch history needs the step 3 SQL.") }
        await reloadAll(); S.modal = null; render(); toast("Stock added. Website updated."); return }
      case "newp": S.sheet = { type: "edit", p: blankProduct(S.pcat) }; render(); return;
      case "newpre": { const p = blankProduct("hats"); p.preorder = 1; p.isNew = 0; S.sheet = { type: "edit", p }; render(); return }
      case "editp": S.sheet = { type: "edit", p: structuredClone(prodOf(id)) }; render(); return;
      case "arrived": { const p = structuredClone(prodOf(id)); p.preorder = 0; p.eta = ""; p.isNew = 1; p.col.forEach((c, ci) => p.sz.forEach(s => { p.stock[ci + "|" + s] = p.stock[ci + "|" + s] || 0 })); await api.saveProduct(p); await reloadAll(); S.sheet = { type: "edit", p: structuredClone(prodOf(p.id)) }; toast("Moved to stock. Set how many you received."); render(); return }
      case "delprod": { const p = prodOf(id); if (await askConfirm("Delete " + p.n + "? This removes it from the website.")) { await api.deleteProduct(id); await reloadAll(); S.stack.pop(); toast("Product deleted"); render() } return }
      /* ---- orders ---- */
      case "order": S.sheet = { type: "order", id }; render(); return;
      case "status": b.disabled = true; await api.setStatus(id, v); await reloadAll(); S.sheet = null; toast("Order " + v); render(); return;
      case "webpaid": { const o = S.orders.find(x => x.id === id), w = webPay(o); b.disabled = true; await api.updateOrder(id, { pay: { method: w.method, paid: +o.total, ref: w.ref } }); await api.setStatus(id, "confirmed"); await reloadAll(); S.sheet = null; toast("Paid and confirmed"); render(); return }
      case "copyref": try { await navigator.clipboard.writeText(v); toast("Copied " + v) } catch (e) { toast(v) } return;
      case "recpay": { const o = S.orders.find(x => x.id === id), amt = +S.sheet.amt || +$("[data-op]")?.value || 0; if (!(amt > 0)) return toast("Enter the amount received"); const paid = Math.min(+o.total, paidOf(o) + amt); await api.updateOrder(id, { pay: { ...o.pay, method: o.pay?.method || webPay(o)?.method || "Cash", paid } }); await reloadAll(); S.sheet.amt = undefined; toast("Payment recorded"); keepSheet(); return }
      /* ---- records ---- */
      case "newrec": S.sheet = { type: "rec", d: { kind: v, r: KINDS[v].blank() } }; render(); return;
      case "editrec": { const x = S.rec[b.dataset.k].find(x => x.id === id); if (x?.bid && bFind(x.bid)) { push({ id: "buy", bid: x.bid }); return } } S.sheet = { type: "rec", d: { kind: b.dataset.k, r: structuredClone(S.rec[b.dataset.k].find(x => x.id === id)) } }; render(); return;
      case "saverec": { if (sh.d.kind === "expense") return await bSaveExpense(b, sh.d); const d = sh.d, er = KINDS[d.kind].ok(d.r); if (er) return toast(er); if (d.kind === "expense" || d.kind === "bill") d.r.amount = Math.round(+d.r.amount * 100) / 100; b.disabled = true; await api.saveRecord(d.kind, d.r); await reloadRec(d.kind);
        if (d.kind === "customer" && S.pay) { const c = customers().find(x => x.name === d.r.name); if (c) S.pay.cust = c } S.sheet = null; toast("Saved"); render(); return }
      case "delrec": if (await askConfirm("Delete this?")) { const d = sh.d; await api.deleteRecord(d.r.id); await reloadRec(d.kind); S.sheet = null; toast("Deleted"); render() } return;
      case "paybill": { const d = sh.d; d.r.paid = true; d.r.paidOn = todayStr(); await api.saveRecord("bill", d.r); await api.saveRecord("expense", { amount: d.r.amount, cat: "Bills", date: todayStr(), note: d.r.payee }); await reloadRec("bill"); await reloadRec("expense"); S.sheet = null; toast("Bill paid and added to expenses"); render(); return }
      case "cust": S.sheet = { type: "cust", id: v }; render(); return;
      /* ---- quotes ---- */
      case "newquote": { if (!S.products.some(x => x.active && !x.preorder)) return toast("Add a product first"); S.qd = { customer: "", phone: "", valid: "", note: "", status: "sent", lines: [] }; S.pos.q = ""; push({ id: "pickq" }); return }
      case "qpick": { const p = prodOf(id), ex = S.qd.lines.find(l => l.id === p.id && +l.ci === 0); if (ex) ex.qty++; else S.qd.lines.push({ id: p.id, ci: 0, size: p.sz[0], qty: 1, price: p.price }); toast(p.n + " added"); render(); return }
      case "qcontinue": { if (!S.qd.lines.length) return toast("Pick at least one product"); S.stack.pop(); S.sheet = { type: "quote", d: S.qd }; render(); return }
      case "pview": S.pview = v; render(); return;
      case "cmode": S.cmode = v; render(); return;
      case "smode": S.smode = v; render(); return;
      case "sfil": S.sfil = v; render(); return;
      case "bseg": S.bseg = v; render(); return;
      case "qseg": S.qseg = v; render(); return;
      case "qchip": S.qchip = v; render(); return;
      case "exportc": S.modal = { type: "xp", set: "customers", per: "month", fmt: "pdf" }; render(); return;
      case "expper": S.modal.per = v; render(); return;
      case "doexport": { const [a0, b0] = perRange(S.modal.per); const rows = [["Name", "Phone", "Email", "Orders (period)", "Spent (period)", "Owes you (now)"]]; customers().forEach(c => { const os = c.ids.map(i => S.orders.find(o => o.id === i)).filter(o => o && COUNTED.includes(o.status) && inRange(o, a0, b0)); rows.push([c.name, c.phone, "", os.length, sum(os, o => +o.total), c.owed]) }); dl("customers.csv", rows); S.modal = null; toast("Customers downloaded"); render(); return }
      case "cday": { const d0 = new Date((S.cday || todayStr()) + "T12:00"); d0.setDate(d0.getDate() + +v); const k = day(d0); if (k <= todayStr()) { S.cday = k; render() } return }
      case "cashcount": S.modal = { type: "cash", amt: "" }; render(); return;
      case "tgmore": sh.d.more = !sh.d.more; keepSheet(); return;
      case "fromcontact": { if (!navigator.contacts?.select) return toast("Your browser can't open contacts here. Type the details instead."); const c = await navigator.contacts.select(["name", "tel"], { multiple: false }); if (c[0]) { sh.d.r.name = c[0].name?.[0] || ""; sh.d.r.phone = c[0].tel?.[0] || "" } keepSheet(); return }
      case "importmany": { if (!navigator.contacts?.select) return toast("Your browser can't open contacts here."); const cs = await navigator.contacts.select(["name", "tel"], { multiple: true }); let n = 0; for (const c of cs) { if (!c.name?.[0]) continue; await api.saveRecord("customer", { name: c.name[0], phone: c.tel?.[0] || "" }); n++ } await reloadRec("customer"); S.sheet = null; toast(n + " customer" + (n === 1 ? "" : "s") + " imported"); render(); return }
      case "editquote": S.sheet = { type: "quote", d: structuredClone(S.rec.quote.find(x => x.id === id)) }; render(); return;
      case "qadd": { const p = S.products.find(x => x.active && !x.preorder); sh.d.lines.push({ id: p.id, ci: 0, size: p.sz[0], qty: 1, price: p.price }); keepSheet(); return }
      case "qdel": sh.d.lines.splice(+v, 1); keepSheet(); return;
      case "qsave": { const d = sh.d; d.total = sum(d.lines, l => l.qty * l.price); d.status = d.status || "sent"; await api.saveRecord("quote", d); await reloadRec("quote"); S.sheet = null; toast("Quotation saved"); render(); return }
      case "qdelete": if (await askConfirm("Delete this quotation?")) { await api.deleteRecord(sh.d.id); await reloadRec("quote"); S.sheet = null; render() } return;
      case "qconvert": { const d = sh.d; S.cart = d.lines.map(l => ({ id: l.id, ci: +l.ci, size: l.size, qty: +l.qty, price: +l.price, disc: 0 })); persist(); d.status = "converted"; d.total = sum(d.lines, l => l.qty * l.price); await api.saveRecord("quote", d); await reloadRec("quote"); const cu = customers().find(c => d.customer && c.name === d.customer);
        S.pay = { cust: cu || (d.customer ? { k: "q", name: d.customer, phone: d.phone } : null), delivery: "pickup", fee: S.settings.feeLusaka ?? 80, date: todayStr(), method: "", paid: "", note: "", addr: "", more: false }; S.sheet = null; S.stack = [{ id: "pos" }, { id: "pay" }]; render(); scrollTo(0, 0); return }
    }
    if (sh?.type === "edit") editorAct(a, v, b);
  } catch (er) { if (er.message === "login") { api.logout(); render() } else toast("Error: " + er.message); if (b) b.disabled = false }
});
document.addEventListener("input", e => {
  const t = e.target, sh = S.sheet, d = t.dataset;
  if (S.modal && S.modal.type === "pstock") {
    const m = S.modal;
    if (d.stk !== undefined) { m.cols[d.stk].st[d.sz] = Math.max(0, Math.floor(+t.value || 0)); const el = $("#stt"); if (el) el.textContent = pstockTotal(m); return }
    if (d.stcol !== undefined) { m.cols[d.stcol].c.n = t.value; return }
    if (d.stnew !== undefined) { m.add.n = t.value; const h = m.add.c || namedColour(t.value)?.[1], dot = $("#newdot"); if (dot) dot.style.setProperty("--c", h || "#e6e9f1"); return }
  }
  if (d.subq !== undefined) { S.subq = t.value; render(); refocus("subq_in"); return }
  if (d.set) { setPath(S.settings, d.set, t.value); if (/^font\./.test(d.set) && t.tagName === "SELECT") rr(); return }
  if (d.xed !== undefined) { (S.xper ||= {})[d.xed] = t.value; return }
  if (d.galcap !== undefined) { const g = S.settings.gal = Array.isArray(S.settings.gal) && S.settings.gal.length ? S.settings.gal : galEff(); g[+d.galcap].cap = t.value; return }
  if (d.cat !== undefined) { const [i, k] = d.cat.split(":"); catsW()[+i][k] = t.value; return }
  if (t.id && t.id.startsWith("s_")) { (S.sx ||= {})[t.id] = t.value; render(); refocus(t.id); return }
  if (t.id === "pq") { S.pq = t.value; render(); refocus("pq"); return }
  if (t.id === "posq") { S.pos.q = t.value; render(); refocus("posq"); return }
  if (t.id === "cq") { S.cq = t.value; render(); refocus("cq"); return }
  if (t.id === "cpq") { S.modal.q = t.value; render(); refocus("cpq"); return }
  if (d.m !== undefined && S.modal) {
    const m = S.modal; m[d.m] = t.value;
    if (m.type === "addcart") { if (d.m === "ci") { m.size = firstSizeFor(m.p, +m.ci) } if (d.m === "ci" || d.m === "size") { render(); return } const tot = Math.max(0, (+m.qty || 0) * (+m.price || 0) - (+m.disc || 0)); $("#mt").textContent = n2(tot); $("#mt-s").textContent = (m.qty || 0) + " × " + n2(m.price); }
    if (m.type === "cash") { const d = S.cday || todayStr(), os = S.orders.filter(o => COUNTED.includes(o.status) && day(o.created_at) === d), cashIn = sum(os.filter(o => (o.pay?.method || "Cash") === "Cash"), paidOf), cashOut = sum(S.rec.expense.filter(x => x.date === d && (x.method || "Cash") === "Cash"), x => +x.amount), diff = (+m.amt || 0) - (cashIn - cashOut), el = $("#cdiff"); if (el) { el.textContent = m.amt === "" ? "—" : n2(Math.abs(diff)); el.style.color = diff === 0 ? "var(--ok)" : diff > 0 ? "var(--warn)" : "var(--bad)"; const l = el.parentElement.querySelector(".l"); if (l) l.textContent = diff === 0 ? "Matches" : diff > 0 ? "Extra" : "Short" } return }
    if (m.type === "addstock") { if (d.m === "ci") { const z = colSizes(prodOf(m.pid), +m.ci); if (!z.includes(m.size)) m.size = z[0] } $("#mt").textContent = n2((+m.qty || 0) * (+m.cost || 0)); if (d.m === "ci" || d.m === "size") render() }
    return;
  }
  if (d.pay !== undefined && S.pay) { S.pay[d.pay] = t.value; if (d.pay === "method" || d.pay === "date") render(); else { const c = payCalc(); const rem = $(".sumcard .rem b"); if (rem) rem.textContent = n2(c.rem); const tt = $(".sumcard .t b"); if (tt) tt.textContent = n2(c.total); const dr = $("#dscrow"); if (dr) { dr.style.display = c.disc ? "" : "none"; dr.querySelector("b").textContent = "−" + n2(c.disc) } } return }
  if (d.op !== undefined && sh) { sh.amt = t.value; return }
  if (d.rv !== undefined && S.rv) { S.rv[d.rv] = t.value; return }
  if (sh?.type === "rec" && d.rf) { sh.d.r[d.rf] = t.value; return }
  if (sh?.type === "quote") {
    if (d.qf) { sh.d[d.qf] = t.value; return }
    if (d.ql) { const [i, k] = d.ql.split(":"), l = sh.d.lines[+i]; l[k] = t.value; const p = prodOf(l.id);
      if (k === "id") { l.ci = 0; l.size = colSizes(p, 0)[0]; l.price = p.price } if (k === "ci") { const z = colSizes(prodOf(l.id), +l.ci); if (!z.includes(l.size)) l.size = z[0] } if (t.tagName === "SELECT" || k === "qty" || k === "price") keepSheet(); return }
  }
  if (sh?.type === "edit") {
    const p = sh.p;
    if (d.f) { const f = d.f; if (f === "mat") p.mat = t.value.split("\n").map(x => x.trim()).filter(Boolean); else if (f === "price" || f === "cost" || f === "reorder") p[f] = +t.value; else p[f] = t.value; if (f === "minp") p.minp = +t.value; if (f === "cat" && t.tagName === "SELECT") { p.ty = TYPE[p.cat]; if (p._new || !Object.values(p.stock || {}).some(n => +n > 0)) { p.sz = [...SIZESETS[p.cat]]; p.col.forEach(c => delete c.sz) } p.stock = {}; keepSheet() } }
    else if (d.cf) { const [ci, k] = d.cf.split(":"); p.col[+ci][k] = t.value }
    else if (d.st) p.stock[d.st] = Math.max(0, Math.floor(+t.value || 0));
  }
});
const firstSizeFor = (p, ci) => colSizes(p, ci).find(s => varStock(p, ci, s) > 0) || colSizes(p, ci)[0];
document.addEventListener("change", async e => {
  const t = e.target;
  if (t.dataset.bkrestore !== undefined) {
    const f = t.files[0]; t.value = ""; if (!f) return;
    let b; try { b = JSON.parse(await f.text()) } catch (er) { return toast("That file is not a backup") }
    if (!b || b.kind !== "settings-backup" || typeof b.site !== "object") return toast("That file is not a CATTLEMAN backup");
    if (!(await askConfirm("Replace your current settings with this backup from " + new Date(b.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) + "?", "Restore", false))) return;
    try { S.settings = b.site; await api.saveSettings(S.settings); BKKEYS.forEach(k => { if (b.prefs && typeof b.prefs[k] === "string") localStorage.setItem(k, b.prefs[k]) }); saveCache(); toast("Settings restored"); setTimeout(() => location.reload(), 700) } catch (er) { toast("Restore failed: " + er.message) }
    return;
  }
  if (t.dataset.ups !== undefined) {
    const files = [...t.files]; if (!files.length) return; let n = 0; const l = storyEff().slice();
    try { for (const f of files) { upBar("Uploading " + (++n) + " of " + files.length + "…"); { if (f.type.startsWith("video/")) { if (f.size > 45 * 1048576) { toast("That video is over 45 MB. Please use a shorter or smaller one."); continue } l.push(await api.upload(f)) } else l.push(await api.upload(await resize(f, 1400))) } } S.settings.storyImgs = l; delete S.settings.storyImg; upBar(""); toast("Photos added. Press Save to publish.") } catch (er) { upBar(""); toast("Upload failed: " + er.message) }
    render(); return;
  }
  if (t.dataset.upb !== undefined) {
    const files = [...t.files]; if (!files.length) return; let n = 0;
    try { for (const f of files) { upBar("Uploading " + (++n) + " of " + files.length + "…"); let url; if (f.type.startsWith("video/")) { if (f.size > 45 * 1048576) { toast("That video is over 45 MB. Please use a shorter or smaller one."); continue } url = await api.upload(f) } else url = await api.upload(await resize(f, 1800)); (S.settings.banners ||= []).push(url) } upBar(""); toast("Photos added. Press Save to publish.") } catch (er) { upBar(""); toast("Upload failed: " + er.message) }
    render(); return;
  }
  const one = async (key, big, after, isLogo) => { const f = t.files[0]; if (!f) return; upBar("Uploading photo…"); try { const url = await api.upload(isLogo ? await logoPng(f, big) : await resize(f, big)); after(url); if (key === "av") await api.saveSettings(S.settings); upBar(""); toast(key === "av" ? "Profile picture updated" : "Photo added. Press Save & publish.") } catch (er) { upBar(""); toast("Upload failed: " + er.message) } rr() };
  if (t.dataset.upav !== undefined) { await one("av", 600, u => S.settings.avatar = u); return }
  if (t.dataset.upl !== undefined) { await one("logo", 900, u => { S.settings.logo = u; S.settings.logoV = 2 }, true); return }
  if (t.dataset.upx !== undefined) { const k = t.dataset.upx; await one("x", 1400, u => { if (k === "story") S.settings.storyImg = u; else if (k.startsWith("gal:")) { const g = S.settings.gal = structuredClone(galEff()); g[+k.slice(4)].img = u } }); return }
  if (t.dataset.upc !== undefined) { const i = +t.dataset.upc; await one("cat", 1000, u => catsW()[i].img = u); return }
  if (t.dataset.uprv !== undefined && S.rv) { await one("rv", 900, u => (S.rv.photos ||= []).push(u)); return }
  if (t.dataset.upr !== undefined && S.sheet?.type === "rec") { await one("rc", 1200, u => S.sheet.d.r.receipt = u); return }
  if (t.dataset.up !== undefined && S.sheet?.type === "edit") {
    const p = S.sheet.p, ci = +t.dataset.up, files = [...t.files]; if (!files.length) return;
    S.upn = files.length; S.upci = ci; keepSheet(); let n = 0;
    try { for (const f of files) { upBar("Uploading " + (++n) + " of " + files.length + "…"); const url = await api.upload(await resize(f)); (p.col[ci].img ||= []).push(url); S.upn--; keepSheet() } upBar(""); toast("Photos added") } catch (er) { upBar(""); toast("Upload failed: " + er.message) }
    S.upn = 0; keepSheet();
  }
});
document.addEventListener("scroll", e => { const c = e.target; if (c.id === "car") { const k = Math.round(c.scrollLeft / (c.clientWidth * .9)); $$("#dots i").forEach((d, i) => d.classList.toggle("on", i === k)) } }, true);
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "lp") $('[data-act="login"]').click() });
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => { });
/* Remember where you are, so a refresh (or reopening the app soon after) puts you back on the same page */
(function () {
  const K = "cm_nav", SKIP = ["pay", "pickq"], KEYS = ["wsper", "we", "ptab", "pcat", "sfilter", "period", "gfilter", "ofilter", "ssp", "sso"];
  const save = () => { try { if (!api.has()) { sessionStorage.removeItem(K); return } const o = { t: Date.now(), tab: S.tab, stack: S.stack.map(x => { const c = {}; for (const k in x) if (/^(string|number|boolean)$/.test(typeof x[k])) c[k] = x[k]; return c }), y: scrollY }; KEYS.forEach(k => { if (S[k] != null && typeof S[k] !== "object") o[k] = S[k] }); sessionStorage.setItem(K, JSON.stringify(o)) } catch (e) { } };
  try {
    const o = JSON.parse(sessionStorage.getItem(K) || "null");
    if (o && Date.now() - o.t < 12 * 3600 * 1000 && api.has()) {
      let ids = null; try { const c = JSON.parse(localStorage.getItem(CK) || "null"); ids = c && c.p ? c.p.map(p => p.id) : null } catch (e) { }
      const TABSOK = ["home", "orders", "products", "exp", "more"];
      if (TABSOK.includes(o.tab)) S.tab = o.tab;
      S.stack = (o.stack || []).filter(x => x && SCREENS[x.id] && !SKIP.includes(x.id) && (x.id !== "product" || (ids && ids.includes(x.pid))));
      KEYS.forEach(k => { if (o[k] !== undefined) S[k] = o[k] });
      S.__restoreY = +o.y || 0;
    }
  } catch (e) { }
  const _r = render; let tm = null;
  render = function () { const out = _r.apply(this, arguments); if (S.__restoreY != null && !S.loading) { const y = S.__restoreY; S.__restoreY = null; requestAnimationFrame(() => scrollTo(0, y)) } clearTimeout(tm); tm = setTimeout(save, 150); return out };
  addEventListener("scroll", () => { clearTimeout(tm); tm = setTimeout(save, 250) }, { passive: true });
  addEventListener("pagehide", save); document.addEventListener("visibilitychange", () => { if (document.hidden) save() });
})();
/* Unsaved drafts: anything you are entering (new product, pre-order, expense, stock/purchase records, quotation, a sale at checkout) is kept automatically and comes back where you stopped */
(function () {
  const DK = "cm_draft", MAXAGE = 7 * 86400000;
  const isNewSheet = sh => sh && ((sh.type === "edit" && sh.p && !S.products.some(x => x.id === sh.p.id)) || (sh.type === "rec" && sh.d && sh.d.r && !sh.d.r.id) || (sh.type === "quote" && sh.d && !sh.d.id));
  const kindOf = sh => sh.type === "edit" ? (sh.p.preorder ? "newpre" : "newp") : sh.type === "rec" ? "newrec:" + sh.d.kind : "quote";
  const get = () => { try { const d = JSON.parse(localStorage.getItem(DK) || "null"); if (d && Date.now() - d.t < MAXAGE) return d } catch (e) { } return null };
  const put = d => { try { if (d && (d.sheet || d.pay)) { d.t = Date.now(); localStorage.setItem(DK, JSON.stringify(d)) } else localStorage.removeItem(DK) } catch (e) { } };
  const clearPart = k => { const d = get(); if (!d) return; delete d[k]; if (k === "sheet") delete d.kind; if (k === "pay") { delete d.stack } put(d) };
  const snap = () => {
    if (S.loading || !api.has()) return; let d = get() || {};
    if (isNewSheet(S.sheet)) { try { d.sheet = JSON.parse(JSON.stringify(S.sheet)); d.kind = kindOf(S.sheet) } catch (e) { } }
    else if (S.sheet) { /* editing something existing: leave draft alone */ }
    else if (!S.__draftHold && d.sheet && S.__draftWasOpen) { /* closed without saving: keep draft */ }
    if (S.pay && S.stack.some(x => x.id === "pay")) { try { d.pay = JSON.parse(JSON.stringify(S.pay)); d.stack = S.stack.map(x => { const c = {}; for (const k in x) if (/^(string|number|boolean)$/.test(typeof x[k])) c[k] = x[k]; return c }) } catch (e) { } }
    S.__draftWasOpen = !!S.sheet; put(d);
  };
  let tm = null; const later = () => { clearTimeout(tm); tm = setTimeout(snap, 300) };
  document.addEventListener("input", later, true); document.addEventListener("change", later, true); document.addEventListener("click", later, true);
  addEventListener("pagehide", snap); document.addEventListener("visibilitychange", () => { if (document.hidden) snap() });
  /* a successful save or sale removes the draft */
  ["saveProduct", "saveRecord"].forEach(m => { const o = api[m]; if (!o) return; api[m] = async function () { const r = await o.apply(this, arguments); if (m === "saveProduct" ? (S.sheet && S.sheet.type === "edit") : true) clearPart("sheet"); return r } });
  { const o = api.addSale; if (o) api.addSale = async function () { const r = await o.apply(this, arguments); clearPart("pay"); return r } }
  /* reopening the app: put the unsaved form back */
  const _r = render; let done = false;
  render = function () {
    if (!done && !S.loading && api.has()) {
      done = true; const d = get();
      if (d && !S.sheet) {
        if (d.sheet && isNewSheet(d.sheet)) { S.sheet = d.sheet; S.__draftWasOpen = true; toast("Draft restored, carry on where you stopped") }
        else if (d.pay && d.stack && S.cart.length) { S.pay = d.pay; S.stack = d.stack.filter(x => x && SCREENS[x.id]); toast("Checkout restored") }
      }
    }
    return _r.apply(this, arguments);
  };
  /* tapping New product / New pre-order / New record while a draft exists: offer to continue it */
  document.addEventListener("click", async e => {
    const b = e.target.closest && e.target.closest("[data-act]"); if (!b || b.__dfree) return;
    const a = b.dataset.act; if (!["newp", "newpre", "newrec", "newquote"].includes(a)) return;
    const d = get(); if (!d || !d.sheet) return; const want = a === "newrec" ? "newrec:" + b.dataset.v : a === "newquote" ? "quote" : a;
    if (d.kind !== want) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const go = await askConfirm("You have an unsaved draft here. Continue where you stopped?", "Continue draft", false);
    if (go) { S.sheet = d.sheet; S.__draftWasOpen = true; render() } else { clearPart("sheet"); b.__dfree = true; b.click(); setTimeout(() => { b.__dfree = false }, 50) }
  }, true);
})();
try { if (REMOTE && api.has()) localStorage.setItem("cm_notrack", "1") } catch (e) { }
api.has() ? load() : render();
/* pull-down refresh is off, so fetch new orders quietly when the app is opened again; redraw only if something changed */
let quietAt = Date.now();
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !api.has() || S.loading || S.sheet || S.modal || S.stack.length || Date.now() - quietAt < 30e3) return;
  quietAt = Date.now();
  try {
    const [p, o] = await Promise.all([api.products(), api.orders()]);
    if (S.sheet || S.modal || S.stack.length || JSON.stringify([p, o]) === JSON.stringify([S.products, S.orders])) return;
    S.products = p; S.orders = o; saveCache(); const y = scrollY; render(); scrollTo(0, y);
  } catch (e) { }
});
if (REMOTE && api.has()) setTimeout(() => { ["today", "7d"].forEach(k => wsFetch(k).catch(() => { })) }, 1500);


/* Website editor + analytics: keep the menu row where it was (and the opened one in view) whenever the screen redraws */
(function () {
  const _render = render;
  render = function () {
    const sel = [".wenav .chips", ".wsper .wsrow"], olds = sel.map(q => { const o = document.querySelector(q); return o ? o.scrollLeft : null });
    const out = _render.apply(this, arguments);
    sel.forEach((q, n) => {
      const c = document.querySelector(q); if (!c) return;
      if (olds[n] != null) c.scrollLeft = olds[n];
      const on = c.querySelector(".chip.on,button.on");
      if (on && c.classList.contains("wsrow")) { const bt = [...c.children], i = bt.indexOf(on), vis = on.offsetLeft - c.offsetLeft >= c.scrollLeft - 2 && on.offsetLeft - c.offsetLeft + on.offsetWidth <= c.scrollLeft + c.clientWidth + 2; if (!vis) { const st = Math.min(Math.max(i - 1, 0), Math.max(0, bt.length - 3)); c.scrollLeft = bt[st].offsetLeft - c.offsetLeft - 2 } }
      else if (on) { const l = on.offsetLeft - c.offsetLeft, r = l + on.offsetWidth; if (l < c.scrollLeft + 8 || r > c.scrollLeft + c.clientWidth - 8) c.scrollLeft = Math.max(0, l - (c.clientWidth - on.offsetWidth) / 2) }
    });
    return out;
  };
})();

/* Sideways button rows: a tap redraws the screen, so put every row back where it was */
(function () {
  const _render = render, Q = ".chips:not(.wenav .chips),.fxchips,.smchips,.smths,.car";
  const rows = () => { const n = {}; return [...document.querySelectorAll(Q)].map(el => { const c = el.className; n[c] = (n[c] || 0) + 1; return [c + "#" + n[c], el] }) };
  render = function () {
    const nk = S.__nk, old = new Map(rows().map(([k, el]) => [k, el.scrollLeft]));
    const out = _render.apply(this, arguments);
    if (S.__nk === nk) rows().forEach(([k, el]) => {
      if (!old.get(k)) return;
      el.scrollLeft = old.get(k);
      const on = !el.matches(".car") && el.querySelector(".on"); if (!on) return;
      const a = on.getBoundingClientRect(), b = el.getBoundingClientRect();
      if (a.left < b.left - 1) el.scrollLeft -= b.left - a.left; else if (a.right > b.right + 1) el.scrollLeft += a.right - b.right;
    });
    return out;
  };
})();

/* Android app: it shows the last home screen the moment it opens; tell it when the live one is up and worth keeping. */
if (window.CMApp && CMApp.ready) {
  let seen = "", kept = "", told = false;
  const look = () => {
    const signed = api.has(), html = $("#app").innerHTML;
    if (!html || (signed && S.loading && !S.products.length)) return;
    if (!told) { told = true; requestAnimationFrame(() => requestAnimationFrame(() => CMApp.ready())) }
    if (!signed) { CMApp.forgetScreen(); kept = ""; return }
    const home = !document.hidden && !S.err && !S.loading && S.tab === "home" && !S.stack.length && !S.sheet && !S.modal && scrollY < 5;
    if (home && html === seen && html !== kept) { kept = html; CMApp.keepScreen() }
    seen = html;
  };
  look(); setInterval(look, 250);
}
