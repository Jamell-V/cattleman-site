/* Smart Analysis: change the website from the chat */
const SITEKEYS = () => (typeof WTEXT !== "undefined" ? WTEXT.flatMap(([, fs]) => fs.map(([k, l, d]) => [k, l, d])) : []);
const HEROK = { heroChip: "hero.chip", heroTitle: "hero.title", heroLead: "hero.lead", heroBtn: "hero.btn" };
const SITEIMG = t => { t = String(t || ""); if (t === "banner" || t === "banner-replace" || t === "story" || t === "logo") return t; if (/^gal:\d+$/.test(t)) return t; if (/^cat:[\w-]+$/.test(t)) return t; return "" };
function smSiteState() {
  const s = S.settings || {}, T = s.texts || {};
  return { sections: secEff().map(id => ({ id, hidden: !!(s.hideSec || {})[id] })), categories: catsEff().map(c => ({ id: c.id, name: c.n, hasPhoto: !!c.img })), galleryTiles: galEff().map((g, i) => ({ n: i, caption: g.cap, hasPhoto: !!g.img })), bannerPhotos: (s.banners || []).length, layout: s.layout || {}, hero: { chip: getPath(s, "hero.chip") || "", title: getPath(s, "hero.title") || "", lead: getPath(s, "hero.lead") || "", btn: getPath(s, "hero.btn") || "" }, announcement: s.announce || "", editableTextKeys: SITEKEYS().map(([k, l]) => `${k} (${l})`).concat(Object.keys(HEROK).map(k => k + " (banner text)")) };
}
const AISITE = () => `
- If the owner asks to CHANGE THE WEBSITE (words, pictures, order or visibility of sections, layout, announcement bar, gallery captions), reply with ONLY this JSON, nothing else:
  {"action":"site","summary":"one friendly sentence","ops":[ ... ]}
  Each op is one of:
  {"op":"text","key":"<an editableTextKeys name>","value":"new words"}
  {"op":"announce","value":"words, empty to restore the default"}   {"op":"announceHide","value":true|false}
  {"op":"image","target":"banner|banner-replace|story|logo|gal:N|cat:<categoryId>","photo":1}   (photo = which attached photo, counting from 1; banner adds to the rotating banner, banner-replace replaces all banner photos; gal:N is a gallery tile number starting at 0)
  {"op":"caption","target":"gal:N","value":"text"}
  {"op":"section","id":"categories|shop|about|why|community","hide":true|false,"position":1-5}   (position optional, 1 = first below the banner)
  {"op":"layout","key":"banner|cols|tcols|radius","value":"short|normal|tall | 1|2 | 1|2|3 | square|soft|round"}
  Only change what was asked. When photos are attached and the owner says where they go, use them. If you cannot tell where a photo should go, ask one short question instead of guessing.
  CURRENT WEBSITE: ${JSON.stringify(smSiteState())}`;
