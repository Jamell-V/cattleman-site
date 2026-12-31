/* start downloading the first pictures of the last-seen products before anything else runs */
(function(){try{var c=JSON.parse(localStorage.getItem("cm_prod")||"[]"),n=0,seen={};if(!c.length)return;c.slice(0,12).forEach(function(r){var d=r.data||{},cols=d.col||[],st=r.stock||{},ci=0;if(!d.preorder&&st&&Object.keys(st).length){for(var k=0;k<cols.length;k++){var ok=Object.keys(st).some(function(key){return key.indexOf(k+"|")===0&&Number(st[key])>0});if(ok){ci=k;break}}}var u=((cols[ci]||{}).img||[])[0]||((cols[0]||{}).img||[])[0];if(u&&!seen[u]&&n<10){seen[u]=1;n++;var x=document.createElement("link");x.rel="preload";x.as="image";x.href=u;if(n<=6)x.setAttribute("fetchpriority","high");document.head.appendChild(x)}})}catch(e){}try{var bn=JSON.parse(localStorage.getItem("cm_bn")||"[]").filter(function(u){return!/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u)}).slice(0,3);bn.forEach(function(u,j){var x=document.createElement("link");x.rel="preload";x.as="image";x.href=u;if(!j)x.setAttribute("fetchpriority","high");document.head.appendChild(x)})}catch(e){}})();
/* Back button returns to the same spot on every page; category titles wait for the real font so they never jump in size */
(function(){try{
 var de=document.documentElement,fr=function(){de.classList.add("fr")};
 try{if(document.fonts&&document.fonts.load){Promise.race([Promise.all([document.fonts.load("600 40px 'Barlow Condensed'"),document.fonts.load("400 40px 'DM Serif Display'")]),new Promise(function(r){setTimeout(r,900)})]).then(fr,fr)}else fr()}catch(e){fr()}
 var key="cm_sy:"+location.pathname+location.search,save=function(){try{sessionStorage.setItem(key,String(Math.round(window.pageYOffset||0)))}catch(e){}},tm=0;
 window.addEventListener("scroll",function(){if(tm)return;tm=setTimeout(function(){tm=0;save()},120)},{passive:true});
 window.addEventListener("pagehide",save);document.addEventListener("visibilitychange",function(){if(document.hidden)save()});
 var nav=(performance.getEntriesByType&&performance.getEntriesByType("navigation")[0])||{},bf=nav.type==="back_forward";
 if(bf){var tgt=0;try{tgt=+sessionStorage.getItem(key)||0}catch(e){}
  if(tgt>0){try{history.scrollRestoration="manual"}catch(e){}
   var t0=Date.now(),stop=false,halt=function(){stop=true};["wheel","touchstart","keydown"].forEach(function(ev){window.addEventListener(ev,halt,{passive:true,once:true})});
   (function tick(){if(stop)return;var h=document.documentElement.scrollHeight;if(h>=tgt+window.innerHeight-2||Date.now()-t0>6000){window.scrollTo(0,tgt);if(h>=tgt+window.innerHeight-2){setTimeout(function(){if(!stop)window.scrollTo(0,tgt)},250);return}return}setTimeout(tick,80)})()}}
}catch(e){}})();
(function(){try{if(!document.querySelector('link[href*="Barlow"]')){var k=document.createElement("link");k.rel="stylesheet";k.href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=DM+Serif+Display&display=swap";document.head.appendChild(k)}}catch(e){}})();
/* Tablet/PC top row carries every item the phone menu has (hidden on phones by CSS) */
(function(){try{
 var nv=document.querySelector("header.site nav.main");if(!nv)return;var B=window.BASE||"";
 function add(h,t,k,before){var a=document.createElement("a");a.className="wide-only";a.href=B+h;a.textContent=t;a.setAttribute("data-nav",k);nv.insertBefore(a,before)}
 var men=nv.querySelector('[data-nav="men"]');
 add("collections/all.html","New Arrivals","newArr",men);add("collections/best-sellers.html","Best Sellers","best",men);add("collections/preorder.html","Pre-order","pre",null);
}catch(e){}})();

/* Desktop drop-down menus under Men and Women (hover, focus or tap). Phones keep the simple links. */
(function(){try{
 var hd=document.querySelector("header.site");if(!hd||!window.CATS)return;
 var B=window.BASE||"",pn=document.createElement("div");pn.className="mm";pn.setAttribute("role","region");pn.hidden=true;hd.appendChild(pn);
 function L(h,t){return '<a href="'+B+h+'">'+t+'</a>'}
 function build(g,label){
  var cats=CATS.filter(function(c){return c.id!=="kids"});
  var col1='<div class="mc"><h4>Shop '+label+'</h4>'+L("collections/"+g+".html","Shop all "+label)+L("collections/best-sellers.html","Best sellers")+L("collections/preorder.html","Pre-order")+'</div>';
  var col2='<div class="mc"><h4>Categories</h4>'+cats.map(function(c){return L("collections/"+c.id+".html",c.n)}).join("")+'</div>';
  var feat=cats.map(function(c){return '<a class="mf" href="'+B+'collections/'+c.id+'.html"><span'+(c.img?' style="background-image:url(\''+B+c.img+'\')"':"")+'></span><b>'+c.s+'</b></a>'}).join("");
  return '<div class="mi">'+col1+col2+'<div class="mc mfs"><h4>Featured</h4><div class="mfr">'+feat+'</div></div></div>'}
 var cur=null,t;
 function open(a){clearTimeout(t);var g=a.getAttribute("data-nav");if(g!=="men"&&g!=="women")return close();
  if(cur!==g){pn.innerHTML=build(g,a.textContent.trim());cur=g}pn.hidden=false;[].forEach.call(hd.querySelectorAll("nav.main a"),function(x){x.classList.toggle("mo",x===a)})}
 function close(){clearTimeout(t);t=setTimeout(function(){pn.hidden=true;cur=null;[].forEach.call(hd.querySelectorAll("nav.main a.mo"),function(x){x.classList.remove("mo")})},120)}
 [].forEach.call(hd.querySelectorAll("nav.main a"),function(a){
  a.addEventListener("mouseenter",function(){if(innerWidth>=900)open(a)});
  a.addEventListener("focus",function(){if(innerWidth>=900)open(a)})});
 hd.addEventListener("mouseleave",close);pn.addEventListener("mouseenter",function(){clearTimeout(t)});
 document.addEventListener("keydown",function(e){if(e.key==="Escape"){pn.hidden=true;cur=null}});
 addEventListener("resize",function(){if(innerWidth<900){pn.hidden=true;cur=null}});
}catch(e){}})();

/* Phone header: menu button + drawer, user icon, no extra icons */
(function(){try{
 var hd=document.querySelector("header.site"),bar=hd&&hd.querySelector(".hbar");if(!bar||!window.CATS)return;var B=window.BASE||"";
 var ic=function(d){return '<svg class="ico" viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>'};
 var mb=document.createElement("button");mb.className="iconbtn hmenu";mb.setAttribute("aria-label","Open menu");mb.setAttribute("aria-expanded","false");mb.innerHTML=ic('<path d="M4 7h16M4 12h16M4 17h16"/>');bar.insertBefore(mb,bar.firstChild);
 var ha=bar.querySelector(".hact"),u=document.createElement("button");u.className="iconbtn huser";u.id="hUser";u.setAttribute("aria-label","Account");u.innerHTML=ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.400 3.600-7 8-7s8 2.600 8 7"/>');
 var cart=ha&&ha.querySelector("#hCart");if(ha)ha.insertBefore(u,cart||null);
 var L=function(h,t,c){return '<a class="'+(c||"")+'" href="'+B+h+'">'+t+'</a>'};
 var d=document.createElement("div");d.className="drw";d.hidden=true;
 var AR='<svg class="darr" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>';
 var LA=function(h,t,a,k){return '<a href="'+B+h+'"'+(k?' data-nav="'+k+'"':'')+'>'+t+(a?AR:"")+'</a>'};
 d.innerHTML='<div class="dscrim"></div><aside class="dpan" role="dialog" aria-label="Menu"><div class="dtop"><button class="dx" aria-label="Close menu"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'+
  '<nav class="dnav">'+LA("","Home",0,"home")+LA("collections/all.html","New Arrivals",0,"newArr")+LA("collections/best-sellers.html","Best Sellers",0,"best")+LA("collections/men.html","Men",1,"men")+LA("collections/women.html","Women",1,"women")+LA("collections/kids.html","Kids",1,"kids")+LA("collections/preorder.html","Pre-order",0,"pre")+'</nav>'+
  '<div class="dlog"><button type="button" class="dlb" id="dLogin">Log in</button><button type="button" class="dlc" id="dCreate">Create an account</button></div></aside>';
 document.body.appendChild(d);
 function op(){d.hidden=false;document.body.classList.add("lock");mb.setAttribute("aria-expanded","true");requestAnimationFrame(function(){d.classList.add("on")})}
 function cl(){d.classList.remove("on");mb.setAttribute("aria-expanded","false");document.body.classList.remove("lock");setTimeout(function(){d.hidden=true},260)}
 mb.addEventListener("click",op);d.querySelector(".dscrim").addEventListener("click",cl);d.querySelector(".dx").addEventListener("click",cl);
 d.addEventListener("click",function(e){var a=e.target.closest("a");if(a&&a.getAttribute("href").charAt(0)!=="#")setTimeout(cl,50)});
 function acct(m){cl();setTimeout(function(){var b=document.getElementById("hUser");if(!b)return;b.click();if(m==="signup"&&!window.CM_USER)setTimeout(function(){var t=document.querySelector('.acc [data-m="signup"]');if(t)t.click()},60)},280)}
 d.querySelector("#dLogin").addEventListener("click",function(){acct("login")});d.querySelector("#dCreate").addEventListener("click",function(){acct("signup")});
 var dl=d.querySelector(".dlog");function lab(){var u=window.CM_USER;d.querySelector("#dLogin").textContent=u?"My account":"Log in";d.querySelector("#dCreate").style.display=u?"none":""}
 mb.addEventListener("click",lab);
 document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!d.hidden)cl()});
}catch(e){}})();

/* Customer accounts: create account / log in (stored in Supabase through safe functions, passwords are hashed) */
(function(){try{
 var C=window.CATTLEMAN||{},btn=document.getElementById("hUser");if(!btn)return;
 var ls={g:function(k){try{return localStorage.getItem(k)}catch(e){return null}},s:function(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
 var tok=ls.g("cm_ct"),usr=null;try{usr=JSON.parse(ls.g("cm_cu")||"null")}catch(e){}
 function rpc(fn,body){if(!C.supabaseUrl||!C.anonKey)return Promise.reject(new Error("off"));var h={apikey:C.anonKey,"Content-Type":"application/json"};if(C.anonKey.indexOf("sb_")!==0)h.Authorization="Bearer "+C.anonKey;
  return fetch(C.supabaseUrl+"/rest/v1/rpc/"+fn,{method:"POST",headers:h,body:JSON.stringify(body)}).then(function(r){if(!r.ok)throw new Error("net");return r.json()})}
 function esc(x){return String(x==null?"":x).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
 function mark(){btn.classList.toggle("in",!!usr);btn.setAttribute("aria-label",usr?"Account: "+usr.name:"Log in or create account");window.CM_USER=usr}
 mark();
 if(tok)rpc("cust_me",{t:tok}).then(function(r){if(r&&r.error){tok=null;usr=null;ls.s("cm_ct",null);ls.s("cm_cu",null)}else if(r&&r.email){usr=r;ls.s("cm_cu",JSON.stringify(r))}mark()}).catch(function(){});
 var ov=document.createElement("div");ov.className="acc";ov.hidden=true;document.body.appendChild(ov);var mode="login";
 function close(){ov.classList.remove("on");document.body.classList.remove("lock");setTimeout(function(){ov.hidden=true},220)}
 function open(){draw();ov.hidden=false;document.body.classList.add("lock");requestAnimationFrame(function(){ov.classList.add("on")})}
 function draw(msg){
  var h='<div class="ascrim" data-x></div><div class="apan" role="dialog" aria-label="Account"><button class="ax" data-x aria-label="Close">×</button>';
  if(usr){h+='<div class="aavw"><label class="aav'+(usr.photo?' has':'')+'" aria-label="Change profile picture"'+(usr.photo?' style="background-image:url(\''+usr.photo+'\')"':'')+'>'+(usr.photo?'':esc((usr.name||"?").charAt(0).toUpperCase()))+'<span class="acam"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></span><input type="file" id="aPh" accept="image/*" hidden></label><div class="aphl"><label for="aPh" class="alink">'+(usr.photo?'Change photo':'Add profile photo')+'</label>'+(usr.photo?'<button type="button" class="alink" id="aPhX">Remove</button>':'')+'</div></div><h3>Hi, '+esc((usr.name||"").split(" ")[0])+'</h3><p class="asub">'+esc(usr.email)+'</p>'+
   '<form id="aProf" novalidate><label>Your name<input id="aN" value="'+esc(usr.name)+'" maxlength="60" autocomplete="name"></label><label>Phone number<input id="aP" value="'+esc(usr.phone||"")+'" maxlength="30" inputmode="tel" autocomplete="tel" placeholder="e.g. 0977 000000"></label><p class="aer" id="aE">'+(msg||"")+'</p><button class="abtn" type="submit">Save details</button></form><button class="alink" id="aOut">Log out</button>'}
  else{h+='<h3>'+(mode==="login"?"Welcome back":"Create your account")+'</h3><p class="asub">'+(mode==="login"?"Log in to your CATTLEMAN account.":"Save your details for faster ordering.")+'</p>'+
   '<div class="atabs"><button type="button" data-m="login" class="'+(mode==="login"?"on":"")+'">Log in</button><button type="button" data-m="signup" class="'+(mode==="signup"?"on":"")+'">Create account</button></div>'+
   '<form id="aForm" novalidate>'+(mode==="signup"?'<label>Full name<input id="aN" maxlength="60" autocomplete="name"></label><label>Phone number<input id="aP" maxlength="30" inputmode="tel" autocomplete="tel" placeholder="e.g. 0977 000000"></label>':'')+
   '<label>Email<input id="aM" type="email" maxlength="120" autocomplete="email" inputmode="email"></label><label>Password<input id="aW" type="password" maxlength="72" autocomplete="'+(mode==="login"?"current-password":"new-password")+'" placeholder="'+(mode==="signup"?"At least 6 characters":"")+'"></label>'+
   '<p class="aer" id="aE">'+(msg||"")+'</p><button class="abtn" type="submit">'+(mode==="login"?"Log in":"Create account")+'</button></form>'+(mode==="login"?'<p class="anote">Forgot your password? Message us on WhatsApp and we will help you.</p>':'')}
  ov.innerHTML=h+'</div>'}
 function err(m){var e=document.getElementById("aE");if(e)e.textContent=m}
 function session(r){tok=r.token;usr={name:r.name,email:r.email,phone:r.phone||"",photo:r.photo||""};ls.s("cm_ct",tok);ls.s("cm_cu",JSON.stringify(usr));mark();draw()}
 function savePh(p){var n=document.getElementById("aN"),ph=document.getElementById("aP");return rpc("cust_update",{r:{t:tok,name:(n?n.value.trim():usr.name)||usr.name,phone:ph?ph.value.trim():(usr.phone||""),photo:p}}).then(function(r){if(r&&r.error){err("Please log in again.");return}usr=r;ls.s("cm_cu",JSON.stringify(r));mark();draw(p?"Photo saved.":"Photo removed.")}).catch(function(){err("Could not save the photo. Check your connection.")})}
 ov.addEventListener("change",function(e){var i=e.target;if(i.id!=="aPh"||!i.files||!i.files[0])return;var f=i.files[0],u=URL.createObjectURL(f),im=new Image();im.onload=function(){var S=360,c=document.createElement("canvas");c.width=c.height=S;var x=c.getContext("2d");x.imageSmoothingQuality="high";var m=Math.min(im.width,im.height),sx=(im.width-m)/2,sy=(im.height-m)/2;x.drawImage(im,sx,sy,m,m,0,0,S,S);URL.revokeObjectURL(u);var d=c.toDataURL("image/jpeg",.88);savePh(d)};im.onerror=function(){err("Could not read that picture.")};im.src=u});
 ov.addEventListener("click",function(e){var t=e.target;if(t.hasAttribute("data-x")){close();return}
  if(t.dataset&&t.dataset.m){mode=t.dataset.m;draw();return}
  if(t.id==="aPhX"){savePh("");return}
  if(t.id==="aOut"){rpc("cust_logout",{t:tok}).catch(function(){});tok=null;usr=null;ls.s("cm_ct",null);ls.s("cm_cu",null);mark();mode="login";draw()}});
 ov.addEventListener("submit",function(e){e.preventDefault();var f=e.target,b=f.querySelector(".abtn");
  if(f.id==="aProf"){b.disabled=true;rpc("cust_update",{r:{t:tok,name:document.getElementById("aN").value.trim(),phone:document.getElementById("aP").value.trim()}}).then(function(r){b.disabled=false;if(r&&r.error){err("Please log in again.");return}usr=r;ls.s("cm_cu",JSON.stringify(r));mark();draw("Saved.")}).catch(function(){b.disabled=false;err("Could not save. Check your connection.")});return}
  var m=(document.getElementById("aM").value||"").trim(),w=document.getElementById("aW").value||"",nm=mode==="signup"?document.getElementById("aN").value.trim():"",ph=mode==="signup"?document.getElementById("aP").value.trim():"";
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m))return err("Enter a valid email address.");
  if(mode==="signup"&&nm.length<2)return err("Enter your name.");
  if(w.length<6)return err(mode==="signup"?"Password must be at least 6 characters.":"Enter your password.");
  b.disabled=true;b.textContent="Please wait...";
  rpc(mode==="login"?"cust_login":"cust_signup",{r:{email:m,password:w,name:nm,phone:ph}}).then(function(r){
   if(r&&r.token){session(r);return}b.disabled=false;b.textContent=mode==="login"?"Log in":"Create account";
   err(r&&r.error==="exists"?"That email already has an account. Try logging in.":r&&r.error==="bad"?"Wrong email or password.":"Something went wrong. Try again.")}).catch(function(e){b.disabled=false;b.textContent=mode==="login"?"Log in":"Create account";err(e&&e.message==="off"?"Accounts are not available yet.":"Accounts are not set up yet. Please try again later.")})});
 document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!ov.hidden)close()});
 btn.addEventListener("click",function(){open()});
}catch(e){}})();
/* On phones, hand WhatsApp and social links straight to their apps. Opening them in a new tab flashes a small box. */
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest('a[target="_blank"]');
 if(a&&window.matchMedia&&matchMedia("(pointer:coarse)").matches&&/^https:\/\/(www\.)?(wa\.me|api\.whatsapp\.com|instagram\.com|facebook\.com|tiktok\.com)\//i.test(a.href))a.removeAttribute("target")},true);
/* Loads live products and site settings from Supabase (when configured), saves WhatsApp orders, then starts the store. */
(function(){
var C=window.CATTLEMAN||{},on=!!(C.supabaseUrl&&C.anonKey),started=false;
try{if(on){var pc=document.createElement("link");pc.rel="preconnect";pc.href=C.supabaseUrl;pc.crossOrigin="";document.head.appendChild(pc)}}catch(e){}
/* above-the-fold photos load right away instead of waiting to scroll */
(function(){var q=0;function eg(){q=0;var n=0;[].forEach.call(document.querySelectorAll("#grid img[loading=lazy],#cats img[loading=lazy],.tile img[loading=lazy],.story-art img[loading=lazy]"),function(i){if(n++<60){i.loading="eager";i.decoding="sync";i.setAttribute("fetchpriority","high")}})}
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
var timer=setTimeout(function(){try{var c=localStorage.getItem("cm_prod");if(c){use(JSON.parse(c));raw=c}}catch(e){}late=true;try{var cs=localStorage.getItem("cm_site");if(cs)applySettings(JSON.parse(cs))}catch(e){}go()},(function(){try{return (localStorage.getItem("cm_prod")||"").length>20?0:7000}catch(e){return 7000}})());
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
 var n=s.nav||{};[].forEach.call(document.querySelectorAll("[data-nav]"),function(a){var k=a.getAttribute("data-nav");if(n[k]){var sv=a.querySelector(".darr");a.textContent=n[k];if(sv)a.appendChild(sv)}if(n[k+"Hide"])a.style.display="none"});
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
 if(res[2]&&typeof res[2]==="object"){window.REVIEWS=res[2];try{localStorage.setItem("cm_rv",JSON.stringify(res[2]))}catch(e){}try{window.renderRvSlider&&window.renderRvSlider()}catch(e){}}
 if(st&&st[0]){applySettings(st[0].value);try{localStorage.setItem("cm_site",JSON.stringify(st[0].value))}catch(e){}}
 if(!rows||!rows.length)return;
 var now=JSON.stringify(rows),saved=false;
 try{localStorage.setItem("cm_prod",now);saved=true}catch(e){}
 /* the page is already on screen with something older: draw it again with today's products */
 if(late){if(saved&&now!==raw&&!/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName))location.reload();return}
 use(rows);
}).catch(function(){}).then(function(){clearTimeout(timer);go()});
})();

