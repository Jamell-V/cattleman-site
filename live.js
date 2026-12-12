/* On phones, hand WhatsApp and social links straight to their apps. Opening them in a new tab flashes a small box. */
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest('a[target="_blank"]');
 if(a&&window.matchMedia&&matchMedia("(pointer:coarse)").matches&&/^https:\/\/(www\.)?(wa\.me|api\.whatsapp\.com|instagram\.com|facebook\.com|tiktok\.com)\//i.test(a.href))a.removeAttribute("target")},true);
/* Loads live products and site settings from Supabase (when configured), saves WhatsApp orders, then starts the store. */
(function(){
var C=window.CATTLEMAN||{},on=!!(C.supabaseUrl&&C.anonKey),started=false;
try{if(on){var pc=document.createElement("link");pc.rel="preconnect";pc.href=C.supabaseUrl;pc.crossOrigin="";document.head.appendChild(pc)}}catch(e){}
/* above-the-fold photos load right away instead of waiting to scroll */
(function(){var q=0;function eg(){q=0;var n=0;[].forEach.call(document.querySelectorAll("#grid img[loading=lazy],#cats img[loading=lazy],.tile img[loading=lazy],.story-art img[loading=lazy]"),function(i){if(n++<14){i.loading="eager";i.decoding="sync";i.setAttribute("fetchpriority","high")}})}
 function sch(){if(!q){q=1;requestAnimationFrame(eg)}}
 try{new MutationObserver(sch).observe(document.documentElement,{childList:true,subtree:true})}catch(e){}sch()})();
var _shown=0;
function showHero(){if(_shown)return;_shown=1;var _h=document.querySelector(".hero-art img.on,.hero-art video.on"),_s=function(){document.documentElement.classList.add("hl");setTimeout(function(){document.documentElement.classList.add("rot")},3000)};if(!_h||_h.complete||_h.readyState>1)_s();else{var _d=0,_t=function(){if(!_d){_d=1;_s()}};_h.addEventListener("load",_t);_h.addEventListener("loadeddata",_t);_h.addEventListener("error",_t);setTimeout(_t,1500)}}
/* remembered banner words appear in the very first paint, together with the picture */
try{var _ht=JSON.parse(localStorage.getItem("cm_ht")||"null");if(_ht){[].forEach.call(document.querySelectorAll(".hero [data-edit]"),function(e){var v=_ht[e.getAttribute("data-edit")];if(v)e.innerHTML=String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/\n/g,"<br>")});showHero()}}catch(e){}
function go(){if(started)return;started=true;try{window.startStore()}finally{document.documentElement.classList.add("ready")}try{if(window.SITE_SETTINGS){applyTexts(window.SITE_SETTINGS);applyLayout(window.SITE_SETTINGS)}}catch(e){}showHero()}
function H(){var h={apikey:C.anonKey,"Content-Type":"application/json"};if(C.anonKey.indexOf("sb_")!==0)h.Authorization="Bearer "+C.anonKey;return h}
window.saveOrder=function(o){if(!on)return;try{fetch(C.supabaseUrl+"/rest/v1/rpc/place_order",{method:"POST",headers:H(),body:JSON.stringify({payload:o}),keepalive:true}).catch(function(){})}catch(e){}};
/* Anonymous visit / click / love counter (no names, no IP). Skipped when the owner is signed in to the manager app on this device. */
(function(){if(!on)return;var NT;try{NT=localStorage.getItem("cm_notrack")==="1"||sessionStorage.getItem("cm_t0")==="1"}catch(e){}if(NT)return;
 var vid;try{vid=localStorage.getItem("cm_vid");if(!vid){vid=Math.random().toString(36).slice(2,10)+Date.now().toString(36);localStorage.setItem("cm_vid",vid)}}catch(e){vid="x"+Math.random().toString(36).slice(2,10)}
 var q=new URLSearchParams(location.search),path=location.pathname.replace(/index\.html$/,"").replace(/\/+$/,"")||"/";if(!path||path.charAt(0)!=="/")path="/"+path;
 var last={};
 function send(k,i,l){var key=k+"|"+(i||"")+"|"+(l||"");var n=Date.now();if(last[key]&&n-last[key]<700)return;last[key]=n;
  try{fetch(C.supabaseUrl+"/rest/v1/rpc/track_event",{method:"POST",headers:H(),keepalive:true,body:JSON.stringify({e:{k:k,v:vid,p:path,i:i||null,l:l?String(l).slice(0,60):null}})}).then(function(r){if(r.status===404){try{sessionStorage.setItem("cm_t0","1")}catch(e){}}}).catch(function(){})}catch(e){}}
 var fresh=false;try{if(!sessionStorage.getItem("cm_ses")){sessionStorage.setItem("cm_ses","1");fresh=true}}catch(e){}
 if(fresh)send("visit");send("page");
 var pid=/product\.html$/.test(location.pathname)?q.get("id"):null;if(pid)send("view",pid);
 function txt(el){return (el.getAttribute("data-track")||el.getAttribute("aria-label")||el.textContent||"").replace(/\s+/g," ").trim().slice(0,50)}
 document.addEventListener("click",function(e){var t=e.target;if(!t||!t.closest)return;
  
  var el=t.closest("a,button,.card,.tile,[data-act]");if(!el)return;
  var card=el.closest(".card"),cid=card&&card.getAttribute("data-id"),lab=txt(el),href=el.getAttribute&&el.getAttribute("href")||"";
  if(/wa\.me|whatsapp/i.test(href)){send("order",cid||pid,"WhatsApp");return}
  if(el.hasAttribute("data-cogo")||/place order|pay now/i.test(lab)){send("order",null,"Place order");return}
  if(el.getAttribute("data-act")==="add"||/add to bag/i.test(lab)){send("bag",pid||cid,"Add to bag");return}
  if(card&&!el.closest(".heart")){send("click",cid,"Product: "+(card.getAttribute("aria-label")||"").split(",")[0].slice(0,40));return}
  var tile=el.closest(".tile");if(tile){send("click",null,"Category: "+((tile.getAttribute("aria-label")||"").replace(/^Shop\s+/,"")||lab));return}
  if(lab)send("click",pid,lab)},true)})();
if(!on){go();return}
var raw=null,late=false;
/* slow connection: start from the last products this phone saw, not the built-in list */
var timer=setTimeout(function(){try{var c=localStorage.getItem("cm_prod");if(c){use(JSON.parse(c));raw=c}}catch(e){}late=true;go()},3500);
function get(p){return fetch(C.supabaseUrl+"/rest/v1/"+p,{headers:H()}).then(function(r){return r.ok?r.json():Promise.reject()}).catch(function(){return null})}
function esc(t){return String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;")}
var TH={leather:["--leather"],leatherD:["--leather-d"],paper:["--paper"],cream:["--cream"],sand:["--sand"],ink:["--ink","--char"],mute:["--mute"]};
function applyLook(s){
 var r=document.documentElement;
 try{localStorage.setItem("cm_th",JSON.stringify(s.theme||{}))}catch(e){}
 if(s.theme)Object.keys(TH).forEach(function(k){var v=s.theme[k];if(/^#[0-9a-f]{3,8}$/i.test(v||""))TH[k].forEach(function(n){r.style.setProperty(n,v)})});
 var SYS='-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","Helvetica Neue",system-ui,"Segoe UI",Roboto,Arial,sans-serif';
 function fam(name){var f=String(name||"").replace(/[^A-Za-z0-9 ]/g,"");if(!f)return null;if(f==="Apple System"||f==="SF Pro")return SYS;if(f==="Apple Rounded")return 'ui-rounded,"SF Pro Rounded",'+SYS;if(f==="Apple Serif")return 'ui-serif,"New York",Georgia,serif';var l=document.createElement("link");l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family="+f.replace(/ /g,"+")+":wght@300;400;500;600;700;800&display=swap";document.head.appendChild(l);return '"'+f+'",'+SYS}
 if(s.font&&s.font.name){var ff=fam(s.font.name);if(ff)r.style.setProperty("--f",ff)}
 if(s.font&&s.font.head){var fh=fam(s.font.head);if(fh){var hs=document.getElementById("headFont")||document.createElement("style");hs.id="headFont";hs.textContent="h1,h2,h3,.hero h1,.price,.brand .word{font-family:"+fh+"!important}";document.head.appendChild(hs)}}
 var pf=s.layout&&s.layout.pdpFont;if(pf){var pff=fam(pf);if(pff){var ps=document.getElementById("pdpFont")||document.createElement("style");ps.id="pdpFont";ps.textContent="#pdpPage,#pdpPage *{font-family:"+pff+"!important}";document.head.appendChild(ps)}}
 if(s.font&&+s.font.scale>0&&+s.font.scale!==1)r.style.fontSize=(16*s.font.scale)+"px";
}
function applyTexts(s){
 var T=s.texts||{},h=s.hero||{};if(T.storyBtn==="Explore collection")T.storyBtn="Explore products";
 var m={heroChip:h.chip,heroTitle:h.title,heroLead:h.lead,heroBtn:h.btn};
 Object.keys(T).forEach(function(k){if(T[k]!=null&&T[k]!=="")m[k]=T[k]});
 [].forEach.call(document.querySelectorAll("[data-edit]"),function(e){var v=m[e.getAttribute("data-edit")];if(v==null||v==="")return;e.innerHTML=esc(v).replace(/\n/g,"<br>")});
 try{localStorage.setItem("cm_ht",JSON.stringify({heroChip:m.heroChip,heroTitle:m.heroTitle,heroLead:m.heroLead,heroBtn:m.heroBtn}))}catch(e){}
 var n=s.nav||{};[].forEach.call(document.querySelectorAll("[data-nav]"),function(a){var k=a.getAttribute("data-nav");if(n[k])a.textContent=n[k];if(n[k+"Hide"])a.style.display="none"});
 if(s.brand){[].forEach.call(document.querySelectorAll(".brand .word"),function(w){w.innerHTML=esc(s.brand)+"<sup>™</sup>"})}
 if(s.logo&&s.logoV===2){[].forEach.call(document.querySelectorAll(".brand .mono"),function(m){var f=!!m.closest("footer");if(f)return;m.innerHTML='<img src="'+esc(s.logo)+'" alt="CATTLEMAN">'})}
 var mail=document.getElementById("fmail");if(mail&&T.footMail)mail.href="mailto:"+T.footMail;
}
function applyCats(s){
 if(!window.CATS||!s.cats||!s.cats.length)return;
 var by={};CATS.forEach(function(c){by[c.id]=c});var out=[];
 s.cats.forEach(function(o){
  if(!o||!o.id||o.hide)return;
  var c=by[o.id];
  if(!c){c={id:o.id,s:o.s||o.n,t:o.t||"#e8dccb",ty:"hat",c:"#bdb5a8",a:"#5b3d28",custom:1};CATS.push(c);catById[c.id]=c;by[c.id]=c}
  if(o.n)c.n=o.n;if(o.s)c.s=o.s;if(o.img)c.img=o.img;if(o.t)c.t=o.t;out.push(c)});
 var keep=CATS.filter(function(c){return out.indexOf(c)<0&&!s.cats.some(function(o){return o&&o.id===c.id})});
 CATS.length=0;out.concat(keep).forEach(function(c){CATS.push(c)});
}
function applyLayout(s){
 var L=s.layout||{},css="",w=document.querySelector(".wrap");
 var SI=Array.isArray(s.storyImgs)?s.storyImgs:(s.storyImg?[s.storyImg]:[]);
 if(SI.length){var sa=document.getElementById("storyArt");if(sa&&!sa.querySelector(".sp")){[].forEach.call(sa.querySelectorAll(".a1,.a2"),function(e){e.style.display="none"});
  var isV=function(u){return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u)},o=(function(){var l=SI.slice(),k=l.length>1?Math.floor(Math.random()*l.length):0;return l.slice(k).concat(l.slice(0,k))})(),lab=sa.querySelector(".lab");
  o.forEach(function(u,k){var el;if(isV(u)){el=document.createElement("video");el.muted=true;el.defaultMuted=true;el.setAttribute("muted","");el.setAttribute("playsinline","");el.setAttribute("webkit-playsinline","");el.loop=true;el.preload=k<2?"auto":"metadata";el.setAttribute("aria-hidden","true");el.src=u;el.dataset.v="1"}else{el=document.createElement("img");el.alt="";el.src=u}el.className="sp"+(k?"":" on");sa.insertBefore(el,lab)});
  var m=sa.querySelectorAll(".sp"),cur=0,tm=null;
  function play(el){if(el.tagName==="VIDEO"){try{el.currentTime=0}catch(e){}var pr=el.play();if(pr&&pr.catch)pr.catch(function(){})}}
  function stop(el){if(el.tagName==="VIDEO")try{el.pause()}catch(e){}}
  function wait(el){return el.tagName==="VIDEO"?9000:5000}
  function go(n){var a=m[cur],b=m[n];if(a===b)return;if(b.tagName==="VIDEO"){b.preload="auto";play(b)}b.classList.add("on");a.classList.remove("on");setTimeout(function(){if(!a.classList.contains("on"))stop(a)},1100);cur=n}
  function tick(){clearTimeout(tm);tm=setTimeout(function(){if(!document.hidden&&m.length>1)go((cur+1)%m.length);tick()},wait(m[cur]))}
  if(m[0].tagName==="VIDEO")play(m[0]);
  if(m.length>1)tick();
  document.addEventListener("visibilitychange",function(){var c=m[cur];if(!c)return;if(document.hidden)stop(c);else play(c)});
  if("IntersectionObserver" in window)new IntersectionObserver(function(en){var c=m[cur];if(!c)return;if(en[0].isIntersecting)play(c);else stop(c)},{threshold:.1}).observe(sa)}}
 var g=document.getElementById("gal");
 if(g&&s.gal&&s.gal.length){
  var cta=g.querySelector(".cta"),tiles=[].slice.call(g.querySelectorAll(".gt:not(.cta)"));
  s.gal.forEach(function(e,i){
   var t=tiles[i];
   if(!t){t=document.createElement("div");t.className="gt";t.style.setProperty("--t",["#e8dccb","#d4c3ab","#ece4d6","#e3ded2"][i%4]);t.innerHTML='<span class="cap glass"></span>';g.insertBefore(t,cta);tiles.push(t)}
   t.classList.toggle("w",i===0);
   var old=t.querySelector("img");if(old)old.remove();
   if(e.img){var a=t.querySelector(".art");if(a)a.style.display="none";var im=document.createElement("img");im.src=e.img;im.alt=e.cap||"";im.loading="lazy";t.insertBefore(im,t.firstChild)}
   else{var a2=t.querySelector(".art");if(a2)a2.style.display=""}
   var c=t.querySelector(".cap");if(c)c.textContent=e.cap||"";
  });
  tiles.slice(s.gal.length).forEach(function(t){t.remove()});
 }
 if(w){
  var ord=s.orderV===2?(s.order||[]):[];ord.forEach(function(id){var el=document.getElementById(id);if(el&&el.parentNode===w)w.appendChild(el)});
  var hs=s.hideSec||{};Object.keys(hs).forEach(function(id){var el=document.getElementById(id);if(el)el.style.display="none"});
 }
 var gb=L.gapBanner,gs=L.gapSec;if(gb!=null&&gb!==""&&!isNaN(+gb))css+=".hero + section{padding-top:"+(+gb)+"px!important}";if(gs!=null&&gs!==""&&!isNaN(+gs))css+=".wrap section{padding-top:"+(+gs)+"px!important}.hero + section{padding-top:"+((gb!=null&&gb!==""&&!isNaN(+gb))?+gb:+gs)+"px!important}";
 if(L.dim!=null&&L.dim!==""&&!isNaN(+L.dim))css+=".hero::after{opacity:"+(+L.dim)+"!important}";
 var bp=+L.bannerH||({short:320,tall:560}[L.banner]),bd=+L.bannerHD||(bp?Math.round(bp*1.2):0);
 if(bp)css+=".hero,.hero.tallimg{height:"+bp+"px!important;min-height:0!important}";if(bd)css+="@media(min-width:900px){.hero,.hero.tallimg{height:"+bd+"px!important}}";
 /* dividers between sections */
 if(L.divider!=null||L.divScope!=null||(gs!=null&&gs!==""&&!isNaN(+gs))){var dv=L.divider||"stitch",sc=L.divScope||"shop",G=(gs!=null&&gs!==""&&!isNaN(+gs))?+gs:68,GD=(gs!=null&&gs!==""&&!isNaN(+gs))?+gs:104,sel=sc==="all"?".wrap section + section":"#shop + section";
  if(dv==="none")css+=".wrap section::before{display:none!important}";
  else{css+=".wrap section{position:relative}"+sel+"{margin-top:"+Math.round(G/2)+"px;padding-top:"+Math.round(G/2)+"px!important}@media(min-width:900px){"+sel+"{margin-top:"+Math.round(GD/2)+"px;padding-top:"+Math.round(GD/2)+"px!important}}"+sel+"::before{content:'';display:block!important;position:absolute;top:0;left:6%;right:6%}"+({
   line:sel+"::before{height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,var(--leather),transparent);opacity:.45}",
   stitch:sel+"::before{height:3px;border-radius:3px;background:repeating-linear-gradient(90deg,var(--leather) 0 12px,transparent 12px 22px);opacity:.5}",
   dots:sel+"::before{height:8px;background:radial-gradient(circle,var(--leather) 2.2px,transparent 2.8px) center/16px 8px repeat-x;opacity:.55}",
   star:sel+"::before{content:'\\2726';height:auto;text-align:center;line-height:26px;font-size:20px;color:var(--leather);top:-13px;background:linear-gradient(var(--leather),var(--leather)) left center/calc(50% - 26px) 2px no-repeat,linear-gradient(var(--leather),var(--leather)) right center/calc(50% - 26px) 2px no-repeat}"
  }[dv]||"")}}

 var has=function(k){return L[k]!=null&&L[k]!==""&&!isNaN(+L[k])};
 if(L.pillStyle||L.pillClr||L.pillShadow||has("pillOp")||has("pillBlur")||has("pillLine")||has("pillH")){var ps=L.pillStyle||"glass",pc={black:"#111",brown:"#6b4423",white:"#fff"}[L.pillClr||"black"],pl=has("pillLine")?+L.pillLine:(ps==="plain"?2:1),po=has("pillOp")?+L.pillOp:34,pb=has("pillBlur")?+L.pillBlur:20,ph=has("pillH")?+L.pillH:46,sh={off:"none",soft:"0 4px 14px rgba(40,28,18,.07)",strong:"0 8px 22px rgba(40,28,18,.28)"}[L.pillShadow||(ps==="plain"?"off":"soft")];
  var tc=L.pillClr==="white"?"#fff":(L.pillClr==="brown"?"#4a2f17":"#111");
  css+="html #shop .card .nm a{height:"+ph+"px!important;line-height:"+(ph-2*pl)+"px!important;border:"+(pl>0?pl+"px solid "+(ps==="plain"?"var(--ink)":pc):"0")+"!important;color:"+(ps==="plain"?"var(--ink)":tc)+"!important;box-shadow:"+sh+"!important;"+(ps==="plain"?"background:transparent!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important":"background:rgba(205,201,195,"+(po/100)+")!important;-webkit-backdrop-filter:blur("+pb+"px) saturate(1.3)!important;backdrop-filter:blur("+pb+"px) saturate(1.3)!important")+"}"}
 if(has("bannerW")){var bw=+L.bannerW;css+="@media(max-width:700px){html .hero{width:calc((100vw - 16px)*"+(bw/100)+"/.9)!important}}@media(min-width:701px){html .hero{width:min(1600px,calc(100vw*"+(bw/100)+"))!important}}"}
 if(has("pdpImg"))css+="@media(max-width:700px){html #pdpPage .pgal{width:"+(+L.pdpImg)+"%!important}}@media(min-width:701px){html #pdpPage .pgal{width:"+(+L.pdpImg)+"%!important;margin-inline:auto}}";
 if(has("rvMax"))window.RVMAX=+L.rvMax;
 if(has("pdpFs"))css+="html #pdpPage .pinfo{zoom:"+(+L.pdpFs/100)+"!important}";
 if(has("pageGap")){var pg=+L.pageGap;css+="html body.pp section{padding-block-start:"+pg+"px!important}@media(min-width:900px){html body.pp section{padding-block-start:"+(pg+10)+"px!important}}"}
 var rr={square:"6px",round:"40px"}[L.radius];if(rr)css+=":root{--r:"+rr+"}.hero,.story-art,.gt,.tile .im{border-radius:"+rr+"!important}";
 if(L.cols==="1")css+="@media(max-width:699px){.grid{grid-template-columns:1fr!important}}";
 if(L.tcols&&L.tcols!=="2")css+="@media(max-width:699px){.tiles{grid-template-columns:repeat("+(+L.tcols||2)+",1fr)!important}}";
 if(css){var st=document.getElementById("layCss");if(!st){st=document.createElement("style");st.id="layCss";document.head.appendChild(st)}st.textContent=css}
 try{if(css)localStorage.setItem("cm_lay",css);else localStorage.removeItem("cm_lay")}catch(e){}
}
function applySettings(s){
 if(!s)return;window.SITE_SETTINGS=s;
 var fo=+s.freeOver>0?+s.freeOver:2500;
 var txt=s.announce||("Free Lusaka delivery over ZMW "+fo.toLocaleString("en-US"));
 var an=document.querySelector(".announce");if(an&&(s.announce||s.freeOver))an.innerHTML="Order on WhatsApp &middot; <b></b>",an.querySelector("b").textContent=txt;
 if(s.announceHide&&an)an.style.display="none";
 var ha=document.getElementById("heroArt");
 try{if(s.banners&&s.banners.length)localStorage.setItem("cm_bn",JSON.stringify(s.banners));else localStorage.removeItem("cm_bn")}catch(e){}
 if(ha)ha.classList.remove("wait");
 var same=ha&&s.banners&&s.banners.length&&[].map.call(ha.querySelectorAll("img,video"),function(i){return i.getAttribute("src")}).sort().join("|")===s.banners.slice().sort().join("|");
 if(ha&&s.banners&&s.banners.length&&!same){ha.innerHTML="";var bl=s.banners.slice(),st=bl.length>1?Math.floor(Math.random()*bl.length):0;bl=bl.slice(st).concat(bl.slice(0,st));bl.forEach(function(u,i){var im;if(/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u)){im=document.createElement("video");im.muted=true;im.defaultMuted=true;im.setAttribute("muted","");im.setAttribute("playsinline","");im.setAttribute("webkit-playsinline","");im.loop=true;im.preload=i<2?"auto":"metadata";im.setAttribute("aria-hidden","true")}else{im=document.createElement("img");im.alt=""}im.src=u;if(i===0)im.className="on";im.style.objectPosition="50% 28%";ha.appendChild(im)})}
 try{applyLook(s);applyCats(s);applyTexts(s)}catch(e){}
}
try{window.REVIEWS=JSON.parse(localStorage.getItem("cm_rv")||"{}")||{}}catch(e){window.REVIEWS={}}
function rpc(n){return fetch(C.supabaseUrl+"/rest/v1/rpc/"+n,{method:"POST",headers:H(),body:"{}"}).then(function(r){return r.ok?r.json():null}).catch(function(){return null})}
function use(rows){
 var list=rows.map(function(r,i){var p=r.data;p.id=r.id;p.i=i;p.up=r.updated_at;p.genders=r.genders||[];p.tone=p.tone||TONES[i%TONES.length];
  var s=r.stock;if(s&&Object.keys(s).length){p.out=p.sz.filter(function(z){return p.col.every(function(c,ci){return !(Number(s[ci+"|"+z])>0)})})}else p.out=p.out||[];if(p.preorder)p.out=[];
  p.stock=s;return p});
 P.length=0;list.forEach(function(p){P.push(p)});Object.keys(byId).forEach(function(k){delete byId[k]});P.forEach(function(p){byId[p.id]=p});
}
Promise.all([get("products?select=*&active=eq.true&order=sort.asc"),get("settings?select=value&key=eq.site"),rpc("get_reviews")]).then(function(res){
 var rows=res[0],st=res[1];
 if(res[2]&&typeof res[2]==="object"){window.REVIEWS=res[2];try{localStorage.setItem("cm_rv",JSON.stringify(res[2]))}catch(e){}}
 if(st&&st[0])applySettings(st[0].value);
 if(!rows||!rows.length)return;
 var now=JSON.stringify(rows),saved=false;
 try{localStorage.setItem("cm_prod",now);saved=true}catch(e){}
 /* the page is already on screen with something older: draw it again with today's products */
 if(late){if(saved&&now!==raw&&!/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName))location.reload();return}
 use(rows);
}).catch(function(){}).then(function(){clearTimeout(timer);go()});
})();
/* Photos whose own backdrop is not the soft grey (pinkish, beige...) get that backdrop recoloured to the card grey automatically. */
(function(){
var G=[241,241,240],done={},mem={};
function fix(img){
 var src=img.currentSrc||img.src;if(!src||img.getAttribute("data-bg")||/^data:/.test(src))return;
 img.setAttribute("data-bg","1");
 if(mem[src]){img.src=mem[src];return}
 var o=new Image();o.crossOrigin="anonymous";
 o.onload=function(){try{
  var W=o.naturalWidth,H=o.naturalHeight;if(!W||!H)return;var k=Math.min(1,640/Math.max(W,H)),w=Math.max(8,Math.round(W*k)),h=Math.max(8,Math.round(H*k));
  var c=document.createElement("canvas");c.width=w;c.height=h;var x=c.getContext("2d");x.drawImage(o,0,0,w,h);
  var d=x.getImageData(0,0,w,h),a=d.data,e=[],t=Math.max(2,Math.round(Math.min(w,h)*.02));
  function pk(px,py){var i=(py*w+px)*4;return[a[i],a[i+1],a[i+2]]}
  var pts=[];for(var s=0;s<w;s+=Math.max(1,w>>4)){pts.push(pk(s,t),pk(s,h-1-t))}for(s=0;s<h;s+=Math.max(1,h>>4)){pts.push(pk(t,s),pk(w-1-t,s))}
  var m=[0,0,0];pts.forEach(function(p){for(var j=0;j<3;j++)m[j]+=p[j]/pts.length});
  var bad=0;pts.forEach(function(p){if(Math.abs(p[0]-m[0])+Math.abs(p[1]-m[1])+Math.abs(p[2]-m[2])>16)bad++});
  if(bad>0)return;                                    /* only perfectly flat backdrops: gradients, studios and scenes are never touched */
  var df=Math.abs(m[0]-G[0])+Math.abs(m[1]-G[1])+Math.abs(m[2]-G[2]);
  if(df<14||Math.min(m[0],m[1],m[2])>=244)return;     /* already grey or white (white blends by itself) */
  /* the middle of the photo must look clearly different from the backdrop, otherwise the product could be washed out */
  var cs=0,cn=0;for(var yy=Math.floor(h*.4);yy<h*.6;yy+=2)for(var xx=Math.floor(w*.4);xx<w*.6;xx+=2){var ii=(yy*w+xx)*4,r0=a[ii]-m[0],g0=a[ii+1]-m[1],b0=a[ii+2]-m[2];cs+=Math.sqrt(r0*r0+g0*g0+b0*b0);cn++}
  if(cs/cn<80)return;
  for(var i=0;i<a.length;i+=4){var dr=a[i]-m[0],dg=a[i+1]-m[1],db=a[i+2]-m[2],dd=Math.sqrt(dr*dr+dg*dg+db*db),al=(dd-12)/28;al=al<0?0:al>1?1:al;
   a[i]=G[0]*(1-al)+a[i]*al;a[i+1]=G[1]*(1-al)+a[i+1]*al;a[i+2]=G[2]*(1-al)+a[i+2]*al}
  x.putImageData(d,0,0);var u=c.toDataURL("image/jpeg",.92);mem[src]=u;img.style.mixBlendMode="normal";img.src=u;
 }catch(err){}};
 o.src=src;
}
var q=0;function scan(){q=0;[].forEach.call(document.querySelectorAll(".card .ph img,.gal-main img,.gal-thumbs img"),function(i){if(i.complete&&i.naturalWidth)fix(i);else if(!i.__bgl){i.__bgl=1;i.addEventListener("load",function(){fix(i)},{once:true})}})}
function sch(){if(!q){q=1;setTimeout(scan,60)}}
try{new MutationObserver(sch).observe(document.documentElement,{childList:true,subtree:true})}catch(e){}sch();
})();
