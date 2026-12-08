/* ===== Smart Analysis part 3: conversation (memory, follow-up questions), voice notes ===== */
SM.last = ""; SM.ctx = {}; SM.pend = null; SM.offer = ""; SM.speak = false; SM.fromVoice = false;
const smTag = (k, h) => { SM.last = k; return h };
const pick = a => a[Math.floor(Math.random() * a.length)];
const PERKEYS = { smOverview: 1, smProfit: 1, smSales: 1, smExpenses: 1, smBest: 1, smCats: 1 };
const CATRE = { hats: /\bhats?\b/, boots: /\bboots?\b/, shirts: /\bshirts?\b/, belts: /\bbelts?\b|buckles?/, acc: /\bwallets?\b|accessor\w*|bandanas?/ };
const plain = h => String(h).replace(/<br\s*\/?>/g, ". ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/* ---- one-line headline so replies sound like a person, not a template ---- */
function smHeadline(key, D, per) {
  const w = smW(per || "month"), P = SMP[per || "month"];
  switch (key) {
    case "smProfit": return w.n ? pick([`You cleared ${Z(w.net)} net ${P}.`, `After costs and expenses, ${Z(w.net)} is yours ${P}.`, `Net profit ${P} comes to ${Z(w.net)}.`]) : "";
    case "smSales": return w.n ? pick([`${w.n} order${w.n > 1 ? "s" : ""} brought in ${Z(w.sales)} ${P}.`, `Sales ${P}: ${Z(w.sales)} across ${w.n} order${w.n > 1 ? "s" : ""}.`]) : "";
    case "smExpenses": return w.exp ? pick([`You spent ${Z(w.exp)} ${P}.`, `Running costs ${P} were ${Z(w.exp)}.`]) : "";
    case "smSlow": return D.slow.length ? pick(["Some stock is just sitting there.", "A few items aren't moving."]) : "";
    case "smBest": return w.prod.length ? pick(["Here's what customers keep choosing.", "These are pulling their weight."]) : "";
    case "smOwed": return D.owed ? `That's ${Z(D.owed)} of your own money still outside.` : "";
    default: return "";
  }
}
const KEYNAME = { smProfit: "profit", smSales: "sales", smExpenses: "expenses", smBest: "best sellers", smCats: "categories", smOverview: "summary" };

/* ---- follow-up question + tappable answers, chosen from the real numbers ---- */
function smFollow(key, D) {
  const m = D.m, lowM = S.products.filter(p => p.active && +p.cost > 0 && (p.price - p.cost) / p.price < .3).length;
  const F = {
    smOverview: () => D.owed > m.sales * .2 ? [`Customers owe you ${Z(D.owed)}. Should I list who to chase first?`, ["Who owes me?", "Not now"]] : D.slow.length ? [`${D.slow.length} products aren't selling. Want ideas to move them?`, ["Slow movers", "What should I improve?"]] : ["Want me to dig into profit or into what to restock?", ["Profit this month", "Stock health"]],
    smProfit: () => m.margin < .35 && m.sales ? [`Your margin is ${pc(m.margin)}, which is thin. Want me to find the products dragging it down?`, ["Lowest margins", "Compare with last month"]] : [pick(["Want to see how this compares with last month?", "Should I show what's driving that profit?"]), ["Compare with last month", "Best sellers"]],
    smSales: () => [pick(["Want it split by category?", "Should I show which days sell best?"]), ["Sales by category", "Best days"]],
    smExpenses: () => m.sales && m.exp / m.sales > .3 ? [`Spending is ${pc(m.exp / m.sales)} of sales. Which cost do you think is avoidable? I can show what each is worth.`, ["What should I improve?", "Profit this month"]] : ["Anything you forgot to record? You can tell me, like: spent 200 on airtime.", ["Add an expense", "Profit this month"]],
    smBest: () => [pick(["Are you stocked up on these?", "Want to know which of them earn you the most profit, not just sales?"]), ["Stock health", "Lowest margins"]],
    smSlow: () => ["Want a clearance plan for these, or should I check which ones are worth keeping?", ["What should I improve?", "Lowest margins"]],
    smStock: () => D.low.length ? ["Want me to say which of the low ones sell fastest, so you restock those first?", ["Best sellers", "Add a product"]] : ["Stock looks fine. Want to check what's slow instead?", ["Slow movers"]],
    smMargins: () => [lowM ? `${lowM} products are under 30% margin. Should I look at which of them actually sell?` : "Margins look okay. Want to see what sells best?", ["Best sellers", "What should I improve?"]],
    smCustomers: () => ["Want to know who hasn't bought in a while so you can message them?", ["Who owes me?", "What should I improve?"]],
    smOwed: () => ["Want me to check what bills you owe too?", ["Bills", "Profit this month"]],
    smBills: () => ["Should I check whether you can cover these from this month's profit?", ["Profit this month", "Forecast"]],
    smDays: () => ["Want to see how sales are trending week on week?", ["Compare with last week", "Forecast"]],
    smCats: () => ["Want to look closer at the strongest category?", ["Best sellers", "Lowest margins"]],
    smTrend: () => ["Want a month-end projection based on this pace?", ["Forecast", "What should I improve?"]],
    smForecast: () => ["Want ideas to beat that number?", ["What should I improve?", "Slow movers"]],
    smPay: () => ["Want to see who still owes you?", ["Who owes me?"]],
    smChannel: () => ["Want tips to grow website orders?", ["What should I improve?"]],
    smAdvice: () => ["Want me to download a full report with a 30-day plan?", ["Download monthly report", "Not now"]],
    smProduct: () => ["Want to compare it with your best sellers?", ["Best sellers", "Slow movers"]],
  }[key];
  if (!F) return null; const r = F(); return r ? { q: r[0], ch: r[1].filter(x => x !== "Not now") } : null;
}

/* ---- decisions and category talk ---- */
function smCat(text) { return Object.keys(CATRE).find(c => CATRE[c].test(text)) }
function smCatReport(c, per, D) {
  const w = smW(per), P = SMP[per], rows = w.prod.filter(p => p.cat === c), r = sum(rows, p => p.r), q = sum(rows, p => p.q), cost = sum(rows, p => p.c), items = S.products.filter(p => p.cat === c && p.active), st = sum(items, p => tracked(p) ? stockTotal(p) : 0), top = [...rows].sort((a, b) => b.r - a.r)[0];
  if (!rows.length) return `No ${esc(catName(c).toLowerCase())} sold ${P}. You have ${items.length} listed and ${st} in stock.`;
  return `${sB(esc(catName(c)) + " " + P)}${row("Sales", Z(r) + " · " + pc(w.sales ? r / w.sales : 0) + " of all sales")}${row("Units sold", q)}${row("Margin", pc(r ? (r - cost) / r : 0))}${row("Left in stock", st)}${top ? `<p class="hint">Best performer: ${esc(top.n)} (${top.q} sold).</p>` : ""}`;
}
function smDecide(text, D) {
  const c = smCat(text), p = S.products.find(x => x.n && text.includes(x.n.toLowerCase()));
  const L = p ? [p] : c ? S.products.filter(x => x.cat === c && x.active && !x.preorder) : null; if (!L || !L.length) return null;
  const ids = new Set(L.map(x => x.id)), t30 = Date.now() - 30 * 864e5; let sold = 0;
  D.all.L.forEach(o => { if (+new Date(o.created_at) > t30) o.items.forEach(i => { if (ids.has(i.id)) sold += i.qty }) });
  const stock = sum(L, x => tracked(x) ? stockTotal(x) : 0), per = sold / 4.3, cover = per > 0 ? stock / per : Infinity, nm = p ? esc(p.n) : esc(catName(c).toLowerCase());
  const restock = /restock|reorder|order|buy|stock up/.test(text), disc = /discount|reduce|lower|cut the price|sale/.test(text);
  if (disc) return sold === 0 && stock > 0 ? `${sB("Yes, a discount makes sense.")} ${nm} sold nothing in 30 days and you hold ${stock}. A 10–20% offer for a week, plus a WhatsApp status, is the gentlest way to free that cash.` : `${sB("I'd hold the price.")} ${nm} sold ${sold} in the last 30 days, about ${per.toFixed(1)} a week. A discount would give away margin on something that already moves.`;
  if (restock) { if (!sold) return `${sB("Not yet.")} ${nm} sold nothing in 30 days and ${stock} are still on the shelf. Clear those first.`; return cover < 3 ? `${sB("Yes, soon.")} ${nm} sells about ${per.toFixed(1)} a week and your ${stock} will last roughly ${cover.toFixed(1)} weeks. Reorder now, or take pre-orders to cover the gap.` : cover < 8 ? `${sB("Keep an eye on it.")} ${stock} in stock is about ${cover.toFixed(1)} weeks at the current pace. Reorder in a couple of weeks.` : `${sB("No need.")} ${stock} in stock is about ${isFinite(cover) ? cover.toFixed(0) + " weeks" : "plenty"} of cover. Ordering more would just tie up cash.`; }
  return null;
}

/* ---- the conversation brain ---- */
async function smConverse(raw) {
  const text = raw.trim(), t = text.toLowerCase(), D = smData();
  const out = (h, ch, key) => ({ r: "a", t: h, ch: ch || [] });
  /* answer a question I asked */
  if (SM.pend) {
    const pd = SM.pend; SM.pend = null; const d = SM.dr[pd.id];
    if (pd.type === "price" && d && !d.done) { const v = moreNum(text); if (v) { d.price = v; if (!d.cost) { d.cost = rnd(v * (1 - (smProfile().cats[d.cat]?.margin ?? .45)), 5); d.note = "Cost estimated from your usual margin. Correct it if you know the real cost." } smRedraw(pd.id); return out(pick([`Got it, ${Z(v)}. Anything you'd like to change before I add it?`, `${Z(v)} it is. Check the rest and tap add when you're happy.`]), ["Pre-order instead", "Cancel"].slice(0, 0)) } }
    if (pd.type === "exp") { const e = smParseExpense("spent " + text); if (e.amount > 0) { const id = "d" + (++smN); SM.dr[id] = e; return { r: "a", t: pick(["Okay, here's that expense.", "Noted. Check it and save."]), dr: id } } }
    if (pd.type === "prod") { const m = smAct("add product " + text); if (m && m.dr) return { r: "a", t: m.lead, dr: m.dr, ...smAsk(m.dr) } }
  }
  /* small talk */
  if (/^(thanks|thank you|thx|cheers|great|nice|cool|perfect|awesome|ok(ay)?|alright)\b[.! ]*$/.test(t)) return out(pick(["Anytime. Ask me anything else about the shop.", "Happy to help. Want me to check anything else?", "You're welcome. I'm here whenever you need numbers."]), ["Business summary", "What should I improve?"]);
  if (/^(yes|yeah|yep|sure|ok do it|go ahead|please do|do it)\b[.! ]*$/.test(t) && SM.offer) { const o = SM.offer; SM.offer = ""; return smConverse(o) }
  if (/^(no|nope|not now|nothing|no thanks|that'?s all)\b[.! ]*$/.test(t)) { SM.offer = ""; return out(pick(["No problem. I'll be here.", "Alright. Just say the word when you need me."])) }
  if (/^(hi|hello|hey|good (morning|afternoon|evening))\b/.test(t) && t.length < 28) { const ins = smInsights(D)[0]; return out(`${pick(["Hello", "Hi there", "Hey"])} ${esc((OWNER() || "").split(" ")[0])}. ${ins ? "One thing I'd look at today: " + ins.h : "Everything looks calm. What would you like to look at?"}`, ["Business summary", "Add an expense"]) }
  /* bare commands: ask what's missing instead of guessing */
  if (/^(please )?(add|create|upload|new|put)( a| an| new)?( product| item| stock| arrival| pre-?order)?[.!]?$/.test(t) && !SM.att) { SM.pend = { type: "prod" }; return out(pick(["Sure. What's it called and what price do you want to sell it for? You can also tap the camera to attach a photo.", "Happy to. Tell me the name, price and how many you have, like: Rancher straw hat, K650, 12 pcs."])) }
  if (/^(please )?(add|log|record|new)( an?)? expense[.!]?$/.test(t)) { SM.pend = { type: "exp" }; return out(pick(["Sure. How much was it and what for?", "Okay, what did you spend, and on what?"]), ["300 on transport", "150 on airtime"]) }
  if (/\b(connect|set ?up|add|change|use)\b.*\b(ai|gemini|api key)\b|^(gemini|connect ai|ai settings)$/.test(t)) { await aiKey(); return out(`Let's connect your Gemini AI.<div class="smdraft-wrap">${smAiCard()}</div>`) }
  /* website changes work without AI too */
  { const sl = smSiteLocal(raw); if (sl) return sl }
  /* actions */
  const hadB64 = (SM.atts || []).map(x => x.b64).filter(Boolean), act = smAct(text); if (act) { if (act.dr && hadB64.length && SM.dr[act.dr]?.kind === "product" && await aiReady()) { aiDescribe(act.dr, hadB64) } if (typeof act === "string") return out(act); const r = { r: "a", t: act.lead, dr: act.dr, ...smAsk(act.dr) }; return r }
  /* reports */
  if (/report|download|document|pdf|printout/.test(t)) { const k = /daily|today|day/.test(t) ? "daily" : /week/.test(t) ? "weekly" : /year|annual/.test(t) ? "yearly" : /last month/.test(t) ? "lastmonth" : "monthly"; smDownload(k); return out(`I built your <b>${RKIND[k][0].toLowerCase()}</b> and it's downloading now. It has the results, sales tables, what went well, what to fix, long recommendations and a 30-day plan.<div class="smdraft">${smReportCard()}</div>`) }
  /* real AI when connected, quick analysis otherwise */
  if (await aiReady()) { const ctl = { dead: false }; const r = await Promise.race([smAI(text, ctl), new Promise(ok => setTimeout(() => { ctl.dead = true; ok(null) }, SM.aiWait || 3000))]); if (r) return r; if (ctl.dead && !SM.aiErr) SM.aiErr = 1; }
  /* decisions */
  if (/should i|is it (worth|time)|do i need to|worth (restocking|ordering)/.test(t)) { const d = smDecide(t, D); if (d) return out(d, ["Best sellers", "Slow movers"]) }
  /* a category by name */
  const c = smCat(t); if (c && /doing|selling|sales|sold|perform|how (is|are|do|did)|profit|worth/.test(t) && !/margin/.test(t)) { SM.last = "smCat"; SM.ctx.cat = c; const per = smPeriod(t, "month"); return out(smCatReport(c, per, D), ["Compare with last month", "Lowest margins"]) }
  /* follow-ups that rely on what we just talked about */
  const per = /today|yesterday|last month|previous month|this month|week|7 days|30 days|thirty|year|all time|\bever\b|month/.test(t) ? smPeriod(t, "month") : "", short = t.split(/\s+/).length <= 6, ref = /^(and|what about|how about|then|also|same)\b/.test(t) || /\b(that|it|those|them)\b/.test(t) && short;
  if (SM.last && PERKEYS[SM.last] && per && (short || ref) && !/\b(profit|sales|expens|best|categor|stock|margin|customer|owe|bill)\b/.test(t)) { const f = { smOverview: smOverview, smProfit: smProfit, smSales: smSales, smExpenses: smExpenses, smBest: smBest, smCats: smCats }[SM.last]; const hl = smHeadline(SM.last, D, per); return withFollow(SM.last, D, `${hl ? hl + "<br><br>" : ""}${f(D, per)}`) }
  if (/^(why|how come)\b|\bwhy (is|are|did|was)\b/.test(t) && SM.last) { if (SM.last === "smProfit" || SM.last === "smSales") return withFollow("smTrend", D, smTag("smTrend", smTrend(D))); return withFollow("smAdvice", D, smTag("smAdvice", smAdvice(D))) }
  if (/^(more|details?|tell me more|explain|go deeper|break (it|that) down)\b/.test(t) && SM.last) { const nx = { smOverview: smProfit, smProfit: smExpenses, smSales: smCats, smBest: smMargins, smExpenses: smAdvice, smStock: smBest, smSlow: smMargins }[SM.last]; if (nx) return withFollow(nx.name, D, smTag(nx.name, nx(D, "month"))) }
  if (/how (do|can|could) i (improve|fix|change|grow) (that|it|this)|what (can|should) i do (about|with) (that|it|this)/.test(t)) return withFollow("smAdvice", D, smTag("smAdvice", smAdvice(D)));
  if (/^(compare with last month|compare|vs last month)$/.test(t) || /compare.*last month/.test(t)) return withFollow("smTrend", D, smTag("smTrend", smTrend(D)));
  /* the usual analysis, with a human opener and a follow-up question */
  let h = smAnswer(text); const key = SM.last, hl = smHeadline(key, D, smPeriod(t, "month"));
  if (/didn't quite get that/.test(h)) return out(pick(["I'm not sure I caught that. Are you asking about sales, profit, stock or customers?", "Hmm, I want to get this right. Is this about money coming in, money going out, or stock?"]), ["Business summary", "Profit this month", "Stock health", "Best sellers"]);
  const note = SM.aiErr && AI.key ? '<p class="hint">Gemini was busy, so this is my quick analysis.</p>' : ""; SM.aiErr = null;
  return withFollow(key, D, `${hl ? hl + "<br><br>" : ""}${h}${note}`);
}
function withFollow(key, D, html) { const f = smFollow(key, D); if (!f) return { r: "a", t: html }; SM.offer = f.ch[0] || ""; return { r: "a", t: html, q: f.q, ch: f.ch } }
const moreNum = s => { const m = String(s).replace(/,/g, "").match(/(\d+(?:\.\d+)?)/); return m ? +m[1] : 0 };
/* after drafting something, ask for what is missing */
function smAsk(id) {
  const d = SM.dr[id]; if (!d) return {};
  if (d.kind === "product" && !(+d.price > 0)) { SM.pend = { type: "price", id }; return { q: pick([`What price do you want to sell ${d.n} for?`, `How much should ${d.n} sell for?`]), ch: [] } }
  if (d.kind === "product" && !d.preorder && !(+d.qty > 0)) return { q: "How many do you have in stock? Type the number, or switch it to pre-order below.", ch: [] };
  if (d.kind === "product" && !d.img) return { q: "No photo yet. Tap the camera to add one so it looks right on your website.", ch: [] };
  return {};
}

/* ---- voice notes (live transcript while you speak) ---- */
const SRX = window.SpeechRecognition || window.webkitSpeechRecognition;
SM.rec = null; SM.listening = false; SM.vtext = "";
function smLive(show, txt) { const el = document.getElementById("smlive"); if (!el) return; el.classList.toggle("on", !!show); if (show) { el.querySelector(".t").textContent = txt || "Listening… speak now" } document.querySelector(".smmic")?.classList.toggle("rec", !!show) }
function smMic() {
  if (SM.listening) return smStopMic(true);
  if (!SRX) return toast("Voice isn't available in this browser. Use Chrome on Android.");
  const r = new SRX(); r.lang = localStorage.getItem("cm_vlang") || navigator.language || "en-US"; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1; SM.rec = r; SM.vtext = ""; SM.listening = true; SM.vsend = true; smLive(true);
  r.onresult = e => { let fin = "", int = ""; for (let i = 0; i < e.results.length; i++) { const x = e.results[i]; (x.isFinal ? (fin += x[0].transcript + " ") : (int += x[0].transcript)) } SM.vtext = (fin + int).trim(); smLive(true, SM.vtext || "Listening… speak now"); const inp = document.getElementById("sminput"); if (inp) inp.value = SM.vtext };
  r.onerror = e => { SM.listening = false; smLive(false); SM.vsend = false; toast(e.error === "not-allowed" || e.error === "service-not-allowed" ? "Allow the microphone for this app, then try again." : e.error === "no-speech" ? "I didn't hear anything. Try again." : e.error === "network" ? "Voice needs an internet connection." : "Voice stopped: " + e.error) };
  r.onend = () => { const was = SM.listening; SM.listening = false; smLive(false); if (SM.vsend && SM.vtext.trim()) { const v = SM.vtext; SM.vtext = ""; SM.fromVoice = true; smSend(v) } SM.vsend = false };
  try { r.start() } catch (e) { SM.listening = false; smLive(false); toast("Couldn't start the microphone") }
}
function smStopMic(send) { SM.vsend = !!send; try { SM.rec && SM.rec.stop() } catch (e) { } if (!send) { SM.listening = false; smLive(false); const i = document.getElementById("sminput"); if (i) i.value = ""; SM.vtext = "" } }
document.addEventListener("click", e => {
  if (e.target.closest("[data-smic]")) smMic();
  if (e.target.closest("[data-smic-send]")) smStopMic(true);
  if (e.target.closest("[data-smic-x]")) smStopMic(false);
  if (e.target.closest("[data-smspk]")) { SM.speak = !SM.speak; e.target.closest("[data-smspk]").classList.toggle("on", SM.speak); toast(SM.speak ? "I'll read my answers aloud" : "Voice replies off"); if (!SM.speak && window.speechSynthesis) speechSynthesis.cancel() }
});
function smSpeak(html) { if (!SM.speak || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(plain(html).slice(0, 320)); u.lang = navigator.language || "en-US"; u.rate = 1.02; speechSynthesis.speak(u) } catch (e) { } }

/* ---- the phone's top and bottom edges follow whatever colour is on screen there ---- */
function edgeColour(y) {
  const layers = []; let el = document.elementFromPoint(3, y);
  for (; el; el = el.parentElement) {
    const c = getComputedStyle(el), g = c.backgroundImage.startsWith("linear-gradient") && c.backgroundImage.match(/rgba?\([^)]+\)/);
    const v = (g ? g[0] : c.backgroundColor).match(/[\d.]+/g); if (!v) continue;
    const a = v.length > 3 ? +v[3] : 1; if (a > 0) layers.push([+v[0], +v[1], +v[2], a]); if (a >= .99) break;
  }
  let out = [248, 249, 252]; for (const [r, g, b, a] of layers.reverse()) out = [r, g, b].map((x, i) => Math.round(x * a + out[i] * (1 - a)));
  return "#" + out.map(x => x.toString(16).padStart(2, "0")).join("");
}
function themeBar() {
  const m = document.querySelector('meta[name="theme-color"]'); if (!m || document.getElementById("splash")) return;
  const t = edgeColour(1), b = edgeColour(innerHeight - 2), r = document.documentElement;
  if (m.content !== t) m.content = t;
  for (const [id, c] of [["edge-t", t], ["edge-b", b]]) {
    let e = document.getElementById(id); if (!e) { e = document.createElement("div"); e.id = id; e.setAttribute("aria-hidden", "true"); document.body.appendChild(e) }
    if (e.dataset.c !== c) { e.dataset.c = c; e.style.background = `linear-gradient(${id === "edge-t" ? "180deg" : "0deg"},${c},${c}00)` }
  }
  if (r.dataset.edge !== b) { r.dataset.edge = b; r.style.backgroundColor = b }
}
const edgeSoon = () => { if (!edgeSoon.t) edgeSoon.t = setTimeout(() => { edgeSoon.t = 0; themeBar() }, 90) };
new MutationObserver(l => { if (l.some(x => !/^edge-/.test(x.target.id))) { edgeSoon(); setTimeout(themeBar, 600) } }).observe(document.body, { childList: true, subtree: true });
addEventListener("scroll", edgeSoon, { passive: true, capture: true }); addEventListener("resize", edgeSoon);

/* ---- full screen in the installed app, so the screen reaches the very edges (no system strips) ---- */
const INSTALLED = matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || document.referrer.startsWith("android-app:");
function goFull() {
  const r = document.documentElement;
  if (!INSTALLED || !/Android/i.test(navigator.userAgent) || document.fullscreenElement || !r.requestFullscreen) return;
  try { const p = r.requestFullscreen({ navigationUI: "hide" }); p && p.catch(() => { }) } catch (e) { }
}
/* Android only allows this from a tap; it also brings full screen back after the back gesture, sharing or printing */
addEventListener("click", goFull, true);