/* Collection pages: Tecovas-style Filter / Sort / results bar */
(function(){try{var h=document.querySelector("#shop .shead h1"),tb=document.querySelector("#shop .toolbar"),fb=document.getElementById("fbtn"),ct=document.querySelector("#shop .count");if(!h||!tb||!fb)return;
 var sb=document.createElement("button");sb.type="button";sb.className="sortb";sb.textContent="Sort";sb.addEventListener("click",function(){fb.click()});tb.appendChild(sb);if(ct)tb.appendChild(ct)}catch(e){}})();

/* Home page: customer reviews slide one at a time, every 8 seconds */
(function(){try{
 var sec=document.getElementById("rvslide");if(!sec)return;
 var trk=document.getElementById("rvTrk"),dots=document.getElementById("rvDots"),vp=sec.querySelector(".rvvp"),cur=0,n=0,tm=null,sig="";
 function esc(x){return String(x==null?"":x).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
 function stars(r){var h="";for(var i=1;i<=5;i++)h+='<i class="'+(r>=i?"f":"e")+'"></i>';return '<span class="stars" aria-label="'+r+' out of 5">'+h+'</span>'}
 function go(k,keep){cur=(k+n)%n;trk.style.transform="translateX(-"+cur*100+"%)";var d=dots.children;for(var i=0;i<d.length;i++)d[i].classList.toggle("on",i===cur);if(!keep)start()}
 function start(){clearInterval(tm);if(n>1)tm=setInterval(function(){if(!document.hidden)go(cur+1,1)},8000)}
 window.renderRvSlider=function(){
  var R=window.REVIEWS||{},P=window.P||[],nm={};P.forEach(function(p){nm[p.id]=p.n});
  var all=[];Object.keys(R).forEach(function(pid){(R[pid]||[]).forEach(function(r){if(r&&r.rating)all.push({r:r,p:nm[pid]||"",pid:pid})})});
  all.sort(function(a,b){return new Date(b.r.at)-new Date(a.r.at)});
  var key=JSON.stringify(all.map(function(x){return x.r.id}));if(key===sig)return;sig=key;
  n=all.length;sec.hidden=!n;if(!n){clearInterval(tm);return}
  trk.innerHTML=all.map(function(x){var r=x.r;return '<article class="rvc"><a class="rvbx rvlink" href="product.html?id='+encodeURIComponent(x.pid)+'#rv-'+encodeURIComponent(r.id)+'" aria-label="Open this review on the product page">'+stars(r.rating)+(r.body?'<p>“'+esc(r.body)+'”</p>':'')+'<b>'+esc(r.name)+'</b>'+(x.p?'<small>on '+esc(x.p)+'</small>':'')+'<span class="rvgo">See it on the product page →</span></a></article>'}).join("");
  dots.innerHTML=n>1?all.map(function(x,i){return '<button type="button" aria-label="Review '+(i+1)+'"></button>'}).join(""):"";
  cur=0;go(0)};
 dots.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;go([].indexOf.call(dots.children,b))});
 var x0=null;vp.addEventListener("touchstart",function(e){x0=e.touches[0].clientX},{passive:true});
 vp.addEventListener("touchend",function(e){if(x0==null)return;var dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>40){sw=Date.now();go(cur+(dx<0?1:-1))}});
 var sw=0;trk.addEventListener("click",function(e){if(Date.now()-sw<400)e.preventDefault()},true);
 window.renderRvSlider();setTimeout(window.renderRvSlider,1500);
}catch(e){}})();

