/* CATTLEMAN back end on Cloudflare: D1 (data) + KV (photos). Speaks the same small API the website and the manager app already use. */
const T = {
  products: { pk: "id", uuid: 0, j: ["data", "stock", "genders"], b: ["active"], cols: ["id", "data", "stock", "genders", "active", "sort", "updated_at"] },
  orders: { pk: "id", uuid: 1, j: ["items", "pay"], b: ["stock_applied"], cols: ["id", "created_at", "status", "source", "customer_name", "phone", "address", "delivery", "delivery_fee", "subtotal", "total", "note", "items", "stock_applied", "pay"] },
  settings: { pk: "key", j: ["value"], b: [], cols: ["key", "value", "updated_at"] },
  records: { pk: "id", uuid: 1, j: ["data"], b: [], cols: ["id", "kind", "data", "created_at"] },
  secrets: { pk: "key", j: [], b: [], cols: ["key", "value"] },
  web_events: { pk: "id", auto: 1, j: [], b: [], cols: ["id", "created_at", "kind", "vid", "page", "item", "label"] },
  reviews: { pk: "id", auto: 1, j: ["photos"], b: ["approved"], cols: ["id", "created_at", "pid", "name", "rating", "body", "photos", "approved", "source"] },
  cm_subscribers: { pk: "id", auto: 1, j: [], b: [], cols: ["id", "email", "token", "created_at", "unsubscribed_at"] },
  cm_campaigns: { pk: "id", auto: 1, j: ["items"], b: [], cols: ["id", "items", "created_at"] },
  cm_mail_queue: { pk: "id", auto: 1, j: [], b: [], cols: ["id", "campaign_id", "subscriber_id", "sent_at", "tries", "error"] },
  customers: { pk: "id", uuid: 1, j: [], b: [], cols: ["id", "created_at", "name", "email", "phone", "pass", "photo"] }
};
const ADMIN_ONLY = new Set(Object.keys(T));
const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "access-control-allow-origin": "*", "cache-control": "no-store", ...h } });
const E = (m, s = 400) => J({ message: m, error: m, error_description: m }, s);
const now = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const b64u = s => btoa(String.fromCharCode(...new Uint8Array(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const enc = new TextEncoder();

async function hmacKey(env) { return crypto.subtle.importKey("raw", enc.encode(env.JWT_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]) }
async function signJwt(env, claims, ttl) {
  const h = b64u(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" }))), p = b64u(enc.encode(JSON.stringify({ ...claims, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + ttl })));
  const s = await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(h + "." + p));
  return h + "." + p + "." + b64u(s);
}
async function readJwt(env, t) {
  try {
    const [h, p, s] = t.split("."); if (!s) return null;
    const sig = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
    if (!(await crypto.subtle.verify("HMAC", await hmacKey(env), sig, enc.encode(h + "." + p)))) return null;
    const c = JSON.parse(atob(p.replace(/-/g, "+").replace(/_/g, "/")));
    return c.exp * 1000 > Date.now() ? c : null;
  } catch (e) { return null }
}
async function pbkdf2(pw, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 30000 }, k, 256));
}
async function hashPw(pw) { const s = hex(crypto.getRandomValues(new Uint8Array(12))); return "p1$" + s + "$" + await pbkdf2(pw, s) }
async function checkPw(pw, h) { if (!h || h.slice(0, 3) !== "p1$") return false; const [, s, x] = h.split("$"); return (await pbkdf2(pw, s)) === x }
const sha = async s => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));

const dbAll = async (env, sql, p = []) => (await env.DB.prepare(sql).bind(...p).all()).results || [];
const dbRun = (env, sql, p = []) => env.DB.prepare(sql).bind(...p).run();
const dbOne = async (env, sql, p = []) => (await dbAll(env, sql, p))[0] || null;

