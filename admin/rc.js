/* ===== Printable receipt: modern ticket, opens the phone's print / save-as-PDF sheet ===== */
function rcHTML(o, mode) {
  const paid = paidOf(o), total = +o.total || 0, bal = Math.max(0, total - paid), st = bal <= 0 ? "paid" : paid > 0 ? "part" : "due";
  const no = "#" + String(o.id || o.created_at).replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase();
  const d = new Date(o.created_at), dt = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), tm = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const wa = (S.settings.wa || "260766127803").replace(/\D/g, ""), waShow = "+" + wa.replace(/^(\d{3})(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3 $4");
  const logo = `<img class="lg" src="${(mode && mode.logo) || new URL("../photos/logo.png", location.href).href}" alt="${esc(BIZ())}">`;
  const qty = o.items.reduce((s, i) => s + (+i.qty || 0), 0), sub = +o.subtotal || o.items.reduce((s, i) => s + i.qty * i.price, 0), fee = +o.delivery_fee || 0;
  /* pre-order or in stock, and when to expect it */
  const note = o.note || "", isPre = i => !!i.pre || note.includes("PRE-ORDER: " + i.name), nPre = o.items.filter(isPre).length;
  const day = n => new Date(d.getTime() + n * 864e5).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const preEta = (/(?:^| · )ETA ([^·]+?)(?= · |$)/.exec(note)?.[1] || o.items.find(i => isPre(i) && i.eta)?.eta || day(10) + " – " + day(14)).trim();
  const inTime = o.delivery === "lusaka" ? "Delivery within 2 hours" : o.delivery === "nation" ? "Courier delivery in 1 to 2 days" : o.source === "manual" ? "" : "Ready for collection within 30 minutes";
  const when = o.status === "cancelled" ? "" : (nPre < o.items.length && inTime ? `<div class="when in"><small>In-stock items</small><b>${inTime}</b></div>` : "") + (nPre ? `<div class="when pre"><small>Pre-order items · expected delivery</small><b>${esc(preEta)}</b></div>` : "");
  const rows = o.items.map(i => { const meta = [i.colour, i.size && i.size !== "One size" ? "Size " + i.size : ""].filter(Boolean).join(" · "); return `<div class="it"><div class="n"><b>${esc(i.name)}</b><em class="${isPre(i) ? "pre" : "in"}">${isPre(i) ? "PRE-ORDER" : "IN STOCK"}</em>${meta ? `<small>${esc(meta)}</small>` : ""}<small>${i.qty} × ${n2(i.price)}</small></div><div class="a">${n2(i.qty * i.price)}</div></div>` }).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${no}</title><meta name="viewport" content="width=device-width,initial-scale=1">
${mode && mode.pdf ? "" : '<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@500;700;800;900&display=swap" rel="stylesheet">'}
<style>
@page{margin:6mm}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Nunito,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,Helvetica,"Liberation Sans",sans-serif;color:#1b2033;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.rc{font-family:Nunito,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,Helvetica,"Liberation Sans",sans-serif;color:#1b2033;width:560px;margin:0 auto;background:#fff;display:flex;flex-direction:column;min-height:${mode && mode.pdf ? 809 : 748}px}
.hd{text-align:center;padding:14px 0 24px}
.lg{width:340px;height:58px;object-fit:contain;display:block;margin:0 auto}
.meta{display:flex;justify-content:space-between;align-items:center;background:#f6f7fb;border-radius:18px;padding:15px 20px;margin-bottom:18px}
.meta b{font-size:19px;font-weight:900;letter-spacing:.04em}.meta small{display:block;font-size:14.5px;color:#6b7390;font-weight:700;margin-top:2px}.meta .r{text-align:right}
.to{padding:0 6px 10px}.to small{display:block;font-size:13px;font-weight:800;letter-spacing:.14em;color:#8a91a8;text-transform:uppercase}.to b{font-size:22px;font-weight:900}.to span{display:block;font-size:16px;color:#6b7390;font-weight:700}
.dash{border-top:2px dashed #d9dcea;margin:10px 0}
.it{display:flex;justify-content:space-between;gap:16px;padding:10px 6px}.it .n b{display:block;font-size:20px;font-weight:800;line-height:1.25}.it .n small{display:block;font-size:15px;color:#7a8199;font-weight:700;margin-top:2px}.it .a{font-weight:900;font-size:20px;white-space:nowrap}
.it .n em{display:inline-block;font-style:normal;font-size:12.5px;font-weight:900;letter-spacing:.08em;padding:3px 10px;border-radius:99px;margin:4px 0 1px}
em.in,.when.in{background:#e6f6ec;color:#11813a}em.pre,.when.pre{background:#fff1da;color:#9a5b00}
.when{border-radius:16px;padding:12px 20px;margin-bottom:8px}.when small{display:block;font-size:12.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}.when b{display:block;font-size:19px;font-weight:900;margin-top:2px}
.kv{display:flex;justify-content:space-between;padding:5px 6px;font-size:17.5px;font-weight:700;color:#4a5169}.kv b{color:#1b2033;font-weight:900}
.tot{display:flex;justify-content:space-between;align-items:center;background:#1b2033;color:#fff;border-radius:22px;padding:18px 22px;margin:14px 0 10px}.tot span{font-size:16px;font-weight:800;letter-spacing:.18em}.tot b{font-size:34px;font-weight:900;letter-spacing:-.01em}
.bal{display:flex;justify-content:space-between;padding:14px 20px;border-radius:16px;background:#fdecee;color:#c8102e;font-weight:900;font-size:20px;margin-top:8px}
.stamp{margin:20px auto 4px;width:max-content;padding:8px 28px;border:3.5px solid #16a34a;color:#16a34a;border-radius:14px;font-weight:900;letter-spacing:.3em;font-size:22px;transform:rotate(-4deg)}
.stamp.part{border-color:#e08a00;color:#e08a00}.stamp.due{border-color:#c8102e;color:#c8102e}
.ft{text-align:center;padding:24px 8px 8px;margin-top:auto}.ft b{font-size:20px;font-weight:900;display:block}.ft p{font-size:15px;color:#6b7390;font-weight:700;margin-top:6px;line-height:1.55}
.zz{height:12px;margin-top:10px;background:linear-gradient(135deg,#fff 6px,transparent 0) 0 0/12px 12px,linear-gradient(225deg,#fff 6px,transparent 0) 0 0/12px 12px;background-color:#e9ebf3}
@media print{html,body{height:auto}.rc{zoom:1.32;break-inside:avoid;page-break-inside:avoid}}
@media screen{body{background:#fff}}
</style></head><body><div class="rc">
<div class="hd">${logo}</div>
<div class="meta"><div><b>RECEIPT</b><small>${no}</small></div><div class="r"><b>${dt}</b><small>${tm}</small></div></div>
<div class="to"><small>Billed to</small><b>${esc(o.customer_name || "Walk-in Customer")}</b>${o.phone ? `<span>${esc(o.phone)}</span>` : ""}${o.delivery && o.delivery !== "pickup" && o.address ? `<span>${esc(o.address)}</span>` : ""}</div>
<div class="dash"></div>${rows}<div class="dash"></div>${when}
<div class="kv"><span>Items</span><b>${qty}</b></div><div class="kv"><span>Subtotal</span><b>${n2(sub)}</b></div>${fee ? `<div class="kv"><span>Delivery</span><b>${n2(fee)}</b></div>` : ""}${+o.pay?.discount ? `<div class="kv"><span>Discount</span><b>−${n2(o.pay.discount)}</b></div>` : ""}
<div class="tot"><span>TOTAL · ZMW</span><b>${n2(total)}</b></div>
<div class="kv"><span>Paid${o.pay?.method ? " · " + esc(o.pay.method) : ""}</span><b>${n2(paid)}</b></div>
${bal > 0 ? `<div class="bal"><span>Balance due</span><span>${n2(bal)}</span></div>` : ""}
<div class="stamp ${st}">${st === "paid" ? "PAID" : st === "part" ? "PART PAID" : "UNPAID"}</div>
<div class="ft"><b>Thank you for riding with us!</b><p>Questions or exchanges? WhatsApp <span style="white-space:nowrap">${waShow}</span><br>cattlemanzm.com</p></div><div class="zz"></div>
</div></body></html>`;
}
function rcPrint(o) {
  if (!o) return;
  try { document.getElementById("rcframe")?.remove() } catch (e) { }
  const f = document.createElement("iframe"); f.id = "rcframe"; f.setAttribute("aria-hidden", "true");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none";
  document.body.appendChild(f); const w = f.contentWindow; w.document.open(); w.document.write(rcHTML(o)); w.document.close();
  let done = 0; const go = () => { if (done) return; done = 1; try { const rc = w.document.querySelector(".rc"), W = (rc.style.zoom = 1, rcFit(rc, 744 / 996)), h0 = rc.offsetHeight, z = Math.min(744 / W, 996 / h0), t = w.document.createElement("style"); t.textContent = "@media print{.rc{zoom:" + z.toFixed(3) + "!important}}"; w.document.head.appendChild(t) } catch (e) { } try { w.focus(); w.print() } catch (e) { toast("Could not open the print window") } setTimeout(() => f.remove(), 60000) };
  const imgs = [...w.document.images]; if (!imgs.length) setTimeout(go, 500); else { let n = imgs.length; const one = () => { if (--n <= 0) setTimeout(go, 250) }; imgs.forEach(i => i.complete ? one() : (i.onload = i.onerror = one)); setTimeout(go, 2500) }
}

/* widen long receipts so they still span the page after being scaled to one sheet */
function rcFit(rc, ratio) { let W = 560; for (let i = 0; i < 4; i++) { W = Math.max(560, Math.ceil(rc.offsetHeight * ratio)); rc.style.width = W + "px" } return W }

/* ---- PDF: receipt -> image -> one-page PDF, shared through the phone's share sheet ---- */
async function rcDataUrl(u) { try { const r = await fetch(u, { mode: "cors" }), b = await r.blob(); return await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(""); f.readAsDataURL(b) }) } catch (e) { return "" } }
async function rcPdfBlob(o) {
  const logo = await rcDataUrl("../photos/logo.png");
  const html = rcHTML(o, { pdf: 1, logo });
  const f = document.createElement("iframe"); f.style.cssText = "position:fixed;left:-9999px;top:0;width:640px;height:1200px;border:0"; document.body.appendChild(f);
  const d = f.contentDocument; d.open(); d.write(html); d.close(); await new Promise(r => setTimeout(r, 250));
  const rc = d.querySelector(".rc"); rcFit(rc, 555 / 802); const W = Math.ceil(rc.getBoundingClientRect().width), H = Math.ceil(rc.getBoundingClientRect().height) + 4;
  const st = d.querySelector("style").textContent.replace(/@media screen\{[^]*?\}\}/, ""), body = new XMLSerializer().serializeToString(rc);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>${st}</style>${body}</div></foreignObject></svg>`;
  f.remove();
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("render")); i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg) });
  const K = 2.5, c = document.createElement("canvas"); c.width = W * K; c.height = H * K; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  const jpg = new Uint8Array(await (await new Promise(r => c.toBlob(r, "image/jpeg", .93))).arrayBuffer());
  return rcMakePdf(jpg, c.width, c.height);
}
function rcMakePdf(jpg, pw, ph) {
  const PW = 595, PH = 842, M = 20; let w = PW - 2 * M, h = w * ph / pw; if (h > PH - 2 * M) { h = PH - 2 * M; w = h * pw / ph }
  const x = (PW - w) / 2, y = PH - M - h, enc = new TextEncoder(), parts = [], off = []; let len = 0;
  const put = b => { const u = typeof b === "string" ? enc.encode(b) : b; parts.push(u); len += u.length };
  const obj = (n, body) => { off[n] = len; put(`${n} 0 obj\n${body}\nendobj\n`) };
  put("%PDF-1.4\n"); obj(1, "<< /Type /Catalog /Pages 2 0 R >>"); obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  off[4] = len; put(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pw} /Height ${ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`); put(jpg); put("\nendstream\nendobj\n");
  const cs = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`; obj(5, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
  const xr = len; put(`xref\n0 6\n0000000000 65535 f \n` + [1, 2, 3, 4, 5].map(n => String(off[n]).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}
/* save the PDF to the phone's downloads, to open it with any PDF app */
async function rcSave(o) {
  if (!o) return; toast("Preparing PDF…");
  try {
    const blob = await rcPdfBlob(o), a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "Receipt-" + String(o.id || o.created_at).replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase() + ".pdf";
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 60000); toast("Receipt PDF saved to your downloads");
  } catch (e) { toast("Could not make the PDF") }
}
async function rcShare(o) {
  if (!o) return; toast("Preparing PDF…");
  try {
    const blob = await rcPdfBlob(o), no = String(o.id || o.created_at).replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase(), name = "Receipt-" + no + ".pdf", file = new File([blob], name, { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return } catch (e) { if (e && e.name === "AbortError") return } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 2000); toast("Receipt PDF saved to your downloads");
  } catch (e) { toast("Could not make the PDF. Sharing the text instead."); window.open(waLink(o.phone, receiptText(o)), "_blank") }
}