function smSiteDraft(j) {
  const ops = [], np = (SM.atts || []).length, urls = (SM.atts || []).map(x => x.url), keys = SITEKEYS().map(x => x[0]).concat(Object.keys(HEROK)), secs = SECS.map(x => x[0]);
  for (const o of j.ops || []) {
    if (!o || typeof o !== "object") continue;
    if (o.op === "text" && keys.includes(o.key) && typeof o.value === "string") ops.push({ op: "text", key: o.key, value: o.value.slice(0, 400) });
    else if (o.op === "announce") ops.push({ op: "announce", value: String(o.value || "").slice(0, 160) });
    else if (o.op === "announceHide") ops.push({ op: "announceHide", value: !!o.value });
    else if (o.op === "image" && SITEIMG(o.target) && urls[(+o.photo || 1) - 1]) ops.push({ op: "image", target: o.target, url: urls[(+o.photo || 1) - 1], n: (+o.photo || 1) });
    else if (o.op === "caption" && /^gal:\d+$/.test(o.target || "")) ops.push({ op: "caption", target: o.target, value: String(o.value || "").slice(0, 60) });
    else if (o.op === "section" && secs.includes(o.id)) ops.push({ op: "section", id: o.id, hide: o.hide === true || o.hide === "true" ? true : o.hide === false || o.hide === "false" ? false : null, pos: +o.position || 0 });
    else if (o.op === "layout" && ["banner", "cols", "tcols", "radius"].includes(o.key)) ops.push({ op: "layout", key: o.key, value: String(o.value) });
  }
  if (!ops.length) return null;
  const id = "d" + (++smN); SM.dr[id] = { kind: "site", ops, summary: String(j.summary || "").slice(0, 200), done: 0 }; smTakeAtts(); return id;
}
function smSiteLine(o) {
  const cat = id => (catsEff().find(c => c.id === id) || {}).n || id, sec = id => (SECS.find(x => x[0] === id) || [])[1] || id;
  const k = SITEKEYS().find(x => x[0] === o.key) || ({ heroChip: [0, "Banner small tag"], heroTitle: [0, "Banner headline"], heroLead: [0, "Banner sentence"], heroBtn: [0, "Banner button"] })[o.key];
  if (o.op === "text") return `Change <b>${esc(k ? k[1] : o.key)}</b> to “${esc(o.value)}”`;
  if (o.op === "announce") return o.value ? `Top bar says “${esc(o.value)}”` : "Top bar back to the default message";
  if (o.op === "announceHide") return o.value ? "Hide the top bar" : "Show the top bar";
  if (o.op === "image") { const t = o.target; return `<span class="smthx" style="background-image:url('${esc(o.url)}')"></span> ${t === "banner" ? "Add to the banner" : t === "banner-replace" ? "Replace the banner photos" : t === "story" ? "Use as the story photo" : t === "logo" ? "Use as the logo" : t.startsWith("gal:") ? `Put in gallery tile ${+t.slice(4) + 1}` : `Use as the ${esc(cat(t.slice(4)))} category photo`}`; }
  if (o.op === "caption") return `Gallery tile ${+o.target.slice(4) + 1} caption: “${esc(o.value)}”`;
  if (o.op === "section") return `${o.hide === true ? "Hide" : o.hide === false ? "Show" : "Move"} <b>${esc(sec(o.id))}</b>${o.pos ? ` (position ${o.pos})` : ""}`;
  if (o.op === "layout") return `Layout: ${esc(o.key)} → ${esc(o.value)}`;
  return "";
}
function smSiteCard(id) {
  const d = SM.dr[id];
  if (d.done) return `<div class="smdraft ok" data-id="${id}"><div class="dh"><span class="dok">${ic("check")}</span><div><b>Website updated</b><small>${d.ops.length} change${d.ops.length > 1 ? "s" : ""} are live</small></div></div></div>`;
  return `<div class="smdraft" data-id="${id}"><div class="dh"><span class="dic">${ic("globe" in IC ? "globe" : "store")}</span><div><b>Website changes</b><small>${esc(d.summary || "Check them, then apply")}</small></div></div>
  <ul class="smops">${d.ops.map(o => `<li>${smSiteLine(o)}</li>`).join("")}</ul>
  <div class="smact"><button class="smbtn pri" data-sact="applysite" data-d="${id}">Apply to website</button><button class="smbtn" data-sact="cancel" data-d="${id}">Cancel</button></div></div>`;
}
function smSiteApply(d) {
  const s = S.settings;
  for (const o of d.ops) {
    if (o.op === "text") { if (HEROK[o.key]) setPath(s, HEROK[o.key], o.value); else setPath(s, "texts." + o.key, o.value) }
    else if (o.op === "announce") { if (o.value) s.announce = o.value; else delete s.announce }
    else if (o.op === "announceHide") s.announceHide = o.value;
    else if (o.op === "image") {
      const t = o.target;
      if (t === "banner") (s.banners ||= []).push(o.url); else if (t === "banner-replace") s.banners = [o.url];
      else if (t === "story") s.storyImg = o.url; else if (t === "logo") s.logo = o.url;
      else if (t.startsWith("gal:")) { const g = s.gal = structuredClone(galEff()), i = +t.slice(4); while (g.length <= i && g.length < 10) g.push({ img: "", cap: "New photo" }); if (g[i]) g[i].img = o.url }
      else if (t.startsWith("cat:")) { const cs = s.cats ||= catsEff(), c = cs.find(x => x.id === t.slice(4)); if (c) c.img = o.url }
    }
    else if (o.op === "caption") { const g = s.gal = structuredClone(galEff()), i = +o.target.slice(4); if (g[i]) g[i].cap = o.value }
    else if (o.op === "section") {
      if (o.hide !== null) { const h = s.hideSec ||= {}; if (o.hide) h[o.id] = 1; else delete h[o.id] }
      if (o.pos) { const ord = secEff().filter(x => x !== o.id); ord.splice(Math.min(Math.max(o.pos - 1, 0), ord.length), 0, o.id); s.order = ord }
    }
    else if (o.op === "layout") (s.layout ||= {})[o.key] = o.value;
  }
}
document.addEventListener("click", async e => {
  const b = e.target.closest('[data-sact="applysite"]'); if (!b) return; const id = b.dataset.d, d = SM.dr[id]; if (!d || d.done) return;
  b.disabled = true; b.textContent = "Publishing…";
  try { smSiteApply(d); await api.saveSettings(S.settings); syncCats(); d.done = 1; smRedraw(id); toast("Website updated") } catch (er) { b.disabled = false; b.textContent = "Apply to website"; toast("Could not update: " + er.message) }
});