function outRow(t, r) {
  const o = { ...r };
  for (const c of T[t].j) if (o[c] != null && typeof o[c] === "string") { try { o[c] = JSON.parse(o[c]) } catch (e) { } }
  for (const c of T[t].b) if (o[c] != null) o[c] = !!o[c];
  return o;
}
function inVal(t, c, v) {
  if (v === undefined) return null;
  if (T[t].j.includes(c)) return v == null ? null : JSON.stringify(v);
  if (T[t].b.includes(c)) return v ? 1 : 0;
  if (v && typeof v === "object") return JSON.stringify(v);
  return v;
}
const OPS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };
function where(t, sp, forceActive) {
  const w = [], p = [], cols = T[t].cols;
  for (const [k, raw] of sp) {
    if (["select", "order", "limit", "offset"].includes(k)) continue;
    if (!cols.includes(k)) throw new Error("bad column " + k);
    let [op, ...rest] = raw.split("."); const v = rest.join(".");
    const cast = x => T[t].b.includes(k) ? (x === "true" ? 1 : 0) : x;
    if (op === "is") w.push(k + (v === "null" ? " IS NULL" : v === "true" ? " = 1" : " = 0"));
    else if (op === "in") { const a = v.replace(/^\(|\)$/g, "").split(",").map(x => x.replace(/^"|"$/g, "")); w.push(k + " IN (" + a.map(() => "?").join(",") + ")"); p.push(...a) }
    else if (op === "not") { const [op2, ...r2] = rest; const v2 = r2.join("."); if (op2 === "is" && v2 === "null") w.push(k + " IS NOT NULL"); else if (OPS[op2]) { w.push(k + " <> ?"); p.push(cast(v2)) } else throw new Error("bad filter") }
    else if (OPS[op]) { w.push(k + " " + OPS[op] + " ?"); p.push(cast(v)) }
    else throw new Error("bad filter");
  }
  if (forceActive) w.push("active = 1");
  return { sql: w.length ? " WHERE " + w.join(" AND ") : "", p };
}
function pick(t, sel) {
  if (!sel || sel === "*") return "*";
  const a = sel.split(",").map(s => s.trim()).filter(Boolean);
  if (a.some(c => !T[t].cols.includes(c))) return "*";
  return a.join(",");
}

async function who(env, req) {
  const a = req.headers.get("authorization") || "";
  const c = a.startsWith("Bearer ") ? await readJwt(env, a.slice(7)) : null;
  return c && c.role === "admin" ? c : null;
}

async function rest(env, req, url, path) {
  const admin = await who(env, req);
  const tbl = path.split("/")[0];
  if (tbl === "rpc") return rpc(env, req, path.split("/")[1], admin);
  if (!T[tbl]) return E("not found", 404);
  const t = T[tbl], m = req.method;
  const publicRead = m === "GET" && (tbl === "settings" || tbl === "products");
  if (!admin && !publicRead) return E("login", 401);
  const sp = [...url.searchParams.entries()];
  const forceActive = !admin && tbl === "products";
  try {
    if (m === "GET") {
      const { sql, p } = where(tbl, sp, forceActive);
      let q = "SELECT " + pick(tbl, url.searchParams.get("select")) + " FROM " + tbl + sql;
      const ord = url.searchParams.get("order");
      if (ord) q += " ORDER BY " + ord.split(",").map(o => { const [c, d] = o.split("."); if (!t.cols.includes(c)) throw new Error("bad order"); return c + (d === "desc" ? " DESC" : " ASC") }).join(",");
      const lim = parseInt(url.searchParams.get("limit") || "5000", 10); q += " LIMIT " + Math.min(Math.max(lim, 1), 5000);
      const off = parseInt(url.searchParams.get("offset") || "0", 10); if (off > 0) q += " OFFSET " + off;
      const rows = await dbAll(env, q, p);
      return J(rows.map(r => outRow(tbl, r)), 200, tbl === "products" || tbl === "settings" ? { "cache-control": "no-store" } : {});
    }
    if (m === "POST") {
      const body = await req.json(), arr = Array.isArray(body) ? body : [body], pref = req.headers.get("prefer") || "", merge = /merge-duplicates/.test(pref), out = [];
      for (const r0 of arr) {
        const r = { ...r0 };
        if (t.uuid && !r[t.pk]) r[t.pk] = uuid();
        if (t.cols.includes("created_at") && !r.created_at) r.created_at = now();
        if (tbl === "cm_subscribers" && !r.token) r.token = uuid();
        if (tbl === "orders" && r.status == null) r.status = "pending";
        const ks = Object.keys(r).filter(k => t.cols.includes(k));
        const vs = ks.map(k => inVal(tbl, k, r[k]));
        let q = "INSERT INTO " + tbl + "(" + ks.join(",") + ") VALUES(" + ks.map(() => "?").join(",") + ")";
        if (merge) { const up = ks.filter(k => k !== t.pk); q += " ON CONFLICT(" + t.pk + ") DO " + (up.length ? "UPDATE SET " + up.map(k => k + "=excluded." + k).join(",") : "NOTHING") }
        const res = await dbRun(env, q, vs);
        if (/return=representation/.test(pref)) {
          const id = r[t.pk] != null ? r[t.pk] : res.meta.last_row_id;
          const row = await dbOne(env, "SELECT * FROM " + tbl + " WHERE " + t.pk + "=?", [id]); if (row) out.push(outRow(tbl, row));
        }
      }
      return /return=representation/.test(pref) ? J(out, 201) : new Response(null, { status: 201, headers: { "access-control-allow-origin": "*" } });
    }
    if (m === "PATCH") {
      const body = await req.json(), ks = Object.keys(body).filter(k => t.cols.includes(k) && k !== t.pk);
      if (!ks.length) return new Response(null, { status: 204 });
      const { sql, p } = where(tbl, sp, false);
      await dbRun(env, "UPDATE " + tbl + " SET " + ks.map(k => k + "=?").join(",") + sql, [...ks.map(k => inVal(tbl, k, body[k])), ...p]);
      return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*" } });
    }
    if (m === "DELETE") {
      const { sql, p } = where(tbl, sp, false);
      if (!sql) return E("filter required");
      await dbRun(env, "DELETE FROM " + tbl + sql, p);
      return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*" } });
    }
  } catch (e) { return E(String(e.message || e), 400) }
  return E("method", 405);
}

