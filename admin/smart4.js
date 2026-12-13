/* ===== Smart Analysis part 4: real AI (Google Gemini). The key is never in the website files. ===== */
const AI = { key: null, loaded: false, models: null, bad: {} };
async function aiKey(force) {
  if (AI.loaded && !force) return AI.key; AI.loaded = true; let k = "";
  try { k = await api.secret("gemini") } catch (e) { }
  if (!k) { try { k = localStorage.getItem("cm_gk") || "" } catch (e) { } }
  AI.key = k || ""; aiBadge(); return AI.key;
}
async function aiSave(k) { try { await Promise.race([api.setSecret("gemini", k), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 6000))]); try { localStorage.removeItem("cm_gk") } catch (e) { } AI.key = k; aiBadge(); return "synced" } catch (e) { try { localStorage.setItem("cm_gk", k) } catch (x) { } AI.key = k; aiBadge(); return "local" } }
async function aiDel() { try { await api.delSecret("gemini") } catch (e) { } try { localStorage.removeItem("cm_gk"); localStorage.removeItem("cm_gmodel") } catch (e) { } AI.key = ""; AI.models = null; aiBadge() }
function aiBadge() { const b = document.querySelector(".smai"); if (b) b.classList.toggle("on", !!AI.key) }
const gf = (u, o = {}, ms = 15000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(u, { ...o, signal: c.signal }).finally(() => clearTimeout(t)) };
const GURL = "https://generativelanguage.googleapis.com/v1beta/";
async function aiModels(key) {
  if (AI.models) return AI.models;
  let r; try { r = await gf(GURL + "models?pageSize=200&key=" + encodeURIComponent(key), {}, 12000) } catch (e) { throw new Error("network") }
  if (!r.ok) { const j = await r.json().catch(() => ({})); const e = new Error(j.error?.message || "HTTP " + r.status); e.status = r.status; throw e }
  const j = await r.json(), list = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes("generateContent") && /gemini-[\d.]+-flash/.test(m.name) && !/image|live|tts|audio|embed|exp|thinking|vision-|robotics|computer/.test(m.name));
  const ver = n => +((n.match(/gemini-([\d.]+)-flash/) || [])[1] || 0);
  list.sort((a, b) => (/lite/.test(a.name) ? 1 : 0) - (/lite/.test(b.name) ? 1 : 0) || ver(b.name) - ver(a.name) || (/preview/.test(a.name) ? 1 : 0) - (/preview/.test(b.name) ? 1 : 0));
  let names = list.map(m => m.name.replace(/^models\//, "")); const saved = (() => { try { return localStorage.getItem("cm_gmodel") } catch (e) { return "" } })();
  if (saved && names.includes(saved)) names = [saved, ...names.filter(x => x !== saved)];
  if (!names.length) names = ["gemini-flash-latest"]; AI.models = names; return names;
}
/* one call, trying the next model if one is not available on this key */
async function aiCall(system, contents, opts = {}) {
  const key = await aiKey(); if (!key) throw new Error("nokey");
  const names = await aiModels(key); let last; const t0 = Date.now();
  for (const n of names.slice(0, 6)) {
    if (Date.now() - t0 > (opts.total || 28000)) break;
    if (AI.bad[n] && Date.now() < AI.bad[n]) continue;
    const body = { systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: opts.temp ?? .55, maxOutputTokens: opts.max || 1500, ...(AI.nothink ? {} : { thinkingConfig: { thinkingBudget: 0 } }), ...(opts.json ? { responseMimeType: "application/json" } : {}) } };
    let r; try { r = await gf(GURL + "models/" + n + ":generateContent?key=" + encodeURIComponent(key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, Math.min(opts.ms || 20000, Math.max(4000, (opts.total || 28000) - (Date.now() - t0)))) } catch (e) { last = new Error("network"); continue }
    const j = await r.json().catch(() => ({}));
    if (r.ok) { const t = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim(); if (t) { try { localStorage.setItem("cm_gmodel", n) } catch (e) { } return t } last = new Error("empty"); continue }
    last = new Error(j.error?.message || "HTTP " + r.status); last.status = r.status;
    if (r.status === 400 && /think/i.test(last.message) && !AI.nothink) { AI.nothink = 1; return aiCall(system, contents, opts) }
    if (r.status === 400 && /API key/i.test(last.message) || r.status === 401) throw last;
    if (r.status === 429 || r.status === 404 || r.status === 403) AI.bad[n] = Date.now() + (r.status === 429 ? 60e3 : 3600e3);
  }
  if (last && last.status === 429 && !opts._r) { const m = String(last.message).match(/retry in ([\d.]+)s/i), w = m ? Math.ceil(+m[1]) : 8; if (w <= 15) { await new Promise(r => setTimeout(r, (w + 1) * 1000)); AI.bad = {}; return aiCall(system, contents, { ...opts, _r: 1, total: opts.total || 28000 }) } }
  throw last || new Error("AI unavailable");
}

/* what the AI is allowed to know: totals and product facts, no phone numbers or addresses */
function aiDigest() {
  const D = smData(), P = smProfile(), w = x => ({ sales: Math.round(x.sales), cost: Math.round(x.cost), grossProfit: Math.round(x.gp), expenses: Math.round(x.exp), net: Math.round(x.net), orders: x.n, marginPct: Math.round(x.margin * 100), avgOrder: Math.round(x.aov), expenseByCategory: x.ec, salesByCategory: x.cat, topProducts: [...x.prod].sort((a, b) => b.r - a.r).slice(0, 8).map(p => ({ name: p.n, sold: p.q, revenue: Math.round(p.r), profit: Math.round(p.r - p.c) })) });
  return {
    today: new Date().toDateString(), currency: "ZMW", shop: BIZ(),
    periods: { today: w(D.t), last7days: w(D.w), previous7days: w(D.pw), thisMonthSoFar: w(D.m), lastMonth: w(D.lm), last30days: w(D.d30), allTime: w(D.all) },
    projectedMonthEnd: { sales: Math.round(D.proj.sales), net: Math.round(D.proj.net) },
    stock: { valueAtCost: Math.round(D.stockCost), valueAtRetail: Math.round(D.stockRetail), lowStock: D.low.slice(0, 10).map(p => ({ name: p.n, left: stockTotal(p) })), notSelling30days: D.slow.slice(0, 10).map(p => ({ name: p.n, inStock: stockTotal(p) })), soldOut: D.out.slice(0, 8).map(p => p.n), withoutCostPrice: D.noCost.length },
    catalogue: S.products.filter(p => p.active).slice(0, 60).map(p => ({ name: p.n, category: catName(p.cat), price: p.price, cost: p.cost || null, stock: tracked(p) ? stockTotal(p) : null, preorder: !!p.preorder })),
    money: { customersOweYou: Math.round(D.owed), unpaidBills: Math.round(D.billsOpen), pendingWebsiteOrders: D.pend.length, billsDueSoon: D.billsDue.length },
    customers: { total: D.cust.length, repeatBuyers: D.repeat, top: D.cust.slice(0, 5).map(c => ({ firstName: String(c.n).split(" ")[0], spent: Math.round(c.s), orders: c.o })) },
    bestDays: DOWN.map((d, i) => ({ day: d, sales: Math.round(D.dow[i]) })), paymentMethods: D.pm, channels: D.ch,
    learnedAboutShop: { categories: P.cats, ownerNotes: P.notes }
  };
}
const AISYS = () => `You are the smart business assistant inside the CATTLEMAN manager app, for ${BIZ()}, a Western wear shop in Zambia. The owner is ${(OWNER() || "").split(" ")[0] || "the owner"}. Money is in ZMW (Zambian kwacha).
Rules:
- Use ONLY the DATA provided. Quote real numbers. If something is not in the data, say so plainly, never invent figures.
- Talk like a sharp, friendly business advisor: short paragraphs, plain words, concrete next steps. Never use headings. Use **bold** for key numbers. Keep it under 160 words unless asked for detail.
- When it helps, end with ONE natural follow-up question that builds on what you just said (not a generic one).
- On the very last line write: CHIPS: option one | option two | option three  (2-3 short things the owner might tap next, each under 5 words).
- If the owner asks you to RECORD AN EXPENSE or ADD A PRODUCT, reply with ONLY a JSON object and nothing else:
  {"action":"expense","amount":number,"category":"Stock|Ads|Rent|Transport|Marketing|Packaging|Salaries|Utilities|Bills|Other","note":"text","date":"YYYY-MM-DD","method":"Cash|Mobile Money|Bank Transfer|Card"}
  or {"action":"product","name":"text","category":"hats|boots|shirts|belts|jeans|acc","price":number,"cost":number,"qty":number,"colour":"text","preorder":true|false,"description":"2-3 sentences in the shop's style"}
  Use 0 for unknown numbers. Today is ${todayStr()}.
${AISITE()}
- Owner notes to respect: ${JSON.stringify(SMNOTES())}.
- MEMORY: when the owner tells you a lasting fact or preference about their business (a rule, a habit, a supplier, a target), add one extra line at the very end of your reply: MEMORY: <the fact in a short sentence>. Never for one-off questions. Use the notes above as things you already know; do not ask again.
- Earlier chats with this owner (titles): ${JSON.stringify(SMC().slice(0, 6).map(c => c.title))}.`;
function aiFmt(t) {
  const lines = esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").split(/\n/); let out = "", ul_ = false;
  for (const l0 of lines) { const l = l0.trim(), m = l.match(/^[-*•]\s+(.*)/); if (m) { if (!ul_) { out += "<ul>"; ul_ = true } out += `<li>${m[1]}</li>` } else { if (ul_) { out += "</ul>"; ul_ = false } if (l) out += `<p>${l}</p>` } }
  return out + (ul_ ? "</ul>" : "");
}
async function aiReady() { return !!(await aiKey()) }
async function smAI(text, ctl) {
  const hist = SM.msgs.filter(m => m.t && !String(m.t).includes("smdots")).slice(-8).map(m => ({ role: m.r === "u" ? "user" : "model", parts: [{ text: plain(m.t).slice(0, 700) }] }));
  while (hist.length && hist[0].role !== "user") hist.shift();
  const contents = [...hist.filter((m, i) => i < hist.length - 0 && !(m.role === "user" && m.parts[0].text === text && i === hist.length - 1)), { role: "user", parts: [...(SM.atts || []).slice(0, 6).map(x => ({ inline_data: { mime_type: "image/jpeg", data: x.b64 } })), { text: `DATA:\n${JSON.stringify(aiDigest())}\n\n${(SM.atts || []).length ? `The owner attached ${(SM.atts || []).length} photo(s), shown above in order as photo 1, 2, 3...\n\n` : ""}OWNER SAYS: ${text}` }] }];
  let raw; try { raw = await aiCall(AISYS(), contents) } catch (e) { if (ctl && ctl.dead) return null; SM.aiErr = e; toast("AI did not answer (" + String(e.message).slice(0, 60) + "). Using built-in analysis."); return null }
  if (ctl && ctl.dead) return null;
  if (/"action"\s*:/.test(raw)) { const mm = raw.match(/\{[\s\S]*\}/); try { const j = JSON.parse(mm[0]); const id = aiDraft(j); if (id) return { r: "a", t: pick(["Done, here's the draft. Check it and confirm.", "Got it. Have a look and tap to save."]), dr: id } } catch (e) { } return null }
  const mem = [...raw.matchAll(/^\s*MEMORY:\s*(.+)$/gim)].map(x => x[1].trim().replace(/[*_`]/g, "")).filter(x => x.length > 3 && x.length < 160); raw = raw.replace(/^\s*MEMORY:.*$/gim, "").trim();
  if (mem.length) { const n = SMNOTES(); mem.forEach(x => { if (!n.some(y => y.toLowerCase() === x.toLowerCase())) n.push(x) }); SMN_(n) }
  let chips = []; const m = raw.match(/\n?\s*CHIPS:\s*(.+)$/im); let body = raw; if (m) { chips = m[1].split("|").map(x => x.trim().replace(/[*_`]/g, "")).filter(Boolean).slice(0, 3); body = raw.slice(0, m.index) }
  SM.offer = chips[0] || ""; SM.last = "ai"; return { r: "a", t: aiFmt(body.trim()), ch: chips, ai: 1 };
}
function aiDraft(j) {
  const id = "d" + (++smN);
  if (j.action === "expense" && +j.amount > 0) { SM.dr[id] = { kind: "expense", amount: +j.amount, cat: EXPCATS.includes(j.category) ? j.category : "Other", date: /^\d{4}-\d\d-\d\d$/.test(j.date || "") ? j.date : todayStr(), method: ["Cash", "Mobile Money", "Bank Transfer", "Card"].includes(j.method) ? j.method : "Cash", note: j.note || "", done: 0 }; return id }
  if (j.action === "site" && Array.isArray(j.ops)) return smSiteDraft(j);
  if (j.action === "product" && j.name) { const cat = CATNOUN[j.category] ? j.category : "hats"; const d = { kind: "product", n: title(String(j.name)), cat, colour: title(j.colour || ""), price: +j.price || 0, cost: +j.cost || 0, qty: +j.qty || 0, preorder: j.preorder ? 1 : 0, extra: "", img: SM.att || "", dirty: !!j.description, note: "", done: 0, d: j.description || "" }; const P = smProfile().cats[cat], mg = P?.margin ?? .45; if (!d.price && d.cost) d.price = rnd(d.cost / (1 - mg), 10); else if (d.price && !d.cost) { d.cost = rnd(d.price * (1 - mg), 5); d.note = `Cost estimated from your usual ${pc(mg)} margin.` } if (!d.d) d.d = smDescribe(d); d.imgs = smTakeAtts(); SM.dr[id] = d; return id }
  return null;
}
/* describe a product from its photo and fill the draft */
async function aiDescribe(id, b64, mime) {
  const d = SM.dr[id]; if (!d || d.kind !== "product") return; const pics = (Array.isArray(b64) ? b64 : [b64]).filter(Boolean).slice(0, 4); d.busy = 1; smRedraw(id);
  const P = smProfile().cats, ex = S.products.filter(p => p.d).slice(0, 4).map(p => `${p.n}: ${p.d}`).join("\n");
  const sys = `You write product listings for CATTLEMAN, a Western wear shop in Zambia. Look at the photo(s) (several photos show the same product from different angles) and return ONLY JSON: {"name":"short product name","category":"hats|boots|shirts|belts|jeans|acc","colour":"main colour word","materials":["..."],"description":"2-3 sentences"}. Match the voice of these existing descriptions (warm, plain, specific, no hype):\n${ex}`;
  try {
    const t = await aiCall(sys, [{ role: "user", parts: [...pics.map(x => ({ inline_data: { mime_type: mime || "image/jpeg", data: x } })), { text: `The owner says: "${d.n}${d.price ? ", price " + d.price : ""}". Describe what you see.` }] }], { json: true, max: 500 });
    const j = JSON.parse(t.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim());
    if (CATNOUN[j.category] && d.catAuto !== false) d.cat = j.category; if (d.autoName && j.name) d.n = title(String(j.name)); if (j.colour && !d.colour) d.colour = title(String(j.colour));
    if (j.description && !d.dirty) d.d = j.description; d.fromPhoto = 1; d.busy = 0; smRedraw(id); toast("Description written from your photos");
  } catch (e) { d.busy = 0; smRedraw(id); toast(e.status === 429 ? "AI is busy, kept the quick description" : "Couldn't read the photo, kept the quick description") }
}
/* ---- connect card ---- */
function smAiCard() {
  return `<div class="smdraft" id="aicard"><div class="dh"><span class="dic">${ic("spark")}</span><div><b>Gemini AI</b><small>${AI.key ? "Connected. Answers use real AI." : "Not connected yet"}</small></div></div>
  <label class="smf"><span>${AI.key ? "Replace your Gemini API key" : "Paste your Gemini API key"}</span><input type="password" id="aikey" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="AIza…"></label>
  <div class="smact"><button class="smbtn pri" data-aisave="1">Save and test</button>${AI.key ? '<button class="smbtn" data-aidel="1">Remove key</button>' : ""}</div>
  <p class="hint">The key is stored in your private database, readable only when you are logged in. It is never in the website files. Free Gemini plans may let Google use what is sent to improve its products, so I only send totals and product facts, never phone numbers or addresses.</p></div>`;
}
const aiClean = t => { const m = String(t || "").replace(/[\s\u200b-\u200f\u2060\ufeff"'`]/g, "").match(/AIza[\w-]{25,}/); return m ? m[0] : "" };
async function aiConnect(k) {
  AI.models = null; AI.key = k; AI.loaded = true;
  try { await aiModels(k); try { await aiCall("Reply with the single word: ready", [{ role: "user", parts: [{ text: "ping" }] }], { max: 300, ms: 12000 }) } catch (pe) { if (pe.status === 400 || pe.status === 401) throw pe } const how = await aiSave(k); return { ok: 1, how } }
  catch (er) { AI.key = ""; AI.loaded = false; return { ok: 0, msg: er.status === 400 || er.status === 401 || /API key/i.test(er.message || "") ? "Gemini rejected that key. Check it and try again." : er.message === "network" ? "Could not reach Google. Check your internet and try again." : "Couldn't connect: " + String(er.message).slice(0, 80) } }
}
document.addEventListener("click", async e => {
  if (e.target.closest("[data-smai]")) { await aiKey(); const el = document.getElementById("smmsgs"); const m = { r: "a", t: smAiCard() }; SM.msgs.push(m); el?.insertAdjacentHTML("beforeend", smBubble(m)); scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }); return }
  const sv = e.target.closest("[data-aisave]");
  if (sv) {
    const inp = document.getElementById("aikey"), raw = inp?.value || "", k = aiClean(raw); if (!k) return toast(raw.trim() ? `I see ${raw.trim().length} characters starting "${raw.trim().slice(0, 4)}". A Gemini key starts with AIza. Copy it again.` : "Paste your key first.");
    sv.disabled = true; sv.textContent = "Testing…"; AI.models = null;
    try { const key0 = AI.key; AI.key = k; AI.loaded = true; await aiModels(k); try { await aiCall("Reply with the single word: ready", [{ role: "user", parts: [{ text: "ping" }] }], { max: 300, ms: 12000 }) } catch (pe) { if (pe.status === 400 || pe.status === 401) throw pe } const how = await aiSave(k); toast(how === "synced" ? "Gemini connected" : "Connected on this phone. Run the secrets SQL to keep it across devices."); const c = document.getElementById("aicard"); if (c) c.outerHTML = smAiCard(); }
    catch (er) { AI.key = ""; AI.loaded = false; toast(er.status === 400 || er.status === 401 || /API key/i.test(er.message || "") ? "Gemini rejected that key. Check it and try again." : er.message === "network" ? "Could not reach Google. Check your internet and try again." : "Couldn't connect: " + String(er.message).slice(0, 80)); sv.disabled = false; sv.textContent = "Save and test" }
    return;
  }
  if (e.target.closest("[data-aidel]")) { await aiDel(); const c = document.getElementById("aicard"); if (c) c.outerHTML = smAiCard(); toast("Key removed") }
});

/* ---- product form: read the photos and write title, description and details ---- */
async function aiImgB64(u) {
  try {
    const blob = /^data:/.test(u) ? await (await fetch(u)).blob() : await (await fetch(/^https?:/.test(u) ? u : "../" + u)).blob();
    const bm = await createImageBitmap(blob), k = Math.min(1, 720 / Math.max(bm.width, bm.height)), c = document.createElement("canvas"); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext("2d").drawImage(bm, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", .82).split(",")[1];
  } catch (e) { return "" }
}
/* offline writer: used when the AI is busy or not connected */
function aiLocalWrite(p) {
  const noun = title(CATNOUN[p.cat] || "piece"), col = (p.col[0]?.n || "").trim(), c = col;
  const f = (FEAT[p.cat] || FEAT.acc), mk = a => a.filter(Boolean).join(" ");
  const titles = [mk([c, noun]), mk(["Classic", c, noun]), mk(["Western", c, noun])].map(x => title(x)).filter((x, i, a) => a.indexOf(x) === i);
  const care = { hats: "Brush gently and store on its crown away from damp.", boots: "Wipe clean and condition the leather now and then.", shirts: "Machine wash cold and hang to dry.", belts: "Wipe with a dry cloth and keep away from water.", jeans: "Wash inside out in cold water and hang to dry.", acc: "Wipe clean with a damp cloth." }[p.cat] || "Wipe clean with a damp cloth.";
  return { titles, description: smDescribe({ cat: p.cat, colour: c, n: p.n || titles[0], extra: "" }), details: f.slice(0, 3).map(x => x.charAt(0).toUpperCase() + x.slice(1)), care };
}
async function aiWrite() {
  const sh = S.sheet; if (!sh || sh.type !== "edit" || sh.aib) return; const p = sh.p;
  const urls = p.col.flatMap(c => (c.img || []).slice(0, 2)).slice(0, 3); if (!urls.length) return toast("Add at least one photo first, then I can read it");
  if (!(await aiReady())) { const L = aiLocalWrite(p); sh.sug = L.titles; if (!p.n) p.n = L.titles[0]; if (!p.d) p.d = L.description; if (!p.mat?.length) p.mat = L.details; if (!p.care) p.care = L.care; keepSheet(); return toast("Gemini isn't connected, so I wrote a quick version from the name and category") }
  sh.aib = 1; keepSheet();
  try {
    const pics = (await Promise.all(urls.map(aiImgB64))).filter(Boolean); if (!pics.length) throw new Error("photos");
    const ex = S.products.filter(x => x.d && x.id !== p.id).slice(0, 4).map(x => `${x.n}: ${x.d}`).join("\n");
    const sys = `You write product listings for CATTLEMAN, a Western wear shop in Zambia. Look at the photos (they show ONE product from different angles) and return ONLY JSON: {"titles":["3 short, catchy product names, 2-5 words each"],"description":"2-3 warm, plain, specific sentences, no hype","category":"hats|boots|shirts|belts|jeans|acc","colour":"main colour word","colour_hex":"#rrggbb","details":["3-5 short feature lines, e.g. Felt crown and brim"],"care":"one short care sentence","genders":["men","women","kids"]}. Match the voice of these existing descriptions:\n${ex}`;
    const t = await aiCall(sys, [{ role: "user", parts: [...pics.map(x => ({ inline_data: { mime_type: "image/jpeg", data: x } })), { text: `The owner typed: name "${p.n || ""}", category "${p.cat}", price ${p.price || "unknown"}. Describe what you see.` }] }], { json: true, max: 700, total: 45000, ms: 25000 });
    const j = JSON.parse(t.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim()), c0 = p.col[0];
    if (Array.isArray(j.titles)) sh.sug = j.titles.map(x => title(String(x).replace(/["*]/g, "").trim())).filter(Boolean).slice(0, 3);
    if (!p.n && sh.sug?.[0]) p.n = sh.sug[0];
    if (j.description) p.d = String(j.description).trim();
    if (p._new && CATNOUN[j.category] && SIZESETS[j.category]) { p.cat = j.category; p.ty = TYPE[j.category] || p.ty; p.sz = [...SIZESETS[j.category]] }
    if (c0 && (c0.n === "Black" || !c0.n) && j.colour) { c0.n = title(String(j.colour)); c0.f = c0.n; if (/^#[0-9a-f]{6}$/i.test(j.colour_hex || "")) c0.c = j.colour_hex }
    if ((!p.mat || !p.mat.length) && Array.isArray(j.details)) p.mat = j.details.map(x => String(x).trim()).filter(Boolean).slice(0, 5);
    if (!p.care && j.care) p.care = String(j.care).trim();
    if (p._new && Array.isArray(j.genders) && j.genders.length) p.genders = j.genders.filter(g => ["men", "women", "kids"].includes(g));
    toast("Done. Check the title, description and details");
  } catch (e) {
    const L = aiLocalWrite(p); sh.sug = L.titles; if (!p.n) p.n = L.titles[0]; if (!p.d) p.d = L.description; if (!p.mat?.length) p.mat = L.details; if (!p.care) p.care = L.care;
    toast(e.status === 429 ? "AI is busy right now, so I wrote a quick version. Tap Generate later for a photo-based one" : "Couldn't read the photos, so I wrote a quick version. Tap Generate to try again");
  }
  sh.aib = 0; keepSheet();
}
