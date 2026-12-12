/* ===== Smart Analysis: chat that reads the app's real data ===== */
const SM = { msgs: [], busy: false };
/* ---- chat history + memory (kept on this phone) ---- */
const SMC = () => { try { return JSON.parse(localStorage.getItem("cm_smchats") || "[]").filter(c => Date.now() - c.at < 864e5) } catch (e) { return [] } };
const smcPut = a => { try { localStorage.setItem("cm_smchats", JSON.stringify(a.slice(0, 25))) } catch (e) { try { localStorage.setItem("cm_smchats", JSON.stringify(a.slice(0, 8))) } catch (e2) { } } };
const smPlain = h => String(h).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
function smSave() {
  const keep = SM.msgs.filter(m => !m.w && !m.dr && m.t && !String(m.t).includes("smdots")).slice(-60).map(m => ({ r: m.r, t: m.t })); if (!keep.some(m => m.r === "u")) return;
  if (!SM.id) SM.id = "c" + Date.now(); const all = SMC().filter(c => c.id !== SM.id), fu = keep.find(m => m.r === "u");
  smcPut([{ id: SM.id, title: smPlain(fu.t).slice(0, 46) || "Chat", at: Date.now(), msgs: keep }, ...all]); try { localStorage.setItem("cm_smcur", SM.id) } catch (e) { }
}
function smInit() {
  if (SM.loaded) return; SM.loaded = 1; let id = ""; try { id = localStorage.getItem("cm_smcur") || "" } catch (e) { }
  const c = SMC().find(x => x.id === id); if (c && Date.now() - c.at < 36e5 * 24) { SM.id = c.id; SM.msgs = c.msgs.map(m => ({ ...m })) }
}
function smNew() { SM.id = ""; SM.msgs = []; try { localStorage.removeItem("cm_smcur") } catch (e) { } }
const SMN_ = n => { try { localStorage.setItem("cm_smnotes", JSON.stringify(n.slice(-40))) } catch (e) { } };
function smHistPage() {
  const L = SMC(), N = SMNOTES(), ago = t => { const d = (Date.now() - t) / 6e4; return d < 1 ? "just now" : d < 60 ? Math.round(d) + " min ago" : d < 1440 ? Math.round(d / 60) + " h ago" : new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) };
  return pageBar("AI memory & history") + `<main style="padding-top:16px">
  <div class="sech"><h2>What I remember</h2></div>
  <div class="card flush">${N.length ? N.map((n, i) => `<div class="mrow" style="cursor:default"><span class="m"><b style="font-size:16px;font-weight:700">${esc(n)}</b></span><button class="sq" data-smnd="${i}" aria-label="Forget" style="width:38px;height:38px">${ic("x")}</button></div>`).join("") : `<p class="hint" style="padding:16px">Nothing yet. Tell the AI "remember: I never discount boots" or add a note below.</p>`}
  <div style="display:flex;gap:8px;padding:12px"><input id="smnin" type="text" placeholder="Add something to remember" style="flex:1;min-width:0"><button class="btn sm" data-smna="1">Add</button></div></div>
  <div class="sech" style="margin-top:20px"><h2>Past chats</h2></div>
  <div class="card flush">${L.length ? L.map(c => `<div class="mrow" style="cursor:default"><button class="m" data-smopen="${c.id}" style="text-align:left;flex:1;min-width:0;background:none;border:0;padding:0"><b style="font-size:16px">${esc(c.title)}</b><small>${ago(c.at)} · ${c.msgs.length} messages</small></button><button class="sq" data-smdel="${c.id}" aria-label="Delete chat" style="width:38px;height:38px">${ic("x")}</button></div>`).join("") : `<p class="hint" style="padding:16px">Your chats are saved here automatically.</p>`}</div>
  <button class="btn line" data-smnew="1" style="width:100%;margin-top:16px">New chat</button></main>`;
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-smnd],[data-smna],[data-smopen],[data-smdel],[data-smnew],[data-smhist]"); if (!t) return; const d = t.dataset;
  if (d.smhist !== undefined) { push({ id: "smhist" }); return }
  if (d.smnd !== undefined) { const n = SMNOTES(); n.splice(+d.smnd, 1); SMN_(n); rr(); return }
  if (d.smna !== undefined) { const v = (document.getElementById("smnin")?.value || "").trim(); if (!v) return; const n = SMNOTES(); n.push(v); SMN_(n); rr(); toast("I will remember that"); return }
  if (d.smopen) { const c = SMC().find(x => x.id === d.smopen); if (c) { SM.id = c.id; SM.msgs = c.msgs.map(m => ({ ...m })); try { localStorage.setItem("cm_smcur", c.id) } catch (e) { } history.back() } return }
  if (d.smdel) { const a = SMC().filter(x => x.id !== d.smdel); smcPut(a); if (SM.id === d.smdel) smNew(); rr(); return }
  if (d.smnew !== undefined) { smNew(); history.back() }
});