async function stockMove(env, o, dir) {
  const items = JSON.parse(o.items || "[]");
  for (const it of items) {
    if (it.pre) continue;
    const k = (it.ci ?? 0) + "|" + (it.size ?? "");
    const pr = await dbOne(env, "SELECT stock FROM products WHERE id=?", [it.id]); if (!pr) continue;
    const st = JSON.parse(pr.stock || "{}"); if (!(k in st)) continue;
    const cur = parseInt(st[k] || 0, 10) || 0, q = parseInt(it.qty, 10) || 0;
    st[k] = dir < 0 ? Math.max(0, cur - q) : cur + q;
    await dbRun(env, "UPDATE products SET stock=?,updated_at=? WHERE id=?", [JSON.stringify(st), now(), it.id]);
  }
}

async function setStatus(env, oid, st) {
  const o = await dbOne(env, "SELECT * FROM orders WHERE id=?", [oid]); if (!o) return false;
  if (["confirmed", "delivered"].includes(st) && !o.stock_applied) { await stockMove(env, o, -1); await dbRun(env, "UPDATE orders SET stock_applied=1 WHERE id=?", [oid]) }
  else if (["pending", "cancelled"].includes(st) && o.stock_applied) { await stockMove(env, o, 1); await dbRun(env, "UPDATE orders SET stock_applied=0 WHERE id=?", [oid]) }
  await dbRun(env, "UPDATE orders SET status=? WHERE id=?", [st, oid]);
  return true;
}
/* auto-confirm: the order's payment reference appears in a received money message for at least the total */
async function match(env, oid) {
  const o = await dbOne(env, "SELECT * FROM orders WHERE id=?", [oid]);
  if (!o || o.source === "manual" || o.status !== "pending") return false;
  if (+(JSON.parse(o.pay || "null")?.paid || 0) > 0) return false;
  const rm = String(o.note || "").match(/Pay: [^·]+ · Ref ([^·]+)/); if (!rm) return false;
  const ref = rm[1].trim().replace(/\.+$/, "").toUpperCase();
  if (ref.length < 8 || !/^[A-Z0-9.\-]+$/.test(ref) || !/[0-9]/.test(ref) || /^(260|0)[0-9]{9}$/.test(ref)) return false;
  const re = new RegExp("(^|[^A-Z0-9])" + ref.replace(/\./g, "\\.") + "($|[^A-Z0-9])");
  const all = await dbAll(env, "SELECT * FROM cm_sms ORDER BY received_at DESC");
  const hits = all.filter(x => re.test(String(x.body).toUpperCase()));
  if (hits.some(x => x.used_by)) return false;
  const since = new Date(Date.parse(o.created_at) - 3 * 864e5).toISOString();
  const sms = hits.find(x => x.amount >= o.total && x.received_at > since); if (!sms) return false;
  await dbRun(env, "UPDATE orders SET pay=? WHERE id=?", [JSON.stringify({ method: "Mobile Money", paid: o.total, ref, auto: true }), oid]);
  await dbRun(env, "UPDATE cm_sms SET used_by=? WHERE id=?", [oid, sms.id]);
  await setStatus(env, oid, "confirmed");
  return true;
}