/* Favourites: heart in the header opens everything the customer has loved (kept apart from the bag) */
(function(){try{
 var ha=document.querySelector("header.site .hact");if(!ha)return;var B=window.BASE||"";
 var b=document.createElement("button");b.className="iconbtn hfav";b.id="hFav";b.setAttribute("aria-label","Favourites");
 b.innerHTML='<svg class="ico" viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.500-4.600-9.200-9.300C1.700 8 3.400 4.800 6.700 4.800c2 0 3.600 1.100 5.300 3 1.700-1.900 3.300-3 5.300-3 3.300 0 5 3.200 3.900 6.400-1.700 4.700-9.200 9.300-9.200 9.300z"/></svg><span class="fbadge" data-n="0">0</span>';
 var u=document.getElementById("hUser");ha.insertBefore(b,u||document.getElementById("hCart")||null);
 var ov=document.createElement("div");ov.className="fvw";ov.hidden=true;document.body.appendChild(ov);
 function wish(){try{return JSON.parse(localStorage.getItem("cm_wish")||"[]")||[]}catch(e){return[]}}
 function esc(x){return String(x==null?"":x).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
 function money(n){return "ZMW "+Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,",")}
 var SEL={};
 function items(){var w=wish(),P=window.P||[];return w.map(function(id){return P.filter(function(p){return p.id===id})[0]}).filter(Boolean)}
 function badge(){var n=items().length,s=b.querySelector(".fbadge");s.textContent=n;s.dataset.n=n}
 function draw(){var l=items();ov.innerHTML='<div class="fvs"></div><section class="fvp" role="dialog" aria-label="Favourites"><div class="fvh"><h3>Favourites</h3><button class="fvx" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'+
  (l.length?'<div class="fvl">'+l.map(function(p){var ci=0,k,od=(window.cmColOrd&&p.col)?window.cmColOrd(p):[];for(var j=0;j<(od.length?od.length:(p.col||[]).length);j++){k=od.length?od[j]:j;if(p.col[k].img&&p.col[k].img[0]){ci=k;break}}
   var c=(p.col&&p.col[ci])||{},raw=c.img&&c.img[0]?c.img[0]:(typeof c.img==="string"?c.img:""),im=raw?(/^(https?:)?\/\//.test(raw)||raw.indexOf("data:")===0?raw:B+raw):"";
   var out=p.out||[],sz=(p.sz||[]).filter(function(s){return !c.sz||c.sz.indexOf(s)>-1}),many=sz.length>1,sel=SEL[p.id]||"";
   var chips=many?'<div class="fvsz">'+sz.map(function(s){var o=out.indexOf(s)>-1&&!p.preorder;return '<button type="button" class="fvs1" data-fsz="'+esc(p.id)+'" data-v="'+esc(s)+'" aria-pressed="'+(sel===s)+'"'+(o?' disabled':'')+'>'+esc(s)+'</button>'}).join("")+'</div>':'';
   return '<div class="fvi"><a class="fvim" href="'+B+'products/'+p.id+'.html">'+(im?'<img src="'+esc(im)+'" alt="" loading="lazy">':'')+'</a><div class="fvt"><a href="'+B+'products/'+p.id+'.html"><b>'+esc(p.n)+'</b></a><span>'+money(p.price)+'</span>'+chips+'<button type="button" class="fvadd" data-fadd="'+esc(p.id)+'" data-ci="'+ci+'">Add to bag</button></div><button class="fvr" data-rm="'+esc(p.id)+'" aria-label="Remove from favourites"><svg viewBox="0 0 24 24" width="26" height="26" fill="#c0392b" stroke="#c0392b" stroke-width="1.6" stroke-linejoin="round"><path d="M12 20.500s-7.500-4.600-9.200-9.300C1.700 8 3.400 4.800 6.700 4.800c2 0 3.600 1.100 5.300 3 1.700-1.900 3.300-3 5.300-3 3.300 0 5 3.200 3.900 6.400-1.700 4.700-9.200 9.300-9.200 9.300z"/></svg></button></div>'}).join("")+'</div>':
   '<div class="fve"><b>No favourites yet</b>Tap the heart on any product and it will be saved here.</div>')+'</section>'}
 function open(){draw();ov.hidden=false;document.body.classList.add("lock");requestAnimationFrame(function(){ov.classList.add("on")})}
 function close(){ov.classList.remove("on");document.body.classList.remove("lock");setTimeout(function(){ov.hidden=true},240)}
 b.addEventListener("click",open);
 ov.addEventListener("click",function(e){var t=e.target;if(t.classList.contains("fvs")||t.closest(".fvx")){close();return}
  var fz=t.closest("[data-fsz]");if(fz){SEL[fz.dataset.fsz]=fz.dataset.v;draw();return}
  var fa=t.closest("[data-fadd]");if(fa){var pid=fa.dataset.fadd,pp=items().filter(function(x){return x.id===pid})[0];if(!pp)return;var szs=(pp.sz||[]),size=szs.length===1?szs[0]:(SEL[pid]||"");
   if(szs.length>1&&!size){fa.textContent="Choose a size first";fa.classList.add("need");setTimeout(function(){fa.textContent="Add to bag";fa.classList.remove("need")},1600);return}
   if(window.cmAddToCart){window.cmAddToCart(pid,+fa.dataset.ci||0,size,1,true);fa.textContent="Added to bag \u2713";fa.classList.add("done");setTimeout(function(){fa.textContent="Add to bag";fa.classList.remove("done")},1600)}return}
  var r=t.closest("[data-rm]");if(r){var id=r.dataset.rm,w=wish(),i=w.indexOf(id);if(i>-1){w.splice(i,1);try{localStorage.setItem("cm_wish",JSON.stringify(w))}catch(x){}}
   [].forEach.call(document.querySelectorAll('[data-heart="'+id+'"]'),function(h){h.setAttribute("aria-pressed","false")});badge();draw();return}
  if(t.closest("a"))setTimeout(close,50)});
 document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!ov.hidden)close()});
 /* update count after any heart tap on the page */
 document.addEventListener("click",function(e){if(e.target.closest("[data-heart]"))setTimeout(function(){badge();if(!ov.hidden)draw()},60)});
 badge();setTimeout(badge,1200);setTimeout(badge,3500);
}catch(e){}})();

