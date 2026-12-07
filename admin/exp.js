/* ===== Export: choose the period and the format (PDF, Excel, CSV, Word) ===== */
const XPER = [["today", "Today"], ["yest", "Yesterday"], ["d7", "Last 7 days"], ["month", "This month"], ["lastm", "Last month"], ["d30", "Last 30 days"], ["m3", "Last 3 months"], ["year", "This year"], ["all", "All time"], ["custom", "Pick dates"]];
const XFMT = [["pdf", "PDF", ".pdf · print-ready"], ["xlsx", "Excel", ".xlsx · Excel and Sheets"], ["csv", "CSV", ".csv · plain data"], ["doc", "Word", ".doc · opens in Word"]];
function xpRange(m) {
  const t0 = new Date(); t0.setHours(0, 0, 0, 0); const D = 864e5, s = +t0, e = s + D, per = m.per;
  if (per === "today") return [s, e]; if (per === "yest") return [s - D, s]; if (per === "d7") return [e - 7 * D, e]; if (per === "d30") return [e - 30 * D, e]; if (per === "m3") return [e - 91 * D, e];
  if (per === "month") return [+new Date(t0.getFullYear(), t0.getMonth(), 1), e]; if (per === "lastm") return [+new Date(t0.getFullYear(), t0.getMonth() - 1, 1), +new Date(t0.getFullYear(), t0.getMonth(), 1)];
  if (per === "year") return [+new Date(t0.getFullYear(), 0, 1), e];
  if (per === "custom") { const a = m.from ? +new Date(m.from + "T00:00:00") : 0, b = m.to ? +new Date(m.to + "T00:00:00") + D : e; return [a, Math.max(b, a + D)] }
  return [0, e];
}
const xpPerName = m => { const [a, b] = xpRange(m), f = t => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); return m.per === "all" ? "All time" : f(a) + (b - a > 864e5 ? " to " + f(b - 1) : "") };
const xpDate = t => { const d = new Date(t); return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) + " " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }) };
function xpData(m) {
  const [a, b] = xpRange(m), per = xpPerName(m);
  if (m.set === "expenses") {
    const rows = S.rec.expense.filter(x => { const t = +new Date(x.date + "T12:00:00"); return t >= a && t < b }).sort((p, q) => String(q.date).localeCompare(String(p.date)));
    return { name: "expenses", title: "Expenses", per, cols: [{ h: "Date", w: 1.1 }, { h: "Category", w: 1.2 }, { h: "Note", w: 3 }, { h: "Paid with", w: 1.2 }, { h: "Amount (ZMW)", w: 1.3, t: "n" }], rows: rows.map(x => [x.date, x.cat, x.note || "", x.method || "Cash", +x.amount || 0]), total: ["", "", "", "Total", sum(rows, x => +x.amount)], count: rows.length + " expenses" };
  }
  if (m.set === "customers") {
    const cs = customers(), rows = cs.map(c => { const os = c.ids.map(i => S.orders.find(o => o.id === i)).filter(o => o && COUNTED.includes(o.status) && inRange(o, a, b)); return [c.name, c.phone || "", os.length, sum(os, o => +o.total), c.owed || 0] }).filter(r => r[2] > 0 || r[4] > 0).sort((p, q) => q[3] - p[3]);
    return { name: "customers", title: "Customers", per, cols: [{ h: "Name", w: 2.4 }, { h: "Phone", w: 1.6 }, { h: "Orders", w: .8, t: "i" }, { h: "Spent (ZMW)", w: 1.4, t: "n" }, { h: "Owes you now (ZMW)", w: 1.6, t: "n" }], rows, total: ["Total", "", sum(rows, r => r[2]), sum(rows, r => r[3]), sum(rows, r => r[4])], count: rows.length + " customers" };
  }
  const os = S.orders.filter(o => inRange(o, a, b)).sort((p, q) => +new Date(q.created_at) - +new Date(p.created_at));
  const cnt = os.filter(o => COUNTED.includes(o.status));
  return { name: "transactions", title: "Sales and transactions", per, cols: [{ h: "Date", w: 1.5 }, { h: "Status", w: .9 }, { h: "Source", w: .9 }, { h: "Customer", w: 1.5 }, { h: "Phone", w: 1.2 }, { h: "Items", w: 3 }, { h: "Delivery", w: .9, t: "n" }, { h: "Total (ZMW)", w: 1.2, t: "n" }, { h: "Paid (ZMW)", w: 1.2, t: "n" }],
    rows: os.map(o => [xpDate(o.created_at), o.status, o.source || "", o.customer_name || "", o.phone || "", (o.items || []).map(i => `${i.qty}x ${i.name}${i.colour || i.size ? " (" + [i.colour, i.size].filter(Boolean).join(", ") + ")" : ""}`).join("; "), +o.delivery_fee || 0, +o.total || 0, paidOf(o)]),
    total: ["Confirmed and delivered", "", "", "", "", "", sum(cnt, o => +o.delivery_fee), sum(cnt, o => +o.total), sum(cnt, paidOf)], count: os.length + " transactions" };
}