const Z = x => "ZMW " + Math.round(+x || 0).toLocaleString("en-US");
const pc = x => (isFinite(x) ? Math.round(x * 100) : 0) + "%";
const sB = t => `<b>${t}</b>`;

function smRange(k) {
  const s0 = new Date(); s0.setHours(0, 0, 0, 0); const e = +s0 + 864e5;
  if (k === "lastmonth") return [+new Date(s0.getFullYear(), s0.getMonth() - 1, 1), +new Date(s0.getFullYear(), s0.getMonth(), 1)];
  if (k === "year") return [+new Date(s0.getFullYear(), 0, 1), e];
  return prange(k);
}
const SMP = { today: "today", yesterday: "yesterday", week: "in the last 7 days", month: "this month", lastmonth: "last month", d30: "in the last 30 days", year: "this year", all: "of all time" };
function smPeriod(q, dflt) {
  if (/yesterday/.test(q)) return "yesterday"; if (/today|tonight|this morning/.test(q)) return "today";
  if (/last month|previous month/.test(q)) return "lastmonth"; if (/this month|so far this month/.test(q)) return "month";
  if (/week|7 days|seven days/.test(q)) return "week"; if (/30 days|thirty/.test(q)) return "d30";
  if (/this year|year|annual/.test(q)) return "year"; if (/all time|ever|since (the )?start|total ever|overall total/.test(q)) return "all";
  if (/month/.test(q)) return "month"; return dflt || "month";
}

function smWin(a, b) {
  const L = S.orders.filter(o => COUNTED.includes(o.status) && inRange(o, a, b));
  const ex = S.rec.expense.filter(x => { const t = +new Date(x.date + "T12:00"); return isOpex(x) && t >= a && t < b });
  const sales = sum(L, o => +o.total), cost = sum(L, o => sum(o.items, i => i.qty * itemCost(i))) + packCost(a, b), exp = sum(ex, x => +x.amount);
  const prod = {}; L.forEach(o => o.items.forEach(i => { const p = (prod[i.id] ||= { id: i.id, n: i.name, cat: i.cat, q: 0, r: 0, c: 0 }); p.q += i.qty; p.r += i.qty * i.price; p.c += i.qty * itemCost(i) }));
  const cat = {}; L.forEach(o => o.items.forEach(i => cat[i.cat] = (cat[i.cat] || 0) + i.qty * i.price));
  const ec = {}; ex.forEach(x => ec[x.cat || "Other"] = (ec[x.cat || "Other"] || 0) + (+x.amount));
  return { L, ex, sales, cost, gp: sales - cost, exp, net: sales - cost - exp, n: L.length, margin: sales ? (sales - cost) / sales : 0, aov: L.length ? sales / L.length : 0, units: sum(L, o => sum(o.items, i => i.qty)), prod: Object.values(prod), cat, ec };
}
const smW = k => { const [a, b] = smRange(k); return smWin(a, b) };

function smData() {
  const D = {}; D.m = smW("month"); D.lm = smW("lastmonth"); D.w = smW("week"); D.pw = smWin(smRange("week")[0] - 7 * 864e5, smRange("week")[0]); D.t = smW("today"); D.all = smW("all"); D.d30 = smW("d30");
  const now = new Date(), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  D.proj = { sales: D.m.sales / now.getDate() * dim, net: D.m.net / now.getDate() * dim, dim, d: now.getDate() };
  const sold30 = new Set(); D.d30.L.forEach(o => o.items.forEach(i => sold30.add(i.id)));
  const act = S.products.filter(p => p.active && !p.preorder);
  D.noCost = act.filter(p => !(+p.cost > 0));
  D.slow = act.filter(p => tracked(p) && stockTotal(p) > 0 && !sold30.has(p.id)).sort((a, b) => stockTotal(b) * (+b.cost || +b.price * .5) - stockTotal(a) * (+a.cost || +a.price * .5));
  D.deadVal = sum(D.slow, p => stockTotal(p) * (+p.cost || 0));
  D.stockCost = sum(act, p => tracked(p) ? stockTotal(p) * (+p.cost || 0) : 0); D.stockRetail = sum(act, p => tracked(p) ? stockTotal(p) * (+p.price || 0) : 0);
  D.low = lowList(); D.out = act.filter(p => tracked(p) && stockTotal(p) === 0);
  D.owed = sum(S.orders.filter(o => COUNTED.includes(o.status)), o => Math.max(0, +o.total - paidOf(o)));
  D.owers = S.orders.filter(o => COUNTED.includes(o.status) && +o.total - paidOf(o) > 0.5);
  D.pend = pending(); D.billsDue = billsDue(); D.billsOpen = sum(S.rec.bill.filter(b => !b.paid), b => +b.amount);
  const cu = {}; D.all.L.forEach(o => { const k = (o.phone || o.customer_name || "?").trim(); const c = (cu[k] ||= { n: o.customer_name || k, o: 0, s: 0, last: 0 }); c.o++; c.s += +o.total; c.last = Math.max(c.last, +new Date(o.created_at)) });
  D.cust = Object.values(cu).sort((a, b) => b.s - a.s); D.repeat = D.cust.filter(c => c.o > 1).length;
  const dow = [0, 0, 0, 0, 0, 0, 0], dn = [0, 0, 0, 0, 0, 0, 0]; D.d30.L.forEach(o => { const d = new Date(o.created_at).getDay(); dow[d] += +o.total; dn[d]++ }); D.dow = dow; D.dn = dn;
  const pm = {}; D.all.L.forEach(o => { const m = o.pay?.method || "Other"; pm[m] = (pm[m] || 0) + paidOf(o) }); D.pm = pm;
  const ch = { website: 0, manual: 0 }; D.d30.L.forEach(o => ch[o.source === "website" ? "website" : "manual"] += +o.total); D.ch = ch;
  return D;
}
const DOWN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const chg = (a, b) => b ? (a - b) / b : (a ? 1 : 0);
const arrow = x => (x >= 0 ? "▲ " : "▼ ") + pc(Math.abs(x));

