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
/* ---- helpers ---- */
const xpBlob = (parts, type) => new Blob(parts, { type });
function xpSave(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
const xpCell = (v, c) => c.t === "n" ? fxN0(v) : v;
const fxN0 = v => (+v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const xhtml = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function xpCSV(d) {
  const rows = [d.cols.map(c => c.h), ...d.rows]; if (d.total) rows.push(d.total);
  return xpBlob(["﻿" + rows.map(r => r.map(c => '"' + String(c ?? "").replace(/"/g, '""') + '"').join(",")).join("\r\n")], "text/csv;charset=utf-8");
}
function xpDOC(d) {
  const th = d.cols.map(c => `<th style="background:#5b5ce6;color:#fff;padding:6px 8px;text-align:${c.t ? "right" : "left"}">${xhtml(c.h)}</th>`).join(""), tr = (r, b) => `<tr>${r.map((v, i) => `<td style="padding:5px 8px;border-bottom:1px solid #ddd;${d.cols[i].t ? "text-align:right;" : ""}${b ? "font-weight:bold;background:#f1f2fb" : ""}">${xhtml(xpCell(v, d.cols[i]))}</td>`).join("")}</tr>`;
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${xhtml(d.title)}</title><style>@page{size:landscape}body{font-family:Calibri,Arial,sans-serif;color:#151b2e}table{border-collapse:collapse;width:100%;font-size:10pt}</style></head><body><h1 style="margin:0">${xhtml(BIZ())}</h1><h2 style="margin:2px 0;color:#5b5ce6">${xhtml(d.title)}</h2><p style="color:#666">${xhtml(d.per)} · ${xhtml(d.count)} · created ${new Date().toLocaleDateString("en-GB")}</p><table><tr>${th}</tr>${d.rows.map(r => tr(r)).join("")}${d.total ? tr(d.total, 1) : ""}</table></body></html>`;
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
  const nm = ex(d.title).slice(0, 28);
  return xpZip([["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${nm}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", styles], ["xl/worksheets/sheet1.xml", sheet]]);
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
  const head = () => { pn++; ops = []; y = H - M; rect(0, H - 64, W, 64, "#5b5ce6"); text(M - 6, H - 30, BIZ(), 1, "#ffffff", 17); text(M - 6, H - 48, d.title + "  |  " + d.per, 0, "#e4e4ff", 10); y = H - 64 - 22; hdrRow() };
  const hdrRow = () => { rect(M, y - 6, tw, 20, "#ececfd"); let x = M; d.cols.forEach((c, i) => { text(x, y, c.h, 1, "#3a3bb5", fs, c.t ? 1 : 0, cw[i]); x += cw[i] }); y -= 20 };
  const foot = () => { text(M - 6, 18, "Created " + new Date().toLocaleDateString("en-GB") + "  |  " + d.count, 0, "#7c859b", 7.5); text(W - M - 40, 18, "Page " + pn, 0, "#7c859b", 7.5); pages.push(ops.join("\n")) };
  head();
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
function xpRun(m) {
  const d = xpData(m), stamp = day(Date.now()), base = "cattleman-" + d.name + "-" + stamp, f = m.fmt;
  if (!d.rows.length && !confirmEmpty()) return false;
  const blob = f === "pdf" ? xpPDF(d) : f === "xlsx" ? xpXLSX(d) : f === "doc" ? xpDOC(d) : xpCSV(d);
  xpSave(blob, base + "." + f); return d;
}
const confirmEmpty = () => true;
/* ---- the pop-up ---- */
function xpModal(m) {
  const d = xpData(m), nm = { orders: "Sales and transactions", expenses: "Expenses", customers: "Customers" }[m.set];
  return `<div class="grab"></div><div class="exm"><span class="exi">${ic("dl")}</span><h3>Download ${nm}</h3><p>Choose how far back to go and the file type.</p>
  <h4 class="up">Period</h4><div class="xpper">${XPER.map(([k, l]) => `<button class="${m.per === k ? "on" : ""}" data-xpp="${k}">${l}</button>`).join("")}</div>
  ${m.per === "custom" ? `<div class="two xpdates"><label class="f"><span>From</span><input type="date" data-xpd="from" value="${esc(m.from || "")}"></label><label class="f"><span>To</span><input type="date" data-xpd="to" value="${esc(m.to || "")}"></label></div>` : ""}
  <h4 class="up">File type</h4><div class="xpfmt">${XFMT.map(([k, l, s]) => `<button class="${m.fmt === k ? "on" : ""}" data-xpf="${k}"><b>${l}</b><small>${s}</small></button>`).join("")}</div>
  <div class="xpsum"><b id="xpn">${esc(d.count)}</b><span>${esc(d.per)}</span></div>
  <div class="btns"><button class="b-line" data-act="mclose">Cancel</button><button class="b-main" data-xpgo="1">Download ${XFMT.find(x => x[0] === m.fmt)[1]}</button></div></div>`;
}
document.addEventListener("click", e => {
  const m = S.modal; if (!m || m.type !== "xp") return;
  const p = e.target.closest("[data-xpp]"); if (p) { m.per = p.dataset.xpp; render(); return }
  const f = e.target.closest("[data-xpf]"); if (f) { m.fmt = f.dataset.xpf; render(); return }
  if (e.target.closest("[data-xpgo]")) { try { const d = xpRun(m); if (d) { toast(d.rows.length ? "Downloaded " + d.rows.length + " rows" : "Downloaded (nothing in this period)"); S.modal = null; render() } } catch (er) { toast("Could not make the file: " + er.message) } }
});
document.addEventListener("input", e => { const k = e.target.dataset.xpd; if (!k || !S.modal || S.modal.type !== "xp") return; S.modal[k] = e.target.value; const d = xpData(S.modal), n = document.getElementById("xpn"); if (n) { n.textContent = d.count; n.nextElementSibling.textContent = d.per } });
