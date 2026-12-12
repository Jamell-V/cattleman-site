/* Stock purchases: dollars or yuan to kwacha, what was bought, on the way / received,
   deposits, extra costs, and "did I get my money back?".
   A purchase is a record of kind "purchase". Every time money leaves, a Stock expense
   carrying the same `bid` is saved too, so money is counted once, on the day it was paid. */
"use strict";
const BCUR = { ZMW: ["Kwacha", "K"], USD: ["US dollar", "$"], CNY: ["Chinese yuan", "¥"] };
const bR = x => Math.round((+x || 0) * 100) / 100;
const bKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const bCurN = (c, x) => (c === "ZMW" ? "ZMW " : BCUR[c][1]) + n2(x);
const bLast = () => { try { return BCUR[localStorage.getItem("cm_buycur")] ? localStorage.getItem("cm_buycur") : "USD" } catch (e) { return "USD" } };
const bNum = v => +String(v ?? "").replace(/,/g, "") || 0;
const bQty = n => n + (n === 1 ? " item" : " items");

/* ---------- sums ---------- */
const bPaid = P => sum(P.pays || [], x => x.amt);
const bOwed = P => Math.max(0, bR(P.total - bPaid(P)));
const bSpent = P => sum(P.pays || [], x => x.zmw) + sum(P.charges || [], x => x.zmw);
const bFull = P => bSpent(P) + bOwed(P) * P.rate; /* everything it costs, in kwacha */
/* what one good unit of each line really costs, extra costs shared by value */
function bCosts(P) {
  const L = P.items || [], priced = sum(L, l => l.price > 0 ? l.qty * l.price : 0), loose = sum(L, l => l.price > 0 ? 0 : l.qty);
  const each = loose ? Math.max(0, P.total - priced) / loose : 0, base = L.map(l => l.qty * (l.price > 0 ? +l.price : each)), all = sum(base, x => x), n = sum(L, l => l.qty), full = bFull(P), out = {};
  L.forEach((l, i) => { const share = all ? base[i] / all : l.qty / (n || 1), good = l.qty - (l.lost || 0); out[l.k] = { line: share * full, unit: good > 0 ? bR(share * full / good) : 0 } });
  return out;
}
const bLeft = l => Math.max(0, l.qty - (l.got || 0) - (l.lost || 0));
const bOnWay = P => { const c = bCosts(P); return sum(P.items || [], l => bLeft(l) * c[l.k].unit) };
const bState = P => { const L = P.items || [], left = sum(L, bLeft), got = sum(L, l => l.got || 0); return !left ? ["ok", "Received"] : got ? ["partial", "Part received"] : ["blue", "On the way"] };
/* goods that never arrived at all count against profit on the day they are written off */
const lossCost = (a, b) => sum(S.rec.purchase || [], P => { const c = bCosts(P), t = +new Date((P.lostDate || P.date) + "T12:00"); return t >= a && t < b ? sum(P.items || [], l => l.qty && l.lost >= l.qty ? c[l.k].line : 0) : 0 });
const bFind = bid => (S.rec.purchase || []).find(x => x.bid === bid);
const bName = P => P.supplier || [...new Set((P.items || []).map(l => l.name))].join(", ") || "Stock purchase";

/* ---------- money back ---------- */
/* newest stock is what is still on the shelf; older stock is taken to have sold first */
function bBack(P) {
  let sold = 0, money = 0, left = 0, worth = 0;
  (P.items || []).forEach(l => {
    const p = l.pid && prodOf(l.pid); if (!p || !l.got) return;
    let rem = +(p.stock?.[l.ci + "|" + l.size] || 0), mine = null;
    S.rec.batch.filter(x => x.pid === p.id && +x.ci === +l.ci && x.size === l.size).sort((a, b) => (b.date + b.created_at).localeCompare(a.date + a.created_at)).forEach(x => {
      const av = Math.min(+x.qty, rem); rem -= av; if (x.bid === P.bid && x.k === l.k) { mine ||= { qty: 0, av: 0, from: x.created_at }; mine.qty += +x.qty; mine.av += av }
    });
    if (!mine) return;
    let units = 0, rev = 0;
    S.orders.forEach(o => { if (!COUNTED.includes(o.status) || o.created_at < mine.from) return; (o.items || []).forEach(i => { if (i.id === p.id && +(i.ci || 0) === +l.ci && i.size === l.size) { units += +i.qty; rev += i.qty * i.price } }) });
    const s = Math.min(mine.qty - mine.av, units);
    sold += s; money += units ? s * rev / units : 0; left += mine.av; worth += mine.av * (+p.price || 0);
  });
  return { sold, money, left, worth };
}