/* ---- automatic insights ---- */
function smInsights(D) {
  const I = [], push = (t, h, w = 5) => I.push({ t, h, w });
  const { m, w, pw } = D;
  if (m.sales > 0 && m.net < 0) push("warn", `You are ${sB("losing " + Z(-m.net))} this month: expenses (${Z(m.exp)}) are bigger than your gross profit (${Z(m.gp)}).`, 10);
  if (m.sales > 0 && m.margin < .3) push("warn", `Your margin this month is only ${sB(pc(m.margin))}. Raise prices on your best sellers or negotiate cheaper stock.`, 9);
  if (m.sales > 0 && m.exp / m.sales > .4) push("warn", `Expenses are eating ${sB(pc(m.exp / m.sales))} of your sales this month. Check ${sB(Object.entries(m.ec).sort((a, b) => b[1] - a[1])[0]?.[0] || "your biggest category")} first.`, 8);
  if (D.noCost.length) push("warn", `${sB(D.noCost.length + " product" + (D.noCost.length > 1 ? "s have" : " has"))} no cost price, so your profit is overstated. Add costs in Stock.`, 9);
  if (pw.sales > 0 || w.sales > 0) { const c = chg(w.sales, pw.sales); if (Math.abs(c) >= .15) push(c > 0 ? "good" : "warn", `Sales over the last 7 days are ${sB(arrow(c))} versus the 7 days before (${Z(w.sales)} against ${Z(pw.sales)}).`, 6) }
  if (D.low.length) push("warn", `${sB(D.low.length + " product" + (D.low.length > 1 ? "s are" : " is"))} running low${D.low[0] ? ", starting with " + esc(D.low[0].n) : ""}. Restock before you lose sales.`, 7);
  if (D.slow.length >= 3 && D.deadVal > 0) push("tip", `${sB(D.slow.length + " products")} did not sell in 30 days and hold ${sB(Z(D.deadVal))} of cash. Try a discount or a bundle.`, 6);
  if (D.owed > 0) push("warn", `Customers still owe you ${sB(Z(D.owed))} across ${D.owers.length} order${D.owers.length > 1 ? "s" : ""}.`, 7);
  if (D.pend.length) push("warn", `${sB(D.pend.length + " website order" + (D.pend.length > 1 ? "s are" : " is"))} waiting for you to confirm.`, 8);
  if (D.billsDue.length) push("warn", `${sB(D.billsDue.length + " bill" + (D.billsDue.length > 1 ? "s" : ""))} due in the next 3 days.`, 7);
  const top = [...m.prod].sort((a, b) => b.r - a.r)[0]; if (top && m.sales && top.r / m.sales > .4 && m.prod.length > 1) push("tip", `${sB(esc(top.n))} is ${sB(pc(top.r / m.sales))} of this month's sales. Depending on one product is risky, so push your other pieces too.`, 5);
  const lowm = m.prod.filter(p => p.r > 0 && (p.r - p.c) / p.r < .25 && p.q >= 2).sort((a, b) => b.q - a.q)[0]; if (lowm) push("tip", `${sB(esc(lowm.n))} sells well but earns only ${sB(pc((lowm.r - lowm.c) / lowm.r))} margin. A small price rise would add real profit.`, 6);
  if (D.cust.length >= 8 && D.repeat / D.cust.length < .2) push("tip", `Only ${sB(pc(D.repeat / D.cust.length))} of customers have bought twice. Send repeat buyers a WhatsApp message with new arrivals.`, 5);
  if (D.d30.n >= 6) { const bi = D.dow.indexOf(Math.max(...D.dow)); push("tip", `${sB(DOWN[bi])} is your strongest day. Post and promote the day before.`, 3) }
  if (m.sales > 0 && m.net > 0 && m.margin >= .4) push("good", `Healthy month: ${sB(Z(m.net))} net profit on a ${sB(pc(m.margin))} margin.`, 4);
  if (!D.t.n && new Date().getHours() >= 14 && D.d30.n > 8) push("tip", `No sales recorded today yet. A WhatsApp status with your newest piece can help.`, 2);
  return I.sort((a, b) => b.w - a.w);
}
function smHealth(D) {
  const { m } = D; if (!D.all.n) return null; let s = 0;
  s += Math.max(0, Math.min(30, m.margin / .5 * 30));
  s += m.sales === 0 ? 8 : m.net > 0 ? 10 + Math.min(15, m.net / Math.max(1, m.sales) / .25 * 15) : 0;
  const g = chg(D.w.sales, D.pw.sales); s += Math.max(0, Math.min(15, 7.5 + g * 25));
  const act = S.products.filter(p => p.active && !p.preorder && tracked(p)).length || 1; s += 15 * Math.max(0, 1 - (D.low.length + D.slow.length * .5) / act);
  const tot = D.all.sales || 1; s += 15 * Math.max(0, 1 - D.owed / tot * 2);
  s = Math.round(Math.max(5, Math.min(99, s))); return { s, l: s >= 75 ? "Strong" : s >= 55 ? "Good" : s >= 35 ? "Needs attention" : "At risk" };
}

