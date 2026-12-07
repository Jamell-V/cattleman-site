/* ===== Printable receipt: modern ticket, opens the phone's print / save-as-PDF sheet ===== */
function rcHTML(o, mode) {
  const paid = paidOf(o), total = +o.total || 0, bal = Math.max(0, total - paid), st = bal <= 0 ? "paid" : paid > 0 ? "part" : "due";
  const no = "#" + String(o.id || o.created_at).replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase();
  const d = new Date(o.created_at), dt = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), tm = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const wa = (S.settings.wa || "260766127803").replace(/\D/g, ""), waShow = "+" + wa.replace(/^(\d{3})(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3 $4");
  const lsrc = (mode && mode.logo) || S.settings.logo || S.settings.avatar || "", logo = lsrc ? `<img class="lg" src="${esc(lsrc)}" alt="">` : `<div class="lg lgs">${LOGO}</div>`;
  const qty = o.items.reduce((s, i) => s + (+i.qty || 0), 0), sub = +o.subtotal || o.items.reduce((s, i) => s + i.qty * i.price, 0), fee = +o.delivery_fee || 0;
  const rows = o.items.map(i => { const meta = [i.colour, i.size && i.size !== "One size" ? "Size " + i.size : ""].filter(Boolean).join(" · "); return `<div class="it"><div class="n"><b>${esc(i.name)}</b>${meta ? `<small>${esc(meta)}</small>` : ""}<small>${i.qty} × ${n2(i.price)}</small></div><div class="a">${n2(i.qty * i.price)}</div></div>` }).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${no}</title><meta name="viewport" content="width=device-width,initial-scale=1">
${mode && mode.pdf ? "" : '<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@500;700;800;900&display=swap" rel="stylesheet">'}
<style>
@page{margin:8mm}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Nunito,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,Helvetica,"Liberation Sans",sans-serif;color:#1b2033;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.rc{width:80mm;max-width:100%;margin:0 auto;background:#fff}
.hd{text-align:center;padding:16px 10px 14px;position:relative}
.lg{width:84px;height:84px;border-radius:50%;object-fit:cover;display:block;margin:0 auto 10px;border:3px solid #f3e6e8;box-shadow:0 8px 18px -10px rgba(200,16,46,.5)}.lgs svg{width:100%;height:100%;display:block}
.br{font-weight:900;font-size:26px;letter-spacing:.14em;line-height:1}.br sup{font-size:10px;letter-spacing:0;vertical-align:top;margin-left:2px}
.tg{font-size:9.5px;font-weight:800;letter-spacing:.32em;color:#c8102e;margin-top:6px}
.bar{height:5px;border-radius:5px;background:linear-gradient(90deg,#c8102e,#e5484d);margin:12px auto 0;width:46px}
.meta{display:flex;justify-content:space-between;align-items:center;background:#f6f7fb;border-radius:14px;padding:10px 12px;margin:4px 0 12px}
.meta b{font-size:13px;font-weight:900;letter-spacing:.04em}.meta small{display:block;font-size:10.5px;color:#6b7390;font-weight:700;margin-top:1px}.meta .r{text-align:right}
.to{padding:0 4px 10px}.to small{display:block;font-size:9.5px;font-weight:800;letter-spacing:.14em;color:#8a91a8;text-transform:uppercase}.to b{font-size:15px;font-weight:900}.to span{display:block;font-size:11.5px;color:#6b7390;font-weight:600}
.dash{border-top:2px dashed #d9dcea;margin:8px 0}
.it{display:flex;justify-content:space-between;gap:10px;padding:8px 4px}.it .n b{display:block;font-size:13.5px;font-weight:800;line-height:1.25}.it .n small{display:block;font-size:10.5px;color:#7a8199;font-weight:600;margin-top:2px}.it .a{font-weight:900;font-size:13.5px;white-space:nowrap}
.kv{display:flex;justify-content:space-between;padding:4px;font-size:12.5px;font-weight:700;color:#4a5169}.kv b{color:#1b2033;font-weight:800}
.tot{display:flex;justify-content:space-between;align-items:center;background:#1b2033;color:#fff;border-radius:16px;padding:13px 14px;margin:10px 0 8px}.tot span{font-size:11px;font-weight:800;letter-spacing:.18em}.tot b{font-size:22px;font-weight:900;letter-spacing:-.01em}
.bal{display:flex;justify-content:space-between;padding:10px 12px;border-radius:12px;background:#fdecee;color:#c8102e;font-weight:900;font-size:14px;margin-top:6px}
.stamp{margin:12px auto 2px;width:max-content;padding:6px 18px;border:2.5px solid #16a34a;color:#16a34a;border-radius:10px;font-weight:900;letter-spacing:.3em;font-size:15px;transform:rotate(-4deg)}
.stamp.part{border-color:#e08a00;color:#e08a00}.stamp.due{border-color:#c8102e;color:#c8102e}
.ft{text-align:center;padding:14px 8px 8px}.ft b{font-size:14px;font-weight:900;display:block}.ft p{font-size:11px;color:#6b7390;font-weight:700;margin-top:4px;line-height:1.5}
.zz{height:10px;margin-top:10px;background:linear-gradient(135deg,#fff 5px,transparent 0) 0 0/10px 10px,linear-gradient(225deg,#fff 5px,transparent 0) 0 0/10px 10px;background-color:#e9ebf3;border-radius:0}
@media print{html,body{height:auto}.rc{zoom:1.5;width:84mm;margin:0 auto;break-inside:avoid;page-break-inside:avoid}}
${mode && mode.pdf ? ".rc{zoom:1.9;width:302px}body{background:#fff}" : ""}
@media screen{body{background:#eef0f6;padding:20px}.rc{padding:14px 16px;border-radius:22px;box-shadow:0 20px 40px -20px rgba(27,32,51,.35)}}
</style></head><body><div class="rc">
<div class="hd">${logo}<div class="br">${esc(BIZ()).toUpperCase()}<sup>™</sup></div><div class="tg">WESTERN WEAR</div><div class="bar"></div></div>
<div class="meta"><div><b>RECEIPT</b><small>${no}</small></div><div class="r"><b>${dt}</b><small>${tm}</small></div></div>
<div class="to"><small>Billed to</small><b>${esc(o.customer_name || "Walk-in Customer")}</b>${o.phone ? `<span>${esc(o.phone)}</span>` : ""}${o.delivery && o.delivery !== "pickup" && o.address ? `<span>${esc(o.address)}</span>` : ""}</div>
<div class="dash"></div>${rows}<div class="dash"></div>
<div class="kv"><span>Items</span><b>${qty}</b></div><div class="kv"><span>Subtotal</span><b>${n2(sub)}</b></div>${fee ? `<div class="kv"><span>Delivery</span><b>${n2(fee)}</b></div>` : ""}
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
  let done = 0; const go = () => { if (done) return; done = 1; try { const rc = w.document.querySelector(".rc"), h0 = rc.getBoundingClientRect().height, z = Math.max(1, Math.min(1.75, 900 / h0)), t = w.document.createElement("style"); t.textContent = "@media print{.rc{zoom:" + z.toFixed(3) + "!important}}"; w.document.head.appendChild(t) } catch (e) { } try { w.focus(); w.print() } catch (e) { toast("Could not open the print window") } setTimeout(() => f.remove(), 60000) };
  const imgs = [...w.document.images]; if (!imgs.length) setTimeout(go, 500); else { let n = imgs.length; const one = () => { if (--n <= 0) setTimeout(go, 250) }; imgs.forEach(i => i.complete ? one() : (i.onload = i.onerror = one)); setTimeout(go, 2500) }
}

/* ---- PDF: receipt -> image -> one-page PDF, shared through the phone's share sheet ---- */
async function rcDataUrl(u) { try { const r = await fetch(u, { mode: "cors" }), b = await r.blob(); return await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(""); f.readAsDataURL(b) }) } catch (e) { return "" } }
async function rcPdfBlob(o) {
  const src = S.settings.logo || S.settings.avatar || "", logo = src ? (src.startsWith("data:") ? src : await rcDataUrl(src)) : "";
  const html = rcHTML(o, { pdf: 1, logo: logo || "" }).replace(/<img class="lg" src="" alt="">/, '<div class="lg lgs">' + LOGO + "</div>");
  const f = document.createElement("iframe"); f.style.cssText = "position:fixed;left:-9999px;top:0;width:640px;height:1200px;border:0"; document.body.appendChild(f);
  const d = f.contentDocument; d.open(); d.write(html); d.close(); await new Promise(r => setTimeout(r, 250));
  const rc = d.querySelector(".rc"), W = Math.ceil(rc.getBoundingClientRect().width), H = Math.ceil(rc.getBoundingClientRect().height) + 4;
  const st = d.querySelector("style").textContent.replace(/@media screen\{[^]*?\}\}/, ""), body = new XMLSerializer().serializeToString(rc);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>${st}</style>${body}</div></foreignObject></svg>`;
  f.remove();
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("render")); i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg) });
  const K = 2, c = document.createElement("canvas"); c.width = W * K; c.height = H * K; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  const jpg = new Uint8Array(await (await new Promise(r => c.toBlob(r, "image/jpeg", .93))).arrayBuffer());
  return rcMakePdf(jpg, c.width, c.height);
}
function rcMakePdf(jpg, pw, ph) {
  const PW = 595, PH = 842, M = 40; let w = PW - 2 * M, h = w * ph / pw; if (h > PH - 2 * M) { h = PH - 2 * M; w = h * pw / ph }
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
async function rcShare(o) {
  if (!o) return; toast("Preparing PDF…");
  try {
    const blob = await rcPdfBlob(o), no = String(o.id || o.created_at).replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase(), name = "Receipt-" + no + ".pdf", file = new File([blob], name, { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: BIZ() + " receipt", text: "Receipt from " + BIZ() }); return } catch (e) { if (e && e.name === "AbortError") return } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 2000); toast("Receipt PDF saved to your downloads");
  } catch (e) { toast("Could not make the PDF. Sharing the text instead."); window.open(waLink(o.phone, receiptText(o)), "_blank") }
}
