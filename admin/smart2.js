const SMSITE = /\b(banner|homepage|home ?page|gallery|story|logo|section|layout|hero|worn by you|announcement|headline|top ?bar|(round|square|soft) corners|corners|\d columns|(web ?site|site) (words|text|colou?rs?|photos?|pictures?|images?)|categor\w* (photo|picture|image|cover|tile))\b/;
/* ===== Smart Analysis part 2: actions (add product / expense), learning, long reports ===== */
SM.dr = SM.dr || {}; SM.att = null; SM.atts = []; let smN = 0;
const SMNOTES = () => { try { return JSON.parse(localStorage.getItem("cm_smnotes") || "[]") } catch (e) { return [] } };
const PCOLS = { black: "#262320", brown: "#6b4423", tan: "#b98d5e", cream: "#e6dcc5", white: "#f4f1ea", red: "#a3262a", blue: "#2f5d8a", navy: "#1f2f4f", grey: "#8a8d91", gray: "#8a8d91", green: "#3f6b45", pink: "#d6336c", chocolate: "#4a2c1a", burgundy: "#6e1f2a", silver: "#c0c0c0", gold: "#c9a24b", beige: "#d9c5aa", camel: "#b5864f", khaki: "#b8a67a", orange: "#d9772b", yellow: "#d8b73a", purple: "#6c4aa0" };
const CATKW = { hats: /\b(hat|hats|stetson|felt|straw|cap|fedora)\b/, boots: /\b(boot|boots|shoe|shoes)\b/, shirts: /\b(shirt|shirts|snap|blouse|top|vest|jacket)\b/, belts: /\b(belt|belts|buckle|buckles)\b/, jeans: /\b(jean|jeans|trousers)\b/, acc: /\b(wallet|wallets|accessor\w*|bandana|bolo|keyring|key ring|scarf|bag|purse|socks)\b/ };
const CATNOUN = { hats: "hat", boots: "boot", shirts: "shirt", belts: "belt", jeans: "pair of jeans", acc: "accessory" };
const FEAT = { hats: ["structured crown and a gently curved brim", "classic pinch front and a shaped brim"], boots: ["classic western toe and a stacked heel", "hand-finished leather upper and a cushioned insole"], shirts: ["snap-button front and a relaxed western cut", "yoke detail and a comfortable feel"], belts: ["tooled finish and a solid western buckle", "sturdy leather strap and a classic buckle"], jeans: ["classic cowboy cut that sits well over boots", "hard-wearing denim with strong stitching"], acc: ["clean finish and a hardwearing build", "practical design that suits everyday wear"] };
const moneyOf = s => { const m = String(s).match(/(?:zmw|kw|k)?\s*(\d[\d,]*(?:\.\d+)?)/i); return m ? +m[1].replace(/,/g, "") : 0 };
const rnd = (x, n) => Math.round(x / n) * n;
const title = s => s.replace(/\b[a-z]/g, c => c.toUpperCase());

/* ---- what the assistant has learned about this shop ---- */
function smProfile() {
  const act = S.products.filter(p => p.active), P = {};
  Object.keys(CATNOUN).forEach(c => {
    const L = act.filter(p => p.cat === c); if (!L.length) return;
    const wc = L.filter(p => +p.cost > 0 && +p.price > 0), mg = wc.length ? sum(wc, p => (p.price - p.cost) / p.price) / wc.length : null;
    const mats = {}; L.forEach(p => (p.mat || []).forEach(m => mats[m] = (mats[m] || 0) + 1));
    const ends = {}; L.forEach(p => { const s = (p.d || "").split(/(?<=\.)\s+/).filter(Boolean); const last = s[s.length - 1]; if (s.length > 1 && last && last.length < 90 && !last.toLowerCase().includes((p.n || "").toLowerCase().split(" ")[0])) ends[last] = (ends[last] || 0) + 1 });
    const cols = {}; L.forEach(p => (p.col || []).forEach(c => cols[c.n] = (cols[c.n] || 0) + 1));
    P[c] = { n: L.length, margin: mg, min: Math.min(...L.map(p => +p.price || 0)), max: Math.max(...L.map(p => +p.price || 0)), mats: Object.entries(mats).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]), end: Object.entries(ends).sort((a, b) => b[1] - a[1])[0]?.[0] || "", cols: Object.entries(cols).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]), sent: L.reduce((s, p) => s + (p.d || "").split(/(?<=\.)\s+/).length, 0) / L.length };
  });
  const ex = {}; S.rec.expense.forEach(x => (ex[x.cat] ||= []).push(+x.amount));
  return { cats: P, exp: Object.entries(ex).map(([c, a]) => ({ c, n: a.length, avg: sum(a, x => x) / a.length })).sort((a, b) => b.n - a.n), notes: SMNOTES() };
}
function smLearned() {
  const P = smProfile(), L = Object.entries(P.cats);
  return `${sB("What I have learned about your shop")}<p class="smh">Your catalogue</p>${ul(L.map(([c, v]) => `${esc(catName(c))}: ${v.n} products, ${Z(v.min)}–${Z(v.max)}${v.margin != null ? ", usual margin " + pc(v.margin) : ""}${v.mats.length ? ", often " + esc(v.mats.join(" / ")) : ""}`))}${P.exp.length ? `<p class="smh">Your spending habits</p>${ul(P.exp.slice(0, 4).map(e => `${esc(e.c)}: ${e.n} entries, around ${Z(e.avg)} each`))}` : ""}<p class="smh">Things you told me</p>${P.notes.length ? ul(P.notes.map(esc)) : "<p class='hint'>Nothing yet. Tell me: <i>remember: I never discount boots</i></p>"}<p class="hint">I use this to suggest prices, margins and descriptions in your style. It stays on your account data and is not shared.</p>`;
}