/* ---- answers ---- */
const row = (a, b) => `<div class="smr"><span>${a}</span><b>${b}</b></div>`;
const ul = a => a.length ? `<ul>${a.map(x => `<li>${x}</li>`).join("")}</ul>` : "";
const none = "I don't have enough data for that yet. Record some sales first.";

function smOverview(D, k) {
  const w = smW(k), P = SMP[k]; if (!w.n && !w.exp) return `No sales or expenses ${P}. Try <i>this month</i> or <i>all time</i>.`;
  const ins = smInsights(D).slice(0, 4), hl = smHealth(D);
  return `${sB("Business summary " + P)}${row("Sales", Z(w.sales))}${row("Orders", w.n + " · avg " + Z(w.aov))}${row("Gross profit", Z(w.gp) + " (" + pc(w.margin) + ")")}${row("Expenses", Z(w.exp))}${row("Net profit", Z(w.net))}${k === "month" ? row("Projected month-end sales", Z(D.proj.sales)) : ""}${hl ? row("Health score", hl.s + "/100 · " + hl.l) : ""}
  ${ins.length ? "<p class='smh'>What I notice</p>" + ul(ins.map(i => i.h)) : ""}`;
}
function smProfit(D, k) {
  const w = smW(k), P = SMP[k]; if (!w.n && !w.exp) return "No data " + P + " yet.";
  const cmp = k === "month" && D.lm.sales ? `<p class="smh">Versus last month</p>${row("Sales", arrow(chg(D.m.sales, D.lm.sales)))}${row("Net profit", Z(D.lm.net) + " → " + Z(D.m.net))}` : "";
  return `${sB("Profit " + P)}${row("Sales", Z(w.sales))}${row("Cost of goods", "– " + Z(w.cost))}${row("Gross profit", Z(w.gp) + " · " + pc(w.margin))}${row("Expenses", "– " + Z(w.exp))}${row("Net profit", sB(Z(w.net)))}${cmp}<p class="hint">Gross profit is sales minus the cost of goods sold. Net profit also takes off running expenses, loan interest and taxes.</p>`;
}
function smSales(D, k) {
  const w = smW(k), P = SMP[k]; if (!w.n) return "No sales " + P + ".";
  const top = [...w.prod].sort((a, b) => b.r - a.r).slice(0, 3);
  return `${sB("Sales " + P)}${row("Revenue", Z(w.sales))}${row("Orders", w.n)}${row("Items sold", w.units)}${row("Average order", Z(w.aov))}<p class="smh">Top earners</p>${ul(top.map(p => `${esc(p.n)}: ${Z(p.r)} (${p.q} sold)`))}${k === "month" ? `<p class="hint">At this pace you will finish the month near ${Z(D.proj.sales)}.</p>` : ""}`;
}
function smExpenses(D, k) {
  const w = smW(k), P = SMP[k]; if (!w.exp) return "No expenses " + P + ".";
  const e = Object.entries(w.ec).sort((a, b) => b[1] - a[1]);
  return `${sB("Expenses " + P + ": " + Z(w.exp))}${e.map(([c, v]) => row(esc(c), Z(v) + " · " + pc(v / w.exp))).join("")}${w.sales ? `<p class="hint">That is ${pc(w.exp / w.sales)} of your sales. ${w.exp / w.sales > .4 ? "This is high. Look at " + esc(e[0][0]) + " first." : "This is a healthy share."}</p>` : ""}`;
}
function smBest(D, k) {
  const w = smW(k), P = SMP[k]; if (!w.prod.length) return "No sales " + P + ".";
  const byQ = [...w.prod].sort((a, b) => b.q - a.q).slice(0, 5), byP = [...w.prod].sort((a, b) => (b.r - b.c) - (a.r - a.c)).slice(0, 3);
  return `${sB("Best sellers " + P)}${ul(byQ.map((p, i) => `${esc(p.n)}: ${p.q} sold · ${Z(p.r)}`))}<p class="smh">Most profit</p>${ul(byP.map(p => `${esc(p.n)}: ${Z(p.r - p.c)} profit (${pc(p.r ? (p.r - p.c) / p.r : 0)})`))}`;
}
function smSlow(D) {
  if (!D.slow.length) return "Nothing is stuck. Every product with stock sold in the last 30 days.";
  return `${sB(D.slow.length + " products did not sell in 30 days")} (${Z(D.deadVal)} of stock at cost)${ul(D.slow.slice(0, 6).map(p => `${esc(p.n)}: ${stockTotal(p)} in stock`))}<p class="smh">What to do</p>${ul(["Discount 10–20% for one week and announce it on WhatsApp status", "Bundle with a best seller, for example belt with hat", "Stop restocking these until they clear"])}`;
}
function smStock(D) {
  return `${sB("Stock health")}${row("Stock value at cost", Z(D.stockCost))}${row("If all sold at retail", Z(D.stockRetail))}${row("Running low", D.low.length)}${row("Out of stock", D.out.length)}${D.low.length ? "<p class='smh'>Restock first</p>" + ul(D.low.slice(0, 6).map(p => `${esc(p.n)}: ${stockTotal(p)} left`)) : ""}${D.out.length ? "<p class='smh'>Sold out</p>" + ul(D.out.slice(0, 5).map(p => esc(p.n))) : ""}`;
}
function smMargins(D, k) {
  const act = S.products.filter(p => p.active && +p.price > 0 && +p.cost > 0).map(p => ({ n: p.n, m: (p.price - p.cost) / p.price, p: +p.price, c: +p.cost })).sort((a, b) => a.m - b.m);
  if (!act.length) return "No products have both a price and a cost price yet. Add cost prices in Stock so I can work out margins.";
  const avg = sum(act, x => x.m) / act.length, low = act.filter(x => x.m < .35).slice(0, 5), hi = act.slice(-3).reverse();
  return `${sB("Margins across " + act.length + " products")}${row("Average margin", pc(avg))}<p class="smh">Thinnest margins</p>${ul(act.slice(0, 4).map(x => `${esc(x.n)}: ${pc(x.m)}. To reach 40%, price it at ${Z(x.c / .6)}`))}<p class="smh">Best margins</p>${ul(hi.map(x => `${esc(x.n)}: ${pc(x.m)}`))}${D.noCost.length ? `<p class="hint">${D.noCost.length} products have no cost price and are not included.</p>` : ""}`;
}
function smCustomers(D) {
  if (!D.cust.length) return none;
  return `${sB(D.cust.length + " customers")}${row("Repeat buyers", D.repeat + " (" + pc(D.repeat / D.cust.length) + ")")}${row("Average spend each", Z(D.all.sales / D.cust.length))}<p class="smh">Top customers</p>${ul(D.cust.slice(0, 5).map(c => `${esc(c.n)}: ${Z(c.s)} over ${c.o} order${c.o > 1 ? "s" : ""}`))}`;
}
function smOwed(D) {
  if (!D.owed) return "Nobody owes you anything. All counted orders are fully paid.";
  const o = D.owers.map(x => ({ n: x.customer_name || "Customer", v: +x.total - paidOf(x) })).sort((a, b) => b.v - a.v);
  return `${sB("Customers owe you " + Z(D.owed))}${ul(o.slice(0, 6).map(x => `${esc(x.n)}: ${Z(x.v)}`))}${D.billsOpen ? `<p class="hint">You also have ${Z(D.billsOpen)} of unpaid bills.</p>` : ""}`;
}
function smBills(D) {
  const open = S.rec.bill.filter(b => !b.paid); if (!open.length) return "No unpaid bills. Well done.";
  return `${sB(open.length + " unpaid bills: " + Z(D.billsOpen))}${ul(open.sort((a, b) => (a.due || "9") < (b.due || "9") ? -1 : 1).slice(0, 6).map(b => `${esc(b.supplier || b.name || "Bill")}: ${Z(b.amount)}${b.due ? " · due " + b.due : ""}`))}`;
}
function smDays(D) {
  if (D.d30.n < 5) return "I need at least a few sales in the last 30 days to see your best days.";
  const o = D.dow.map((v, i) => [DOWN[i], v, D.dn[i]]).sort((a, b) => b[1] - a[1]);
  return `${sB("Best days (last 30 days)")}${o.slice(0, 4).map(x => row(x[0], Z(x[1]) + " · " + x[2] + " orders")).join("")}<p class="hint">${o[o.length - 1][0]} is your slowest day. A promotion then could lift it.</p>`;
}
function smCats(D, k) {
  const w = smW(k), e = Object.entries(w.cat).sort((a, b) => b[1] - a[1]); if (!e.length) return "No sales " + SMP[k] + ".";
  return `${sB("Sales by category " + SMP[k])}${e.map(([c, v]) => row(esc(catName(c)), Z(v) + " · " + pc(v / w.sales))).join("")}`;
}
function smTrend(D) {
  const a = D.w, b = D.pw;
  return `${sB("Trends")}<p class="smh">Last 7 days vs the 7 before</p>${row("Sales", arrow(chg(a.sales, b.sales)) + " · " + Z(a.sales))}${row("Orders", a.n + " vs " + b.n)}${row("Margin", pc(a.margin) + " vs " + pc(b.margin))}<p class="smh">This month vs last month</p>${row("Sales so far", Z(D.m.sales) + " vs " + Z(D.lm.sales))}${row("Net profit", Z(D.m.net) + " vs " + Z(D.lm.net))}`;
}
function smForecast(D) {
  if (!D.m.n) return "No sales this month yet, so I cannot project it.";
  return `${sB("Month-end forecast")}${row("Sales so far (day " + D.proj.d + " of " + D.proj.dim + ")", Z(D.m.sales))}${row("Projected sales", Z(D.proj.sales))}${row("Projected net profit", Z(D.proj.net))}${D.lm.sales ? row("Last month", Z(D.lm.sales)) : ""}<p class="hint">A simple straight-line projection from your sales so far. Real months move with paydays and holidays.</p>`;
}
function smPay(D) {
  const e = Object.entries(D.pm).sort((a, b) => b[1] - a[1]); if (!e.length) return none; const t = sum(e, x => x[1]) || 1;
  return `${sB("Money received by method")}${e.map(([m, v]) => row(esc(m), Z(v) + " · " + pc(v / t))).join("")}`;
}
function smChannel(D) {
  const t = D.ch.website + D.ch.manual; if (!t) return "No sales in the last 30 days.";
  return `${sB("Where sales come from (30 days)")}${row("Website orders", Z(D.ch.website) + " · " + pc(D.ch.website / t))}${row("Shop and WhatsApp", Z(D.ch.manual) + " · " + pc(D.ch.manual / t))}`;
}
function smAdvice(D) {
  const ins = smInsights(D); const tips = ["Post new pieces on WhatsApp status 2–3 times a week", "Ask every happy customer for a photo you can share", "Keep your best sellers in stock at all times"];
  return `${sB("What I would do next")}${ul((ins.length ? ins.slice(0, 5).map(i => i.h) : ["Not much to flag yet. Keep recording every sale and expense."]).concat(ins.length < 3 ? tips.slice(0, 3 - ins.length) : []))}`;
}
function smProduct(D, p) {
  const al = S.orders.filter(o => COUNTED.includes(o.status)); let q = 0, r = 0, c = 0, q30 = 0; const t30 = Date.now() - 30 * 864e5;
  al.forEach(o => o.items.forEach(i => { if (i.id === p.id) { q += i.qty; r += i.qty * i.price; c += i.qty * itemCost(i); if (+new Date(o.created_at) > t30) q30 += i.qty } }));
  const mg = +p.price ? (p.price - p.cost) / p.price : 0;
  return `${sB(esc(p.n))}${row("Price / cost", Z(p.price) + " / " + (+p.cost ? Z(p.cost) : "not set"))}${row("Margin", +p.cost ? pc(mg) : "unknown")}${row("In stock", tracked(p) ? stockTotal(p) : "not tracked")}${row("Sold, all time", q + " · " + Z(r))}${row("Sold, last 30 days", q30)}${r ? row("Profit earned", Z(r - c)) : ""}${q30 === 0 && tracked(p) && stockTotal(p) > 0 ? '<p class="hint">Nothing sold in 30 days. Consider a discount or a push.</p>' : ""}`;
}
function smHelp() {
  return `I can analyse your real sales, expenses, stock, customers and bills. Ask me things like:${ul(["How is my business doing?", "What is my profit this month?", "Which products have the worst margins?", "What should I improve?", "Who owes me money?", "What is my best day?"])}`;
}