/* ---- analysis that goes into every document ---- */
const zm = v => "ZMW " + fxN0(v).replace(/\.00$/, "");
const pctc = (a, b) => b > 0 ? Math.round((a - b) / b * 100) : null;
const xarrow = p => p === null ? "" : p > 0 ? ` (up ${p}% on the period before)` : p < 0 ? ` (down ${Math.abs(p)}% on the period before)` : " (same as the period before)";
function xpInsights(m, d) {
  const [a, b] = xpRange(m), span = b - a, pa = a - span, hasPrev = m.per !== "all" && a > 0, hi = [], imp = []; let head = "";
  if (m.set === "expenses") {
    const inR = (x, lo, hi2) => { const t = +new Date(x.date + "T12:00:00"); return t >= lo && t < hi2 }, cur = S.rec.expense.filter(x => inR(x, a, b)), prev = hasPrev ? S.rec.expense.filter(x => inR(x, pa, a)) : [], tot = sum(cur, x => +x.amount), pt = sum(prev, x => +x.amount);
    const by = {}; cur.forEach(x => by[x.cat] = (by[x.cat] || 0) + (+x.amount)); const cats = Object.entries(by).sort((p, q) => q[1] - p[1]), big = [...cur].sort((p, q) => q.amount - p.amount)[0];
    const sales = sum(S.orders.filter(o => COUNTED.includes(o.status) && inRange(o, a, b)), o => +o.total);
    head = cur.length ? `You spent ${zm(tot)} across ${cur.length} expenses${xarrow(hasPrev ? pctc(tot, pt) : null)}.` : "No expenses were recorded in this period.";
    if (cats[0]) hi.push(`Biggest cost: ${cats[0][0]} at ${zm(cats[0][1])}, which is ${Math.round(cats[0][1] / tot * 100)}% of all spending.`);
    if (cats[1]) hi.push(`Next: ${cats[1][0]} (${zm(cats[1][1])}) and ${cats[2] ? cats[2][0] + " (" + zm(cats[2][1]) + ")" : "everything else is small"}.`);
    if (big) hi.push(`Largest single expense: ${zm(big.amount)} on ${big.cat}${big.note ? " (" + big.note + ")" : ""}, ${big.date}.`);
    if (sales > 0) hi.push(`Spending equals ${Math.round(tot / sales * 100)}% of the ${zm(sales)} you sold in the same period.`);
    if (cats[0] && cats[0][1] / tot > .4) imp.push(`${cats[0][0]} is over 40% of your costs. Ask for a better price or look for a cheaper option.`);
    if (hasPrev && pctc(tot, pt) > 20) imp.push(`Spending jumped ${pctc(tot, pt)}% against the period before. Check what changed and whether it was needed.`);
    if (sales > 0 && tot / sales > .35) imp.push("Expenses are more than a third of sales. Aim to bring them under 30% so more of each sale stays as profit.");
    if (cur.filter(x => !x.note).length > 2) imp.push(`${cur.filter(x => !x.note).length} expenses have no note. Add a short note each time so reports show where money went.`);
    if (!imp.length) imp.push("Spending looks controlled. Keep recording every expense the same day.");
  } else if (m.set === "customers") {
    const rows = d.rows, tot = sum(rows, r => r[3]), top = rows.slice(0, 3), owed = rows.filter(r => r[4] > 0), repeat = rows.filter(r => r[2] > 1);
    head = rows.length ? `${rows.length} customers bought in this period and spent ${zm(tot)} in total.` : "No customer activity in this period.";
    if (top[0]) hi.push(`Best customers: ${top.map(r => r[0] + " (" + zm(r[3]) + ")").join(", ")}.`);
    if (top[0] && tot) hi.push(`Your top ${top.length} customers bring ${Math.round(sum(top, r => r[3]) / tot * 100)}% of the money.`);
    hi.push(`${repeat.length} of ${rows.length} came back more than once${rows.length ? " (" + Math.round(repeat.length / rows.length * 100) + "%)" : ""}.`);
    if (owed.length) hi.push(`${owed.length} customer${owed.length > 1 ? "s" : ""} still owe you ${zm(sum(owed, r => r[4]))}.`);
    if (owed.length) imp.push(`Collect the ${zm(sum(owed, r => r[4]))} owed. Message the biggest balances first${owed[0] ? " (" + owed.sort((p, q) => q[4] - p[4])[0][0] + ")" : ""}.`);
    if (rows.length && repeat.length / rows.length < .3) imp.push("Fewer than 30% of customers return. Send a WhatsApp thank-you with a small offer on their next order.");
    if (top[0]) imp.push(`Look after your top buyers with early access to new stock and pre-orders.`);
    if (!imp.length) imp.push("Customer base looks healthy. Keep following up after each delivery.");
  } else {
    const cur = S.orders.filter(o => inRange(o, a, b)), ok = cur.filter(o => COUNTED.includes(o.status)), prev = hasPrev ? S.orders.filter(o => COUNTED.includes(o.status) && inRange(o, pa, a)) : [];
    const rev = sum(ok, o => +o.total), pr = sum(prev, o => +o.total), paid = sum(ok, paidOf), pend = cur.filter(o => o.status === "pending"), canc = cur.filter(o => o.status === "cancelled");
    const prod = {}; ok.forEach(o => (o.items || []).forEach(i => { const k = i.name || "Item"; (prod[k] ||= { q: 0, r: 0 }); prod[k].q += +i.qty || 0; prod[k].r += (+i.qty || 0) * (+i.price || 0) })); const tp = Object.entries(prod).sort((p, q) => q[1].q - p[1].q);
    const dow = [0, 0, 0, 0, 0, 0, 0], nm = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]; ok.forEach(o => dow[new Date(o.created_at).getDay()] += +o.total); const bd = dow.indexOf(Math.max(...dow));
    const src = {}; ok.forEach(o => src[o.source || "other"] = (src[o.source || "other"] || 0) + (+o.total)); const sr = Object.entries(src).sort((p, q) => q[1] - p[1]);
    const cost = sum(ok, o => (o.items || []).reduce((s, i) => s + (+i.qty || 0) * ((prodOf(i.id) || {}).cost || 0), 0)), gp = rev - cost;
    head = ok.length ? `${ok.length} confirmed sales brought in ${zm(rev)}${xarrow(hasPrev ? pctc(rev, pr) : null)}.` : "No confirmed sales in this period.";
    if (ok.length) hi.push(`Average sale: ${zm(rev / ok.length)}. Money received so far: ${zm(paid)} of ${zm(rev)} (${Math.round(paid / rev * 100)}%).`);
    if (tp[0]) hi.push(`Best sellers: ${tp.slice(0, 3).map(([n, v]) => n + " (" + v.q + " sold)").join(", ")}.`);
    if (rev && dow[bd]) hi.push(`Strongest day: ${nm[bd]} with ${zm(dow[bd])}. Source: ${sr.map(([k, v]) => k + " " + Math.round(v / rev * 100) + "%").join(", ")}.`);
    if (cost > 0 && rev) hi.push(`Gross profit about ${zm(gp)} (${Math.round(gp / rev * 100)}% margin) using the cost prices you entered.`);
    if (rev - paid > 0) imp.push(`${zm(rev - paid)} is still unpaid on confirmed orders. Follow up this week to turn it into cash.`);
    if (pend.length) imp.push(`${pend.length} order${pend.length > 1 ? "s are" : " is"} still pending (${zm(sum(pend, o => +o.total))}). Confirm or cancel them so your numbers stay clean.`);
    if (canc.length) imp.push(`${canc.length} cancelled order${canc.length > 1 ? "s" : ""}. Ask why, then fix delivery times, stock or pricing.`);
    if (hasPrev && pctc(rev, pr) < -10) imp.push(`Sales fell ${Math.abs(pctc(rev, pr))}% against the period before. Post your best sellers and run a short promotion.`);
    if (tp.length > 2 && tp[0][1].q > ok.length * .4) imp.push("One product drives most sales. Keep it in stock and promote a second best seller next to it.");
    if (S.products.some(p => p.active && !(+p.cost > 0))) imp.push("Some products have no cost price, so profit looks higher than it is. Add costs in Stock.");
    if (!imp.length) imp.push("Sales are healthy. Keep stock of best sellers topped up and follow up on every pending order.");
  }
  return { head, hi: hi.slice(0, 5), imp: imp.slice(0, 5), src: "local" };
}
async function xpAI(m, d, base) {
  try {
    if (!(typeof aiReady === "function" && await aiReady())) return base;
    const sample = d.rows.slice(0, 40).map(r => r.map(c => typeof c === "string" ? c.slice(0, 40) : c).join(" | ")), cols = d.cols.map(c => c.h).join(" | ");
    const sys = `You are the business analyst for ${BIZ()}, a Western wear shop in Zambia (money in ZMW). Write the analysis section that goes at the top of a ${d.title} report for ${d.per}. Use ONLY the numbers given. Return ONLY JSON: {"summary":"2 sentences","highlights":["3 to 5 short facts with real numbers"],"improve":["3 to 5 specific actions, plain words"]}.`;
    const t = await aiCall(sys, [{ role: "user", parts: [{ text: `REPORT: ${d.title}, ${d.per}, ${d.count}\nTOTALS: ${JSON.stringify(d.total)}\nCOLUMNS: ${cols}\nROWS (first 40):\n${sample.join("\n")}\nMY OWN CHECKS: ${JSON.stringify(base)}` }] }], { json: true, max: 900, total: 16000, ms: 14000 });
    const j = JSON.parse(t.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim());
    const ok = x => Array.isArray(x) && x.length ? x.map(String).slice(0, 5) : null;
    if (j.summary && ok(j.highlights) && ok(j.improve)) return { head: String(j.summary), hi: ok(j.highlights), imp: ok(j.improve), src: "ai" };
  } catch (e) { }
  return base;
}
/* ---- helpers ---- */
const xpBlob = (parts, type) => new Blob(parts, { type });
function xpSave(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
const xpCell = (v, c) => c.t === "n" ? fxN0(v) : v;
const fxN0 = v => (+v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const xhtml = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function xpCSV(d) {
  const rows = [d.cols.map(c => c.h), ...d.rows]; if (d.total) rows.push(d.total);
  if (d.ins) { rows.push([], ["ANALYSIS"], [d.ins.head], [], ["HIGHLIGHTS"], ...d.ins.hi.map(x => [x]), [], ["WHAT TO IMPROVE"], ...d.ins.imp.map(x => [x]), [], [d.ins.src === "ai" ? "Written by Smart Analysis AI from your data" : "Worked out from your data"]) }
  return xpBlob(["﻿" + rows.map(r => r.map(c => '"' + String(c ?? "").replace(/"/g, '""') + '"').join(",")).join("\r\n")], "text/csv;charset=utf-8");
}
const xpInsHTML = d => d.ins ? `<div style="border:1.5px solid #b9baf4;background:#f6f6ff;padding:12px 16px;margin:10px 0 16px"><h3 style="margin:0 0 4px;color:#3a3bb5">Analysis${d.ins.src === "ai" ? " (Smart Analysis AI)" : ""}</h3><p style="margin:0 0 8px;font-weight:bold">${xhtml(d.ins.head)}</p><p style="margin:6px 0 2px;color:#3a3bb5"><b>Highlights</b></p><ul style="margin:0">${d.ins.hi.map(x => `<li>${xhtml(x)}</li>`).join("")}</ul><p style="margin:8px 0 2px;color:#b45309"><b>What to improve</b></p><ul style="margin:0">${d.ins.imp.map(x => `<li>${xhtml(x)}</li>`).join("")}</ul></div>` : "";
function xpDOC(d) {
  const th = d.cols.map(c => `<th style="background:#5b5ce6;color:#fff;padding:6px 8px;text-align:${c.t ? "right" : "left"}">${xhtml(c.h)}</th>`).join(""), tr = (r, b) => `<tr>${r.map((v, i) => `<td style="padding:5px 8px;border-bottom:1px solid #ddd;${d.cols[i].t ? "text-align:right;" : ""}${b ? "font-weight:bold;background:#f1f2fb" : ""}">${xhtml(xpCell(v, d.cols[i]))}</td>`).join("")}</tr>`;
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${xhtml(d.title)}</title><style>@page{size:landscape}body{font-family:Calibri,Arial,sans-serif;color:#151b2e}table{border-collapse:collapse;width:100%;font-size:10pt}</style></head><body><h1 style="margin:0">${xhtml(BIZ())}</h1><h2 style="margin:2px 0;color:#5b5ce6">${xhtml(d.title)}</h2><p style="color:#666">${xhtml(d.per)} · ${xhtml(d.count)} · created ${new Date().toLocaleDateString("en-GB")}</p>${xpInsHTML(d)}<table><tr>${th}</tr>${d.rows.map(r => tr(r)).join("")}${d.total ? tr(d.total, 1) : ""}</table></body></html>`;
  return xpBlob(["﻿" + html], "application/msword");
}
/* ---- XLSX (real workbook, stored zip) ---- */
const CRCT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })();
const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRCT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0 };
function xpZip(files) {
  const enc = new TextEncoder(), out = [], cen = []; let off = 0;
  const w16 = n => [n & 255, (n >> 8) & 255], w32 = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  for (const [name, text] of files) {
    const nb = enc.encode(name), db = enc.encode(text), crc = crc32(db);
    const lh = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...w32(crc), ...w32(db.length), ...w32(db.length), ...w16(nb.length), 0, 0]);
    out.push(lh, nb, db);
    cen.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...w32(crc), ...w32(db.length), ...w32(db.length), ...w16(nb.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...w32(off)]), nb);
    off += lh.length + nb.length + db.length;
  }
  const csz = cen.reduce((s, x) => s + x.length, 0), n = files.length;
  return xpBlob([...out, ...cen, new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...w16(n), ...w16(n), ...w32(csz), ...w32(off), 0, 0])], "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}
const xcol = i => { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26) } return s };
function xpXLSX(d) {
  const ex = s => xhtml(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""), nc = d.cols.length;
  const cell = (v, i, r, st) => { const c = d.cols[i], ref = xcol(i) + r; if (c.t && v !== "" && v != null && !isNaN(+v)) return `<c r="${ref}" s="${st === 1 ? 4 : c.t === "n" ? 2 : 5}"><v>${+v}</v></c>`; return `<c r="${ref}" t="inlineStr" s="${st === 1 ? 3 : 0}"><is><t xml:space="preserve">${ex(v)}</t></is></c>` };
  let rows = `<row r="1" ht="24" customHeight="1">${d.cols.map((c, i) => `<c r="${xcol(i)}1" t="inlineStr" s="1"><is><t>${ex(c.h)}</t></is></c>`).join("")}</row>`; let r = 2;
  d.rows.forEach(row => { rows += `<row r="${r}">${row.map((v, i) => cell(v, i, r, 0)).join("")}</row>`; r++ });
  if (d.total) rows += `<row r="${r}">${d.total.map((v, i) => cell(v, i, r, 1)).join("")}</row>`;
  const tw = d.cols.reduce((s, c) => s + c.w, 0), cols = `<cols>${d.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(10, Math.round(c.w / tw * 110))}" customWidth="1"/>`).join("")}</cols>`;
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${rows}</sheetData><autoFilter ref="A1:${xcol(nc - 1)}${d.rows.length + 1}"/></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF5B5CE6"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFECECFD"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf fontId="2" fillId="3" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="2" fillId="3" applyNumberFormat="1" applyFont="1" applyFill="1"/><xf/></cellXfs></styleSheet>`;
  const nm = ex(d.title).slice(0, 28), I = d.ins, srow = (t, st, r) => `<row r="${r}"><c r="A${r}" t="inlineStr" s="${st}"><is><t xml:space="preserve">${ex(t)}</t></is></c></row>`;
  let r2 = 1, rows2 = ""; if (I) { rows2 += srow("Analysis", 1, r2++) + srow(I.head, 0, r2++) + srow("", 0, r2++) + srow("Highlights", 3, r2++); I.hi.forEach(x => rows2 += srow("• " + x, 0, r2++)); rows2 += srow("", 0, r2++) + srow("What to improve", 3, r2++); I.imp.forEach(x => rows2 += srow("• " + x, 0, r2++)); rows2 += srow("", 0, r2++) + srow(I.src === "ai" ? "Written by Smart Analysis AI from your data" : "Worked out from your data", 0, r2++) }
  const sheet2 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="120" customWidth="1"/></cols><sheetData>${rows2}</sheetData></worksheet>`;
  return xpZip([["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>${I ? '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' : ""}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${nm}" sheetId="1" r:id="rId1"/>${I ? '<sheet name="Analysis" sheetId="2" r:id="rId3"/>' : ""}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${I ? '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>' : ""}</Relationships>`],
    ["xl/styles.xml", styles], ["xl/worksheets/sheet1.xml", sheet], ...(I ? [["xl/worksheets/sheet2.xml", sheet2]] : [])]);
}
/* ---- PDF (built by hand, Helvetica, A4) ---- */
function xpPDF(d) {
  const land = d.cols.length > 5, W = land ? 842 : 595, H = land ? 595 : 842, M = 34, fs = 8.6, lh = 11.5, tw = W - 2 * M, wsum = d.cols.reduce((s, c) => s + c.w, 0), cw = d.cols.map(c => c.w / wsum * tw);
  const L1 = s => String(s ?? "").replace(/[–—]/g, "-").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, "...").replace(/×/g, "x").replace(/[^\x20-\x7e\xa0-\xff]/g, "?");
  const esc = s => L1(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const cpl = w => Math.max(3, Math.floor((w - 10) / (fs * .5)));
  const wrap = (s, n) => { s = L1(s); if (s.length <= n) return [s]; const out = []; let line = ""; for (const wd of s.split(/\s+/)) { if (!line) line = wd; else if ((line + " " + wd).length <= n) line += " " + wd; else { out.push(line); line = wd } while (line.length > n) { out.push(line.slice(0, n)); line = line.slice(n) } } if (line) out.push(line); return out.slice(0, 4) };
  const pages = []; let ops = [], y = H - M, pn = 0;
  const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(" ");
  const text = (x, yy, s, bold, col = "#151b2e", size = fs, right = 0, w = 0) => { const tx = right ? x + w - 6 - L1(s).length * size * .5 : x + 6; ops.push(`BT ${rgb(col)} rg /F${bold ? 2 : 1} ${size} Tf ${tx.toFixed(1)} ${yy.toFixed(1)} Td (${esc(s)}) Tj ET`) };
  const rect = (x, yy, w, h, col) => ops.push(`${rgb(col)} rg ${x.toFixed(1)} ${yy.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  const head = first => { pn++; ops = []; y = H - M; rect(0, H - 64, W, 64, "#5b5ce6"); text(M - 6, H - 30, BIZ(), 1, "#ffffff", 17); text(M - 6, H - 48, d.title + "  |  " + d.per, 0, "#e4e4ff", 10); y = H - 64 - 22; if (!(first && d.ins)) hdrRow() };
  const hdrRow = () => { rect(M, y - 6, tw, 20, "#ececfd"); let x = M; d.cols.forEach((c, i) => { text(x, y, c.h, 1, "#3a3bb5", fs, c.t ? 1 : 0, cw[i]); x += cw[i] }); y -= 20 };
  const foot = () => { text(M - 6, 18, "Created " + new Date().toLocaleDateString("en-GB") + "  |  " + d.count, 0, "#7c859b", 7.5); text(W - M - 40, 18, "Page " + pn, 0, "#7c859b", 7.5); pages.push(ops.join("\n")) };
  head(true);
  if (d.ins) {
    const I = d.ins, bw = tw - 24, ncp = Math.floor((bw - 8) / (fs * .5)), blocks = [];
    const sec = (t, col, arr) => { blocks.push({ t, col, b: 1 }); arr.forEach(x => wrap("- " + x, ncp).forEach((ln, k) => blocks.push({ t: k ? "  " + ln : ln }))) };
    blocks.push({ t: "ANALYSIS" + (I.src === "ai" ? "  (Smart Analysis AI)" : ""), col: "#3a3bb5", b: 1, big: 1 }); wrap(I.head, Math.floor((bw - 8) / (fs * 1.1 * .5))).forEach(ln => blocks.push({ t: ln, b: 1, hd: 1 })); sec("Highlights", "#3a3bb5", I.hi); sec("What to improve", "#b45309", I.imp);
    const bh = blocks.reduce((h, k) => h + (k.big ? 15 : k.hd ? 13 : k.b ? 15 : 11.5), 12);
    rect(M, y - bh + 8, tw, bh, "#f6f6ff"); rect(M, y - bh + 8, 4, bh, I.src === "ai" ? "#7a4fe0" : "#5b5ce6");
    let yy = y - 4; blocks.forEach(k => { const h = k.big ? 15 : k.hd ? 13 : k.b ? 15 : 11.5; text(M + 8, yy, k.t, k.b, k.col || "#151b2e", k.big ? 9.5 : k.hd ? fs * 1.1 : fs); yy -= h }); y -= bh + 12; hdrRow();
  }
  const all = d.total ? [...d.rows, d.total] : d.rows; let zebra = 0;
  all.forEach((r, ri) => {
    const isT = d.total && ri === all.length - 1, cells = r.map((v, i) => wrap(d.cols[i].t === "n" ? fxN0(v) : v, cpl(cw[i]))), n = Math.max(...cells.map(c => c.length)), h = n * lh + 6;
    if (y - h < M + 14) { foot(); head() }
    if (isT) rect(M, y - h + lh - 2, tw, h, "#ececfd"); else if (zebra++ % 2) rect(M, y - h + lh - 2, tw, h, "#f6f7fc");
    let x = M; cells.forEach((lines, i) => { lines.forEach((ln, k) => text(x, y - k * lh, ln, isT, "#151b2e", fs, d.cols[i].t ? 1 : 0, cw[i])); x += cw[i] }); y -= h;
  });
  if (!all.length) text(M, y, "Nothing in this period.", 0, "#7c859b", 10);
  foot();
  const objs = [], add = s => { objs.push(s); return objs.length };
  add("<< /Type /Catalog /Pages 2 0 R >>"); add(""); add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"); add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const kids = []; pages.forEach(c => { const cid = add(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`), pid = add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`); kids.push(pid + " 0 R") });
  objs[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${kids.length} >>`;
  let pdf = "%PDF-1.4\n"; const offs = []; objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n` });
  const xr = pdf.length; pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`;
  const u = new Uint8Array(pdf.length); for (let i = 0; i < pdf.length; i++) u[i] = pdf.charCodeAt(i) & 255;
  return xpBlob([u], "application/pdf");
}
async function xpRun(m) {
  const d = xpData(m); d.ins = await xpAI(m, d, xpInsights(m, d)); const stamp = day(Date.now()), base = "cattleman-" + d.name + "-" + stamp, f = m.fmt;
  
  const blob = f === "pdf" ? xpPDF(d) : f === "xlsx" ? xpXLSX(d) : f === "doc" ? xpDOC(d) : xpCSV(d);
  xpSave(blob, base + "." + f); return d;
}
const confirmEmpty = () => true;
/* ---- the pop-up ---- */
const XBADGE = { pdf: ["PDF", "#e11d48", "#fde4e8"], xlsx: ["XLS", "#12a87a", "#dff6ec"], csv: ["CSV", "#5b6280", "#eceef6"], doc: ["DOC", "#2563eb", "#e3edff"] };
function xpModal(m) {
  const d = xpData(m), nm = { orders: "Sales and transactions", expenses: "Expenses", customers: "Customers" }[m.set], fm = XFMT.find(x => x[0] === m.fmt);
  return `<div class="grab"></div><div class="xpm"><div class="xph"><span class="exi">${ic("dl")}</span><div><h3>Download ${nm}</h3><p>Pick the period and the file. AI analysis is added to every file.</p></div></div>
  <h4 class="up">Period</h4><div class="xpper">${XPER.map(([k, l]) => `<button class="${m.per === k ? "on" : ""}" data-xpp="${k}"><span>${l}</span><i>${ic("check")}</i></button>`).join("")}</div>
  ${m.per === "custom" ? `<div class="two xpdates"><label class="f"><span>From</span><input type="date" data-xpd="from" value="${esc(m.from || "")}"></label><label class="f"><span>To</span><input type="date" data-xpd="to" value="${esc(m.to || "")}"></label></div>` : ""}
  <h4 class="up">File type</h4><div class="xpfmt">${XFMT.map(([k, l, s]) => { const b = XBADGE[k]; return `<button class="${m.fmt === k ? "on" : ""}" data-xpf="${k}"><u style="background:${b[2]};color:${b[1]}">${b[0]}</u><span><b>${l}</b><small>${s}</small></span><i>${ic("check")}</i></button>` }).join("")}</div>
  <div class="xpsum"><span class="xpai">${ic("spark")}</span><div><b id="xpn">${esc(d.count)}</b><small>${esc(d.per)}</small></div></div>
  <div class="xpbar"><button class="b-line" data-act="mclose">Cancel</button><button class="b-main" data-xpgo="1">Download ${fm[1]}</button></div></div>`;
}
document.addEventListener("click", e => {
  const m = S.modal; if (!m || m.type !== "xp") return;
  const p = e.target.closest("[data-xpp]"); if (p) { m.per = p.dataset.xpp; render(); return }
  const f = e.target.closest("[data-xpf]"); if (f) { m.fmt = f.dataset.xpf; render(); return }
  const go = e.target.closest("[data-xpgo]"); if (go) { go.disabled = true; go.textContent = "Writing analysis…"; xpRun(m).then(d => { if (d) { toast(d.ins?.src === "ai" ? "Downloaded with AI analysis" : "Downloaded with analysis"); S.modal = null; render() } }).catch(er => { toast("Could not make the file: " + er.message); if (S.modal) render() }) }
});
document.addEventListener("input", e => { const k = e.target.dataset.xpd; if (!k || !S.modal || S.modal.type !== "xp") return; S.modal[k] = e.target.value; const d = xpData(S.modal), n = document.getElementById("xpn"); if (n) { n.textContent = d.count; n.nextElementSibling.textContent = d.per } });
