/* ===== Printable receipt: modern ticket, opens the phone's print / save-as-PDF sheet ===== */
function rcHTML(o) {
  const paid = paidOf(o), total = +o.total || 0, bal = Math.max(0, total - paid), st = bal <= 0 ? "paid" : paid > 0 ? "part" : "due";
  const no = "#" + String(o.id || o.created_at).replace(/[^a-z0-9]/gi, "").slice(-6).toUpperCase();
  const d = new Date(o.created_at), dt = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), tm = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const wa = (S.settings.wa || "260766127803").replace(/\D/g, ""), waShow = "+" + wa.replace(/^(\d{3})(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3 $4");
  const logo = S.settings.logo ? `<img class="lg" src="${esc(S.settings.logo)}" alt="">` : "";
  const qty = o.items.reduce((s, i) => s + (+i.qty || 0), 0), sub = +o.subtotal || o.items.reduce((s, i) => s + i.qty * i.price, 0), fee = +o.delivery_fee || 0;
  const rows = o.items.map(i => { const meta = [i.colour, i.size && i.size !== "One size" ? "Size " + i.size : ""].filter(Boolean).join(" · "); return `<div class="it"><div class="n"><b>${esc(i.name)}</b>${meta ? `<small>${esc(meta)}</small>` : ""}<small>${i.qty} × ${n2(i.price)}</small></div><div class="a">${n2(i.qty * i.price)}</div></div>` }).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${no}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@500;700;800;900&display=swap" rel="stylesheet">
<style>
@page{margin:8mm}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Nunito,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#1b2033;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.rc{width:80mm;max-width:100%;margin:0 auto;background:#fff}
.hd{text-align:center;padding:16px 10px 14px;position:relative}
.lg{width:58px;height:58px;border-radius:50%;object-fit:cover;display:block;margin:0 auto 8px;border:2px solid #f0e3e5}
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
  let done = 0; const go = () => { if (done) return; done = 1; try { w.focus(); w.print() } catch (e) { toast("Could not open the print window") } setTimeout(() => f.remove(), 60000) };
  const imgs = [...w.document.images]; if (!imgs.length) setTimeout(go, 500); else { let n = imgs.length; const one = () => { if (--n <= 0) setTimeout(go, 250) }; imgs.forEach(i => i.complete ? one() : (i.onload = i.onerror = one)); setTimeout(go, 2500) }
}