function smAnswer(raw) {
  const q = raw.toLowerCase().trim(), D = smData(), has = r => r.test(q), k = d => smPeriod(q, d);
  if (!q || has(/^(hi|hello|hey|help|what can you do)\b/)) return smTag("smHelp", smHelp());
  const sc = p => { const nm = (p.n || "").toLowerCase(); if (!nm) return 0; if (q.includes(nm)) return 99; return nm.split(/[^a-z0-9]+/).filter(w => w.length > 3 && q.includes(w)).length };
  let pr = null, ps = 0; S.products.forEach(p => { const v = sc(p); if (v > ps) { ps = v; pr = p } }); if (ps < 2 && !(ps === 1 && has(/how is|how are|tell me about/))) pr = null;
  if (pr && !has(/best|worst|top|all products/)) return smTag("smProduct", smProduct(D, pr));
  if (has(/improv|advice|suggest|recommend|grow|increase|tips?\b|what should|what must|fix|weak/)) return smTag("smAdvice", smAdvice(D));
  if (has(/forecast|predict|project|next month|end of (the )?month/)) return smTag("smForecast", smForecast(D));
  if (has(/margin|markup|mark-up|pricing|underpriced|price (too )?low/)) return smTag("smMargins", smMargins(D, k()));
  if (has(/owe|debt|credit|unpaid|outstanding|pay later|balance due/) && !has(/bill/)) return smTag("smOwed", smOwed(D));
  if (has(/\bbills?\b|supplier/)) return smTag("smBills", smBills(D));
  if (has(/profit|net |earn|made|income|bottom line/)) return smTag("smProfit", smProfit(D, k()));
  if (has(/expens|spend|spent|overhead|rent|running cost/)) return smTag("smExpenses", smExpenses(D, k()));
  if (has(/slow|dead stock|not selling|stuck|unsold|worst|sitting/) && !has(/margin/)) return smTag("smSlow", smSlow(D));
  if (has(/best|top|popular|selling|bestsell|favou?rite/)) return smTag("smBest", smBest(D, k()));
  if (has(/stock|inventory|reorder|restock|running (low|out)|out of/)) return smTag("smStock", smStock(D));
  if (has(/customer|buyer|client|repeat|loyal|who buys/)) return smTag("smCustomers", smCustomers(D));
  if (has(/categor/)) return smTag("smCats", smCats(D, k()));
  if (has(/busiest|best day|which day|weekday|day of/)) return smTag("smDays", smDays(D));
  if (has(/compare|trend|growth|growing|versus|\bvs\b|last week|than last/)) return smTag("smTrend", smTrend(D));
  if (has(/payment|cash|momo|mobile money|method|card/)) return smTag("smPay", smPay(D));
  if (has(/website|online|channel|whatsapp|where.*(sales|orders)|source/)) return smTag("smChannel", smChannel(D));
  if (has(/sales|revenue|sold|turnover|takings|orders|made today|how much/)) return smTag("smSales", smSales(D, k()));
  if (has(/summary|overview|overall|how.*(doing|business|going)|performance|health|report|status/)) return smTag("smOverview", smOverview(D, k()));
  return `I didn't quite get that, but here is the big picture.<br><br>${smOverview(D, "month")}`;
}