/* ---------- the expense form ---------- */
function bInit(d) {
  const r = d.r; if (d.binit) return; d.binit = 1;
  if (!r.id) { r.cur ||= r.cat === "Stock" ? bLast() : "ZMW"; d.buy = { lines: [], charges: [], full: "", showFull: false, status: "way", supplier: "" } }
  else r.cur ||= "ZMW";
  if (r.cur !== "ZMW") bRate(d);
}
function bRate(d) {
  const r = d.r; if (r.cur === "ZMW") return;
  if (!r.rateOwn && !(r.id && r.rate) && fxZ(r.cur)) r.rate = +fxZ(r.cur).toFixed(4);
  const had = FX.at;
  fxLoad(false).then(() => { if (S.sheet?.d === d && FX.at !== had && !r.rateOwn && !(r.id && r.rate) && fxZ(r.cur)) { r.rate = +fxZ(r.cur).toFixed(4); keepSheet() } });
}
/* typed lines into one row per size */
function bFlat(buy) {
  const out = [];
  buy.lines.forEach(x => Object.entries(x.q).forEach(([size, q]) => {
    const qty = Math.floor(bNum(q)); if (qty <= 0) return;
    const p = x.pid !== "new" && prodOf(x.pid);
    out.push({ k: bKey(), pid: x.pid === "new" ? "" : x.pid, name: p ? p.n : (x.name || "").trim(), cat: p ? p.cat : x.cat, ci: +x.ci || 0, colour: p ? p.col[x.ci]?.n : ((x.colour || "").trim() || "Black"), size, qty, price: bNum(x.price), got: 0, lost: 0 });
  }));
  return out;
}
function bCalc(d) {
  const r = d.r, buy = d.buy, L = bFlat(buy), sumL = sum(L, l => l.qty * l.price), allP = L.length && L.every(l => l.price > 0);
  const typed = r.cur === "ZMW" ? r.amount : r.famt, blank = typed === "" || typed === undefined || typed === null;
  const full = buy.showFull ? bNum(buy.full) : 0;
  const paid = blank ? (allP && !full ? sumL : 0) : bNum(typed);
  const total = bR(full > 0 ? Math.max(full, paid) : Math.max(sumL, paid));
  const rate = r.cur === "ZMW" ? 1 : bNum(r.rate);
  const charges = buy.charges.filter(c => bNum(c.amt) > 0).map(c => { const cur = c.cur || "ZMW", rt = cur === "ZMW" ? 1 : cur === r.cur ? rate : fxZ(cur); return { t: (c.t || "").trim() || "Other cost", amt: bNum(c.amt), cur, rate: rt, zmw: bR(bNum(c.amt) * rt) } });
  return { L, sumL, allP, paid: bR(paid), total, rate, charges, blank, qty: sum(L, l => l.qty) };
}
function bSummary(d) {
  const c = bCalc(d), cur = d.r.cur, owed = bR(c.total - c.paid), ch = sum(c.charges, x => x.zmw), all = c.total * c.rate + ch;
  if (!c.L.length) return "";
  return `<div class="card bsum"><div class="kv"><span>Items</span><b>${c.qty}</b></div><div class="kv"><span>Goods</span><b>${bCurN(cur, c.total)}</b></div>
  <div class="kv"><span>Paying now</span><b>${bCurN(cur, c.paid)}</b></div>${owed > 0 ? `<div class="kv"><span>Still to pay supplier</span><b class="neg">${bCurN(cur, owed)}</b></div>` : ""}
  ${ch ? `<div class="kv"><span>Extra costs</span><b>ZMW ${n2(ch)}</b></div>` : ""}<div class="kv t"><span>Real cost</span><b>ZMW ${n2(all)}</b></div>${c.qty ? `<div class="kv"><span>About each</span><b>ZMW ${n2(all / c.qty)}</b></div>` : ""}</div>`;
}
const bConvText = d => { const r = d.r, c = d.buy ? bCalc(d) : null, amt = c ? c.paid : bNum(r.famt); return bNum(r.rate) > 0 ? "= ZMW " + n2(amt * bNum(r.rate)) : "Type the rate below" };
function bAmountHTML(d) {
  const r = d.r, cur = r.cur, lines = d.buy ? bCalc(d) : null, ph = lines && lines.blank && lines.paid ? n2(lines.paid) : "0.00";
  return `<div class="exh"><span class="exc">${ic("exp")}</span><small>${d.buy && r.cat === "Stock" ? "Money paid now" : "Amount"}</small>
  <div class="bseg">${Object.entries(BCUR).map(([k, v]) => `<button class="${cur === k ? "on" : ""}" data-bact="cur" data-v="${k}">${v[1]} ${k}</button>`).join("")}</div>
  <div class="amt"><span>${cur}</span>${cur === "ZMW" ? `<input type="number" inputmode="decimal" min="0" placeholder="${ph.replace(/,/g, "")}" data-rf="amount" value="${esc(r.amount ?? "")}">` : `<input type="number" inputmode="decimal" min="0" placeholder="${ph.replace(/,/g, "")}" data-bf="famt" value="${esc(r.famt ?? "")}">`}</div>
  ${cur === "ZMW" ? "" : `<b class="bconv" id="bconv">${bConvText(d)}</b><div class="brate"><span>1 ${cur} =</span><input type="number" inputmode="decimal" min="0" data-bf="rate" value="${esc(r.rate ?? "")}" aria-label="Exchange rate"><span>ZMW</span></div>
  <small class="bnote">${r.rateOwn ? `Your own rate · <button data-bact="live">use today's rate</button>` : r.id ? "Rate saved with this expense" : FX.at ? "Today's rate, updated " + fxTime(FX.at) + ". Change it if you got a different one." : "Getting today's rate…"}</small>`}</div>`;
}
function bLineHTML(x, i, cur) {
  const nw = x.pid === "new", p = !nw && prodOf(x.pid); if (!nw && !p) return "";
  const sizes = nw ? SIZESETS[x.cat] : SIZE_ORDER(p, [...new Set([...colSizes(p, x.ci), ...Object.keys(x.q)])]);
  return `<div class="card bline"><div class="bhead"><span class="th" style="${nw ? "background:var(--pri-soft)" : thumb(p)}"></span><span class="m"><b>${nw ? "New item" : esc(p.n)}</b><small>${nw ? "Not in your shop yet" : esc(catName(p.cat))}</small></span><button class="bx" data-bact="dline" data-v="${i}" aria-label="Remove item">${ic("x")}</button></div>
  ${nw ? `<label class="f"><span>Name</span><input type="text" data-bf="name:${i}" value="${esc(x.name || "")}" placeholder="e.g. Brown leather belt"></label>
  <div class="bgrid2"><label class="f"><span>Category</span><select data-bf="cat:${i}">${CATLIST.map(c => `<option value="${esc(c.id)}" ${x.cat === c.id ? "selected" : ""}>${esc(c.n)}</option>`).join("")}</select></label><label class="f"><span>Colour</span><input type="text" data-bf="colour:${i}" value="${esc(x.colour || "")}" placeholder="Black"></label></div>`
      : p.col.length > 1 ? `<label class="f"><span>Colour</span><select data-bf="ci:${i}">${p.col.map((c, ci) => `<option value="${ci}" ${+x.ci === ci ? "selected" : ""}>${esc(c.n)}</option>`).join("")}</select></label>` : ""}
  <span class="blab">How many of each size</span><div class="bsizes">${sizes.map(s => `<label><small>${esc(s)}</small><input type="number" inputmode="numeric" min="0" placeholder="0" data-bf="q:${i}:${esc(s)}" value="${esc(x.q[s] ?? "")}"></label>`).join("")}</div>
  <label class="f"><span>Price for one, in ${cur} (optional)</span><input type="number" inputmode="decimal" min="0" data-bf="price:${i}" value="${esc(x.price ?? "")}" placeholder="Leave empty to share the amount"></label></div>`;
}
function bItemsHTML(d) {
  if (!d.buy || d.r.cat !== "Stock") return "";
  const b = d.buy, cur = d.r.cur;
  return `<div class="sech"><h2>What did you buy?</h2></div>
  ${b.lines.map((x, i) => bLineHTML(x, i, cur)).join("")}
  <button class="btn line wide badd" data-bact="pick">${ic("plus")}${b.lines.length ? "Add another item or colour" : "Choose items"}</button>
  ${b.lines.length ? `<label class="f"><span>Bought from (optional)</span><input type="text" data-bf="supplier" value="${esc(b.supplier)}" placeholder="Supplier name"></label>
  ${b.showFull ? `<label class="f"><span>Full price of the goods, in ${cur}</span><input type="number" inputmode="decimal" min="0" data-bf="full" value="${esc(b.full)}" placeholder="What the whole order costs"></label>` : `<button class="blink" data-bact="full">I only paid a deposit</button>`}
  ${b.charges.map((c, i) => `<div class="bcharge"><input type="text" data-bf="ct:${i}" value="${esc(c.t)}" placeholder="Transport, customs…" aria-label="Cost name"><input type="number" inputmode="decimal" min="0" data-bf="ca:${i}" value="${esc(c.amt)}" placeholder="0.00" aria-label="Cost amount"><select data-bf="cc:${i}">${[...new Set(["ZMW", cur])].map(k => `<option ${c.cur === k ? "selected" : ""}>${k}</option>`).join("")}</select><button class="bx" data-bact="dcharge" data-v="${i}" aria-label="Remove cost">${ic("x")}</button></div>`).join("")}
  <button class="blink" data-bact="charge">+ Add transport, customs or another cost</button>
  <span class="blab">Where are the goods?</span><div class="bseg wide"><button class="${b.status === "way" ? "on" : ""}" data-bact="status" data-v="way">On the way</button><button class="${b.status === "here" ? "on" : ""}" data-bact="status" data-v="here">Already here</button></div>
  <div id="bsum">${bSummary(d)}</div>` : `<p class="hint">Optional. Add the items and the app remembers where this money went, and fills in your stock when they arrive.</p>`}`;
}