/* Newsletter sign-up: saves the email for the manager app, which sends the new-arrival emails */
(function(){try{var f=document.getElementById("nlForm");if(!f)return;var C=window.CATTLEMAN||{},msg=document.getElementById("nlMsg"),inp=document.getElementById("nlEmail"),btn=f.querySelector("button");
 try{if(localStorage.getItem("cm_nl")){msg.textContent="You are on the list. Thank you!"}}catch(e){}
 f.addEventListener("submit",function(e){e.preventDefault();var v=(inp.value||"").trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)){msg.textContent="Please enter a valid email address.";inp.focus();return}
  if(!C.supabaseUrl||!C.anonKey){msg.textContent="Sorry, sign-up is not available right now.";return}
  btn.disabled=true;msg.textContent="Subscribing...";
  var h={apikey:C.anonKey,"Content-Type":"application/json"};if(C.anonKey.indexOf("sb_")!==0)h.Authorization="Bearer "+C.anonKey;
  fetch(C.supabaseUrl+"/rest/v1/rpc/subscribe",{method:"POST",headers:h,body:JSON.stringify({p_email:v})}).then(function(r){if(!r.ok)throw new Error("net");return r.json()}).then(function(r){btn.disabled=false;
   if(r==="ok"){inp.value="";msg.textContent="Thank you! You are subscribed.";try{localStorage.setItem("cm_nl","1")}catch(e){}}else if(r==="busy")msg.textContent="Please try again in a little while.";else msg.textContent="Please enter a valid email address."})
  .catch(function(){btn.disabled=false;msg.textContent="Something went wrong. Please try again."})})}catch(e){}})();