async function rpc(env, req, fn, admin) {
  let a = {}; try { a = await req.json() } catch (e) { }
  const pub = ["place_order", "track_event", "subscribe", "submit_review", "get_reviews", "get_review_photos", "unsubscribe", "cust_signup", "cust_login", "cust_me", "cust_update", "cust_logout", "cm_sms_in"];
  if (!pub.includes(fn) && !admin) return E("login", 401);
  switch (fn) {
    case "get_reviews": {
      const rows = await dbAll(env, "SELECT id,pid,name,rating,body,photos,created_at FROM reviews WHERE approved=1 ORDER BY created_at DESC");
      const o = {}; for (const r of rows) { let np = 0; try { np = JSON.parse(r.photos || "[]").length } catch (e) { } (o[r.pid] = o[r.pid] || []).push({ id: r.id, name: r.name, rating: r.rating, body: r.body, np, at: r.created_at }) }
      return J(o);
    }
    case "get_review_photos": {
      const rows = await dbAll(env, "SELECT id,photos FROM reviews WHERE approved=1 AND pid=?", [a.p || ""]); const o = {};
      for (const r of rows) { const p = JSON.parse(r.photos || "[]"); if (p.length) o[String(r.id)] = p } return J(o);
    }
    case "track_event": {
      const e = a.e; if (!e || !["visit", "page", "click", "love", "view", "bag", "order"].includes(e.k)) return J(null);
      await dbRun(env, "INSERT INTO web_events(created_at,kind,vid,page,item,label) VALUES(?,?,?,?,?,?)", [now(), e.k, String(e.v || "").slice(0, 40), String(e.p || "").slice(0, 120), e.i ? String(e.i).slice(0, 80) : null, e.l ? String(e.l).slice(0, 80) : null]);
      return J(null);
    }
    case "subscribe": {
      const em = String(a.p_email || "").trim().toLowerCase();
      if (!em || em.length > 254 || !/^[^@\s<>,;"]+@[^@\s<>,;"]+\.[a-z]{2,}$/.test(em)) return J("invalid");
      const hr = new Date(Date.now() - 3600e3).toISOString();
      if ((await dbOne(env, "SELECT count(*) n FROM cm_subscribers WHERE created_at>?", [hr])).n >= 60) return J("busy");
      await dbRun(env, "INSERT INTO cm_subscribers(email,token,created_at) VALUES(?,?,?) ON CONFLICT(email) DO UPDATE SET unsubscribed_at=NULL", [em, uuid(), now()]);
      return J("ok");
    }
    case "unsubscribe": { await dbRun(env, "UPDATE cm_subscribers SET unsubscribed_at=COALESCE(unsubscribed_at,?) WHERE token=?", [now(), a.p_token]); return J(true) }
    case "submit_review": {
      const r = a.r || {}, rt = parseInt(r.rating, 10);
      if (!String(r.name || "").trim() || !r.pid || !(rt >= 1 && rt <= 5)) return J(null);
      const ph = Array.isArray(r.photos) ? r.photos.filter(x => JSON.stringify(x).length < 260000).slice(0, 3) : [];
      await dbRun(env, "INSERT INTO reviews(created_at,pid,name,rating,body,photos,approved,source) VALUES(?,?,?,?,?,?,0,'customer')", [now(), String(r.pid).slice(0, 80), String(r.name).trim().slice(0, 60), rt, String(r.body || "").slice(0, 1200), JSON.stringify(ph)]);
      return J(null);
    }
    case "place_order": {
      const pl = a.payload || {}, cfg = JSON.parse((await dbOne(env, "SELECT value FROM settings WHERE key='site'"))?.value || "{}");
      const freeOver = +cfg.freeOver || 2500, feeL = cfg.feeLusaka != null ? +cfg.feeLusaka : 50, feeN = cfg.feeNation != null ? +cfg.feeNation : 150;
      if (!Array.isArray(pl.items) || !pl.items.length || pl.items.length > 30) return E("no items");
      const lines = []; let sub = 0;
      for (const it of pl.items) {
        const pr = await dbOne(env, "SELECT * FROM products WHERE id=? AND active=1", [it.id]); if (!pr) continue;
        const d = JSON.parse(pr.data || "{}"), stock = pr.stock ? JSON.parse(pr.stock) : null;
        const q = Math.max(1, Math.min(99, parseInt(it.qty, 10) || 1)), ci = parseInt(it.ci, 10) || 0, sz = it.size || "", price = +d.price || 0, pre = d.preorder === true || d.preorder === 1 || d.preorder === "1" || d.preorder === "true", k = ci + "|" + sz;
        const base = { id: pr.id, name: d.n, cat: d.cat, ci, colour: (d.col && d.col[ci] && d.col[ci].n) || "", size: sz, price, eta: d.eta || "" };
        if (pre || !stock || !(k in stock)) lines.push({ ...base, qty: q, pre });
        else {
          const av = Math.max(0, parseInt(stock[k] || 0, 10) || 0);
          if (q <= av) lines.push({ ...base, qty: q, pre: false });
          else { if (av > 0) lines.push({ ...base, qty: av, pre: false, split: true }); lines.push({ ...base, qty: q - av, pre: true, split: true }) }
        }
        sub += q * price;
      }
      if (!lines.length) return E("no valid items");
      const del = pl.delivery || "", fee = del === "pickup" ? 0 : del === "lusaka" ? (sub >= freeOver ? 0 : feeL) : del === "nation" ? feeN : 0, id = uuid();
      await dbRun(env, "INSERT INTO orders(id,created_at,source,customer_name,phone,address,delivery,delivery_fee,subtotal,total,note,items,status,stock_applied) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,0)",
        [id, now(), "website", String(pl.name || "").slice(0, 120), String(pl.phone || "").slice(0, 40), String(pl.address || "").slice(0, 300), del, fee, sub, sub + fee, String(pl.note || "").slice(0, 400), JSON.stringify(lines), "pending"]);
      try { await match(env, id) } catch (e) { /* never block a customer's order */ }
      return J(id);
    }
    case "cm_sms_in": {
      const key = await dbOne(env, "SELECT value FROM secrets WHERE key='sms_key'");
      if (!key || String(a.p_secret || "") !== key.value) return E("wrong key", 400);
      const from = String(a.p_from || ""), text = String(a.p_text || "");
      if (!from || /^[0-9]{7,}$/.test(from.replace(/[\s+\-]/g, ""))) return J("ignored: sender");
      if (!text || text.length > 1000 || !/received/i.test(text) || /you have sent/i.test(text)) return J("ignored: not money received");
      const m = text.match(/\b(?:ZMW|ZK|K)\s?([0-9][0-9,]*(?:\.[0-9]{1,2})?)|([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s?(?:ZMW|Kwacha)/i);
      const amt = m ? parseFloat((m[1] || m[2]).replace(/,/g, "")) : null;
      await dbRun(env, "INSERT OR IGNORE INTO cm_sms(sender,body,amount,received_at) VALUES(?,?,?,?)", [from, text, amt, now()]);
      const open = await dbAll(env, "SELECT id FROM orders WHERE status='pending' AND created_at>? ORDER BY created_at", [new Date(Date.now() - 7 * 864e5).toISOString()]);
      for (const o of open) if (await match(env, o.id)) return J("matched");
      return J("saved");
    }
    case "set_order_status": {
      const st = a.new_status; if (!["pending", "confirmed", "delivered", "cancelled"].includes(st)) return E("bad status");
      return (await setStatus(env, a.oid, st)) ? J(null) : E("order not found");
    }
    case "web_stats": {
      const f = a.p_from, t = a.p_to, off = "'+2 hours'", W = "created_at>=? AND created_at<?";
      const c = async (k) => (await dbOne(env, "SELECT count(*) n FROM web_events WHERE " + W + " AND kind=?", [f, t, k])).n;
      const tot = await dbOne(env, "SELECT count(distinct vid) v FROM web_events WHERE " + W, [f, t]);
      const days = await dbAll(env, "SELECT date(created_at," + off + ") d,count(distinct vid) visitors,sum(kind='click') clicks,sum(kind='love') loves FROM web_events WHERE " + W + " GROUP BY 1 ORDER BY 1", [f, t]);
      const pages = await dbAll(env, "SELECT page p,count(*) n FROM web_events WHERE " + W + " AND kind='page' AND page IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 8", [f, t]);
      const items = await dbAll(env, "SELECT item i,sum(kind='view') views,sum(kind='love') loves,sum(kind='click') clicks,sum(kind='bag') bags FROM web_events WHERE " + W + " AND item IS NOT NULL GROUP BY 1 ORDER BY 2 DESC,3 DESC LIMIT 10", [f, t]);
      const labels = await dbAll(env, "SELECT label l,count(*) n FROM web_events WHERE " + W + " AND kind IN ('click','order') AND label IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 10", [f, t]);
      return J({ totals: { visitors: tot.v, visits: await c("visit"), pageviews: await c("page"), clicks: await c("click"), loves: await c("love"), views: await c("view"), bags: await c("bag"), orders: await c("order") }, days, pages, items, labels });
    }
    case "cust_signup": {
      const r = a.r || {}, em = String(r.email || "").trim().toLowerCase(), nm = String(r.name || "").trim(), ph = String(r.phone || "").trim(), pw = String(r.password || "");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em) || nm.length < 2 || pw.length < 6 || pw.length > 72) return J({ error: "invalid" });
      if (await dbOne(env, "SELECT 1 x FROM customers WHERE lower(email)=?", [em])) return J({ error: "exists" });
      const id = uuid(); await dbRun(env, "INSERT INTO customers(id,created_at,name,email,phone,pass) VALUES(?,?,?,?,?,?)", [id, now(), nm.slice(0, 60), em.slice(0, 120), ph.slice(0, 30), await hashPw(pw)]);
      return J({ token: await newSession(env, id), name: nm.slice(0, 60), email: em.slice(0, 120), phone: ph.slice(0, 30) });
    }
    case "cust_login": {
      const r = a.r || {}, u = await dbOne(env, "SELECT * FROM customers WHERE lower(email)=?", [String(r.email || "").trim().toLowerCase()]);
      if (!u || !(await checkPw(String(r.password || ""), u.pass))) return J({ error: "bad" });
      return J({ token: await newSession(env, u.id), name: u.name, email: u.email, phone: u.phone, photo: u.photo || "" });
    }
    case "cust_me": { const c = await custOf(env, a.t); return J(c ? { name: c.name, email: c.email, phone: c.phone, photo: c.photo || "" } : { error: "expired" }) }
    case "cust_update": {
      const r = a.r || {}, c = await custOf(env, r.t); if (!c) return J({ error: "expired" });
      const nm = String(r.name || "").trim(), ph = String(r.phone || "").trim();
      if (nm.length >= 2) await dbRun(env, "UPDATE customers SET name=?,phone=? WHERE id=?", [nm.slice(0, 60), ph.slice(0, 30), c.id]);
      if ("photo" in r) { const p = r.photo; if (!p) await dbRun(env, "UPDATE customers SET photo=NULL WHERE id=?", [c.id]); else if (/^data:image\//.test(p) && p.length < 200000) await dbRun(env, "UPDATE customers SET photo=? WHERE id=?", [p, c.id]) }
      const u = await dbOne(env, "SELECT * FROM customers WHERE id=?", [c.id]); return J({ name: u.name, email: u.email, phone: u.phone, photo: u.photo || "" });
    }
    case "cust_logout": { await dbRun(env, "DELETE FROM customer_sessions WHERE token_hash=?", [await sha(String(a.t || ""))]); return J(null) }
  }
  return E("unknown function " + fn, 404);
}
async function newSession(env, cid) {
  const t = hex(crypto.getRandomValues(new Uint8Array(24)));
  await dbRun(env, "DELETE FROM customer_sessions WHERE created_at<?", [new Date(Date.now() - 90 * 864e5).toISOString()]);
  await dbRun(env, "INSERT INTO customer_sessions(token_hash,cid,created_at) VALUES(?,?,?)", [await sha(t), cid, now()]);
  return t;
}
async function custOf(env, t) {
  return dbOne(env, "SELECT c.* FROM customer_sessions s JOIN customers c ON c.id=s.cid WHERE s.token_hash=? AND s.created_at>?", [await sha(String(t || "")), new Date(Date.now() - 90 * 864e5).toISOString()]);
}

async function auth(env, req, url) {
  const g = url.searchParams.get("grant_type"); let b = {}; try { b = await req.json() } catch (e) { }
  const mk = async email => J({ access_token: await signJwt(env, { role: "admin", email, sub: "admin" }, 3600), refresh_token: await signJwt(env, { role: "admin", email, typ: "r" }, 60 * 864e5), token_type: "bearer", expires_in: 3600 });
  if (g === "password") {
    const em = String(b.email || "").trim().toLowerCase(), pw = String(b.password || "");
    const fk = "fail:" + Math.floor(Date.now() / 9e5), fails = +((await dbOne(env, "SELECT value FROM secrets WHERE key=?", [fk]))?.value || 0);
    if (fails >= 10) return E("Too many tries. Wait 15 minutes.", 429);
    const rec = await dbOne(env, "SELECT value FROM secrets WHERE key='admin_login'");
    if (rec) { const o = JSON.parse(rec.value); if (o.email === em && await checkPw(pw, o.hash)) return mk(em) }
    await dbRun(env, "INSERT INTO secrets(key,value) VALUES(?,'1') ON CONFLICT(key) DO UPDATE SET value=CAST(value AS INTEGER)+1", [fk]);
    return E("Wrong email or password", 400);
  }
  if (g === "refresh_token") { const c = await readJwt(env, b.refresh_token || ""); if (c && c.typ === "r" && c.role === "admin") return mk(c.email); return E("invalid refresh token", 400) }
  return E("bad request");
}

/* Old photos stay locked in Supabase while it is over its limit. Each one is copied into KV the first time it can be read. */
const OLD = "https://woagwogqsagtkkthuvhg.supabase.co/storage/v1/object/public/product-photos/";
const typeOf = k => /\.png$/i.test(k) ? "image/png" : /\.webp$/i.test(k) ? "image/webp" : /\.mp4$/i.test(k) ? "video/mp4" : /\.webm$/i.test(k) ? "video/webm" : "image/jpeg";
async function copyOld(env, key) {
  const r = await fetch(OLD + key);
  if (!r.ok) return { status: r.status };
  const body = await r.arrayBuffer(), type = r.headers.get("content-type") || typeOf(key);
  await env.PHOTOS.put(key, body, { metadata: { type, size: body.byteLength } });
  return { status: 200, body, type };
}
async function storage(env, req, url, path) {
  const m = req.method, mt = path.match(/^object\/public\/product-photos\/(p\/[A-Za-z0-9._-]+)$/);
  if (mt && (m === "GET" || m === "HEAD")) {
    const key = mt[1];
    let { value, metadata } = await env.PHOTOS.getWithMetadata(key, "arrayBuffer"), type = metadata?.type || typeOf(key);
    if (!value) { const c = await copyOld(env, key).catch(() => ({})); if (!c.body) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } }); value = c.body; type = c.type }
    return new Response(value, { headers: { "content-type": type, "cache-control": "public, max-age=31536000, immutable", "access-control-allow-origin": "*" } });
  }
  if (!(await who(env, req))) return E("login", 401);
  const up = path.match(/^object\/product-photos\/(.+)$/);
  if (up && (m === "POST" || m === "PUT")) {
    const key = decodeURIComponent(up[1]); if (!/^p\/[A-Za-z0-9._-]+$/.test(key)) return E("bad path");
    const body = await req.arrayBuffer(), type = req.headers.get("content-type") || typeOf(key);
    await env.PHOTOS.put(key, body, { metadata: { type, size: body.byteLength } });
    return J({ Key: "product-photos/" + key });
  }
  if (path === "object/list/product-photos" && m === "POST") {
    const b = await req.json().catch(() => ({})), pre = (b.prefix || "p").replace(/\/?$/, "/"), off = +b.offset || 0;
    const l = await env.PHOTOS.list({ prefix: pre, limit: 1000 });
    return J(l.keys.slice(off, off + (b.limit || 500)).map(k => ({ name: k.name.slice(pre.length), metadata: { size: k.metadata?.size || 0 } })));
  }
  return E("not found", 404);
}
/* hourly: bring over the photos the store uses, 20 at a time */
async function recover(env) {
  const rows = await dbAll(env, "SELECT data t FROM products UNION ALL SELECT value t FROM settings");
  const used = new Set(); for (const r of rows) for (const m of String(r.t).matchAll(/product-photos\/(p\/[A-Za-z0-9._-]+)/g)) used.add(m[1]);
  const have = new Set((await env.PHOTOS.list({ prefix: "p/", limit: 1000 })).keys.map(k => k.name));
  let done = 0;
  for (const key of used) {
    if (have.has(key)) continue;
    const c = await copyOld(env, key);
    if (c.status === 402 || ++done >= 20) break;
  }
}