/* ---- optional real AI (set CATTLEMAN.aiUrl to a Supabase function) ---- */
async function smRemote(q, local) {
  const url = (window.CATTLEMAN || {}).aiUrl; if (!url) return null;
  try {
    const D = smData(), dig = { business: BIZ(), month: pickW(D.m), lastMonth: pickW(D.lm), last7: pickW(D.w), allTime: pickW(D.all), stockCost: D.stockCost, owed: D.owed, low: D.low.map(p => p.n), slow: D.slow.slice(0, 8).map(p => p.n), customers: D.cust.slice(0, 8), localAnswer: local.replace(/<[^>]+>/g, " ") };
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", apikey: (window.CATTLEMAN || {}).key || "", Authorization: "Bearer " + ((window.CATTLEMAN || {}).key || "") }, body: JSON.stringify({ question: q, digest: dig, history: SM.msgs.slice(-6).map(m => ({ r: m.r, t: m.t.replace(/<[^>]+>/g, " ") })) }) });
    const j = await r.json(); return j.answer ? esc(j.answer).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>") : null;
  } catch (e) { return null }
}
const pickW = w => ({ sales: w.sales, cost: w.cost, gross: w.gp, expenses: w.exp, net: w.net, orders: w.n, margin: w.margin, topProducts: [...w.prod].sort((a, b) => b.r - a.r).slice(0, 8).map(p => ({ n: p.n, q: p.q, r: p.r, c: p.c })), expenseByCat: w.ec });