/* Back to top: a round arrow appears at the bottom centre only when the visitor reaches the very bottom of the page */
(function(){try{var b=document.createElement("button");b.type="button";b.id="toTop";b.setAttribute("aria-label","Back to top");b.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';document.body.appendChild(b);
var on=false,tk=false;function chk(){tk=false;var d=document.documentElement,atEnd=(window.innerHeight+window.scrollY)>=d.scrollHeight-120&&d.scrollHeight>window.innerHeight*1.5;if(atEnd!==on){on=atEnd;b.classList.toggle("on",on)}}
function q(){if(!tk){tk=true;requestAnimationFrame(chk)}}
addEventListener("scroll",q,{passive:true});addEventListener("resize",q);setTimeout(chk,800);
b.addEventListener("click",function(){var r=matchMedia("(prefers-reduced-motion:reduce)").matches;window.scrollTo({top:0,behavior:r?"auto":"smooth"})})}catch(e){}})();

/* Tablet/PC banner: whole photos side by side (never cropped), the box takes their height */
(function(){try{
 var hero=document.querySelector(".hero"),art=document.getElementById("heroArt");if(!hero||!art)return;
 var start=0,shown=0,raf=0;
 function ratio(m){var w=m.naturalWidth||m.videoWidth,h=m.naturalHeight||m.videoHeight;return w&&h?w/h:0}
 function layout(){raf=0;
  var all=[].slice.call(art.querySelectorAll("img,video")),ms=all.filter(ratio);
  if(innerWidth<700||!ms.length){art.classList.remove("row");all.forEach(function(m){m.classList.remove("wp")});hero.style.removeProperty("height");hero.style.removeProperty("min-height");return}
  var W=hero.clientWidth,want=(W>=1600?4:3)*.75,page=[],sum=0;
  for(var i=0;i<ms.length&&sum<want-.2;i++){var m=ms[(start+i)%ms.length];page.push(m);sum+=ratio(m)}
  shown=page.length;art.classList.add("row");
  all.forEach(function(m){var on=page.indexOf(m)>-1;m.classList.toggle("wp",on);m.style.order=on?page.indexOf(m):"";if(m.tagName==="VIDEO"){if(on)m.play().catch(function(){});else m.pause()}});
  var H=Math.floor(Math.min(W/sum,Math.max(innerHeight,W*.45)));
  hero.style.setProperty("height",H+"px","important");hero.style.setProperty("min-height","0","important")}
 function later(){if(!raf)raf=requestAnimationFrame(layout)}
 art.addEventListener("load",later,true);art.addEventListener("loadedmetadata",later,true);
 new MutationObserver(function(){start=0;later()}).observe(art,{childList:true});
 addEventListener("resize",later);
 setInterval(function(){var n=art.querySelectorAll("img,video").length;if(innerWidth>=700&&shown&&n>shown){start=(start+shown)%n;layout()}},5000);
 layout();
}catch(e){}})();