/* ---------- saving ---------- */
async function bSaveExpense(btn, d) {
  const r = d.r, stock = r.cat === "Stock", c = d.buy ? bCalc(d) : null, withItems = stock && c && d.buy.lines.length > 0;
  const rate = r.cur === "ZMW" ? 1 : bNum(r.rate);
  if (!(rate > 0)) return toast("Enter the exchange rate");
  if (withItems) {
    if (!c.L.length) return toast("Type how many of each size you bought");
    if (c.L.some(l => !l.name)) return toast("Give the new item a name");
    if (!(c.total > 0)) return toast("Enter the money you paid");
    if (d.buy.showFull && bNum(d.buy.full) > 0 && bNum(d.buy.full) < c.paid) return toast("The full price is less than what you paid");
  }
  const amt = withItems ? c.paid : bNum(r.cur === "ZMW" ? r.amount : r.famt);
  if (!withItems && !(amt > 0)) return toast("Enter the amount");
  btn.disabled = true;
  const rec = { id: r.id, date: r.date || todayStr(), cat: r.cat, method: r.method || "Cash", note: r.note || "", amount: bR(amt * rate) };
  if (r.receipt) rec.receipt = r.receipt;
  if (r.cur !== "ZMW") { rec.cur = r.cur; rec.famt = bR(amt); rec.rate = rate }
  if (!r.id) { delete rec.id; try { if (stock) localStorage.setItem("cm_buycur", r.cur) } catch (e) { } }
  if (!withItems) { await api.saveRecord("expense", rec); await reloadRec("expense"); S.sheet = null; toast("Saved"); render(); return }
  const bid = bKey(), names = [...new Set(c.L.map(l => l.name))].join(", ");
  const P = { bid, date: rec.date, supplier: (d.buy.supplier || "").trim(), note: rec.note, cur: r.cur, rate, total: c.total, items: c.L,
    pays: amt > 0 ? [{ id: bKey(), date: rec.date, amt: bR(amt), zmw: rec.amount, rate, method: rec.method }] : [],
    charges: c.charges.map(x => ({ ...x, id: bKey(), date: rec.date })) };
  await api.saveRecord("purchase", P);
  if (amt > 0) await api.saveRecord("expense", { ...rec, bid, note: rec.note || names });
  for (const x of P.charges) await api.saveRecord("expense", { date: rec.date, cat: "Stock", method: rec.method, note: x.t + " · " + names, amount: x.zmw, bid });
  await reloadRec("purchase"); await reloadRec("expense");
  S.sheet = null;
  if (d.buy.status === "here") await bReceive(bid, Object.fromEntries(P.items.map(l => [l.k, l.qty])), false);
  S.tab === "exp" || S.tab === "products" || S.tab === "home" || (S.tab = "exp");
  if (S.stack.at(-1)?.id !== "buy") push({ id: "buy", bid }); else { S.stack.at(-1).bid = bid; render() }
  toast(d.buy.status === "here" ? "Saved. Stock updated." : "Saved. Tap Received when the goods arrive.");
}

