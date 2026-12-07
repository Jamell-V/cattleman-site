/* ===== Search across the whole app ===== */
const GS = { q: "" };
const GSPAGES = [
  ["Home", "dashboard overview today", "tab", "home", "home"], ["Sales", "orders transactions sold", "tab", "orders", "sales"], ["Stock", "products inventory items", "tab", "products", "stock"], ["Expenses", "spending costs money out", "tab", "exp", "exp"], ["More", "menu extras", "tab", "more", "more"],
  ["New sale", "sell point of sale pos checkout", "newsale", "", "cartplus"], ["Add expense", "record spent new expense", "newrec", "expense", "exp"], ["Close the day", "cash count till", "page", "close", "daycl"],
  ["Currency & calculator", "currency converter exchange rate dollar euro pound rand kwacha calculator margin vat import", "page", "fx", "report"], ["Smart Analysis", "ai assistant chat gemini report analyse", "page", "smart", "spark"],
  ["Reports", "profit sales payments summary", "page", "reports", "report"], ["Customers", "buyers clients owe", "page", "customers", "users"], ["Suppliers", "vendors stock from", "page", "suppliers", "truck"], ["Quotations", "quotes price quote", "page", "quotes", "quote"], ["Bills", "unpaid bills due", "page", "bills", "bill"], ["Pre-order", "preorder reserve", "page", "preorder", "store"],
  ["Website editor", "banner categories words colours font menu photos layout gallery story website", "page", "webedit", "web"], ["Store settings", "delivery fees whatsapp social links settings", "page", "settings", "sliders"], ["Notifications", "alerts attention", "page", "notifs", "bell"], ["Appearance", "glass frosted theme look", "page", "look", "sliders"], ["Install on your phone", "add to home screen app", "page", "install", "phone"],
  ["Download sales", "export csv pdf excel download", "csv", "", "dl"], ["Download expenses", "export csv pdf excel download", "exportx", "", "dl"], ["Download customers", "export csv pdf excel download", "exportc", "", "dl"]
];
const gsH = (t, q) => { t = esc(String(t ?? "")); if (!q) return t; const i = t.toLowerCase().indexOf(q.toLowerCase()); return i < 0 ? t : t.slice(0, i) + "<mark>" + t.slice(i, i + q.length) + "</mark>" + t.slice(i + q.length) };
const gsHit = (q, ...f) => { const s = f.join(" ").toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => s.includes(w)) };
function gsRow(act, attrs, icon, tone, title, sub, right, q) { return `<button class="gsr" data-act="${act}" ${attrs}><span class="mi ${tone}">${ic(icon)}</span><span class="m"><b>${gsH(title, q)}</b><small>${gsH(sub, q)}</small></span>${right ? `<span class="rt">${esc(right)}</span>` : ic("chev")}</button>` }
function gsGroup(t, rows) { return rows.length ? `<div class="gsg"><h3>${t}<i>${rows.length}</i></h3><div class="card flush">${rows.join("")}</div></div>` : "" }
function gsResults(q) {
  q = q.trim();
  const pg = GSPAGES.filter(p => !q || gsHit(q, p[0], p[1])).slice(0, q ? 8 : 30).map(p => gsRow(p[2], `data-v="${esc(p[3])}" data-k="${esc(p[3])}"`, p[4], "t-p", p[0], q ? "Open" : "", "", q));
  if (!q) return `<p class="gshint">Type to search products, customers, orders, expenses and every page in the app.</p>` + gsGroup("Jump to", pg);
  const prods = S.products.filter(p => gsHit(q, p.n, catName(p.cat), (p.col || []).map(c => c.n).join(" "), p.d || "")).slice(0, 8).map(p => gsRow("editp", `data-id="${esc(p.id)}"`, "box", "t-s", p.n, `${catName(p.cat)} · ZMW ${n2(p.price)}${tracked(p) ? " · " + stockTotal(p) + " in stock" : ""}`, "", q));
  const custs = customers().filter(c => gsHit(q, c.name, c.phone || "")).slice(0, 6).map(c => gsRow("cust", `data-v="${esc(c.k)}"`, "user", "t-v", c.name, `${c.phone || "No phone"} · spent ZMW ${n2(c.spent)}${c.owed ? " · owes " + n2(c.owed) : ""}`, "", q));
  const ords = S.orders.filter(o => gsHit(q, o.customer_name || "", o.phone || "", o.status || "", o.id || "", o.source || "", (o.items || []).map(i => i.name).join(" "))).slice(0, 8).map(o => gsRow("order", `data-id="${esc(o.id)}"`, "sales", "t-g", o.customer_name || "Walk-in", `${new Date(o.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · ${o.status} · ${(o.items || []).map(i => i.name).join(", ").slice(0, 40)}`, "ZMW " + n2(o.total), q));
  const exps = S.rec.expense.filter(x => gsHit(q, x.cat || "", x.note || "", x.method || "", x.date || "", String(x.amount))).slice(0, 6).map(x => gsRow("editrec", `data-k="expense" data-id="${esc(x.id)}"`, "exp", "t-r", `${x.cat}${x.note ? " · " + x.note : ""}`, x.date, "−" + n2(x.amount), q));
  const sups = (S.rec.supplier || []).filter(x => gsHit(q, x.name || "", x.phone || "", x.items || "")).slice(0, 4).map(x => gsRow("editrec", `data-k="supplier" data-id="${esc(x.id)}"`, "truck", "t-v", x.name, x.phone || "Supplier", "", q));
  const html = gsGroup("Pages and tools", pg) + gsGroup("Products", prods) + gsGroup("Customers", custs) + gsGroup("Orders", ords) + gsGroup("Expenses", exps) + gsGroup("Suppliers", sups);
  return html || `<div class="gsempty">${ic("search")}<b>Nothing found for “${esc(q)}”</b><small>Try a product name, a customer, a phone number or a page like “settings”.</small></div>`;
}
function gsPage() {
  return `<div class="gsbar2"><button class="sq" data-act="back" aria-label="Back">${ic("back")}</button><label class="gsin">${ic("search")}<input id="gq" type="search" value="${esc(GS.q)}" placeholder="Search the app…" autocomplete="off" enterkeyhint="search"><button type="button" class="gsx" data-gsx="1" aria-label="Clear" style="${GS.q ? "" : "display:none"}">${ic("x")}</button></label></div><main style="padding-top:10px"><div id="gres">${gsResults(GS.q)}</div></main>`;
}
document.addEventListener("input", e => { if (e.target.id !== "gq") return; GS.q = e.target.value; const r = document.getElementById("gres"); if (r) r.innerHTML = gsResults(GS.q); const x = document.querySelector(".gsx"); if (x) x.style.display = GS.q ? "" : "none" });
document.addEventListener("click", e => {
  if (e.target.closest("[data-gsx]")) { GS.q = ""; const i = document.getElementById("gq"); if (i) { i.value = ""; i.focus() } const r = document.getElementById("gres"); if (r) r.innerHTML = gsResults(""); e.target.closest("[data-gsx]").style.display = "none"; return }
  if (e.target.closest('[data-v="gsearch"]')) { GS.q = ""; setTimeout(() => document.getElementById("gq")?.focus(), 380) }
});