/* one-time page where the owner chooses the manager app password; closes for good once set */
async function setup(env, req, url) {
  const page = (body, s = 200) => new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CATTLEMAN login</title><body style="font-family:system-ui;max-width:360px;margin:40px auto;padding:0 20px"><h2>CATTLEMAN manager login</h2>' + body, { status: s, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } });
  const key = url.searchParams.get("key") || "";
  if (!env.SETUP_KEY || key !== env.SETUP_KEY) return page("<p>This link is not valid.</p>", 404);
  if (await dbOne(env, "SELECT 1 x FROM secrets WHERE key='admin_login'")) return page('<p>Your password is already set. <a href="/admin/">Open the manager app</a></p>');
  const form = msg => page(msg + '<form method="post"><p>Email<br><input name="email" type="email" required style="width:100%;padding:10px"></p><p>New password (8 or more characters)<br><input name="password" type="password" minlength="8" required style="width:100%;padding:10px"></p><button style="padding:12px 24px">Save</button></form>');
  if (req.method !== "POST") return form("");
  const f = await req.formData(), email = String(f.get("email") || "").trim().toLowerCase(), pw = String(f.get("password") || "");
  if (!email || pw.length < 8) return form("<p>Use an email and at least 8 characters.</p>");
  await dbRun(env, "INSERT OR IGNORE INTO secrets(key,value) VALUES('admin_login',?)", [JSON.stringify({ email, hash: await hashPw(pw) })]);
  return page('<p>Saved. <a href="/admin/">Open the manager app</a></p>');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    if (req.method === "OPTIONS" && /^\/(rest|auth|storage|functions)\//.test(p)) return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS" } });
    try {
      if (p.startsWith("/rest/v1/")) return await rest(env, req, url, p.slice(9));
      if (p.startsWith("/auth/v1/token")) return await auth(env, req, url);
      if (p.startsWith("/storage/v1/")) return await storage(env, req, url, p.slice(12));
      if (p === "/setup-login") return await setup(env, req, url);
      if (p.startsWith("/functions/v1/newsletter")) {
        const tok = url.searchParams.get("u");
        if (tok) { await dbRun(env, "UPDATE cm_subscribers SET unsubscribed_at=COALESCE(unsubscribed_at,?) WHERE token=?", [now(), tok]); return new Response("You are unsubscribed from CATTLEMAN emails.") }
        return J({ configured: false });
      }
    } catch (e) { return E(String(e && e.message || e), 500) }
    return env.ASSETS.fetch(req);
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(recover(env)) }
};
export { T };