/* make the shop product for items that were typed in as new */
async function bMakeProducts(P, lines, extra) {
  const groups = {};
  lines.filter(l => !l.pid).forEach(l => (groups[l.name.toLowerCase() + "|" + l.cat] ||= []).push(l));
  for (const g of Object.values(groups)) {
    const all = P.items.filter(l => !l.pid && l.name.toLowerCase() === g[0].name.toLowerCase() && l.cat === g[0].cat);
    const p = blankProduct(g[0].cat), cols = [...new Set(all.map(l => l.colour))];
    p.n = g[0].name; p.active = false; Object.assign(p, extra || {});
    p.col = cols.map(n => { const h = namedColour(n)?.[1] || "#262320"; return { n, f: familyOf(namedColour(n)?.[0] || nearColour(h)), c: h, a: "#d3b88c", img: [] } });
    p.sz = SIZE_ORDER(p, [...new Set(all.map(l => l.size))]);
    p.stock = {}; p.col.forEach((c, ci) => p.sz.forEach(s => { p.stock[ci + "|" + s] = 0 }));
    let id = slug(p.n) || "product", k = 2; while (S.products.some(x => x.id === id)) id = (slug(p.n) || "product") + "-" + k++; p.id = id; delete p._new;
    await api.saveProduct(p); S.products.push(p);
    all.forEach(l => { l.pid = id; l.ci = cols.indexOf(l.colour) });
  }
}
/* keep batch and product costs right after a later payment or extra cost */
async function bSyncCost(P) {
  const c = bCosts(P), touched = {};
  const mine = S.rec.batch.filter(x => x.bid === P.bid);
  for (const x of mine) { const u = c[x.k]?.unit; if (u > 0 && +x.cost !== u) { await api.saveRecord("batch", { ...x, cost: u }); touched[x.pid] = 1 } }
  for (const pid of Object.keys(touched)) { const p = prodOf(pid), L = mine.filter(x => x.pid === pid); if (p) await api.saveProduct({ ...structuredClone(p), cost: bR(sum(L, x => x.qty * (c[x.k]?.unit || x.cost)) / sum(L, x => x.qty)) }) }
  if (Object.keys(touched).length) { await reloadRec("batch"); await reloadAll() }
}
async function bReceive(bid, qty, lost) {
  await reloadAll(); await reloadRec("purchase");
  const P = structuredClone(bFind(bid)); if (!P) return;
  const got = {};
  P.items.forEach(l => { const q = Math.min(bLeft(l), Math.max(0, Math.floor(+qty[l.k] || 0))); got[l.k] = q; if (lost && bLeft(l) > q) { l.lost = (l.lost || 0) + bLeft(l) - q; P.lostDate = todayStr() } });
  const arriving = P.items.filter(l => got[l.k] > 0);
  await bMakeProducts(P, arriving);
  const cost = bCosts({ ...P }), byP = {};
  arriving.forEach(l => (byP[l.pid] ||= []).push(l));
  for (const [pid, lines] of Object.entries(byP)) {
    const cur = prodOf(pid);
    if (!cur) { toast(lines[0].name + " was deleted from the shop, so its stock was not added"); lines.forEach(l => l.got = (l.got || 0) + got[l.k]); continue }
    const p = structuredClone(cur);
    if (!tracked(p)) { p.stock = {}; p.col.forEach((c, ci) => p.sz.forEach(s => { p.stock[ci + "|" + s] = 0 })) }
    let n = 0, val = 0;
    lines.forEach(l => {
      n += got[l.k]; val += got[l.k] * cost[l.k].unit;
      if (!p.sz.includes(l.size)) p.sz = SIZE_ORDER(p, [...p.sz, l.size]);
      const col = p.col[l.ci]; if (col?.sz && !col.sz.includes(l.size)) col.sz = SIZE_ORDER(p, [...col.sz, l.size]);
      const k = l.ci + "|" + l.size; p.stock[k] = (+p.stock[k] || 0) + got[l.k];
      l.got = (l.got || 0) + got[l.k];
    });
    if (val > 0) p.cost = bR(val / n); /* average of what just arrived */
    if (p.preorder) { p.preorder = 0; p.eta = ""; p.isNew = 1 }
    await api.saveProduct(p);
    await api.saveRecord("purchase", P); /* saved straight away so a retry never adds the same goods twice */
    for (const l of lines) await api.saveRecord("batch", { pid, ci: l.ci, colour: l.colour, size: l.size, qty: got[l.k], cost: cost[l.k].unit, date: todayStr(), supplier: P.supplier, bid, k: l.k });
  }
  await api.saveRecord("purchase", P);
  await reloadRec("purchase"); await reloadRec("batch"); await reloadAll();
  await bSyncCost(bFind(bid));
}