/* ---- product drafting ---- */
function smDescribe(d) {
  const P = smProfile().cats[d.cat] || {}, col = (d.colour || "").toLowerCase(), noun = CATNOUN[d.cat] || "piece", f = FEAT[d.cat] || FEAT.acc;
  const mats = P.mats && P.mats.length ? P.mats : [];
  let s = `A ${col ? col + " " : ""}${noun} with a ${f[d.n.length % f.length]}.`;
  if (mats.length) s += ` Made with ${mats.slice(0, 2).join(" and ").toLowerCase()}.`;
  if (d.extra) s += " " + d.extra.charAt(0).toUpperCase() + d.extra.slice(1) + (/[.!?]$/.test(d.extra) ? "" : ".");
  s += " " + (P.end || "Finished the CATTLEMAN way and ready to wear from day one.");
  return s;
}
function smParseProduct(raw, att) {
  const t = raw.toLowerCase();
  let cat = Object.keys(CATKW).find(c => CATKW[c].test(t)) || "hats";
  const cost = (t.match(/cost(?:\s*price)?\s*(?:of|is|:)?\s*(?:zmw|kw|k)?\s*(\d[\d,]*)/) || [])[1];
  let price = (t.match(/(?:price|sell(?:ing)?|selling price|at|for|@)\s*(?:of|is|:)?\s*(?:zmw|kw|k)?\s*(\d[\d,]*)/) || [])[1];
  const qty = (t.match(/(\d+)\s*(?:pcs|pieces|pc|units|in stock|items)/) || t.match(/(?:stock|qty|quantity)\s*(?:of|is|:)?\s*(\d+)/) || [])[1];
  if (!price) { const m = t.replace(/cost[^0-9]*\d[\d,]*/, "").match(/(?:zmw|kw|k)\s*(\d[\d,]*)/); price = m && m[1] }
  const colour = Object.keys(PCOLS).find(c => new RegExp("\\b" + c + "\\b").test(t)) || "";
  let name = (raw.match(/(?:called|named)\s+["“]?([^"”,.\d]{3,40})/i) || raw.match(/["“]([^"”]{3,40})["”]/) || [])[1];
  if (!name) {
    const stop = new Set(((colour ? colour + " " : "") + "website site web under category categories section leather accessories accessory add new product item stock arrival preorder pre-order pre to in into the app a an please this called named it is its my price cost selling sell at for zmw kw k pcs pieces units qty quantity with and of size sizes available description picture photo image upload put create inventory i want").split(" "));
    name = raw.replace(/[,.:;]/g, " ").split(/\s+/).filter(w => w && !stop.has(w.toLowerCase()) && !/^(zmw|kw|k)?\d/.test(w.toLowerCase())).slice(0, 6).join(" ");
  }
  name = title((name || "").trim()); let auto = false; if (!name) { name = title((colour ? colour + " " : "") + (CATNOUN[cat] || "item")); auto = true }
  const ex = (raw.match(/(?:description|features?|it(?:'s| is| has)|made (?:of|from))\s*[:\-]?\s*(.{6,160})$/i) || [])[1] || "";
  const d = { kind: "product", autoName: auto, n: name, cat, colour: title(colour), price: +String(price || 0).replace(/,/g, "") || 0, cost: +String(cost || 0).replace(/,/g, "") || 0, qty: +qty || 0, preorder: /pre-?order/.test(t) ? 1 : 0, extra: ex.trim(), img: att || "", dirty: false, note: "", done: 0 };
  const P = smProfile().cats[cat], mg = P?.margin ?? .45;
  if (!d.price && d.cost) { d.price = rnd(d.cost / (1 - mg), 10); d.note = `Price suggested from your usual ${pc(mg)} margin on ${catName(cat).toLowerCase()}.` }
  else if (d.price && !d.cost) { d.cost = rnd(d.price * (1 - mg), 5); d.note = `Cost estimated from your usual ${pc(mg)} margin. Correct it if you know the real cost.` }
  d.d = smDescribe(d); return d;
}
const fld = (id, k, label, v, type = "text") => `<label class="smf"><span>${label}</span><input type="${type}" ${type === "number" ? 'inputmode="decimal"' : ""} data-dr="${id}" data-k="${k}" value="${esc(v)}"></label>`;
function smDraftCard(id) {
  const d = SM.dr[id]; if (!d) return ""; if (d.kind === "site") return smSiteCard(id);
  if (d.kind === "expense") {
    if (d.done) return `<div class="smdraft ok" data-id="${id}"><div class="dh"><span class="dok">${ic("check")}</span><div><b>Expense saved</b><small>${Z(d.amount)} · ${esc(d.cat)} · ${esc(d.date)}</small></div></div></div>`;
    return `<div class="smdraft" data-id="${id}"><div class="dh"><span class="dic r">${ic("exp")}</span><div><b>New expense</b><small>Check it, then save</small></div></div>
    <div class="smg">${fld(id, "amount", "Amount (ZMW)", d.amount, "number")}<label class="smf"><span>Category</span><select data-dr="${id}" data-k="cat">${EXPCATS.map(x => `<option ${d.cat === x ? "selected" : ""}>${x}</option>`).join("")}</select></label></div>
    <div class="smg">${fld(id, "date", "Date", d.date, "date")}<label class="smf"><span>Paid with</span><select data-dr="${id}" data-k="method">${["Cash", "Mobile Money", "Bank Transfer", "Card"].map(x => `<option ${d.method === x ? "selected" : ""}>${x}</option>`).join("")}</select></label></div>${fld(id, "note", "Note", d.note)}
    <div class="smact"><button class="smbtn pri" data-sact="saveexp" data-d="${id}">Save expense</button><button class="smbtn" data-sact="cancel" data-d="${id}">Cancel</button></div></div>`;
  }
  if (d.kind === "move") {
    if (d.done) return `<div class="smdraft ok" data-id="${id}"><div class="dh"><span class="dok">${ic("check")}</span><div><b>Updated</b><small>${esc(d.p.n)} is now ${d.to ? "a pre-order" : "in stock"}</small></div></div></div>`;
    return `<div class="smdraft" data-id="${id}"><div class="dh"><span class="dic">${ic("store")}</span><div><b>Move ${esc(d.p.n)}</b><small>${d.to ? "Make it a pre-order item" : "Make it a normal in-stock item"}</small></div></div><div class="smact"><button class="smbtn pri" data-sact="domove" data-d="${id}">Yes, do it</button><button class="smbtn" data-sact="cancel" data-d="${id}">Cancel</button></div></div>`;
  }
  if (d.done) return `<div class="smdraft ok" data-id="${id}"><div class="dh"><span class="dok">${ic("check")}</span><div><b>${esc(d.n)} added</b><small>${d.preorder ? "Open for pre-order" : "In stock"} · ${Z(d.price)} · live on your website</small></div></div><div class="smact"><button class="smbtn pri" data-act="prod" data-id="${esc(d.savedId)}">Open product</button></div></div>`;
  return `<div class="smdraft" data-id="${id}"><div class="dh"><span class="dp" data-n="${(d.imgs || []).length > 1 ? "+" + (d.imgs.length - 1) : ""}" style="${d.img ? `background-image:url('${esc(d.img)}')` : ""}">${d.img ? "" : ic("camera")}</span><div><b>New product</b><small>Review, then add to ${d.preorder ? "pre-order" : "stock"}</small></div></div>
  ${fld(id, "n", "Product name", d.n)}
  <div class="smg">${fld(id, "price", "Price (ZMW)", d.price || "", "number")}${fld(id, "cost", "Cost (ZMW)", d.cost || "", "number")}</div>
  <div class="smg"><label class="smf"><span>Category</span><select data-dr="${id}" data-k="cat">${Object.keys(CATNOUN).map(c => `<option value="${c}" ${d.cat === c ? "selected" : ""}>${esc(catName(c))}</option>`).join("")}</select></label>${fld(id, "colour", "Colour", d.colour)}</div>
  ${d.preorder ? "" : fld(id, "qty", "Quantity in stock", d.qty || "", "number")}
  <label class="smf"><span>Description (written in your style)</span><textarea rows="4" data-dr="${id}" data-k="d">${esc(d.d)}</textarea></label>
  ${d.note ? `<p class="hint">${esc(d.note)}</p>` : ""}${d.busy ? '<p class="smbusy"><span class="ldd inl"><i></i><i></i><i></i></span>AI is reading your photos…</p>' : ""}${d.img ? "" : '<p class="hint">No photo attached. Use the camera button below, or add it later.</p>'}
  <div class="smseg"><button class="${d.preorder ? "" : "on"}" data-sact="tstock" data-d="${id}">In stock</button><button class="${d.preorder ? "on" : ""}" data-sact="tpre" data-d="${id}">Pre-order</button></div>
  <div class="smact"><button class="smbtn pri" data-sact="saveprod" data-d="${id}">${d.preorder ? "Add to pre-order" : "Add to stock"}</button><button class="smbtn" data-sact="editprod" data-d="${id}">Edit in full</button><button class="smbtn ghost" data-sact="cancel" data-d="${id}">Cancel</button></div></div>`;
}
function smBuildProduct(d) {
  const p = blankProduct(d.cat); p.n = d.n.trim(); p.price = Math.round(+d.price); p.cost = +d.cost || 0; p.d = d.d; p.preorder = d.preorder ? 1 : 0; p.isNew = d.preorder ? 0 : 1;
  const cn = d.colour || "Default", P = smProfile().cats[d.cat] || {}; p.col = [{ n: cn, f: cn, c: PCOLS[cn.toLowerCase()] || "#cdbfa8", a: "#a98b5c", img: d.imgs?.length ? d.imgs : d.img ? [d.img] : [] }];
  if (P.mats?.length) p.mat = P.mats; p.genders = d.cat === "boots" || d.cat === "hats" ? ["men", "women"] : ["men"];
  if (!d.preorder && +d.qty > 0) { const n = p.sz.length, base = Math.floor(d.qty / n); p.sz.forEach((s, i) => p.stock["0|" + s] = base + (i < d.qty - base * n ? 1 : 0)) }
  return p;
}
async function smSaveProduct(id) {
  const d = SM.dr[id]; if (!d || d.done) return; if (!d.n.trim()) return toast("Give the product a name"); if (!(+d.price > 0)) return toast("Enter a price");
  const p = smBuildProduct(d); let pid = slug(p.n) || "product", k = 2; while (S.products.some(x => x.id === pid)) pid = slug(p.n) + "-" + k++; p.id = pid; delete p._new;
  p.sz.forEach(s => { if (!(("0|" + s) in p.stock)) p.stock["0|" + s] = 0 });
  try { await api.saveProduct(p); S.products = await api.products(); typeof saveCache === "function" && saveCache(); d.done = 1; d.savedId = pid; smRedraw(id); toast("Added. It is live on your website.") } catch (e) { toast("Could not save: " + e.message) }
}
function smRedraw(id) { const el = document.querySelector(`.smdraft[data-id="${id}"]`); if (el) el.outerHTML = smDraftCard(id) }

/* ---- expense / move drafting ---- */
const EXPKW = [["Transport", /transport|courier|fuel|petrol|bus|taxi|delivery|uber|bolt/], ["Rent", /\brent\b/], ["Ads", /\bads?\b|advert|facebook|instagram|boost/], ["Marketing", /marketing|promo|flyer/], ["Packaging", /box|packag|tape|bag|wrap/], ["Salaries", /salary|salaries|wage|worker|staff|tailor/], ["Utilities", /zesco|electric|water|airtime|data|wifi|internet|utility|utilities/], ["Stock", /stock|restock|supplier|fabric|leather|buy .*(hats?|boots?|belts?)/], ["Bills", /\bbill/]];
function smParseExpense(raw) {
  const t = raw.toLowerCase(), amt = moneyOf(raw.replace(/\d+\s*(?:pcs|pieces)/, "")); const cat = (EXPKW.find(([, r]) => r.test(t)) || ["Other"])[0];
  const method = /momo|mobile money|airtel|mtn|zamtel/.test(t) ? "Mobile Money" : /bank|transfer/.test(t) ? "Bank Transfer" : /card/.test(t) ? "Card" : "Cash";
  let note = raw.replace(/^(please\s*)?(add|record|log|save)?\s*(an?\s*)?(expense|spent|paid|spend|bought)?\s*(of\s*)?/i, "").replace(/(?:zmw|kw|k)?\s*\d[\d,]*(?:\.\d+)?/i, "").replace(/\b(on|for|to|via|with|using|by)\b/ig, " ").replace(/\s+/g, " ").trim();
  return { kind: "expense", amount: amt, cat, method, date: /yesterday/.test(t) ? day(Date.now() - 864e5) : todayStr(), note: note.replace(/\b(cash|momo|mobile money|yesterday|today)\b/ig, "").trim(), done: 0 };
}
function smAct(raw) {
  const t = raw.toLowerCase().trim(), att = SM.att && !SMSITE.test(t) ? SM.att : null; let d = null;
  const nm = t.match(/^(?:remember|note|teach me|learn)\s*(?:that|:)?\s*(.+)/); if (nm) { const n = SMNOTES(); n.push(nm[1].trim()); try { localStorage.setItem("cm_smnotes", JSON.stringify(n.slice(-30))) } catch (e) { } return `Got it. I will remember: <b>${esc(nm[1].trim())}</b>`; }
  const fg = t.match(/^(?:forget|delete note|remove note)\s*(?:that|:)?\s*(.+)/); if (fg) { const q = fg[1].trim(), n = SMNOTES(), k = n.filter(x => !x.toLowerCase().includes(q)); SMN_(k); return n.length === k.length ? "I could not find a note about <b>" + esc(q) + "</b>." : "Done, I forgot " + (n.length - k.length) + " note" + (n.length - k.length > 1 ? "s" : "") + " about <b>" + esc(q) + "</b>." }
  if (/what (have you|did you) learn|what do you know about (me|my)|my style|about my shop/.test(t)) return smLearned();
  const mv = t.match(/(?:move|make|set|switch|change)\s+(.+?)\s+(?:to|as|into)\s+(pre-?order|in stock|stock)\b/) || t.match(/^(.+?)\s+is\s+(?:now\s+)?(?:available|in stock|back in stock)/);
  if (mv) { const q = mv[1].trim(); const p = S.products.find(x => x.n && (q.includes(x.n.toLowerCase()) || x.n.toLowerCase().includes(q))); if (p) { d = { kind: "move", p, to: /pre/.test(mv[2] || "") ? 1 : 0, done: 0 } } }
  if (!d && (att || /\b(add|create|upload|new)\b.*\b(product|item|stock|arrival|pre-?order|inventory)\b|\bnew (arrival|product|item)\b|^pre-?order\b|^add\b.*\b(hat|boot|shirt|belt|wallet)s?\b/.test(t)) && !/\bexpense|spent|paid\b/.test(t)) d = smParseProduct(raw, att);
  if (!d && (/\b(add|record|log)\b.*\bexpense\b|\b(spent|paid|spend)\b/.test(t) || /^expense\b/.test(t)) && /\d/.test(t)) d = smParseExpense(raw);
  if (!d) return null;
  const id = "d" + (++smN); if (d.kind === "product") d.imgs = smTakeAtts(); SM.dr[id] = d;
  const lead = d.kind === "product" ? (att ? "I made a draft from your photo and words. Check it and tap add." : "Here is a draft. Check it and tap add.") : d.kind === "expense" ? "Here is the expense. Save it if it looks right." : "Confirm this change.";
  return { lead, dr: id };
}

/* ---- long smart report (downloads as a document) ---- */
const RKIND = { daily: ["Daily revenue report", "today", "yesterday"], weekly: ["Weekly revenue report", "week", null], monthly: ["Monthly revenue report", "month", "lastmonth"], lastmonth: ["Last month report", "lastmonth", null], yearly: ["Yearly revenue report", "year", null] };
function smPrev(k) { const [a, b] = smRange(k); if (k === "week") return smWin(a - 7 * 864e5, a); if (k === "lastmonth") { const s = new Date(a); return smWin(+new Date(s.getFullYear(), s.getMonth() - 1, 1), a) } if (k === "yearly" || k === "year") return null; return null }
function smReportHTML(kind) {
  const [ttl, pk, prk] = RKIND[kind], D = smData(), w = smW(pk), pv = kind === "monthly" ? (() => { const [x, y] = smRange("month"), l = new Date(x); const ls = +new Date(l.getFullYear(), l.getMonth() - 1, 1); return smWin(ls, ls + (y - x)) })() : kind === "daily" ? smW(prk) : smPrev(pk), [a, b] = smRange(pk);
  const fmt = t => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), per = kind === "daily" ? fmt(a) : fmt(a) + " to " + fmt(b - 1);
  const ch = (x, y) => y ? ((x - y) / y) : null, cv = (c, good = 1) => c == null ? "" : `<span class="${(c >= 0) === !!good ? "up" : "dn"}">${c >= 0 ? "▲" : "▼"} ${Math.abs(Math.round(c * 100))}%</span>`;
  const top = [...w.prod].sort((x, y) => y.r - x.r), P = smProfile(), notes = P.notes, win = w.L, cats = Object.entries(w.cat).sort((x, y) => y[1] - x[1]), ec = Object.entries(w.ec).sort((x, y) => y[1] - x[1]);
  /* time table */
  let tbl = ""; const bucket = {};
  if (kind === "daily") { win.forEach(o => { const t = new Date(o.created_at); bucket[(t.getHours() + "").padStart(2, "0") + ":" + (t.getMinutes() + "").padStart(2, "0") + " · " + (o.customer_name || "Customer")] = [1, +o.total] }); }
  else if (kind === "yearly") win.forEach(o => { const k = new Date(o.created_at).toLocaleString("en-GB", { month: "long" }); (bucket[k] ||= [0, 0]); bucket[k][0]++; bucket[k][1] += +o.total });
  else win.forEach(o => { const k = day(o.created_at); (bucket[k] ||= [0, 0]); bucket[k][0]++; bucket[k][1] += +o.total });
  tbl = Object.entries(bucket).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r">${v[0]}</td><td class="r">${Z(v[1])}</td></tr>`).join("") || `<tr><td colspan="3">No sales in this period.</td></tr>`;
  /* narrative */
  const sg = ch(w.sales, pv?.sales), cmpTxt = pv && pv.sales ? `That is ${sg >= 0 ? "up" : "down"} ${Math.abs(Math.round(sg * 100))}% on the previous comparable period (${Z(pv.sales)}${kind === "monthly" ? ", the same days last month" : ""}).` : "There is no earlier period with sales to compare against yet.";
  const pm = {}; win.forEach(o => { const m = o.pay?.method || "Other"; pm[m] = (pm[m] || 0) + paidOf(o) }); const pmE = Object.entries(pm).sort((x, y) => y[1] - x[1]);
  const web = sum(win.filter(o => o.source === "website"), o => +o.total), webShare = w.sales ? web / w.sales : 0, aovGap = (+(S.settings.freeOver ?? 2500)) - w.aov;
  const exec = w.n ? `During ${per}, ${BIZ()} recorded <b>${w.n} order${w.n > 1 ? "s" : ""}</b> worth <b>${Z(w.sales)}</b>, with an average order of ${Z(w.aov)}. After the cost of the goods sold (${Z(w.cost)}) the gross profit was <b>${Z(w.gp)}</b>, a margin of <b>${pc(w.margin)}</b>. Expenses were ${Z(w.exp)}, leaving a net result of <b>${Z(w.net)}</b>. ${cmpTxt}` : `No completed sales were recorded for ${per}. This report therefore focuses on expenses, stock and what to do to get sales moving.`;
  const para = [];
  para.push(`<h3>Sales performance</h3><p>${w.n ? `Revenue was ${Z(w.sales)} from ${w.n} order${w.n > 1 ? "s" : ""} and ${w.units} item${w.units > 1 ? "s" : ""}. ${cmpTxt} ${top[0] ? `Your biggest earner was <b>${esc(top[0].n)}</b> with ${Z(top[0].r)} (${pc(w.sales ? top[0].r / w.sales : 0)} of all sales).` : ""} ${cats[0] ? `By category, <b>${esc(catName(cats[0][0]))}</b> led with ${pc(cats[0][1] / w.sales)} of revenue${cats[1] ? ", followed by " + esc(catName(cats[1][0])) + " at " + pc(cats[1][1] / w.sales) : ""}.` : ""}` : "There were no sales to analyse."} ${web ? `Website orders brought in ${Z(web)} (${pc(webShare)} of sales), the rest came from shop and WhatsApp orders.` : ""}</p>`);
  para.push(`<h3>Profitability</h3><p>${w.sales ? `Your gross margin was ${pc(w.margin)}. ${w.margin >= .45 ? "That is strong for retail clothing and accessories, and gives you room to run promotions without hurting profit." : w.margin >= .3 ? "That is acceptable but leaves little room for discounts or rising supplier prices." : "That is thin. At this level, one slow week or one expensive restock can wipe out the profit."} After expenses of ${Z(w.exp)} (${pc(w.exp / w.sales)} of sales) the net profit was ${Z(w.net)}${w.net < 0 ? ", which means the business spent more than it earned in this period" : ""}. For every ZMW 100 sold, about ZMW ${Math.round(w.cost / w.sales * 100)} went on the goods, ZMW ${Math.round(w.exp / w.sales * 100)} on running costs and ZMW ${Math.max(0, Math.round(w.net / w.sales * 100))} stayed as profit.` : "With no sales, the business carried its expenses without income."}</p>`);
  para.push(`<h3>Expenses</h3><p>${w.exp ? `You spent ${Z(w.exp)}. The largest category was <b>${esc(ec[0][0])}</b> at ${Z(ec[0][1])} (${pc(ec[0][1] / w.exp)} of spending)${ec[1] ? ", then " + esc(ec[1][0]) + " at " + Z(ec[1][1]) : ""}. Stock purchases are not counted here; their cost comes off when the items sell.` : "No expenses were recorded. If you did spend money (transport, ads, airtime, packaging), record it, because untracked costs make profit look better than it is."}</p>`);
  para.push(`<h3>Products and stock</h3><p>Your stock is worth ${Z(D.stockCost)} at cost and ${Z(D.stockRetail)} at selling price. ${D.low.length ? `<b>${D.low.length} product${D.low.length > 1 ? "s are" : " is"} running low</b> (${esc(D.low.slice(0, 4).map(p => p.n).join(", "))}).` : "Nothing is running low."} ${D.slow.length ? `<b>${D.slow.length} product${D.slow.length > 1 ? "s have" : " has"} not sold in 30 days</b> and tie up about ${Z(D.deadVal)} of cash (${esc(D.slow.slice(0, 3).map(p => p.n).join(", "))}).` : "Everything in stock has sold in the last 30 days."}</p>`);
  para.push(`<h3>Customers and cash</h3><p>${D.cust.length} customers have bought from you so far; ${D.repeat} (${pc(D.cust.length ? D.repeat / D.cust.length : 0)}) have returned. ${pmE.length ? `In this period, money came in mostly as ${esc(pmE[0][0])} (${Z(pmE[0][1])}).` : ""} Customers currently owe you <b>${Z(D.owed)}</b>${D.owers.length ? " across " + D.owers.length + " order" + (D.owers.length > 1 ? "s" : "") : ""}, and you have ${Z(D.billsOpen)} in unpaid bills${D.billsDue.length ? ", of which " + D.billsDue.length + " fall due within 3 days" : ""}.</p>`);
  /* strengths / weaknesses */
  const S1 = [], W1 = [];
  if (w.margin >= .4) S1.push(`Healthy ${pc(w.margin)} gross margin`); if (sg != null && sg > .05) S1.push(`Sales grew ${pc(sg)} on the previous period`); if (w.net > 0) S1.push(`Profitable after expenses (${Z(w.net)})`); if (D.cust.length >= 5 && D.repeat / D.cust.length > .25) S1.push(`Good repeat-customer rate (${pc(D.repeat / D.cust.length)})`); if (!D.low.length && S.products.length) S1.push("No products running low"); if (D.owed < w.sales * .1) S1.push("Very little money tied up in unpaid orders"); if (webShare > .3) S1.push(`The website is a real channel (${pc(webShare)} of sales)`);
  if (!S1.length) S1.push("You are recording your business, which is the foundation for every improvement below");
  if (w.sales && w.margin < .3) W1.push(`Thin margin (${pc(w.margin)})`); if (sg != null && sg < -.1) W1.push(`Sales fell ${pc(-sg)} on the previous period`); if (w.net < 0) W1.push(`Net loss of ${Z(-w.net)}`); if (w.sales && w.exp / w.sales > .4) W1.push(`Expenses are ${pc(w.exp / w.sales)} of sales`); if (D.slow.length) W1.push(`${D.slow.length} products not selling (${Z(D.deadVal)} of cash tied up)`); if (D.low.length) W1.push(`${D.low.length} products about to run out`); if (D.owed > 0 && D.owed > w.sales * .25) W1.push(`${Z(D.owed)} owed by customers`); if (D.noCost.length) W1.push(`${D.noCost.length} products have no cost price, so profit is overstated`); if (D.cust.length >= 8 && D.repeat / D.cust.length < .15) W1.push("Few customers come back");
  if (!W1.length) W1.push("No serious weakness stands out in this period");
  /* recommendations */
  const R = [], r = (t, why, doit, imp) => R.push({ t, why, doit, imp });
  const lowM = [...w.prod].filter(p => p.r > 0 && (p.r - p.c) / p.r < .3).sort((x, y) => y.r - x.r).slice(0, 3);
  if (w.sales && w.margin < .4) r("Protect your margin", `Your margin is ${pc(w.margin)}. Every extra percentage point is worth about ${Z(w.sales / 100)} on this level of sales.`, `${lowM.length ? "Raise the price of " + lowM.map(p => esc(p.n)).join(", ") + " by 5–10%. " : ""}Ask suppliers for a better price on your top three items, or buy larger batches of what you already sell fast. Avoid blanket discounts; discount only slow stock.`, `Roughly ${Z(w.sales * .05)} more profit for every 5% on prices, if volumes hold.`);
  if (w.sales && w.exp / w.sales > .3) r("Bring expenses under control", `Expenses are ${pc(w.exp / w.sales)} of sales and ${ec[0] ? esc(ec[0][0]) + " is the largest line" : "there is no breakdown yet"}.`, `Review ${ec[0] ? esc(ec[0][0]) : "your biggest cost"} line by line this week. Set a monthly budget per category in a notebook, and compare it with this report every month.`, `Cutting expenses by 10% adds about ${Z(w.exp * .1)} straight to profit.`);
  if (D.slow.length) r("Free the cash locked in slow stock", `${D.slow.length} products did not sell in 30 days and hold about ${Z(D.deadVal)}.`, `Run a one-week clearance on ${esc(D.slow.slice(0, 3).map(p => p.n).join(", "))}: 10–20% off, announced on WhatsApp status and Facebook. Bundle a slow item with a best seller (for example a belt with a shirt). Stop reordering these until they clear.`, `Releasing even half of it gives you ${Z(D.deadVal / 2)} to buy fast sellers.`);
  if (D.low.length) r("Restock before you lose sales", `${D.low.length} item${D.low.length > 1 ? "s are" : " is"} running low, including ${esc(D.low.slice(0, 3).map(p => p.n).join(", "))}.`, "Reorder best sellers first and in the sizes that sell. Use pre-order for anything that takes more than two weeks to arrive, and take a deposit.", "Avoids empty shelves on your best-selling pieces.");
  if (D.owed > 0) r("Collect what customers owe", `${Z(D.owed)} is owed across ${D.owers.length} order${D.owers.length > 1 ? "s" : ""}.`, "Message each customer today with their balance and a payment reference. Going forward, take at least 50% upfront on credit orders and 100% before delivery outside Lusaka.", `That money is already earned; collecting it needs no extra sales.`);
  if (top[0] && w.sales && top[0].r / w.sales > .35) r("Reduce dependence on one product", `${esc(top[0].n)} makes up ${pc(top[0].r / w.sales)} of sales.`, "Feature your second and third best sellers on the website banner and in your posts, and photograph them worn, not just laid flat.", "A more even spread protects you if one item sells out or goes out of fashion.");
  if (D.cust.length >= 5) r("Turn buyers into regulars", `Only ${pc(D.repeat / D.cust.length)} of your ${D.cust.length} customers have bought twice.`, "Save every customer number. Once a month, send past buyers a WhatsApp message with new arrivals and a small reason to return (early access or free delivery on their next order). Ask each happy customer for a photo you can share.", `If ${Math.max(3, Math.round(D.cust.length * .1))} more customers return at your average order of ${Z(D.all.aov)}, that is about ${Z(Math.max(3, Math.round(D.cust.length * .1)) * D.all.aov)}.`);
  if (aovGap > 0 && w.n) r("Lift the average order", `Your average order (${Z(w.aov)}) is below your free-delivery level (${Z(+(S.settings.freeOver ?? 2500))}).`, "Suggest add-ons at the moment of ordering: a belt with boots, a wallet with a shirt, a hat with a bandana. Tell customers how much more they need to reach free delivery.", "Even a 10% higher average order lifts revenue by 10% without finding new customers.");
  if (D.dn.some(x => x) && D.d30.n >= 6) { const bi = D.dow.indexOf(Math.max(...D.dow)), lo = D.dow.indexOf(Math.min(...D.dow)); r("Plan the week around your busy and quiet days", `${DOWN[bi]} is your strongest day and ${DOWN[lo]} your weakest.`, `Post your best new pieces the day before ${DOWN[bi]}. Use ${DOWN[lo]} for a small promotion or live selling session.`, "Smooths out your income across the week."); }
  if (webShare < .25 && w.n) r("Grow the website as a sales channel", `Only ${pc(webShare)} of sales this period came through the website.`, "Put the website link in your WhatsApp, Facebook and Instagram bios and under every post. Make sure each product has a clear photo and a full description (Smart Analysis can write the description for you).", "Website orders arrive already filled in, which saves you time per sale.");
  r("Use pre-orders to sell before you buy", `Pre-order lets you test demand and collect cash before you spend on stock.`, "Add new or high-priced pieces as pre-orders with a 50% deposit. Only order from the supplier once customers have committed.", "Lowers the risk of buying stock that does not sell.");
  if (D.noCost.length) r("Fix your data so the numbers are true", `${D.noCost.length} products have no cost price, so their profit shows as 100%.`, "Open Stock, tap each product and fill in the cost price. It takes a minute each and makes every report accurate.", "Accurate margins lead to better pricing decisions.");
  const mo = new Date().getMonth(); r("Plan for the next selling season", mo >= 10 || mo === 0 ? "December and January are the gifting and festive season, when customers buy hats, belts and boots as presents." : mo >= 5 && mo <= 7 ? "The Lusaka Agricultural and Commercial Show (usually early August) is one of the biggest western-wear moments of the year." : "Independence Day (24 October), Christmas and show season are the key selling moments.", "Work out 6–8 weeks ahead which pieces to bring in, announce them as pre-orders, and plan one gift bundle at a clear price.", "Seasonal peaks can be several times a normal week; being ready matters more than discounting.");
  r("Keep a cash buffer", `Bills of ${Z(D.billsOpen)} are open and stock is your biggest cost.`, "Aim to hold two weeks of expenses in cash before big restocks. Pay supplier bills on the due date, not early.", "Prevents being forced to discount stock just to pay a bill.");
  /* missing */
  const M = [], noPhoto = S.products.filter(p => p.active && !(p.col || []).some(c => c.img && c.img.length)), noDesc = S.products.filter(p => p.active && (p.d || "").length < 40), untracked = S.products.filter(p => p.active && !p.preorder && !tracked(p));
  if (D.noCost.length) M.push(`${D.noCost.length} products without a cost price: ${esc(D.noCost.slice(0, 5).map(p => p.n).join(", "))}${D.noCost.length > 5 ? "…" : ""}`); if (noPhoto.length) M.push(`${noPhoto.length} products without photos`); if (noDesc.length) M.push(`${noDesc.length} products with a missing or very short description`); if (untracked.length) M.push(`${untracked.length} products where stock is not tracked`);
  if (!S.rec.expense.length) M.push("No expenses recorded at all"); if (S.orders.filter(o => !o.phone).length > 3) M.push("Several orders have no customer phone number, so you cannot follow them up");
  if (!M.length) M.push("Nothing important is missing. Your records are in good shape.");
  const plan = [["Week 1: Fix and collect", "Collect outstanding balances, add missing cost prices, and restock the items running low."], ["Week 2: Sell what is stuck", "Run the slow-stock clearance, bundle slow items with best sellers, and post daily on WhatsApp status."], ["Week 3: Bring customers back", "Send past buyers your new arrivals, ask for photos and reviews, and start a pre-order for your next new piece."], ["Week 4: Review and reset", "Download this report again, compare it with today's, and set one number to beat next month (sales, margin or repeat customers)."]];
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(ttl)} · ${esc(BIZ())}</title><style>
  *{box-sizing:border-box}body{margin:0;background:#f4f5fa;color:#151b2e;font:16px/1.6 -apple-system,"Segoe UI",Roboto,Arial,sans-serif}.wrap{max-width:820px;margin:0 auto;padding:28px 18px 60px}
  .hd{background:linear-gradient(135deg,#5b5ce6,#7a4fe0);color:#fff;border-radius:22px;padding:26px;box-shadow:0 14px 30px -14px rgba(91,92,230,.6)}.hd small{opacity:.85;letter-spacing:.08em;text-transform:uppercase;font-weight:700}.hd h1{margin:6px 0 4px;font-size:28px}.hd p{margin:0;opacity:.9}
  .k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:18px 0}.k div{background:#fff;border-radius:16px;padding:14px;box-shadow:0 6px 18px -10px rgba(21,27,46,.25)}.k small{color:#7c859b;font-weight:600}.k b{display:block;font-size:21px;margin-top:2px}
  .up{color:#16a34a;font-size:13px;font-weight:700}.dn{color:#e5484d;font-size:13px;font-weight:700}
  section{background:#fff;border-radius:20px;padding:22px;margin:16px 0;box-shadow:0 6px 18px -10px rgba(21,27,46,.25)}h2{margin:0 0 10px;font-size:20px}h3{margin:18px 0 4px;font-size:16px;color:#5b5ce6}p{margin:6px 0}
  table{width:100%;border-collapse:collapse;font-size:14px}td,th{padding:9px 6px;border-bottom:1px solid #e6e9f1;text-align:left}th{color:#7c859b;font-size:12px;text-transform:uppercase;letter-spacing:.05em}.r{text-align:right}
  ul{padding-left:20px}li{margin:6px 0}.rec{border:1px solid #e6e9f1;border-radius:16px;padding:14px 16px;margin:12px 0}.rec b.t{font-size:16px}.rec .l{color:#7c859b;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;margin-top:8px;display:block}
  .good li::marker{color:#16a34a}.bad li::marker{color:#e5484d}.pr{background:#5b5ce6;color:#fff;border:0;border-radius:99px;padding:12px 22px;font-weight:700;font-size:15px;cursor:pointer;margin-top:14px;box-shadow:0 8px 18px -8px rgba(91,92,230,.7)}
  .ft{color:#7c859b;font-size:12px;text-align:center;margin-top:24px}@media print{body{background:#fff}.pr{display:none}section,.hd,.k div{box-shadow:none;border:1px solid #e6e9f1}.hd{color:#000;background:#fff}}</style></head><body><div class="wrap">
  <div class="hd"><small>${esc(BIZ())} · Smart Analysis</small><h1>${esc(ttl)}</h1><p>${esc(per)} · prepared ${fmt(Date.now())}</p><button class="pr" onclick="window.print()" style="background:#fff;color:#5b5ce6">Print or save as PDF</button></div>
  <div class="k"><div><small>Sales</small><b>${Z(w.sales)}</b>${pv ? cv(ch(w.sales, pv.sales)) : ""}</div><div><small>Orders</small><b>${w.n}</b>${pv ? cv(ch(w.n, pv.n)) : ""}</div><div><small>Average order</small><b>${Z(w.aov)}</b></div><div><small>Gross profit</small><b>${Z(w.gp)}</b><span class="up" style="color:#7c859b">${pc(w.margin)} margin</span></div><div><small>Expenses</small><b>${Z(w.exp)}</b>${pv ? cv(ch(w.exp, pv.exp), 0) : ""}</div><div><small>Net profit</small><b>${Z(w.net)}</b>${pv ? cv(ch(w.net, Math.abs(pv.net) || 0)) : ""}</div></div>
  <section><h2>Executive summary</h2><p>${exec}</p></section>
  <section><h2>How the business did</h2>${para.join("")}</section>
  <section><h2>${kind === "daily" ? "Orders" : kind === "yearly" ? "Sales by month" : "Sales by day"}</h2><table><tr><th>${kind === "daily" ? "Time · Customer" : kind === "yearly" ? "Month" : "Date"}</th><th class="r">Orders</th><th class="r">Sales</th></tr>${tbl}</table></section>
  <section><h2>Best sellers</h2><table><tr><th>Product</th><th class="r">Sold</th><th class="r">Revenue</th><th class="r">Profit</th></tr>${top.slice(0, 10).map(p => `<tr><td>${esc(p.n)}</td><td class="r">${p.q}</td><td class="r">${Z(p.r)}</td><td class="r">${Z(p.r - p.c)}</td></tr>`).join("") || '<tr><td colspan="4">No sales.</td></tr>'}</table>
  <h3>By category</h3><table>${cats.map(([c, v]) => `<tr><td>${esc(catName(c))}</td><td class="r">${Z(v)}</td><td class="r">${pc(v / w.sales)}</td></tr>`).join("") || '<tr><td>No sales.</td></tr>'}</table>
  <h3>Expenses</h3><table>${ec.map(([c, v]) => `<tr><td>${esc(c)}</td><td class="r">${Z(v)}</td><td class="r">${pc(v / w.exp)}</td></tr>`).join("") || '<tr><td>No expenses recorded.</td></tr>'}</table></section>
  <section><h2>What is going well</h2><ul class="good">${S1.map(x => `<li>${x}</li>`).join("")}</ul><h2 style="margin-top:18px">What needs attention</h2><ul class="bad">${W1.map(x => `<li>${x}</li>`).join("")}</ul></section>
  <section><h2>Recommendations</h2><p>Listed in order of importance, each with the reason, the action and the likely effect.</p>${R.map((x, i) => `<div class="rec"><b class="t">${i + 1}. ${x.t}</b><span class="l">Why</span>${x.why}<span class="l">What to do</span>${x.doit}<span class="l">Expected effect</span>${x.imp}</div>`).join("")}</section>
  <section><h2>What is missing</h2><ul>${M.map(x => `<li>${x}</li>`).join("")}</ul></section>
  <section><h2>30-day action plan</h2>${plan.map(x => `<p><b>${x[0]}</b><br>${x[1]}</p>`).join("")}${notes.length ? `<h3>Your own rules I kept in mind</h3><ul>${notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}</section>
  <p class="ft">Generated by Smart Analysis from your ${esc(BIZ())} sales, expense, stock and customer records. Figures match your Summary page. Treat projections as guidance, not guarantees.</p></div></body></html>`;
}
function smDownload(kind) {
  if (!RKIND[kind]) return; try {
    const h = smReportHTML(kind), l = document.createElement("a"); l.href = URL.createObjectURL(new Blob([h], { type: "text/html" })); l.download = "cattleman-" + kind + "-report-" + day(Date.now()) + ".html"; document.body.appendChild(l); l.click(); l.remove(); toast("Report downloaded");
  } catch (e) { toast("Could not build the report: " + e.message) }
}
function smReportCard() {
  return `<b>Smart report</b><p class="hint">A full document: results, sales tables, what went well, what to fix, long recommendations and a 30-day plan.</p><div class="smact wrap">${Object.entries(RKIND).map(([k, v]) => `<button class="smbtn" data-smrep="${k}">${esc(v[0].replace(" report", ""))}</button>`).join("")}</div>`;
}

/* ---- wiring ---- */
document.addEventListener("click", async e => {
  const r = e.target.closest("[data-smrep]"); if (r) { smDownload(r.dataset.smrep); return }
  const b = e.target.closest("[data-sact]"); if (!b) return; const id = b.dataset.d, d = SM.dr[id], a = b.dataset.sact; if (!d) return;
  if (a === "cancel") { b.closest(".smdraft")?.remove(); delete SM.dr[id]; SM.msgs = SM.msgs.filter(m => m.dr !== id); return }
  if (a === "tstock" || a === "tpre") { d.preorder = a === "tpre" ? 1 : 0; smRedraw(id); return }
  if (a === "saveprod") { b.disabled = true; await smSaveProduct(id); b.disabled = false; return }
  if (a === "editprod") { const p = smBuildProduct(d); S.sheet = { type: "edit", p }; render(); return }
  if (a === "saveexp") { if (!(+d.amount > 0)) return toast("Enter the amount"); b.disabled = true; try { await api.saveRecord("expense", { amount: Math.round(+d.amount * 100) / 100, cat: d.cat, date: d.date, method: d.method, note: d.note }); await reloadRec("expense"); typeof saveCache === "function" && saveCache(); d.done = 1; smRedraw(id); toast("Expense saved") } catch (er) { toast("Could not save: " + er.message); b.disabled = false } return }
  if (a === "domove") { b.disabled = true; try { const p = structuredClone(d.p); p.preorder = d.to ? 1 : 0; if (!d.to) p.isNew = 1; await api.saveProduct(p); S.products = await api.products(); typeof saveCache === "function" && saveCache(); d.done = 1; smRedraw(id); toast("Updated. Website changed too.") } catch (er) { toast("Could not save: " + er.message); b.disabled = false } }
});
document.addEventListener("input", e => {
  const t = e.target, id = t.dataset.dr; if (!id) return; const d = SM.dr[id]; if (!d) return; const k = t.dataset.k;
  d[k] = t.type === "number" ? t.value : t.value; if (k === "d") d.dirty = true;
});
document.addEventListener("change", async e => {
  const t = e.target;
  if (t.dataset.dr) { const d = SM.dr[t.dataset.dr], k = t.dataset.k; if (d && d.kind === "product" && (k === "cat" || k === "colour")) { if (k === "cat") d.cat = t.value; if (!d.dirty) d.d = smDescribe(d); smRedraw(t.dataset.dr) } return }
  if (t.dataset.sfile !== undefined) {
    const fs = [...t.files].slice(0, 8 - (SM.atts?.length || 0)); if (!fs.length) { t.value = ""; return } SM.upn = fs.length; smAttRedraw(); let n = 0, tot = fs.length;
    for (const f of fs) { upBar("Uploading " + (n + 1) + " of " + tot + "…"); try { const bl = await resize(f, 1200); const url = await api.upload(bl); const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(",")[1]); fr.onerror = () => r(""); fr.readAsDataURL(bl) }); (SM.atts ||= []).push({ url, b64 }); n++; SM.upn--; SM.att = SM.atts[0].url; SM.attB64 = SM.atts[0].b64; smAttRedraw() } catch (er) { SM.upn--; smAttRedraw(); toast("Photo failed: " + er.message) } }
    SM.upn = 0; upBar(""); smAttRedraw();
    if (n) toast(n > 1 ? `${n} photos attached. Now say what to do with them.` : "Photo attached. Now say what to do with it."); t.value = "";
  }
});
const smAttHTML = () => (SM.atts || []).length || SM.upn ? `<div class="smths">${(SM.atts || []).map((x, k) => `<span class="smth" style="background-image:url('${esc(x.url)}')"><button data-sattx="${k}" aria-label="Remove photo">${ic("x")}</button></span>`).join("")}${Array.from({ length: SM.upn || 0 }, () => '<span class="smth ld"><svg viewBox="0 0 42 42" preserveAspectRatio="none"><rect x="1.5" y="1.5" width="39" height="39" rx="10"/></svg><span class="ldd"><i></i><i></i><i></i></span></span>').join("")}</div><span class="smcount">${(SM.atts || []).length ? SM.atts.length + " photo" + (SM.atts.length > 1 ? "s" : "") : "Uploading…"}</span>${(SM.atts || []).length ? `<button class="smclr" data-sattx="all" aria-label="Remove all">${ic("trash")}</button>` : ""}` : "";
function smAttRedraw() { const el = document.getElementById("smatt"); if (el) { el.innerHTML = smAttHTML(); el.classList.toggle("on", !!((SM.atts || []).length || SM.upn)) } }
const smTakeAtts = () => { const u = (SM.atts || []).map(x => x.url); SM.atts = []; SM.att = null; SM.attB64 = null; smAttRedraw(); return u };
document.addEventListener("click", e => { const x = e.target.closest("[data-sattx]"); if (!x) return; const k = x.dataset.sattx; if (k === "all") SM.atts = []; else (SM.atts || []).splice(+k, 1); SM.att = SM.atts[0]?.url || null; SM.attB64 = SM.atts[0]?.b64 || null; smAttRedraw() });