/* ---- screen ---- */
const SMQ = ["Business summary", "Add a product", "Add an expense", "Download monthly report", "What is my profit this month?", "Best sellers", "Slow movers", "Lowest margins", "What should I improve?", "Who owes me?", "What have you learned?", "Forecast"];
function smWelcome() {
  const D = smData(), hl = smHealth(D), ins = smInsights(D).slice(0, 3);
  return `Hi ${esc((OWNER() || "").split(" ")[0])}, I'm your Smart Analysis assistant. I read your live sales, expenses, stock and customers, and I can add things for you. Try <i>add a product</i> with a photo, <i>spent 300 on transport</i>, or <i>download monthly report</i>.${hl ? `<div class="smscore"><div class="sc"><b>${hl.s}</b><small>/100</small></div><div><b>${hl.l}</b><small>Business health</small></div></div>` : ""}${ins.length ? "<p class='smh'>Right now</p>" + ul(ins.map(i => i.h)) : "<p class='hint'>Record a few sales and I'll start spotting patterns.</p>"}`;
}
const smChips = m => m.ch && m.ch.length ? `<div class="smfu">${m.ch.map(c => `<button data-sq="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : "";
const smBubble = m => m.r === "u" ? `<div class="smu">${m.img ? `<span class="smimg" style="background-image:url('${esc(m.img)}')"></span>` : ""}${esc(m.t)}</div>` : `<div class="sma"><span class="smav">${ic("spark")}</span><div class="smcol"><div class="smb${m.dr ? " dr" : ""}">${m.t}${m.dr ? smDraftCard(m.dr) : ""}</div>${m.q ? `<div class="smq">${m.q}</div>` : ""}${smChips(m)}</div></div>`;
function smartPage() {
  if (typeof aiKey === "function") aiKey();
  smInit(); if (!SM.msgs.length) SM.msgs.push({ r: "a", t: smWelcome(), w: 1 });
  return `<div class="smtop"><button class="sq" data-act="back" aria-label="Back">${ic("back")}</button><div class="smhd"><span class="smlogo">${ic("spark")}</span><div><h1>Smart Analysis</h1><small>Knows your shop</small></div></div><button class="smspk" data-smspk="1" aria-label="Read answers aloud">${ic("sound")}</button><button class="smai${AI.key ? " on" : ""}" data-smai="1" aria-label="AI settings"><i></i>AI</button></div>
  <main class="smain"><div id="smmsgs">${SM.msgs.map(smBubble).join("")}</div></main>
  <div class="smdock"><div class="smchips">${SMQ.map(q => `<button data-sq="${esc(q)}">${esc(q)}</button>`).join("")}<button class="smmore" onclick="this.textContent=this.parentNode.classList.toggle('all')?'Fewer ideas':'More ideas'">More ideas</button></div>
  <div id="smatt" class="smatt${SM.atts?.length ? " on" : ""}">${smAttHTML()}</div>
  <div id="smlive" class="smlive"><span class="orb"><i></i><i></i><i></i></span><div class="t">Listening… speak now</div><button data-smic-x="1" aria-label="Cancel">${ic("x")}</button><button class="go" data-smic-send="1">Send</button></div>
  <div class="smbar"><label class="smcam" aria-label="Add a photo">${ic("camera")}<input type="file" accept="image/*" multiple data-sfile="1"></label><input id="sminput" type="text" placeholder="Ask, or add a product or expense…" autocomplete="off" enterkeyhint="send"><button class="smmic" data-smic="1" aria-label="Voice note">${ic("mic")}</button><button class="smsend" data-ssend="1" aria-label="Send">${ic("send")}</button></div></div>`;
}
async function smSend(text) {
  const att = SM.att; text = (text || "").trim(); if (SM.busy && Date.now() - (SM.busyAt || 0) > 35000) SM.busy = false; if ((!text && !att) || SM.busy) return; if (!text) text = "Add this product";
  SM.busy = true; SM.busyAt = Date.now(); const box = document.getElementById("smmsgs"), inp = document.getElementById("sminput"); if (inp) inp.value = "";
  if (aiClean(text) && text.replace(/\s/g, "").length < 90) { text = aiClean(text); /* a pasted key: never show it in the chat, just connect it */
    const add0 = m => { SM.msgs.push(m); box?.insertAdjacentHTML("beforeend", smBubble(m)); scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }) };
    add0({ r: "a", t: "That looks like your Gemini key, so I kept it out of the chat and I'm testing it now…" });
    const r = await aiConnect(text); const last = box?.lastElementChild; SM.msgs.pop(); last?.remove();
    add0({ r: "a", t: r.ok ? (r.how === "synced" ? "Gemini is connected. Ask me anything about your shop." : "Gemini is connected on this phone. Run the secrets SQL later to keep it on every device.") : r.msg, ch: r.ok ? ["Business summary", "What should I improve?"] : [] }); SM.busy = false; return;
  }
  const down = () => scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  const add = m => { SM.msgs.forEach(x => { if (x.ch) x.ch = null }); box?.querySelectorAll(".smfu").forEach(n => n.remove()); SM.msgs.push(m); smSave(); if (box) { box.insertAdjacentHTML("beforeend", smBubble(m)); const el = box.lastElementChild; [...el.querySelectorAll(".smr,li,p,.smscore,.smdraft,.smq,.smfu button")].forEach((n, i) => n.style.setProperty("--i", Math.min(i, 14))) } down() };
  add({ r: "u", t: text, img: att });
  const hold = { r: "a", t: '<span class="smdots"><i></i><i></i><i></i></span>' }; if (box) box.insertAdjacentHTML("beforeend", smBubble(hold)); down();
  const t0 = Date.now(); let m;
  try { m = await Promise.race([smConverse(text), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 32000))]); if (m && !m.dr && (window.CATTLEMAN || {}).aiUrl && m.t && !m.q) { const r = await smRemote(text, m.t); if (r) m.t = r } } catch (e) { m = { r: "a", t: "Sorry, I couldn't work that out. Try asking another way." } }
  const wait = Math.max(0, 320 - (Date.now() - t0)); if (wait) await new Promise(r => setTimeout(r, wait));
  if (box) box.lastElementChild?.remove(); add(m); if (SM.fromVoice) smSpeak(m.t + " " + (m.q || "")); SM.fromVoice = false; SM.busy = false;
}
document.addEventListener("click", e => {
  const c = e.target.closest("[data-sq]"); if (c) { smSend(c.dataset.sq); return }
  if (e.target.closest("[data-ssend]")) smSend(document.getElementById("sminput")?.value);
});
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "sminput") smSend(e.target.value) });