/* ---------- screens ---------- */
function bCard() {
  const L = S.rec.purchase || [], way = sum(L, bOnWay), owe = sum(L, P => bOwed(P) * (fxZ(P.cur) || P.rate));
  return `<button class="note bcard" data-act="page" data-v="buys"><span class="ic t-v">${ic("truck")}</span><span><b>Stock purchases</b><small>${way || owe ? [way ? "ZMW " + mk(way) + " on the way" : "", owe ? "you owe ZMW " + mk(owe) : ""].filter(Boolean).join(" · ") : "What you bought and where the money went"}</small></span>${ic("chev")}</button>`;
}
const bHomeNote = () => (S.rec.purchase || []).some(P => bOwed(P) > 0 || sum(P.items, bLeft)) ? bCard() : "";
function buysPage() {
  const L = [...(S.rec.purchase || [])].sort((a, b) => (b.date + b.created_at).localeCompare(a.date + a.created_at)), f = S.bfil || "all";
  const way = sum(L, bOnWay), owe = sum(L, P => bOwed(P) * (fxZ(P.cur) || P.rate));
  if (owe) fxLoad(false);
  const list = L.filter(P => f === "all" || (f === "way" ? sum(P.items, bLeft) > 0 : f === "owe" ? bOwed(P) > 0 : !sum(P.items, bLeft)));
  return pageBar("Purchases", `<button class="pbtn" data-bact="new">${ic("plus")}Buy stock</button>`) + `<main>
  <div class="card bstats"><div><small>Money on the way</small><b>ZMW ${mk(way)}</b></div><div><small>You still owe</small><b class="${owe ? "neg" : ""}">ZMW ${mk(owe)}</b></div></div>
  <div class="chips bfil" style="margin-top:14px">${[["all", "All"], ["way", "On the way"], ["owe", "Owing"], ["done", "Received"]].map(([k, l]) => `<button class="chip ${f === k ? "on" : ""}" data-bact="filter" data-v="${k}">${l}</button>`).join("")}</div>
  <div class="card flush" style="margin-top:14px">${list.map(P => { const [t, s] = bState(P), o = bOwed(P), p = prodOf(P.items[0]?.pid); return `<button class="row prow" data-bact="open" data-v="${P.bid}"><span class="th" style="${p ? thumb(p) : "background:var(--pri-soft)"}"></span><span class="m"><b class="pn">${esc(bName(P))}</b><small>${new Date(P.date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · ${bQty(sum(P.items, l => l.qty))} · ZMW ${mk(bFull(P))}</small><span class="bpills"><span class="pill ${t}">${s}</span>${o ? `<span class="pill over">Owe ${bCurN(P.cur, o)}</span>` : ""}</span></span></button>` }).join("") || emptyBox("truck", L.length ? "Nothing here" : "No purchases yet", L.length ? "" : "<p>Tap + Buy stock when you spend money on goods.</p>")}</div></main>`;
}
function buyPage(sc) {
  const P = bFind(sc.bid); if (!P) return pageBar("Purchase") + `<main>${emptyBox("truck", "This purchase was removed")}</main>`;
  const [t, s] = bState(P), owed = bOwed(P), left = sum(P.items, bLeft), cost = bCosts(P), got = sum(P.items, l => l.got || 0), full = bFull(P);
  let back = "";
  if (got) {
    const b = bBack(P), pct = full ? Math.min(100, b.money / full * 100) : 0;
    back = `<div class="sech"><h2>Did I get my money back?</h2></div><div class="card"><div class="bbar"><i style="width:${pct}%"></i></div>
    <p class="bverdict">${b.money >= full && full ? `Yes. Money back, plus <b>ZMW ${mk(b.money - full)}</b> on top.` : `Not yet. <b>ZMW ${mk(full - b.money)}</b> to go.`}</p>
    <div class="kv"><span>This purchase cost</span><b>ZMW ${mk(full)}</b></div><div class="kv"><span>Sold so far (${b.sold})</span><b>ZMW ${mk(b.money)}</b></div><div class="kv"><span>Still on the shelf (${b.left}), at your price</span><b>ZMW ${mk(b.worth)}</b></div></div>`;
  }
  /* one button per product that still needs a photo, a price or a pre-order listing */
  const seen = new Set(), todo = [];
  P.items.forEach(l => {
    const p = l.pid && prodOf(l.pid), key = l.pid || l.name.toLowerCase() + "|" + l.cat; if (seen.has(key)) return; seen.add(key);
    if (p && !p.active && (!+p.price || !p.col[0]?.img?.length)) todo.push(`<button class="btn line wide badd" data-bact="finish" data-v="${esc(p.id)}">${ic("camera")}Add photo and price: ${esc(p.n)}</button>`);
    else if (bLeft(l) && (!l.pid || (p && !p.preorder && stockTotal(p) <= 0))) todo.push(`<button class="btn line wide badd" data-bact="pre" data-v="${l.k}">${ic("web")}Take pre-orders on website: ${esc(l.name)}</button>`);
  });
  return pageBar("Purchase") + `<main>
  <div class="card"><div class="bhead"><span class="m"><b>${esc(bName(P))}</b><small>${new Date(P.date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}${P.note ? " · " + esc(P.note) : ""}</small></span><span class="pill ${t}">${s}</span></div>
  <div class="kv"><span>Goods</span><b>${bCurN(P.cur, P.total)}</b></div>${P.cur !== "ZMW" ? `<div class="kv"><span>Rate</span><b>1 ${P.cur} = ${fxN(P.rate)} ZMW</b></div>` : ""}<div class="kv"><span>Paid so far</span><b>ZMW ${mk(bSpent(P))}</b></div>${owed ? `<div class="kv"><span>You still owe</span><b class="neg">${bCurN(P.cur, owed)}</b></div>` : ""}<div class="kv t"><span>Real cost</span><b>ZMW ${mk(full)}</b></div></div>
  ${left ? `<button class="btn ok wide bbig" data-bact="recv" data-v="${P.bid}">${ic("check")}Received goods</button>` : ""}
  <div class="btns">${owed ? `<button class="b-main" data-bact="pay" data-v="${P.bid}">Pay balance</button>` : ""}<button class="b-line" data-bact="cost" data-v="${P.bid}">${ic("plus")}Extra cost</button></div>
  <div class="sech"><h2>Items</h2></div><div class="card flush">${P.items.map(l => { const p = l.pid && prodOf(l.pid); return `<div class="row prow"><span class="th" style="${p ? thumb(p) : "background:var(--pri-soft)"}"></span><span class="m"><b class="pn">${esc(l.name)}</b><small>${esc(l.colour || "")} · ${esc(l.size)} · ZMW ${mk(cost[l.k].unit)} each</small><span class="bpills">${l.got ? `<span class="pill ok">${l.got} received</span>` : ""}${bLeft(l) ? `<span class="pill blue">${bLeft(l)} coming</span>` : ""}${l.lost ? `<span class="pill over">${l.lost} missing</span>` : ""}</span></span><span class="r"><b>×${l.qty}</b></span></div>` }).join("")}</div>
  ${todo.join("")}${back}
  <div class="sech"><h2>Money paid</h2></div><div class="card">${[...(P.pays || []).map(x => ["Goods" + (P.cur !== "ZMW" ? " · " + bCurN(P.cur, x.amt) : ""), x]), ...(P.charges || []).map(x => [x.t, x])].map(([n, x]) => `<div class="kv"><span>${esc(n)}<br><small>${new Date(x.date + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</small></span><b>ZMW ${mk(x.zmw)}</b></div>`).join("") || `<p class="hint">Nothing paid yet.</p>`}</div>
  <button class="btn bad wide" style="margin:22px 0 10px" data-bact="del" data-v="${P.bid}">Delete purchase</button></main>`;
}

/* ---------- pop-ups ---------- */
function bpickModal(m) {
  const q = (m.q || "").trim().toLowerCase(), list = S.products.filter(p => !q || (p.n + " " + catName(p.cat)).toLowerCase().includes(q));
  return mhead("What did you buy?") + `<button class="btn line wide" data-bact="addnew">${ic("plus")}New item, not in my shop yet</button>
  <div class="search"><label>${ic("search")}<input type="search" data-bf="pq" placeholder="Search your products…" value="${esc(m.q || "")}"></label></div>
  <div class="bplist">${list.map(p => `<button class="row prow" data-bact="add" data-v="${esc(p.id)}"><span class="th" style="${thumb(p)}"></span><span class="m"><b class="pn">${esc(p.n)}</b><small>${p.preorder ? "Pre-order" : tracked(p) ? stockTotal(p) + " in stock" : "Not tracked"}</small></span></button>`).join("") || `<p class="hint">No product by that name.</p>`}</div>`;
}
function brecvModal(m) {
  const P = bFind(m.bid), L = P.items.filter(bLeft), short = sum(L, l => bLeft(l) - m.q[l.k]);
  return mhead("What arrived?") + `<p class="hint">Already filled in. Change a number only if something is missing.</p>
  ${L.map(l => `<div class="brow"><span class="m"><b>${esc(l.name)}</b><small>${esc(l.colour || "")} · ${esc(l.size)} · expected ${bLeft(l)}</small></span><span class="bstep"><button data-bact="step" data-v="${l.k}:-1" aria-label="One less">${ic("minus")}</button><b>${m.q[l.k]}</b><button data-bact="step" data-v="${l.k}:1" aria-label="One more">${ic("plus")}</button></span></div>`).join("")}
  ${short ? `<span class="blab">${short} not here. What happened?</span><div class="bseg wide"><button class="${!m.lost ? "on" : ""}" data-bact="lost" data-v="">Still coming</button><button class="${m.lost ? "on" : ""}" data-bact="lost" data-v="1">Missing or damaged</button></div>` : ""}
  <label class="f"><span>Transport or customs paid now, in ZMW (optional)</span><input type="number" inputmode="decimal" min="0" data-bf="m:cost" value="${esc(m.cost)}" placeholder="0.00"></label>
  <button class="b-main bfull" data-bact="dorecv">Add to stock</button>`;
}
const bMethods = m => `<label class="f"><span>Paid with</span><select data-bf="m:method">${["Cash", "Mobile Money", "Bank Transfer", "Card"].map(x => `<option ${m.method === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>`;
function bpayModal(m) {
  const P = bFind(m.bid), c = P.cur;
  return mhead("Pay balance") + `<p class="hint">You owe ${bCurN(c, bOwed(P))}.</p>
  <label class="f"><span>Amount in ${c}</span><input type="number" inputmode="decimal" min="0" data-bf="m:amt" value="${esc(m.amt)}"></label>
  ${c !== "ZMW" ? `<label class="f"><span>Rate: 1 ${c} in ZMW</span><input type="number" inputmode="decimal" min="0" data-bf="m:rate" value="${esc(m.rate)}"></label>` : ""}
  <b class="bconv" id="bmconv">= ZMW ${n2(bNum(m.amt) * bNum(m.rate))}</b>${bMethods(m)}<button class="b-main bfull" data-bact="dopay">Save payment</button>`;
}
function bcostModal(m) {
  return mhead("Extra cost") + `<p class="hint">Transport, customs, clearing. It is added to the real cost of these items.</p>
  <label class="f"><span>What was it for?</span><input type="text" data-bf="m:t" value="${esc(m.t)}" placeholder="Customs"></label>
  <label class="f"><span>Amount in ZMW</span><input type="number" inputmode="decimal" min="0" data-bf="m:amt" value="${esc(m.amt)}" placeholder="0.00"></label>${bMethods(m)}<button class="b-main bfull" data-bact="docost">Save cost</button>`;
}
async function bAddCost(bid, t, zmw, method) {
  await reloadRec("purchase"); const P = structuredClone(bFind(bid));
  (P.charges ||= []).push({ id: bKey(), t, amt: zmw, cur: "ZMW", rate: 1, zmw, date: todayStr() });
  await api.saveRecord("purchase", P);
  await api.saveRecord("expense", { date: todayStr(), cat: "Stock", method, note: t + " · " + bName(P), amount: zmw, bid });
  await reloadRec("purchase"); await reloadRec("expense");
}

/* ---------- events ---------- */
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-bact]"); if (!b) return; e.preventDefault();
  const a = b.dataset.bact, v = b.dataset.v, m = S.modal, d = S.sheet?.d;
  try {
    switch (a) {
      case "cur": if (d.r.cur === v) return; d.r.cur = v; d.curTouched = 1; d.r.rateOwn = false; d.r.rate = ""; bRate(d); keepSheet(); return;
      case "live": d.r.rateOwn = false; d.r.rate = fxZ(d.r.cur) ? +fxZ(d.r.cur).toFixed(4) : d.r.rate; fxLoad(true).then(() => { if (S.sheet?.d === d && fxZ(d.r.cur)) { d.r.rate = +fxZ(d.r.cur).toFixed(4); keepSheet() } }); keepSheet(); return;
      case "pick": S.modal = { type: "bpick", q: "", tall: true }; render(); return;
      case "add": case "addnew": {
        const prev = d.buy.lines.filter(x => x.pid === v).at(-1), p = a === "add" && prodOf(v);
        d.buy.lines.push(a === "addnew" ? { pid: "new", name: "", cat: CATLIST[0].id, colour: "", ci: 0, q: {}, price: "" } : { pid: v, ci: prev ? (+prev.ci + 1) % p.col.length : 0, q: {}, price: prev ? prev.price : "" });
        S.modal = null; keepSheet(); return;
      }
      case "dline": d.buy.lines.splice(+v, 1); keepSheet(); return;
      case "full": d.buy.showFull = true; keepSheet(); return;
      case "charge": d.buy.charges.push({ t: "", amt: "", cur: "ZMW" }); keepSheet(); return;
      case "dcharge": d.buy.charges.splice(+v, 1); keepSheet(); return;
      case "status": d.buy.status = v; keepSheet(); return;
      case "new": S.sheet = { type: "rec", d: { kind: "expense", r: KINDS.expense.blank() } }; render(); return;
      case "filter": S.bfil = v; render(); return;
      case "open": push({ id: "buy", bid: v }); return;
      case "recv": { const P = bFind(v); S.modal = { type: "brecv", bid: v, q: Object.fromEntries(P.items.map(l => [l.k, bLeft(l)])), lost: false, cost: "", tall: true }; render(); return }
      case "step": { const [k, n] = v.split(":"), l = bFind(m.bid).items.find(x => x.k === k); m.q[k] = Math.max(0, Math.min(bLeft(l), m.q[k] + +n)); const y = $(".modal")?.scrollTop; render(); if ($(".modal")) $(".modal").scrollTop = y; return }
      case "lost": m.lost = !!v; render(); return;
      case "dorecv": {
        if (!sum(Object.values(m.q), x => x) && !m.lost) return toast("Nothing to add yet");
        b.disabled = true; if (bNum(m.cost) > 0) { await bAddCost(m.bid, "Transport / customs", bR(bNum(m.cost)), "Cash"); m.cost = "" }
        await bReceive(m.bid, m.q, m.lost); S.modal = null; render(); toast("Stock updated. Website updated."); return;
      }
      case "pay": { const P = bFind(v); S.modal = { type: "bpay", bid: v, amt: bOwed(P), rate: P.cur === "ZMW" ? 1 : +(fxZ(P.cur) || P.rate).toFixed(4), method: "Cash" }; render(); if (P.cur !== "ZMW") { const mm = S.modal, had = FX.at; fxLoad(false).then(() => { if (S.modal === mm && FX.at !== had && fxZ(P.cur)) { mm.rate = +fxZ(P.cur).toFixed(4); render() } }) } return }
      case "dopay": {
        const amt = bR(bNum(m.amt)), rate = bNum(m.rate); if (!(amt > 0)) return toast("Enter the amount"); if (!(rate > 0)) return toast("Enter the rate");
        b.disabled = true; await reloadRec("purchase"); const P = structuredClone(bFind(m.bid)), zmw = bR(amt * rate);
        if (amt > bOwed(P) + .005) { b.disabled = false; return toast("That is more than you owe") }
        (P.pays ||= []).push({ id: bKey(), date: todayStr(), amt, zmw, rate, method: m.method });
        await api.saveRecord("purchase", P);
        const rec = { date: todayStr(), cat: "Stock", method: m.method, note: "Balance · " + bName(P), amount: zmw, bid: m.bid }; if (P.cur !== "ZMW") Object.assign(rec, { cur: P.cur, famt: amt, rate });
        await api.saveRecord("expense", rec); await reloadRec("purchase"); await reloadRec("expense"); await bSyncCost(bFind(m.bid));
        S.modal = null; render(); toast("Payment saved"); return;
      }
      case "cost": S.modal = { type: "bcost", bid: v, t: "", amt: "", method: "Cash" }; render(); return;
      case "docost": { const amt = bR(bNum(m.amt)); if (!(amt > 0)) return toast("Enter the amount"); b.disabled = true; await bAddCost(m.bid, (m.t || "").trim() || "Extra cost", amt, m.method); await bSyncCost(bFind(m.bid)); S.modal = null; render(); toast("Cost added"); return }
      case "pre": {
        await reloadRec("purchase"); const P = structuredClone(bFind(S.stack.at(-1).bid)), l = P.items.find(x => x.k === v); b.disabled = true;
        if (!l.pid) { await bMakeProducts(P, [l], { preorder: 1, isNew: 0 }); await api.saveRecord("purchase", P); await reloadRec("purchase") }
        await reloadAll(); const p = structuredClone(prodOf(l.pid)); p.preorder = 1; p.active = true;
        S.sheet = { type: "edit", p }; render(); toast("Add a photo, price and arrival date, then Save"); return;
      }
      case "finish": { const p = structuredClone(prodOf(v)); p.active = true; S.sheet = { type: "edit", p }; render(); toast("Add a photo and price, then Save"); return }
      case "del": {
        const P = bFind(v); if (!(await askConfirm("Delete this purchase and its money records? Stock already added stays.", "Delete"))) return;
        for (const x of S.rec.expense.filter(x => x.bid === v)) await api.deleteRecord(x.id);
        await api.deleteRecord(P.id); await reloadRec("expense"); await reloadRec("purchase");
        S.stack.pop(); render(); toast("Purchase deleted"); return;
      }
    }
  } catch (er) { toast("Error: " + er.message); b.disabled = false }
});
document.addEventListener("input", e => {
  const t = e.target, sh = S.sheet, m = S.modal, d = sh?.type === "rec" && sh.d.kind === "expense" ? sh.d : null;
  const f = t.dataset.bf;
  if (f === "pq" && m) { m.q = t.value; const y = $(".modal")?.scrollTop; render(); if ($(".modal")) $(".modal").scrollTop = y; return }
  if (f && f.startsWith("m:") && m) { m[f.slice(2)] = t.value; const el = $("#bmconv"); if (el) el.textContent = "= ZMW " + n2(bNum(m.amt) * bNum(m.rate)); return }
  if (!d) return;
  if (t.dataset.rf === "cat") { d.r.cat = t.value; if (!d.curTouched && !d.r.id) { d.r.cur = t.value === "Stock" ? bLast() : "ZMW"; d.r.rate = ""; bRate(d) } keepSheet(); return }
  if (t.dataset.rf === "amount") d.r.amount = t.value;
  else if (f) {
    const [k, i, s] = f.split(":"), b = d.buy;
    if (k === "famt") d.r.famt = t.value;
    else if (k === "rate") { d.r.rate = t.value; d.r.rateOwn = true }
    else if (k === "supplier" || k === "full") b[k] = t.value;
    else if (k === "q") b.lines[+i].q[s] = t.value;
    else if (k === "ci") { const x = b.lines[+i]; x.ci = +t.value; x.q = {}; keepSheet(); return }
    else if (k === "cat") { const x = b.lines[+i]; if (x.cat !== t.value) { x.cat = t.value; x.q = {}; keepSheet() } return }
    else if (k === "ct") b.charges[+i].t = t.value;
    else if (k === "ca") b.charges[+i].amt = t.value;
    else if (k === "cc") b.charges[+i].cur = t.value;
    else b.lines[+i][k] = t.value;
  } else return;
  /* update the totals in place so the keyboard stays open */
  const conv = $("#bconv"); if (conv) conv.textContent = bConvText(d);
  const s = $("#bsum"); if (s && d.buy) s.innerHTML = bSummary(d);
  const amt = $(".exh .amt input"); if (amt && d.buy && amt !== t) { const c = bCalc(d); amt.placeholder = c.blank && c.paid ? String(c.paid) : "0.00" }
});
