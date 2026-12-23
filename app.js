window.startStore=function(){
"use strict";
var RV={form:0,rating:0,photos:[],all:0,ph:{},sent:0};
/* Page context: home page by default; product pages set window.BASE ("../") and window.PRODUCT_ID before this script. */
var BASE=window.BASE||"",PRODUCT_ID=window.PRODUCT_ID||(window.PRODUCT_FROM_URL?(new URLSearchParams(location.search).get("id")||decodeURIComponent((location.pathname.split("/").pop()||"").replace(/\.html$/,""))):""),CATEGORY=window.CATEGORY||"",IS_HOME=!PRODUCT_ID&&!CATEGORY,HAS_SHOP=!PRODUCT_ID,GEN=!!(CATEGORY&&{men:1,women:1,kids:1}[CATEGORY]),IS_CAT_PAGE=!!CATEGORY&&!GEN;
if(CATEGORY==="all"){var _f=decodeURIComponent((location.pathname.split("/").pop()||"").replace(/\.html$/,""));if(_f&&_f!=="all"&&/^[a-z0-9-]+$/.test(_f)&&location.pathname.indexOf("/collections/")>-1){CATEGORY=_f;GEN=!!({men:1,women:1,kids:1}[_f]);IS_CAT_PAGE=!GEN}}
/* ---------- CONFIG: edit these ---------- */
var CONFIG={
  wa:"260766127803",                     /* WhatsApp number, country code first, no + or spaces */
  waShow:"+260 76 612 7803",
  freeOver:2500,
  delivery:[
    {id:"pickup",n:"Collect in Lusaka",p:0,note:"Free. Ready within 30 minutes"},
    {id:"lusaka",n:"Lusaka delivery",p:80,note:"Within 2 hours"},
    {id:"nation",n:"Nationwide courier",p:150,note:"1 to 2 days. Final fee confirmed on WhatsApp"}
  ],
  social:[["Instagram","https://www.instagram.com/cattleman.zm"],["Facebook","https://www.facebook.com/share/1FXRgwAmQq/"],["TikTok","https://www.tiktok.com/@cattleman_zm"]]
};
(function(s){if(!s)return;if(s.wa){CONFIG.wa=String(s.wa).replace(/\D/g,"");CONFIG.waShow=s.waShow||("+"+CONFIG.wa)}if(+s.freeOver>0)CONFIG.freeOver=+s.freeOver;if(s.feeLusaka!=null&&s.feeLusaka!=="")CONFIG.delivery[1].p=+s.feeLusaka;if(s.feeNation!=null&&s.feeNation!=="")CONFIG.delivery[2].p=+s.feeNation;[s.ig,s.fb,s.tt].forEach(function(u,i){if(u)CONFIG.social[i][1]=u})})(window.SITE_SETTINGS);
/* $() returns a harmless stand-in when an element is not on this page (home-only parts on product pages) */
var NUL=new Proxy(function(){},{get:function(t,k){return k===Symbol.toPrimitive?function(){return ""}:NUL},set:function(){return true},apply:function(){return NUL}});
var $=function(s,r){return (r||document).querySelector(s)||NUL},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var money=function(n){return "ZMW "+Number(n).toLocaleString("en-US")};

/* ---------- icons ---------- */
var I={
 search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
 bag:'<path d="M6 8h12l1 12H5L6 8z"/><path d="M9 8V6a3 3 0 016 0v2"/>',
 heart:'<path d="M12 20s-7-4.4-9-9.2C1.6 7.400 4 4.500 7 4.500c2 0 3.500 1 5 3 1.500-2 3-3 5-3 3 0 5.400 2.900 4 6.300-2 4.800-9 9.200-9 9.200z"/>',
 close:'<path d="M6 6l12 12M18 6L6 18"/>',
 arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
 filter:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
 home:'<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
 grid:'<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',
 chev:'<path d="M9 5l7 7-7 7"/>',
 wa:'<path d="M4 20l1.300-4.200A8 8 0 1112 20a8 8 0 01-3.800-.9L4 20z"/><path d="M9 9c0 3 3 6 6 6l1-1.500-2-1-1 .8c-1-.5-2-1.500-2.500-2.500l.8-1-1-2z"/>',
 check:'<path d="M5 12.500l4.500 4.500L19 7.500"/>',
 shield:'<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
 star:'<path d="M12 4l2.400 5 5.600.7-4.100 3.800 1.100 5.500L12 16.300 7 19l1.100-5.500L4 9.700 9.600 9z"/>',
 chat:'<path d="M4 5h16v11H9l-5 4z"/>',
 truck:'<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.500" r="1.800"/><circle cx="17" cy="17.500" r="1.800"/>',
 ig:'<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.500"/><circle cx="16.800" cy="7.200" r=".6"/>',
 fb:'<path d="M14 8h3V4h-3a4 4 0 00-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/>',
 tt:'<path d="M14 4v10.500a3.500 3.500 0 11-3.500-3.500M14 4c0 2.500 2 4.500 5 4.500"/>',
 c_all:'<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>',
 c_hats:'<path d="M2.500 16c0-1.500 3-2 5-2 0-4 1-8 3-8 1 0 1 1.200 2 1.200s1-1.200 2-1.200c2 0 3 4 3 8 2 0 5 .5 5 2 0 2-4.500 3-10 3s-10-1-10-3z"/>',
 c_boots:'<path d="M7 3h7l.5 9c.3 1.500 3 1.800 5.500 3.200 1 .6 1.200 1.800 1 3.300H6z"/><path d="M6 21h15"/>',
 c_shirts:'<path d="M9 3L3 6l2.500 5L8 10v11h8V10l2.500 1L21 6l-6-3c-1.500 2-4.500 2-6 0z"/>',
 c_jeans:'<path d="M7 3h10l2 18h-5l-2-11-2 11H5z"/><path d="M6.700 6.500h10.600M12 6.500V10"/>',
 c_belts:'<rect x="2" y="9" width="20" height="6" rx="1"/><rect x="6" y="6.500" width="6" height="11" rx="2"/><path d="M15 12h.01M18 12h.01"/>',
 c_acc:'<rect x="3" y="6" width="18" height="13" rx="2.500"/><path d="M3 10h18M16 14h2"/>'
};
var ic=function(n,cls){return '<svg class="ico '+(cls||'')+'" viewBox="0 0 24 24" aria-hidden="true">'+I[n]+'</svg>'};

/* ---------- product illustrations (inline SVG, colour-aware) ---------- */
function shade(h,p){var n=parseInt(h.slice(1),16),r=n>>16,g=n>>8&255,b=n&255,t=p<0?0:255,k=Math.abs(p)/100;
  r=Math.round((t-r)*k+r);g=Math.round((t-g)*k+g);b=Math.round((t-b)*k+b);return "#"+(1<<24|r<<16|g<<8|b).toString(16).slice(1)}
var UID=0;
function art(type,c,a,o){o=o||{};var u="g"+(++UID),sh=shade(c,-22),hl=shade(c,20),dk=shade(c,-45),s="";
  var head='<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">';
  if(type==="hat"){
    s='<ellipse cx="100" cy="168" rx="80" ry="8" fill="#000" opacity=".13"/>'+
    '<linearGradient id="'+u+'" x1="0" x2="1"><stop offset="0" stop-color="'+hl+'"/><stop offset=".55" stop-color="'+c+'"/><stop offset="1" stop-color="'+sh+'"/></linearGradient>'+
    '<path d="M14 132C22 112 62 114 100 114s78-2 86 18c-8 18-46 26-86 26s-78-8-86-26z" fill="'+dk+'"/>'+
    '<path d="M14 128C22 108 62 110 100 110s78-2 86 18c-8 16-46 22-86 22S22 144 14 128z" fill="url(#'+u+')"/>'+
    '<path d="M54 122C48 74 62 44 82 48Q100 60 118 48c20-4 34 26 28 74-30 10-62 10-92 0z" fill="url(#'+u+')"/>'+
    '<path d="M53 108q47 14 94 0l-1 14q-46 12-92 0z" fill="'+a+'"/><rect x="91" y="112" width="18" height="9" rx="2" fill="#dccdb0"/>'+
    '<path d="M70 62q-7 22-4 44" stroke="#fff" stroke-opacity=".22" stroke-width="3" fill="none" stroke-linecap="round"/>';
  }else if(type==="boot"){
    s='<ellipse cx="108" cy="182" rx="84" ry="7" fill="#000" opacity=".13"/>'+
    '<linearGradient id="'+u+'" x1="0" x2="1"><stop offset="0" stop-color="'+sh+'"/><stop offset=".4" stop-color="'+hl+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>'+
    '<path d="M56 160h40l-2 20H58z" fill="'+dk+'"/><path d="M56 160h132v9H56z" fill="'+dk+'"/>'+
    '<path d="M62 22h54l4 78c3 12 24 14 46 28 14 9 20 20 20 32H62z" fill="url(#'+u+')"/>'+
    '<path d="M62 22h54l.6 9q-27 14-55 0z" fill="'+sh+'"/>'+
    '<path d="M68 62q23 16 46 0" stroke="'+a+'" stroke-width="2" fill="none" stroke-dasharray="3 3"/><path d="M68 74q23 16 46 0" stroke="'+a+'" stroke-width="2" fill="none" stroke-dasharray="3 3" opacity=".7"/>'+
    '<path d="M122 106q22 18 52 32" stroke="'+a+'" stroke-width="2" fill="none" stroke-dasharray="3 3"/>'+
    '<path d="M70 24v-9h9v9M99 24v-9h9v9" stroke="'+sh+'" stroke-width="3" fill="none"/>'+
    '<path d="M150 134q22 8 28 22" stroke="#fff" stroke-opacity=".2" stroke-width="3" fill="none" stroke-linecap="round"/>';
  }else if(type==="shirt"){
    var pat="";var fill=c;
    if(o.plaid){pat='<pattern id="'+u+'" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="'+c+'"/><rect y="9" width="22" height="4" fill="'+a+'" opacity=".55"/><rect x="9" width="4" height="22" fill="'+a+'" opacity=".55"/><rect y="2" width="22" height="1.200" fill="#000" opacity=".25"/><rect x="2" width="1.200" height="22" fill="#000" opacity=".25"/></pattern>';fill="url(#"+u+")";}
    s='<ellipse cx="100" cy="186" rx="64" ry="6" fill="#000" opacity=".12"/>'+pat+
    '<path d="M72 24L100 36L128 24L176 54L158 98L140 88L140 178L60 178L60 88L42 98L24 54Z" fill="'+fill+'"/>'+
    '<path d="M72 24L100 36L128 24L176 54L158 98L140 88L140 178L60 178L60 88L42 98L24 54Z" fill="#000" opacity=".06"/>'+
    '<path d="M72 24L100 36L90 58L68 40Z" fill="'+hl+'"/><path d="M128 24L100 36L110 58L132 40Z" fill="'+hl+'"/>'+
    '<path d="M60 72L100 88L140 72" stroke="'+(o.plaid?"#000":a)+'" stroke-opacity=".5" stroke-width="2" fill="none"/>'+
    '<path d="M100 36V178" stroke="#000" stroke-opacity=".2" stroke-width="1.500"/>'+
    '<g fill="'+(o.plaid?"#f1e6d0":"#f6f0e4")+'" stroke="#000" stroke-opacity=".2" stroke-width=".6"><circle cx="100" cy="68" r="2.800"/><circle cx="100" cy="92" r="2.800"/><circle cx="100" cy="116" r="2.800"/><circle cx="100" cy="140" r="2.800"/><circle cx="100" cy="164" r="2.800"/></g>'+
    '<g fill="none" stroke="#000" stroke-opacity=".28" stroke-width="1.600"><path d="M66 102h26v22l-13 6-13-6z"/><path d="M108 102h26v22l-13 6-13-6z"/></g>'+
    '<path d="M24 54l18 44M176 54l-18 44" stroke="#000" stroke-opacity=".12" stroke-width="1.500"/>';
  }else if(type==="jeans"){
    s='<ellipse cx="100" cy="188" rx="58" ry="5" fill="#000" opacity=".12"/>'+
    '<path d="M64 20h72l16 164h-38L100 80L86 184H48z" fill="'+c+'"/>'+
    '<path d="M64 20h72l1.200 13H62.800z" fill="'+sh+'"/>'+
    '<path d="M100 33v46" stroke="'+dk+'" stroke-width="2" fill="none"/>'+
    '<g fill="none" stroke="'+a+'" stroke-width="1.600" stroke-dasharray="3 3"><path d="M66 38q4 22 26 22M134 38q-4 22-26 22M108 36v32q-2 8-8 10"/><path d="M54 176h30M116 176h30"/></g>'+
    '<circle cx="100" cy="27" r="3.500" fill="'+a+'"/>';
  }else if(type==="belt"){
    var tool=o.tooled?'<g fill="'+sh+'" opacity=".55">'+[0,1,2,3,4,5,6,7].map(function(i){return '<path d="M'+(78+i*14)+' 99l5-6 5 6-5 6z"/>'}).join("")+'</g>':"";
    s='<ellipse cx="100" cy="132" rx="86" ry="6" fill="#000" opacity=".12"/>'+
    '<path d="M16 86H182l10 13-10 13H16z" fill="'+c+'"/><path d="M16 86H182l10 13-10 0H16z" fill="#fff" opacity=".07"/>'+
    '<path d="M24 91H178M24 107H178" stroke="'+a+'" stroke-width="1.600" stroke-dasharray="3 3" fill="none"/>'+tool+
    '<g fill="'+dk+'"><circle cx="122" cy="99" r="2.800"/><circle cx="136" cy="99" r="2.800"/><circle cx="150" cy="99" r="2.800"/><circle cx="164" cy="99" r="2.800"/></g>'+
    '<rect x="20" y="70" width="48" height="58" rx="12" fill="none" stroke="#cfc8bb" stroke-width="8"/><rect x="20" y="70" width="48" height="58" rx="12" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.500"/>'+
    '<rect x="44" y="96" width="50" height="6" rx="3" fill="#cfc8bb"/>';
  }else if(type==="wallet"){
    var w=o.card?{x:46,y:62,w:108,h:76}:{x:28,y:50,w:144,h:100};
    s='<ellipse cx="100" cy="'+(w.y+w.h+14)+'" rx="'+(w.w/2)+'" ry="6" fill="#000" opacity=".12"/>'+
    '<rect x="'+(w.x+14)+'" y="'+(w.y-10)+'" width="48" height="16" rx="3" fill="#e9e1d3"/><rect x="'+(w.x+30)+'" y="'+(w.y-16)+'" width="48" height="16" rx="3" fill="#cdbfa5"/>'+
    '<rect x="'+w.x+'" y="'+w.y+'" width="'+w.w+'" height="'+w.h+'" rx="12" fill="'+c+'"/>'+
    (o.card?'':'<path d="M100 '+w.y+'v'+w.h+'" stroke="'+dk+'" stroke-opacity=".5" stroke-width="2"/>')+
    '<rect x="'+(w.x+8)+'" y="'+(w.y+8)+'" width="'+(w.w-16)+'" height="'+(w.h-16)+'" rx="7" fill="none" stroke="'+a+'" stroke-width="1.600" stroke-dasharray="3 3"/>'+
    '<circle cx="'+(w.x+w.w-30)+'" cy="'+(w.y+w.h-26)+'" r="10" fill="none" stroke="'+a+'" stroke-width="1.400"/><text x="'+(w.x+w.w-30)+'" y="'+(w.y+w.h-22.500)+'" text-anchor="middle" font-family="Nunito,Arial" font-weight="800" font-size="11" fill="'+a+'">C</text>';
  }else if(type==="bandana"){
    s='<ellipse cx="100" cy="184" rx="60" ry="5" fill="#000" opacity=".1"/>'+
    '<path d="M100 22L178 100L100 178L22 100Z" fill="'+c+'"/><path d="M100 22L178 100L22 100Z" fill="#fff" opacity=".08"/>'+
    '<path d="M100 36L164 100L100 164L36 100Z" fill="none" stroke="'+a+'" stroke-width="2" stroke-dasharray="3 4"/>'+
    '<circle cx="100" cy="100" r="22" fill="none" stroke="'+a+'" stroke-width="2"/><circle cx="100" cy="100" r="8" fill="'+a+'" opacity=".8"/>'+
    '<g fill="'+a+'" opacity=".85"><circle cx="100" cy="52" r="4"/><circle cx="148" cy="100" r="4"/><circle cx="100" cy="148" r="4"/><circle cx="52" cy="100" r="4"/><circle cx="126" cy="74" r="3"/><circle cx="74" cy="74" r="3"/><circle cx="126" cy="126" r="3"/><circle cx="74" cy="126" r="3"/></g>';
  }else if(type==="bolo"){
    s='<ellipse cx="100" cy="184" rx="40" ry="5" fill="#000" opacity=".1"/>'+
    '<path d="M62 26C58 90 72 118 100 118s42-28 38-92" fill="none" stroke="'+c+'" stroke-width="4.500" stroke-linecap="round"/>'+
    '<path d="M100 118L86 168M100 118L114 168" stroke="'+c+'" stroke-width="4.500" stroke-linecap="round"/>'+
    '<rect x="80" y="166" width="12" height="14" rx="3" fill="#cfc8bb" transform="rotate(14 86 173)"/><rect x="108" y="166" width="12" height="14" rx="3" fill="#cfc8bb" transform="rotate(-14 114 173)"/>'+
    '<circle cx="100" cy="76" r="22" fill="#cfc8bb"/><circle cx="100" cy="76" r="16" fill="'+a+'"/><circle cx="100" cy="76" r="16" fill="none" stroke="#fff" stroke-opacity=".35"/>';
  }else if(type==="buckle"){
    s='<ellipse cx="100" cy="158" rx="70" ry="6" fill="#000" opacity=".12"/>'+
    '<linearGradient id="'+u+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+hl+'"/><stop offset=".5" stop-color="'+c+'"/><stop offset="1" stop-color="'+sh+'"/></linearGradient>'+
    '<ellipse cx="100" cy="100" rx="70" ry="52" fill="url(#'+u+')"/><ellipse cx="100" cy="100" rx="58" ry="40" fill="none" stroke="'+a+'" stroke-width="2.200"/>'+
    '<ellipse cx="100" cy="100" rx="48" ry="30" fill="'+sh+'" opacity=".35"/><text x="100" y="110" text-anchor="middle" font-family="Nunito,Arial" font-weight="800" font-size="30" fill="'+a+'">C</text>'+
    '<g fill="'+a+'"><circle cx="46" cy="100" r="2.500"/><circle cx="154" cy="100" r="2.500"/></g>';
  }
  return head+s+"</svg>";
}

function IMG(s){return /^(https?:)?\/\//.test(s)||s.indexOf("data:")===0?s:BASE+s}
var PI=0;function pArt(p,ci,v){var col=p.col[ci||0];if(col.img&&col.img[0])return '<img crossorigin="anonymous" src="'+IMG(col.img[0])+'" alt="'+p.n+', '+col.n+'" decoding="async"'+(++PI>8?' loading="lazy"':'')+'>';return art(p.ty,col.c,col.a,{plaid:p.plaid,tooled:p.tooled,card:p.card})}
var inStock=function(p){return p.preorder||p.sz.some(function(s){return p.out.indexOf(s)<0})};
/* sold-out pieces stay orderable: treat them as pre-order so every size can be picked */
P.forEach(function(p){if(!p.preorder&&p.sz.length&&!inStock(p)){p.sold=1;p.preorder=1;p.eta="";p.out=[]}});

/* ---------- state ---------- */
/* the price filter must reach the dearest product, or that product is hidden everywhere */
var MAXP=P.reduce(function(m,p){return Math.max(m,Math.ceil((+p.price||0)/50)*50)},3500);
[].forEach.call(document.querySelectorAll("#maxp"),function(e){e.max=MAXP;e.value=MAXP});[].forEach.call(document.querySelectorAll("#maxv"),function(e){e.textContent="ZMW "+MAXP.toLocaleString("en-US")});
var S={pre:false,g:"",q:"",cat:"all",sort:"feat",max:MAXP,color:"",stock:false};
var cart=[],wish=[];
try{cart=JSON.parse(localStorage.getItem("cm_cart")||"[]")||[];wish=JSON.parse(localStorage.getItem("cm_wish")||"[]")||[]}catch(e){}
cart=cart.filter(function(l){return byId[l.id]});
function save(){try{localStorage.setItem("cm_cart",JSON.stringify(cart));localStorage.setItem("cm_wish",JSON.stringify(wish))}catch(e){}}

/* ---------- static fills ---------- */
$("#hSearch").innerHTML=ic("search");$("#hCart").insertAdjacentHTML("afterbegin",ic("bag"));
$("#fbtn").innerHTML=ic("filter");
$("#fwa").href="https://wa.me/"+CONFIG.wa;$("#fwa").textContent="WhatsApp: "+CONFIG.waShow;
$("#soc").innerHTML=CONFIG.social.map(function(s,i){return '<a href="'+s[1]+'" target="_blank" rel="noopener" aria-label="'+s[0]+'">'+ic(["ig","fb","tt"][i])+'</a>'}).join("")+'<a href="https://wa.me/'+CONFIG.wa+'" target="_blank" rel="noopener" aria-label="WhatsApp">'+ic("wa")+'</a>';
$("#fshop").innerHTML=CATS.map(function(c){return '<li><a href="'+catUrl(c.id)+'" data-cat="'+c.id+'">'+c.n+'</a></li>'}).join("")+(P.some(function(p){return p.preorder})?'<li><a href="'+catUrl("preorder")+'">Pre-order</a></li>':"");
var TX=(window.SITE_SETTINGS&&window.SITE_SETTINGS.texts)||{};function tx(k,d){return TX[k]!=null&&TX[k]!==""?String(TX[k]).replace(/&/g,"&amp;").replace(/</g,"&lt;"):d}
$("#whyGrid").innerHTML=[["shield","Quality you can feel","Real leather, solid stitching and fabrics that hold their shape season after season."],["star","Carefully selected","Every product is chosen by hand. If we would not wear it ourselves, it does not make the store."],["chat","Real people, on WhatsApp","Ask about fit, colour or stock and get an answer from a person, not a chatbot."],["truck","Shopping made easy","Order in minutes, collect in Lusaka or have it delivered anywhere in Zambia."]].map(function(w,i){return '<div class="wcard"><span class="circ">'+ic(w[0])+'</span><div><h3>'+tx("why"+(i+1)+"t",w[1])+'</h3><p>'+tx("why"+(i+1)+"d",w[2])+'</p></div></div>'}).join("");
if(TX.searchPh){var qq=$("#q");if(qq)qq.placeholder=TX.searchPh}
$("#storyArt").insertAdjacentHTML("afterbegin",'<div class="a1">'+art("hat","#bdb5a8","#5b3d28")+'</div><div class="a2">'+art("boot","#b07a48","#f0d9b0")+'</div>');
(function(){var hc=$("#heroCard"),pool=P.filter(function(p){return !p.preorder&&inStock(p)&&p.col[0].img}),k=0;if(pool.length<2)pool=P.slice(0,6);
 function show(i){var f=pool[i%pool.length];hc.innerHTML='<span class="t">'+pArt(f,coverCi(f))+'</span><span><small>Featured</small><b>'+f.n+'</b><small>'+money(f.price)+'</small></span>';hc.onclick=function(){location.href=pageUrl(f.id)}}
 show(0);if(pool.length>1)setInterval(function(){if(document.hidden)return;hc.style.transition="opacity .3s";hc.style.opacity=0;setTimeout(function(){k=(k+1)%pool.length;show(k);hc.style.opacity=1},300)},5000)})();
/* tiles */
$("#tiles").innerHTML=CATS.map(function(c){var n=P.filter(function(p){return p.cat===c.id}).length;
 return '<button class="tile" data-cat="'+c.id+'" style="--t:'+c.t+'" aria-label="Shop '+c.n+'"><span class="im"><span class="art'+(c.img?" photo":"")+'">'+(c.img?'<img src="'+(/^(https?:|data:)/.test(c.img)?c.img:BASE+c.img)+'" alt="" loading="lazy" decoding="async">':art(c.ty,c.c,c.a,c.o))+'</span></span><span class="lab"><span><b data-s="'+(c.s||'')+'">'+c.n+'</b><small>'+n+' '+tx("tilePieces","pieces")+'</small></span><span class="circ">'+ic("arrow")+'</span></span></button>'}).join("");
 try{var fitT=function(){[].forEach.call(document.querySelectorAll(".tile .lab b[data-s]"),function(b){if(b.scrollWidth>b.clientWidth+1&&b.dataset.s){b.textContent=b.dataset.s}})};setTimeout(fitT,0);setTimeout(fitT,600);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitT)}catch(e){}
/* category chips */
var HVIEW="all";
function renderChips(){var all=(IS_CAT_PAGE||GEN)?CATS.slice().map(function(c){return {id:c.id,s:c.s||c.n}}):IS_HOME?[{id:"all",s:tx("featChip","Featured")},{id:"new",s:tx("tabNew","New Arrivals")},{id:"best",s:tx("tabBest","Best Sellers")}]:[{id:"all",s:"All"}].concat(CATS);
 var row=$("#cats"),at=row.scrollLeft;try{if(!row.firstChild){at=+sessionStorage.getItem("cm_row")||0;sessionStorage.removeItem("cm_row")}}catch(e){}row.innerHTML=all.map(function(c){return '<button class="cat" data-chip="'+c.id+'" aria-pressed="'+(IS_HOME?HVIEW===c.id:S.cat===c.id)+'">'+(IS_HOME?'':'<span class="c">'+ic(c.id==="fav"?"heart":"c_"+c.id)+'</span>')+c.s+'</button>'}).join("");row.scrollLeft=at;var on=row.querySelector('[aria-pressed="true"]');if(on){var a=on.getBoundingClientRect(),b=row.getBoundingClientRect();if(a.right>b.right+1)row.scrollLeft+=a.right-b.right+4;else if(a.left<b.left-1)row.scrollLeft-=b.left-a.left+4}}
/* colour pills */
(function(){var fam={};P.forEach(function(p){p.col.forEach(function(c){fam[c.f]=1})});
 $("#colors").innerHTML=Object.keys(fam).sort().map(function(f){return '<button class="pill" data-color="'+f+'" aria-pressed="false">'+f+'</button>'}).join("")})();
/* gallery */
var GAL=[{ty:"hat",c:"#26221f",a:"#c8a36b",t:"#cdb99c",cap:"#OwnYourWestern",w:1},{ty:"boot",c:"#7b4528",a:"#e5c79a",t:"#e8dccb",cap:"Boots, broken in"},{ty:"shirt",c:"#eadfc9",a:"#8a5636",t:"#d4c3ab",cap:"Pearl snap Sundays"},{ty:"belt",c:"#5c3922",a:"#d6b98a",t:"#ece4d6",cap:"Belt and buckle",o:{tooled:1}},{ty:"bandana",c:"#9a2f27",a:"#f1e6d0",t:"#e3ded2",cap:"Neck-tied"}];
$("#gal").innerHTML=GAL.map(function(g){return '<div class="gt'+(g.w?" w":"")+'" style="--t:'+g.t+'">'+(g.img?'<img src="'+g.img+'" alt="'+g.cap+'" loading="lazy" decoding="async">':'<span class="art">'+art(g.ty,g.c,g.a,g.o)+'</span>')+'<span class="cap glass">'+g.cap+'</span></div>'}).join("")+
 '<div class="gt cta"><div class="ctaw"><span class="ctak" id="ctaK"></span><h3 id="ctaT"></h3><p class="ctab" id="ctaB"></p></div><p class="ctag">'+tx("ctaText","Tag us on Instagram and Facebook with #OwnYourWestern and we will feature you.")+'</p><div class="ctab2"><a class="link" style="color:#e8c48e" href="'+CONFIG.social[0][1]+'" target="_blank" rel="noopener">'+tx("ctaBtn","Share on Instagram")+' '+ic("arrow")+'</a><a class="link" style="color:#e8c48e" href="'+CONFIG.social[1][1]+'" target="_blank" rel="noopener">'+tx("ctaBtn2","Share on Facebook")+' '+ic("arrow")+'</a></div></div>';
var TIPS=[
["Hat care","Brush it, never scrub it","Use a soft horsehair brush and work around the crown in the direction of the nap. Water and rough rubbing ruin felt."],
["Hat care","Hold it by the brim","Always pick your hat up by the crown or brim edge, never by the pinch. Pinching in the same spot wears the felt thin."],
["Hat care","Crown down, brim up","Rest a felt hat on its crown when you put it down. Setting it on the brim bends the shape out of line."],
["Hat care","If it gets wet, let it breathe","Shake off the water, reshape it and let it dry slowly at room temperature. Never use a hairdryer or direct sun."],
["Hat care","Keep the sweatband fresh","Sprinkle a little baking soda inside, leave it overnight and brush it out. Your hat will smell fresh again."],
["Hat care","Store it right","Keep your hat in a box or on a hat peg, away from heat. Never pile things on top of it or leave it in a hot car."],
["Boot care","Clean first, then condition","Wipe the dust off with a damp cloth, let the leather dry, then work in a little conditioner. Leather drinks what it needs."],
["Boot care","Rotate your boots","Give leather a day to dry out between wears. Boots that rest last twice as long."],
["Boot care","Stuff them to keep the shape","Slide in boot trees or rolled newspaper overnight. It keeps the shaft standing and soaks up moisture."],
["Belt care","Let the leather age","A leather belt gets better with age. Wipe it with a soft cloth and a little conditioner now and then. Skip the polish."],
["Style tip","Match your leathers","Wear your belt and boots in the same tone. It pulls the whole outfit together without trying."],
["Style tip","One statement piece","Let one item do the talking, like a fringe hat or a big buckle. Keep the rest clean and simple."],
["Style tip","Denim and a crisp shirt","A pearl snap shirt tucked into dark denim, finished with a good belt. It never goes out of style."],
["Style tip","Get the hat brim right","The brim should sit about two fingers above your eyebrows. Not too low, not too high."],
["Style tip","Bandanas are not just for show","Knot one at the neck, tie it on your bag or use it as a pocket square. One cloth, a hundred looks."],
["Cowboy wisdom","Do it with pride","Dress for the work you do and wear it proud. That is the cowboy way."],
["Cowboy wisdom","Good boots take you far","A well made pair of boots will walk you through dust, rain and years. Buy once, buy well."],
["Cowboy wisdom","Ride for the brand","Be loyal, work honest and look after your people. Style follows character."],
["Saying","Cowboy up","When the day gets hard, you stand up, dust off your hat and keep going."],
["Saying","The hat makes the cowboy, the heart makes the legend","Wear the look. Live the spirit."],
["Saying","Big sky, big boots, bigger dreams","Zambia has the open land. Own your Western."]];
(function(){var T=document.getElementById("ctaT"),K=document.getElementById("ctaK"),B=document.getElementById("ctaB"),W=document.querySelector(".ctaw");if(!T||!W)return;var o=shuf(TIPS),n=0;
function show(){var t=o[n%o.length];n++;K.textContent=t[0];T.textContent=t[1];B.textContent=t[2]}
function step(){W.classList.add("sw");setTimeout(function(){show();W.classList.remove("sw")},350)}
show();setInterval(function(){if(!document.hidden)step()},15000)})();

/* ---------- shop render ---------- */
var BEST_ON=false;
/* Best sellers are shuffled: a new order on every visit and every 5 minutes. Available ones still come first. */
function mixBest(){P.forEach(function(p){p.mix=Math.random()})}
mixBest();
setInterval(function(){if(!document.hidden&&BEST_ON){mixBest();render()}},3e5);
function bestSet(){var f=P.filter(function(p){return p.best});if(f.length)return f;return P.filter(function(p){return !p.preorder&&inStock(p)}).slice(0,12)}
function filtered(){var q=S.q.trim().toLowerCase(),bs=BEST_ON?bestSet():null;
 var r=P.filter(function(p){
  if(bs&&bs.indexOf(p)<0)return false;
  if(S.pre&&!p.preorder)return false;
  if(S.nw&&!p.isNew)return false;
  if(S.g&&(p.genders||[]).indexOf(S.g)<0)return false;
  if(S.cat==="fav"){if(wish.indexOf(p.id)<0)return false}else if(S.cat!=="all"&&p.cat!==S.cat)return false;
  if(p.price>S.max)return false;
  if(S.color&&!p.col.some(function(c){return c.f===S.color}))return false;
  if(S.stock&&(p.preorder||!inStock(p)))return false;
  if(q){var h=(p.n+" "+catById[p.cat].n+" "+p.d+" "+p.col.map(function(c){return c.n}).join(" ")).toLowerCase();return q.split(/\s+/).every(function(w){return h.indexOf(w)>-1})}
  return true});
 if(S.sort==="lo")r.sort(function(a,b){return a.price-b.price});
 if(S.sort==="hi")r.sort(function(a,b){return b.price-a.price});
 if(S.sort==="az")r.sort(function(a,b){return a.n.localeCompare(b.n)});
 if(BEST_ON&&S.sort==="feat")r.sort(function(a,b){return a.mix-b.mix});
 if(S.sort==="feat"){var mx=function(a,b){return (a.mix||0)-(b.mix||0)},ok=r.filter(function(p){return !p.preorder&&inStock(p)}).sort(mx),pre=r.filter(function(p){return p.preorder&&!p.sold}).sort(mx),sold=r.filter(function(p){return p.sold||(!p.preorder&&!inStock(p))}).sort(mx);r=ok.concat(pre,sold)}
 return r}
/* featured mix: 14 in-stock pieces from different categories, reshuffled on every load and every 5 minutes; up to 2 sold-out / pre-order at the bottom */
var FEAT_N=(function(){var n=+((window.SITE_SETTINGS||{}).layout||{}).featN;return n>0?n:14})(),FEAT_TAIL=2,FEAT=null,FEAT_BASE=18,FEAT_MAX=30,FEAT_BASEN=18,BFNAV=(function(){try{return (performance.getEntriesByType('navigation')[0]||{}).type==='back_forward'}catch(e){return false}})(),FEXP=(function(){try{return BFNAV&&sessionStorage.getItem('cm_fx')==='1'}catch(e){return false}})();/* sold-out pieces shown at the bottom; every real pre-order item is shown */
function shuf(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function buildFeat(){var live=P.filter(function(p){return !p.preorder&&inStock(p)}),by={};
 live.forEach(function(p){(by[p.cat]=by[p.cat]||[]).push(p)});
 var keys=shuf(Object.keys(by));keys.forEach(function(k){by[k]=shuf(by[k])});
 var pre0=P.filter(function(p){return p.preorder&&!p.sold}).length,tl0=Math.min(FEAT_TAIL,P.filter(function(p){return p.sold||(!p.preorder&&!inStock(p))}).length),NB=Math.max(1,FEAT_BASE-pre0-tl0);
 var out=[],more=true;while(out.length<NB&&more){more=false;keys.forEach(function(k){if(out.length<NB&&by[k].length){out.push(by[k].shift());more=true}})}
 out=shuf(out);
 var pre=shuf(P.filter(function(p){return p.preorder&&!p.sold}));
 var tail=shuf(P.filter(function(p){return p.sold||(!p.preorder&&!inStock(p))})).slice(0,FEAT_TAIL);
 out=shuf(out).concat(pre);
 var base=out.concat(tail),ids={};base.forEach(function(p){ids[p.id]=1});
 var rest=shuf(P.filter(function(p){return !ids[p.id]}));rest=rest.filter(function(p){return !p.preorder&&inStock(p)}).concat(rest.filter(function(p){return p.preorder||!inStock(p)}));
 FEAT=base.concat(rest).slice(0,FEAT_MAX);FEAT_BASEN=Math.min(FEAT_BASE,FEAT.length)}
function isDefault(){return CATEGORY!=="all"&&CATEGORY!=="best-sellers"&&!S.nw&&!BEST_ON&&S.cat==="all"&&!S.q.trim()&&!S.g&&!S.pre&&!S.color&&!S.stock&&S.max>=MAXP&&S.sort==="feat"}
function colAv(p,ci){if(p.preorder)return true;var st=p.stock;if(!st||typeof st!=="object"||!Object.keys(st).length)return true;var c=p.col[ci]||{},sz=(p.sz||[]).filter(function(s){return !c.sz||c.sz.indexOf(s)>-1});if(!sz.length)sz=p.sz||[];return sz.some(function(s){return Number(st[ci+"|"+s])>0})}
function colOrd(p){var a=[],b=[];p.col.forEach(function(c,i){(colAv(p,i)?a:b).push(i)});return a.concat(b)}
window.cmColOrd=colOrd;
function cardImgs(p){var o=[];colOrd(p).forEach(function(k){var c=p.col[k];(c.img||[]).forEach(function(u){if(u&&o.indexOf(u)<0)o.push(u)})});return o}
function cardShow(cd,k){var p=byId[cd.dataset.id],l=cardImgs(p);if(!l.length)return;k=(k+l.length)%l.length;cd.dataset.k=k;cd.querySelector(".art").innerHTML='<img src="'+IMG(l[k])+'" alt="'+p.n+'" decoding="async">';cd.querySelector(".ph").classList.add("photo");[].forEach.call(cd.querySelectorAll(".dash i"),function(x,j){x.classList.toggle("on",j===k)})}
function cardHTML(p){
 var ci=coverCi(p);if(S.color)p.col.some(function(c,i){if(c.f===S.color&&c.img&&c.img[0]){ci=i;return true}return false});
 var liked=wish.indexOf(p.id)>-1;
 var dash='',il=cardImgs(p),i0=Math.max(0,il.indexOf((p.col[ci].img||[])[0]));(il.length?il:[0]).forEach(function(u,i){dash+='<i data-k="'+i+'" class="'+(i===i0?"on":"")+'"></i>'});
 var sw='';if(p.col.length>1||p.col[0].img)colOrd(p).forEach(function(i){var c=p.col[i],im=c.img&&c.img[0];sw+='<button type="button" class="sw1" data-sw="'+i+'" aria-pressed="'+(i===ci)+'" aria-label="'+c.n+'" title="'+c.n+'" style="background:'+(im?'url(\''+IMG(c.img[0])+'\') center/cover, ':'')+(c.c||'#ddd')+'"></button>'});
 return '<article class="card" data-id="'+p.id+'" tabindex="0" role="link" aria-label="'+p.n+', '+money(p.price)+'"><div class="ph'+(p.col[ci].img?" photo":"")+'" style="--t:'+p.tone+'"><span class="art">'+pArt(p,ci)+'</span>'+
 (p.preorder?'<span class="tag glass pre">'+tx("tagPre","Pre-order")+'</span>':(p.isNew?'<span class="tag glass">'+tx("tagNew","Available")+'</span>':''))+
 '</div><div class="dash" aria-hidden="true">'+dash+'</div>'+
 '<div class="meta"><div class="nmrow"><p class="nm"><a href="'+pageUrl(p.id)+'">'+p.n+'</a></p><button class="heart" data-heart="'+p.id+'" aria-pressed="'+liked+'" aria-label="Save '+p.n+'">'+ic("heart")+'</button></div><p class="ct">'+catById[p.cat].n+'</p>'+rvLine(p)+'<span class="price">'+money(p.price)+'</span>'+
 (p.preorder?'':(inStock(p)?'':'<span class="sold">'+tx("tagSold","Sold out")+'</span>'))+
 '</div></article>'}
var LIM=12,LIMSIG="",LIMK="cm_lim:"+location.pathname+location.search,LIMFIRST=true;
function render(){PI=0;var def=isDefault(),r;if(def){if(!FEAT||!FEAT.length)buildFeat();r=FEAT.filter(function(p){return byId[p.id]});if(!r.length){FEAT=null;def=false;r=filtered()}}else r=filtered();if(r&&r.length)document.documentElement.classList.add("gr");
 var sig=JSON.stringify([S.cat,S.nw,BEST_ON,S.q,S.g,S.sort,S.max,S.color,S.stock,S.pre]);if(sig!==LIMSIG){LIMSIG=sig;LIM=12;if(LIMFIRST&&BFNAV){try{LIM=Math.max(12,+sessionStorage.getItem(LIMK)||12)}catch(e){}}LIMFIRST=false}var paged=!!document.querySelector("#shop .shead h1")&&r.length>LIM,rr=paged?r.slice(0,LIM):r;
 var fm=def&&IS_HOME&&r.length>FEAT_BASEN;if(fm&&!FEXP)rr=r.slice(0,FEAT_BASEN);
 $("#grid").innerHTML=r.length?rr.map(cardHTML).join(""):(S.g==="kids"?'<div class="empty"><b>Kids range coming soon</b>We are adding Western wear for little cowboys and cowgirls. Ask us on WhatsApp for what is available.<br><br><a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/'+CONFIG.wa+'?text='+encodeURIComponent("Hello CATTLEMAN™! Do you have anything for kids?")+'">Ask on WhatsApp</a></div>':'<div class="empty"><b>No pieces match</b>Try a different search or clear the filters.<br><br><button class="btn btn-line" id="clr">Clear filters</button></div>');
 $("#count").textContent=def?tx("freshLine","A fresh mix for you · pick a category to see everything"):r.length+" piece"+(r.length===1?"":"s")+(S.cat!=="all"?" in "+(S.cat==="fav"?{n:"favourites"}:catById[S.cat]).n:"");
 var mb=$("#moreBtn");if(mb)mb.remove();var fb=$("#featMore");if(fb)fb.remove();if(fm)$("#grid").insertAdjacentHTML("afterend",'<div class="fmwrap"><button type="button" class="fmore" id="featMore">'+(FEXP?"View less":"View more")+'</button></div>');if(paged){var left=r.length-LIM;$("#grid").insertAdjacentHTML("afterend",'<button type="button" class="more" id="moreBtn">Show '+Math.min(left,12)+' more item'+(Math.min(left,12)===1?"":"s")+'</button>')}
 if(document.querySelector("#shop .shead h1"))$("#count").textContent=r.length+" result"+(r.length===1?"":"s");
 renderChips()}
setInterval(function(){if(!document.hidden&&isDefault()){FEAT=null;var g=$("#grid");g.style.transition="opacity .35s";g.style.opacity=0;setTimeout(function(){render();g.style.opacity=1},360)}},300000);
function setCat(id,scroll){if(IS_HOME&&(id==="all"||id==="new"||id==="best")){S.cat="all";S.nw=id==="new";BEST_ON=id==="best";HVIEW=id}else{S.cat=id}render();if(scroll)$("#shop").scrollIntoView({behavior:"smooth"})}
function resetF(){S={g:S.g,q:"",cat:"all",sort:"feat",max:MAXP,color:"",stock:false};$("#q").value="";$("#sort").value="feat";$("#maxp").value=MAXP;$("#maxv").textContent=money(MAXP);$$("#colors .pill").forEach(function(b){b.setAttribute("aria-pressed","false")});$("#stock").setAttribute("aria-pressed","false");render()}

$("#q").addEventListener("input",function(e){S.q=e.target.value;render()});
$("#sort").addEventListener("change",function(e){S.sort=e.target.value;render()});
$("#maxp").addEventListener("input",function(e){S.max=+e.target.value;$("#maxv").textContent=money(S.max);render()});
$("#stock").addEventListener("click",function(e){S.stock=!S.stock;e.currentTarget.setAttribute("aria-pressed",S.stock);render()});
$("#reset").addEventListener("click",resetF);
$("#colors").addEventListener("click",function(e){var b=e.target.closest("[data-color]");if(!b)return;var on=b.getAttribute("aria-pressed")==="true";$$("#colors .pill").forEach(function(x){x.setAttribute("aria-pressed","false")});if(!on){b.setAttribute("aria-pressed","true");S.color=b.dataset.color}else S.color="";render()});
$("#fbtn").addEventListener("click",function(){var p=$("#panel"),o=p.hidden;p.hidden=!o;$("#fbtn").setAttribute("aria-expanded",o)});
function focusSearch(){if(!HAS_SHOP){location.href=HOME+"?search=1#shop";return}$("#shop").scrollIntoView({behavior:"smooth"});setTimeout(function(){$("#q").focus({preventScroll:true})},450)}
$("#hSearch").onclick=focusSearch;

/* ---------- toasts ---------- */
var tT;function toast(msg,act,fn){var t=$("#toasts");t.innerHTML='<div class="toast"><span>'+msg+'</span>'+(act?'<button>'+act+'</button>':'')+'</div>';if(act)$("button",t).onclick=function(){t.innerHTML="";fn&&fn()};clearTimeout(tT);tT=setTimeout(function(){t.innerHTML=""},3600)}

/* ---------- overlays ---------- */
var openCount=0,lastFocus=null;
function openOv(id){lastFocus=document.activeElement;$(id).classList.add("open");document.body.classList.add("lock");$(id+" .sheet").setAttribute("tabindex","-1");setTimeout(function(){var f=$(id+" .xbtn,"+id+" .xc");f&&f.focus()},60)}
function closeOv(id){$(id).classList.remove("open");if(!$$(".ov.open").length)document.body.classList.remove("lock");if(lastFocus&&lastFocus.focus)try{lastFocus.focus({preventScroll:true})}catch(e){}}
$$(".ov").forEach(function(o){o.addEventListener("click",function(e){if(e.target.hasAttribute("data-close"))closeAny(o.id)})});
function closeAny(id){closeOv("#"+id)}
document.addEventListener("keydown",function(e){
 if(e.key==="Escape"){var o=$$(".ov.open").pop();if(o)closeAny(o.id)}
if(D&&!$$(".ov.open").length&&(e.key==="ArrowLeft"||e.key==="ArrowRight")&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))galStep(e.key==="ArrowRight"?1:-1)});

/* ---------- product page ---------- */
var D=null; /* current product state (product pages only) */
var HOME=BASE+"index.html";
function catUrl(id){return BASE+"collections/"+id+".html"}
function pageUrl(id){return (BASE||"")+"product.html?id="+encodeURIComponent(id)}
/* the gallery holds the photos of EVERY colour, so no colour's pictures stay hidden until its dot is tapped */
function views(p,ci){var v=[];colOrd(p).forEach(function(k){var c=p.col[k];(c.img||[]).forEach(function(src){v.push({img:IMG(src),bg:"#efebe4",ci:k})})});
 if(v.length)return v;
 var pr=pArt(p,ci);
 return [{bg:p.tone,html:pr,s:1,ci:ci},{bg:"#d8c9b2",html:pr,s:1.75,ci:ci,o:p.ty==="boot"?"70% 80%":p.ty==="hat"?"50% 45%":p.ty==="shirt"?"50% 30%":"30% 50%"},{bg:"#2b2623",html:pr,s:.82,ci:ci}]}
/* first colour that has a photo (cover picture), and the first photo of a colour */
function coverCi(p){var q=colOrd(p);for(var j=0;j<q.length;j++){var i=q[j];if(p.col[i].img&&p.col[i].img[0])return i}return q[0]||0}
function firstOf(v,ci){for(var i=0;i<v.length;i++)if(v[i].ci===ci)return i;return -1}
function szHTML(p,col){return p.sz.filter(function(s){return !col.sz||col.sz.indexOf(s)>-1}).map(function(s){var o=p.out.indexOf(s)>-1;return '<button data-sz="'+s+'" aria-pressed="'+(D.size===s)+'"'+(o?' disabled title="Sold out"':'')+'>'+s+'</button>'}).join("")}
function setColour(ci){D.ci=ci;var col=D.p.col[ci];if(col.sz&&D.size&&col.sz.indexOf(D.size)<0)D.size=""}
function slideHTML(s){return s.img?'<img src="'+s.img+'" alt="" style="transform:scale('+(s.zoom||1)+');transform-origin:'+(s.o||"50% 50%")+'">':s.html.replace("<svg",'<svg style="transform:scale('+s.s+');transform-origin:'+(s.o||"50% 50%")+'"')}
function renderPDP(){if(RV.pid!==D.p.id){RV.pid=D.p.id;RV.ph={};RV.form=0;RV.sent=0;RV.all=0;RV.photos=[];RV.rating=0;setTimeout(function(){rvPhotos(D.p.id)},0)}var p=D.p,col=p.col[D.ci],v=views(p,D.ci);D.n=v.length;D.v=v;if(D.img>=D.n)D.img=0;
 if(v[D.img].ci!==D.ci&&firstOf(v,D.ci)>-1)D.img=firstOf(v,D.ci);
 var rel=P.filter(function(x){return x.cat===p.cat&&x.id!==p.id}).concat(P.filter(function(x){return x.cat!==p.cat&&x.id!==p.id})).slice(0,5);
 var y=window.scrollY;
 var h='<nav class="crumbs" aria-label="Breadcrumb"><a href="'+HOME+'">Home</a><span>/</span><a href="'+catUrl(p.cat)+'">'+catById[p.cat].n+'</a><span>/</span><b>'+p.n+'</b></nav>'+
 '<div class="pdp"><div class="pgal"><div class="gal-main" id="gm" style="--t:'+v[D.img].bg+'">'+
  v.map(function(s,i){return '<div class="slide" style="opacity:'+(i===D.img?1:0)+';background:'+s.bg+'" aria-hidden="'+(i!==D.img)+'">'+slideHTML(s)+'</div>'}).join("")+
  '<button class="arrow l glass"'+(v.length<2?' hidden':'')+' data-gs="-1" aria-label="Previous image">'+ic("back")+'</button><button class="arrow r glass"'+(v.length<2?' hidden':'')+' data-gs="1" aria-label="Next image">'+ic("chev")+'</button></div>'+
  '<div class="gal-thumbs">'+v.map(function(s,i){return '<button data-gi="'+i+'" style="--t:'+s.bg+'" aria-label="View image '+(i+1)+'" aria-current="'+(i===D.img)+'">'+(s.img?'<img src="'+s.img+'" alt="">':s.html)+'</button>'}).join("")+'</div></div>'+
 '<div class="pinfo"><span class="eyebrow">'+catById[p.cat].n+(p.preorder?' · Pre-order':'')+'</span><h1>'+p.n+'</h1><div class="price" id="pp">'+money(p.price)+'</div>'+rvLine(p,1)+
  '<p class="desc">'+p.d+'</p>'+
  '<div class="opt"><div class="row"><b>Colour</b><span id="cn">'+col.n+'</span></div><div class="sw">'+colOrd(p).map(function(i){var c=p.col[i];return '<button data-ci="'+i+'" aria-pressed="'+(i===D.ci)+'" aria-label="'+c.n+'"><i style="background:'+c.c+'"></i></button>'}).join("")+'</div></div>'+
  '<div class="opt"><div class="row"><b>'+(p.cat==="boots"?"Size (EU)":p.cat==="hats"?"Hat size":p.cat==="belts"||p.cat==="jeans"?"Waist (in)":"Size")+'</b>'+(p.sz.length>1?'<button data-info="sizes">Size guide</button>':'')+'</div><div class="sz" id="szs">'+
   szHTML(p,col)+'</div><div class="errmsg" id="szerr">Please choose a size first.</div></div>'+
  '<div class="buy"><div class="stkn" id="stkn"></div><div class="buyrow"><div class="qty"><button data-q="-1" aria-label="Decrease quantity">'+ic("minus")+'</button><output data-qv aria-live="polite">'+D.qty+'</output><button data-q="1" aria-label="Increase quantity">'+ic("plus")+'</button></div>'+
   '<button class="btn btn-dark" data-act="add">'+tx("addBag","Add to bag")+'<span class="hp"> · <span data-total>'+money(p.price)+'</span></span></button><button class="btn btn-line buynow" data-act="buy">'+(p.preorder?"Pre-order":"Buy now")+'</button></div>'+
   '<a class="btn btn-wa wide" data-wa target="_blank" rel="noopener">'+ic("wa")+' '+(p.preorder?"Pre-order on WhatsApp":"Order on WhatsApp")+'</a></div>'+
  '<div class="perks"><div>'+ic("truck")+'<span>'+(p.preorder?'Pre-order delivery in Lusaka: '+money(CONFIG.delivery[1].p):'Free Lusaka delivery over '+money(CONFIG.freeOver))+'</span></div><div>'+ic("chat")+'<span>Every order is confirmed with you on WhatsApp</span></div><div>'+ic("shield")+'<span>Size exchanges within 7 days</span></div></div>'+
  '<div class="det"><details open><summary>Product details</summary><ul>'+p.mat.map(function(m){return '<li>'+m+'</li>'}).join("")+'<li>Category: '+catById[p.cat].n+'</li></ul></details><details><summary>Care</summary><p>'+p.care+'</p></details><details><summary>Delivery and payment</summary><p>Collect in Lusaka for free, or get delivery in 1 to 5 days. Pay by mobile money or bank transfer. <button style="color:var(--leather);text-decoration:underline;font-weight:700" data-info="delivery">Delivery details</button></p></details></div></div></div>'+
 rvSection(p)+'<section class="rel"><h2>You may also like</h2><div class="relrow">'+rel.map(cardHTML).join("")+'</div></section>'+
 '';
 var th=$(".gal-thumbs"),tx0=th&&RV.shown===p.id?th.scrollLeft:0;$("#pdpPage").innerHTML=h;RV.shown=p.id;updPDP();th=$(".gal-thumbs");if(th)th.scrollLeft=tx0;window.scrollTo(0,y)}
function updPDP(){var p=D.p,col=p.col[D.ci],tot=money(p.price*D.qty);var sn=$("#stkn");if(sn){var sq=splitQ(p,D.ci,D.size,D.qty);sn.innerHTML=(!p.preorder&&sq.pre&&D.size)?(sq.av?'<b>'+sq.av+' available</b> now · the other <b class="pr">'+sq.pre+' will be pre-order</b>':'Out of stock in this size · <b class="pr">'+sq.pre+' pre-order</b>'):''}
 $$("[data-qv]").forEach(function(o){o.textContent=D.qty});$$("[data-total]").forEach(function(o){o.textContent=tot});
 var href="https://wa.me/"+CONFIG.wa+"?text="+encodeURIComponent("Hello CATTLEMAN™! I'd like to "+(p.preorder?"pre-order (estimated delivery "+etaDates()+"):":"order:")+"\n"+p.n+" — "+col.n+(D.size?", "+D.size:"")+" × "+D.qty+" — "+tot+"\n\nPlease confirm availability and delivery.");
 $$("[data-wa]").forEach(function(a){a.href=href})}
function galStep(d){var n=D.n;D.img=(D.img+d+n)%n;setImg()}
function syncColour(){var s=D.v&&D.v[D.img];if(!s||s.ci===D.ci)return;setColour(s.ci);var col=D.p.col[D.ci];
 $$(".sw [data-ci]").forEach(function(b){b.setAttribute("aria-pressed",+b.dataset.ci===D.ci)});$("#cn").textContent=col.n;$("#szs").innerHTML=szHTML(D.p,col);updPDP()}
function showThumb(){var th=$(".gal-thumbs"),b=th&&th.children[D.img];if(!b)return;var l=b.offsetLeft-th.children[0].offsetLeft,w=b.offsetWidth;if(l<th.scrollLeft-1)th.scrollTo({left:l,behavior:"smooth"});else if(l+w>th.scrollLeft+th.clientWidth+1)th.scrollTo({left:l+w-th.clientWidth,behavior:"smooth"})}
function setImg(){window.cmZoomOff&&cmZoomOff();syncColour();$$("#gm .slide").forEach(function(s,i){s.style.opacity=i===D.img?1:0;s.setAttribute("aria-hidden",i!==D.img)});window.cmGmFit&&cmGmFit();$$(".gal-thumbs button").forEach(function(b,i){b.setAttribute("aria-current",i===D.img)});showThumb()}
function needSize(){if(!D.size){$("#szs").classList.add("err");$("#szerr").classList.add("show");$("#szs").scrollIntoView({behavior:"smooth",block:"center"});return true}return false}
$("#pdpPage").addEventListener("click",function(e){var t=e.target,b;if(!D)return;
 if(b=t.closest("[data-gs]")){galStep(+b.dataset.gs);return}
 if(b=t.closest("[data-gi]")){D.img=+b.dataset.gi;setImg();return}
 if(b=t.closest("[data-ci]")){setColour(+b.dataset.ci);var k=firstOf(views(D.p,D.ci),D.ci);if(k>-1)D.img=k;renderPDP();showThumb();return}
 if(b=t.closest("[data-sz]")){D.size=b.dataset.sz;$$("#szs button").forEach(function(x){x.setAttribute("aria-pressed",x===b)});$("#szs").classList.remove("err");$("#szerr").classList.remove("show");updPDP();return}
 if(b=t.closest("[data-q]")){D.qty=Math.max(1,Math.min(99,D.qty+ +b.dataset.q));updPDP();return}
 if(b=t.closest("[data-info]")){openInfo(b.dataset.info);return}
 if(b=t.closest("[data-act]")){if(needSize())return;
  if(b.dataset.act==="add")addToCart(D.p.id,D.ci,D.size,D.qty);
  else{addToCart(D.p.id,D.ci,D.size,D.qty,true);openCheckout()}return}
 if(t.closest("[data-wa]")){if(needSize())e.preventDefault();else if(window.saveOrder)window.saveOrder({note:"Product page WhatsApp order",delivery:"",items:[{id:D.p.id,ci:D.ci,size:D.size,qty:D.qty}]})}});
(function(){var x0=null,el=$("#pdpPage");el.addEventListener("touchstart",function(e){x0=e.touches.length===1&&e.target.closest("#gm:not(.zoomed)")?e.touches[0].clientX:null},{passive:true});el.addEventListener("touchend",function(e){if(x0==null||!D)return;var dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40)galStep(dx<0?1:-1);x0=null})})();

/* ---------- cart ---------- */
var view="cart",delivery="lusaka",form={name:"",phone:"",addr:"",note:""};
window.cmAddToCart=function(){return addToCart.apply(null,arguments)};
function addToCart(id,ci,size,qty,quiet){var k=id+"|"+ci+"|"+size,l=cart.find(function(x){return x.k===k});if(l)l.qty=Math.min(99,l.qty+qty);else cart.push({k:k,id:id,ci:ci,size:size,qty:qty});save();upd();var b=byId[id];if(!quiet)toast(b.n+" added to your bag","View bag",function(){openCart()})}
function sub(){return cart.reduce(function(s,l){return s+byId[l.id].price*l.qty},0)}
function count(){return cart.reduce(function(s,l){return s+l.qty},0)}
/* pre-orders always pay the Lusaka fee; free delivery over the limit is for available items only */
function lfee(d){return d.id==="lusaka"&&!hasPre()&&sub()>=CONFIG.freeOver?0:d.p}
function dName(d){return hasPre()&&d.id==="lusaka"?"Estimated delivery":d.n}
function dNote(d){if(!hasPre())return d.note;var mix=allPre()?"":" (pre-order items)";
 return d.id==="lusaka"?"Lusaka · "+etaDates()+mix:d.id==="nation"?"Sent when your pre-order arrives. Final fee confirmed on WhatsApp":"Collect when your pre-order arrives"}
function dfee(){var d=CONFIG.delivery.find(function(x){return x.id===delivery});return d?lfee(d):0}
function upd(){var n=count();$$(".badge").forEach(function(b){var was=b.dataset.n;b.dataset.n=n;b.textContent=n;if(was!=String(n)){b.classList.remove("bump");void b.offsetWidth;b.classList.add("bump")}});if($("#cart").classList.contains("open"))renderCart()}
function openCart(){view="cart";renderCart();openOv("#cart")}
function lineHTML(l,i){var p=byId[l.id],c=p.col[l.ci];return '<div class="line"><div class="th" style="--t:'+p.tone+'">'+pArt(p,l.ci)+'</div><div><h4>'+p.n+'</h4><div class="v">'+c.n+(l.size&&l.size!=="One size"?" · "+l.size:"")+(p.preorder?" · Pre-order":"")+'</div>'+splitNote(l)+'<div class="bt"><div class="qty"><button data-lq="'+i+':-1" aria-label="Decrease quantity">'+ic("minus")+'</button><output>'+l.qty+'</output><button data-lq="'+i+':1" aria-label="Increase quantity">'+ic("plus")+'</button></div><span class="price">'+money(p.price*l.qty)+'</span></div><button class="rm" data-rm="'+i+'">Remove</button></div></div>'}
function orderText(){var t="Hello CATTLEMAN™! I'd like to "+(hasPre()?"order (includes pre-order items):":"order:")+"\n\n"+cart.map(function(l,i){var p=byId[l.id],c=p.col[l.ci];var sq=splitQ(p,l.ci,l.size,l.qty);return (i+1)+". "+(p.preorder?"[PRE-ORDER"+(p.eta?" · ready "+p.eta:"")+"] ":"")+p.n+" — "+c.n+(l.size&&l.size!=="One size"?", "+l.size:"")+" × "+l.qty+(!p.preorder&&sq.pre?" ("+(sq.av?sq.av+" available, ":"")+sq.pre+" pre-order)":"")+" — "+money(p.price*l.qty)}).join("\n");
 var d=CONFIG.delivery.find(function(x){return x.id===delivery});
 t+="\n\nSubtotal: "+money(sub())+"\nDelivery: "+dName(d)+" — "+(dfee()?money(dfee()):"Free")+"\nTotal: "+money(sub()+dfee());
 t+="\n\nName: "+(form.name||"-")+"\nPhone: "+(form.phone||"-")+"\nAddress / town: "+(form.addr||"-")+(form.note?"\nNotes: "+form.note:"");return t}
function renderCart(){var el=$("#cartSheet"),s=sub();
 var head='<div class="dh"><button class="back" data-back aria-label="Back to bag" style="'+(view==="checkout"?"display:grid":"")+'">'+ic("back")+'</button><h3>'+(view==="cart"?"Your bag":"Checkout")+'</h3><button class="xc" data-x aria-label="Close bag">'+ic("close")+'</button></div>';
 if(!cart.length){el.innerHTML=head+'<div class="dbody"><div class="cempty"><b>Your bag is empty</b>Find your next favourite piece in the store.<br><br><button class="btn btn-dark" data-x data-go="shop">Start shopping</button></div></div>';return}
 if(view==="cart"){var left=Math.max(0,CONFIG.freeOver-s);
  el.innerHTML=head+'<div class="dbody">'+cart.map(lineHTML).join("")+'<div style="margin-top:16px">'+(hasPre()?'<div class="free">Lusaka delivery for pre-orders is '+money(CONFIG.delivery[1].p)+'</div>':'<div class="free">'+(left?"Add "+money(left)+" for free Lusaka delivery":"You have free Lusaka delivery")+'</div><div class="bar"><i style="width:'+Math.min(100,s/CONFIG.freeOver*100)+'%"></i></div>')+'</div></div>'+
  '<div class="dfoot"><div class="tot big"><span>Subtotal</span><span>'+money(s)+'</span></div><button class="btn btn-dark" style="width:100%" data-checkout>Checkout</button></div>';return}
 /* checkout */
 el.innerHTML=head+'<div class="dbody"><div class="f">'+
  '<div class="fld" id="f-name"><label for="fn">Full name</label><input id="fn" autocomplete="name" value="'+esc(form.name)+'"><small>Please enter your name.</small></div>'+
  '<div class="fld" id="f-phone"><label for="fp">Phone / WhatsApp</label><input id="fp" type="tel" inputmode="tel" autocomplete="tel" placeholder="+260 76 612 7803" value="'+esc(form.phone)+'"><small>Please enter a phone number.</small></div>'+
  '<div><span class="lbl" style="display:block;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);margin-bottom:8px">Delivery</span><div class="f" style="gap:10px">'+CONFIG.delivery.map(function(d){var fee=lfee(d);return '<label class="dopt"><input type="radio" name="dl" value="'+d.id+'" '+(delivery===d.id?"checked":"")+'><div><b>'+dName(d)+'</b><small>'+dNote(d)+'</small></div><b class="price">'+(fee?money(fee):"Free")+'</b></label>'}).join("")+'</div></div>'+
  '<div class="fld" id="f-addr"><label for="fa">Address / town</label><textarea id="fa" rows="2" autocomplete="street-address">'+esc(form.addr)+'</textarea><small>Add your address or the town for courier.</small></div>'+
  '<div class="fld"><label for="fo">Notes (optional)</label><input id="fo" placeholder="Size questions, gift note…" value="'+esc(form.note)+'"></div>'+
  '<div class="note">Tapping the button opens WhatsApp with your order ready to send. We confirm stock and total with you there, then you pay by mobile money or bank transfer.</div></div></div>'+
  '<div class="dfoot"><div class="tot"><span>Subtotal</span><span>'+money(s)+'</span></div><div class="tot"><span>Delivery</span><span id="dfv">'+(dfee()?money(dfee()):"Free")+'</span></div><div class="tot big"><span>Total</span><span id="ttl">'+money(s+dfee())+'</span></div><div class="two"><a class="btn btn-wa" id="waAll" target="_blank" rel="noopener">'+ic("wa")+' '+(p.preorder?"Pre-order on WhatsApp":"Order on WhatsApp")+'</a><button class="btn btn-line" id="copyO">Copy order</button></div></div>';
 setWA()}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function setWA(){var a=$("#waAll");if(a)a.href="https://wa.me/"+CONFIG.wa+"?text="+encodeURIComponent(orderText())}
function validate(){var ok=true;[["name","fn"],["phone","fp"],["addr","fa"]].forEach(function(f){var v=($("#"+f[1]).value||"").trim(),bad=!v||(f[0]==="phone"&&v.replace(/\D/g,"").length<9);$("#f-"+f[0]).classList.toggle("bad",bad);if(bad){ok=false}});return ok}
$("#cartSheet").addEventListener("input",function(e){var m={fn:"name",fp:"phone",fa:"addr",fo:"note"}[e.target.id];if(m){form[m]=e.target.value;var fl=e.target.closest(".fld");fl&&fl.classList.remove("bad");setWA()}});
$("#cartSheet").addEventListener("change",function(e){if(e.target.name==="dl"){delivery=e.target.value;$("#dfv").textContent=dfee()?money(dfee()):"Free";$("#ttl").textContent=money(sub()+dfee());setWA()}});
$("#cartSheet").addEventListener("click",function(e){var t=e.target,b;
 if(t.closest("[data-go]")){closeAny("cart");if(HAS_SHOP)$("#shop").scrollIntoView({behavior:"smooth"});else location.href=HOME+"#shop";return}
 if(t.closest("[data-x]")){closeAny("cart");return}
 if(t.closest("[data-back]")){view="cart";renderCart();return}
 if(t.closest("[data-checkout]")){view="checkout";renderCart();$("#cartSheet .dbody").scrollTop=0;return}
 if(b=t.closest("[data-lq]")){var a=b.dataset.lq.split(":"),l=cart[+a[0]];l.qty+= +a[1];if(l.qty<1)cart.splice(+a[0],1);if(l.qty>99)l.qty=99;save();upd();return}
 if(b=t.closest("[data-rm]")){cart.splice(+b.dataset.rm,1);save();upd();return}
 if(t.closest("#waAll")){if(!validate()){e.preventDefault();var f=$("#cartSheet .fld.bad input,#cartSheet .fld.bad textarea");f&&f.focus();toast("Please complete the highlighted fields")}else{if(window.saveOrder)window.saveOrder({name:form.name,phone:form.phone,address:form.addr,note:form.note,delivery:delivery,items:cart.map(function(l){return{id:l.id,ci:l.ci,size:l.size,qty:l.qty}})});toast("Opening WhatsApp. Send the message to place your order.")}return}
 if(t.closest("#copyO")){var txt=orderText();try{navigator.clipboard.writeText(txt).then(function(){toast("Order copied. Paste it into WhatsApp.")},function(){toast("Copy not available here. Use the WhatsApp button.")})}catch(err){toast("Copy not available here. Use the WhatsApp button.")}}});
$("#hCart").onclick=openCart;

/* ---------- info ---------- */
var INFO={
 delivery:["Delivery information",'<h4>Collect in Lusaka</h4><p>Free. We message you when your order is ready, usually within 30 minutes.</p><h4>Lusaka delivery</h4><p>'+money(CONFIG.delivery[1].p)+', or free over '+money(CONFIG.freeOver)+' on available items. Delivered within 2 hours. Pre-orders always pay the fee and are delivered when they arrive.</p><h4>Nationwide courier</h4><p>From ZMW 150 depending on your town. Arrives in 1 to 2 days. We confirm the exact fee with you on WhatsApp before you pay.</p><h4>Payment</h4><p>Mobile money or bank transfer. You can pay at checkout and add your transaction ID, or pay after we confirm on WhatsApp.</p>'],
 sizes:["Size guide",'<h4>Boots (EU)</h4><table><tr><th>EU</th><th>39</th><th>41</th><th>43</th><th>45</th></tr><tr><td>Foot (cm)</td><td>24.5</td><td>26</td><td>27.5</td><td>29</td></tr></table><h4>Hats</h4><p>Measure around your head, just above the ears and eyebrows. Pick the nearest size. Between sizes, choose the larger and add a hat liner.</p><table><tr><th>Size</th><th>55 cm</th><th>57 cm</th><th>59 cm</th><th>61 cm</th></tr><tr><td>Fits</td><td>Small</td><td>Medium</td><td>Large</td><td>X-Large</td></tr></table><h4>Shirts</h4><table><tr><th>Size</th><th>S</th><th>M</th><th>L</th><th>XL</th><th>XXL</th></tr><tr><td>Chest (in)</td><td>36</td><td>38–40</td><td>42</td><td>44–46</td><td>48</td></tr></table><h4>Jeans</h4><p>Jeans sizes are your waist in inches. Measure around where you wear your jeans and pick that number. Between sizes, choose the larger.</p><h4>Belts</h4><p>Order your trouser size plus 2 inches. Example: a 34 waist wears a size 36 belt.</p>'],
 returns:["Returns & exchanges",'<p>Not quite right? Message us on WhatsApp within 7 days of receiving your order. Unworn items in their original condition can be exchanged for another size or colour.</p><p>Hats and boots should be tried on indoors so they stay in sellable condition.</p>'],
 faq:["How ordering works",'<h4>1. Choose</h4><p>Pick your pieces, size and colour, and add them to your bag.</p><h4>2. Send on WhatsApp</h4><p>Check out and we open WhatsApp with your order already written. Just press send.</p><h4>3. Confirm and pay</h4><p>We reply to confirm stock, delivery and your total, then you pay by mobile money or bank transfer.</p>']};
INFO.about=["Our story",'<p class="lead">It started with a love for Western outfits.</p><p>CATTLEMAN™ began in Lusaka with a simple love for the Western look: a good hat, a pair of boots that has seen some road, a belt with a buckle you are proud of. We wanted that style, and the confidence it gives, to be easy to find here at home.</p><h4>Chosen, not made</h4><p>We do not make these pieces ourselves. We hunt for them. Every hat, boot, shirt and belt in the store is picked by us for its quality: real leather, solid stitching, fabrics that hold their shape and cuts that look better the more you wear them. If it is not good enough for us to wear, it does not make the store.</p><h4>Happy clients, always</h4><p>Nothing makes us prouder than a client who comes back, sends a photo wearing their order, or tells a friend. We are a young Zambian brand and every customer matters to us. If something is not right, tell us and we will sort it out.</p><h4>Thank you</h4><p>Thank you for supporting CATTLEMAN™ and for wearing it with pride.</p>'];
INFO.why=["Why CATTLEMAN",'<h4>Quality you can feel</h4><p>Real leather, solid stitching and fabrics that hold their shape season after season.</p><h4>Carefully selected</h4><p>We do not make our products, we choose them. Every product is picked by hand for quality. If we would not wear it ourselves, it does not make the store.</p><h4>Real people, on WhatsApp</h4><p>Ask about fit, colour or stock and get an answer from a person, not a chatbot.</p><h4>Shopping made easy</h4><p>Order in minutes, collect in Lusaka or have it delivered anywhere in Zambia.</p>'];
INFO.faqs=["Common questions",'<details open><summary>How do I order?</summary><p>Add pieces to your bag, tap Checkout and fill in your details. You can also order any product on WhatsApp. We confirm stock, delivery and your total, then you pay by mobile money or bank transfer.</p></details><details><summary>What does pre-order mean?</summary><p>A pre-order piece is not in the shop yet. You reserve and pay for it now and we tell you when it is ready. If you order more than we have in stock, the extra pieces are pre-order and your order shows exactly how many are available and how many are pre-order.</p></details><details><summary>How long does delivery take?</summary><p>Lusaka delivery is usually within 2 hours for pieces in stock. Nationwide courier takes 1 to 2 days. Pre-order pieces are delivered once they arrive.</p></details><details><summary>How do I find my size?</summary><p>Open the size guide on any product page, or message us on WhatsApp and we will help you choose.</p></details><details><summary>Can I exchange something?</summary><p>Yes. Message us within 7 days of receiving your order. Unworn items in their original condition can be exchanged for another size or colour.</p></details><details><summary>How do I pay?</summary><p>By mobile money or bank transfer. We send you the payment details when you place your order.</p></details><details><summary>I still need help</summary><p>Use the Chat on WhatsApp button on this page and a real person will reply.</p></details>'];
INFO.privacy=["Privacy policy",'<p>We only collect what we need to serve you: your name, phone number, delivery address and email when you order, create an account or join our newsletter.</p><h4>How we use it</h4><p>To process and deliver your order, to reply to you, and, if you subscribe, to send you our newsletter about new arrivals. We never sell your details.</p><h4>Newsletter</h4><p>You can leave the newsletter at any time by replying to any email or messaging us on WhatsApp, and we will remove you.</p><h4>Your choices</h4><p>Ask us on WhatsApp or by email to see, correct or delete the details we hold about you.</p>'];
INFO.terms=["Terms of sale",'<h4>Prices</h4><p>All prices are in Zambian Kwacha (ZMW). We confirm the final total with you before you pay.</p><h4>Orders</h4><p>An order is confirmed once we have replied and payment is received. In-stock pieces are held for you. Pre-order pieces are delivered once they arrive.</p><h4>Delivery</h4><p>Delivery fees and times are shown at checkout and on the Delivery information page.</p><h4>Returns and exchanges</h4><p>Unworn items in their original condition can be exchanged within 7 days. See Returns &amp; exchanges.</p>'];
function storeInfo(){var g=function(k,d){var e=document.querySelector('[data-edit="'+k+'"]');return e&&e.textContent.trim()||d};return["Find us",'<h4>Location</h4><p>'+esc(g("footLoc","Lusaka, Zambia"))+'</p><p><a class="btn btn-dark wide" href="https://www.google.com/maps/search/?api=1&query=PHI+Lusaka+Zambia" target="_blank" rel="noopener">Get directions</a></p>']}
function openInfo(k){if(k==="store")INFO.store=storeInfo();var i=INFO[k];if(!i)return;$("#infoSheet").innerHTML='<div class="dh"><h3>'+i[0]+'</h3><button class="xc" data-x aria-label="Close">'+ic("close")+'</button></div><div class="dbody">'+i[1]+'</div>';openOv("#info")}
$("#infoSheet").addEventListener("click",function(e){if(e.target.closest("[data-x]"))closeAny("info")});
document.addEventListener("click",function(e){var b=e.target.closest("footer [data-info],.nlband [data-info]");if(b)openInfo(b.dataset.info)});

/* ---------- global delegation ---------- */
function toggleHeart(b){var id=b.dataset.heart,i=wish.indexOf(id);if(i>-1)wish.splice(i,1);else wish.push(id);save();$$('[data-heart="'+id+'"]').forEach(function(x){x.setAttribute("aria-pressed",wish.indexOf(id)>-1)});if(S.cat==="fav"&&i>-1)render();if(i<0)toast("Saved to favourites")}
document.addEventListener("click",function(e){var t=e.target,b;
 if(t.closest("#cart")||t.closest("#info"))return;
 if(b=t.closest("#featMore")){FEXP=!FEXP;try{sessionStorage.setItem("cm_fx",FEXP?"1":"0")}catch(e){}var sy2=scrollY;render();if(FEXP)scrollTo(0,sy2);else{var nb=$("#featMore");if(nb)nb.scrollIntoView({block:"center"})}return}
 if(b=t.closest("#moreBtn")){LIM+=12;try{sessionStorage.setItem(LIMK,String(LIM))}catch(e){}var sy=scrollY;render();scrollTo(0,sy);return}
 if(b=t.closest(".dash i")){e.stopPropagation();e.preventDefault();cardShow(b.closest(".card"),+b.dataset.k);return}
 if(b=t.closest("[data-sw]")){e.stopPropagation();e.preventDefault();var cd=b.closest(".card"),pp=byId[cd.dataset.id],cj=+b.dataset.sw;cd.querySelector(".art").innerHTML=pArt(pp,cj);cd.querySelector(".ph").classList.toggle("photo",!!pp.col[cj].img);[].forEach.call(cd.querySelectorAll("[data-sw]"),function(x){x.setAttribute("aria-pressed",x===b)});[].forEach.call(cd.querySelectorAll(".dash i"),function(x,k){x.classList.toggle("on",k===cj)});return}
 if(b=t.closest("[data-heart]")){e.stopPropagation();e.preventDefault();toggleHeart(b);return}
 if(b=t.closest(".card")){if(t.closest("a"))return;location.href=pageUrl(b.dataset.id);return}
 if(b=t.closest("[data-chip]")){if(IS_CAT_PAGE){try{sessionStorage.setItem("cm_row",$("#cats").scrollLeft)}catch(e){}location.href=catUrl(b.dataset.chip)}else setCat(b.dataset.chip);return}
 if(b=t.closest("[data-cat]")){e.preventDefault();location.href=catUrl(b.dataset.cat);return}
 if(t.closest("#clr")){resetF();return}
 if(b=t.closest("[data-go]")){e.preventDefault();$("#"+b.dataset.go).scrollIntoView({behavior:"smooth"})}});
document.addEventListener("keydown",function(e){if(e.key==="Enter"&&e.target.classList&&e.target.classList.contains("card")){location.href=pageUrl(e.target.dataset.id)}});

/* ---------- nav highlight ---------- */
var secs=["top","shop","about","contact"];
function spy(){if(!IS_HOME)return;var y=window.scrollY+140,cur="top";secs.forEach(function(s){var el=document.getElementById(s);if(el&&el.getBoundingClientRect().top+window.scrollY<=y)cur=s});
 $$("nav.main a").forEach(function(a){a.classList.toggle("on",a.getAttribute("href")==="#"+cur)});
}
var tk=false;window.addEventListener("scroll",function(){if(!tk){tk=true;requestAnimationFrame(function(){spy();tk=false})}},{passive:true});

/* ---------- hero banner: swap photos every 10 seconds ---------- */
(function(){var last=null,t0=0;function pl(v){try{var q=v.play();if(q&&q.catch)q.catch(function(){})}catch(e){}}
 setInterval(function(){var m=$$("#heroArt img,#heroArt video");if(!m.length)return;var cur=-1;m.forEach(function(x,k){if(x.classList.contains("on"))cur=k});if(cur<0){m[0].classList.add("on");cur=0}var c=m[cur];
  if(document.hidden){if(c.tagName==="VIDEO")try{c.pause()}catch(e){}return}
  if(c!==last){last=c;t0=Date.now();var nx=m[(cur+1)%m.length];if(nx.tagName==="VIDEO")nx.preload="auto"}
  if(c.tagName==="VIDEO"&&c.paused)pl(c);
  m.forEach(function(x){if(x!==c&&x.tagName==="VIDEO"&&!x.paused&&Date.now()-t0>1400)try{x.pause()}catch(e){}});
  if(m.length>1&&Date.now()-t0>=(c.tagName==="VIDEO"?9000:5000)){var n=m[(cur+1)%m.length];if(n.tagName==="VIDEO"){try{n.currentTime=0}catch(e){}pl(n)}n.classList.add("on");c.classList.remove("on")}
 },500)})();

var Q=function(s){return document.querySelector(s)};
/* ---------- checkout page: details, delivery, payment, confirmation ---------- */
var PAY={method:"",net:"mtn",ref:"",mname:""};
function payCfg(){var p=((window.SITE_SETTINGS||{}).pay)||{};
 /* name on the payment account; the old brand-name value counts as not set */
 var acc=String(p.accName||"").trim();if(!acc||/^cattleman(™)?$/i.test(acc))acc="Vernon Nsofwa";
 var nets=[["mtn","MTN MoMo",p.mtn],["airtel","Airtel Money",p.airtel],["zamtel","Zamtel Kwacha",p.zamtel]].filter(function(n){return n[2]&&String(n[2]).trim()});
 var m=[];
 if(!p.noMomo)m.push({id:"momo",t:"Mobile money",s:"MTN · Airtel",nets:nets,acc:acc});
 if(p.bankAcc&&String(p.bankAcc).trim())m.push({id:"bank",t:"Bank transfer",s:(p.bankName||"Bank")+" · "+(p.bankAcc),bank:{name:p.bankName||"",acc:p.bankAcc,holder:acc,branch:p.bankBranch||""}});
 if(p.linkUrl&&/^https?:\/\//.test(p.linkUrl))m.push({id:"link",t:p.linkLabel||"Card or online payment",s:"Pay securely now",url:p.linkUrl});
 if(!m.length)m.push({id:"momo",t:"Mobile money",s:"MTN · Airtel",nets:nets,acc:acc});
 return m}
var PIC={momo:'<svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M11 18h2"/></svg>',bank:'<svg viewBox="0 0 24 24"><path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/></svg>',link:'<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2.6"/><path d="M3 10h18M7 15h4"/></svg>',cod:'<svg viewBox="0 0 24 24"><rect x="2.5" y="6.5" width="19" height="11" rx="2.6"/><circle cx="12" cy="12" r="2.6"/></svg>'};
/* pre-order estimated delivery: 10 to 14 days from the day of purchase */
function etaDates(){var f=function(n){var d=new Date();d.setDate(d.getDate()+n);return d.getDate()+" "+["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getMonth()]+" "+d.getFullYear()};return f(10)+" – "+f(14)}
function splitQ(p,ci,size,qty){if(p.preorder)return{av:0,pre:qty};var k=(ci||0)+"|"+(size||""),st=p.stock;if(st&&typeof st==="object"&&Object.keys(st).length&&(k in st)){var a=Math.max(0,Math.min(qty,Number(st[k])||0));return{av:a,pre:qty-a}}return{av:qty,pre:0}}
function splitNote(l){var p=byId[l.id],s=splitQ(p,l.ci,l.size,l.qty);if(p.preorder||!s.pre)return"";return '<div class="splitn">'+(s.av?'<b>'+s.av+' available</b> · ':'')+'<b class="pr">'+s.pre+' pre-order</b></div>'}
function hasPre(){return cart.some(function(l){return splitQ(byId[l.id],l.ci,l.size,l.qty).pre>0})}
function allPre(){return cart.length>0&&cart.every(function(l){return splitQ(byId[l.id],l.ci,l.size,l.qty).av===0})}
function etaHTML(){return hasPre()?'<div class="co-eta"><span>Estimated delivery'+(allPre()?'':' (pre-order items)')+'</span><b>'+etaDates()+'</b></div>':''}
function coCode(){return "CM"+Date.now().toString(36).slice(-5).toUpperCase()}
function coMethod(){var ms=payCfg();return ms.find(function(m){return m.id===PAY.method})||ms[0]}
function coSummary(){return cart.map(function(l){var p=byId[l.id],c=p.col[l.ci];return '<div class="cs-i"><span class="cs-t" style="--t:'+p.tone+'">'+pArt(p,l.ci)+'<em>'+l.qty+'</em></span><span class="cs-n"><b>'+esc(p.n)+'</b><small>'+esc(c.n)+(l.size&&l.size!=="One size"?" · "+esc(l.size):"")+(p.preorder?" · Pre-order":"")+'</small>'+splitNote(l)+'</span><span class="cs-p">'+money(p.price*l.qty)+'</span></div>'}).join("")}
function coTotals(){var s=sub(),f=dfee();return '<div class="cs-r"><span>Subtotal</span><span>'+money(s)+'</span></div><div class="cs-r"><span>Delivery</span><span data-codel>'+(f?money(f):"Free")+'</span></div><div class="cs-r big"><span>Total</span><span data-cototal>'+money(s+f)+'</span></div>'+etaHTML()}
function payBody(m){
 if(m.id==="momo"){var nets=m.nets;if(!nets.length)return '<p class="pm-t">After you place your order we send you our mobile money number on WhatsApp. Pay it, and we confirm right away.</p>';
  if(!nets.some(function(n){return n[0]===PAY.net}))PAY.net=nets[0][0];
  var cur=nets.find(function(n){return n[0]===PAY.net});
  return '<div class="nets">'+nets.map(function(n){return '<button type="button" class="net'+(n[0]===PAY.net?" on":"")+'" data-net="'+n[0]+'">'+n[1]+'</button>'}).join("")+'</div><div class="pm-box"><small>Send to</small><b>'+esc(cur[2])+'</b><small>'+esc(m.acc)+'</small><button type="button" class="cp" data-cp="'+esc(cur[2])+'">Copy number</button></div><p class="pm-t">Pay the total, then enter your transaction ID below so we can match it quickly. You can also add it later on WhatsApp.</p><div class="fld"><label for="cref">Transaction ID (optional)</label><input id="cref" placeholder="e.g. MP240101.1234.A56789" value="'+esc(PAY.ref)+'"></div><div class="fld"><label for="cmname">Your Mobile Money Name (optional)</label><input id="cmname" maxlength="60" placeholder="Name on the number you paid from" value="'+esc(PAY.mname)+'"></div>'}
 if(m.id==="bank"){var b=m.bank;return '<div class="pm-box"><small>'+esc(b.name)+(b.branch?" · "+esc(b.branch):"")+'</small><b>'+esc(b.acc)+'</b><small>'+esc(b.holder)+'</small><button type="button" class="cp" data-cp="'+esc(b.acc)+'">Copy account number</button></div><p class="pm-t">Transfer the total and use your order code as the reference. Send us the proof on WhatsApp.</p><div class="fld"><label for="cref">Transfer reference (optional)</label><input id="cref" value="'+esc(PAY.ref)+'"></div>'}
 if(m.id==="link")return '<p class="pm-t">You will be taken to our secure payment page to pay by card or mobile money. Come back here afterwards to see your confirmation.</p>';
 return '<p class="pm-t">Pay when your order is handed to you in Lusaka, or to the courier on delivery. Cash and mobile money are both fine.</p>'}
function coPayHTML(){var ms=payCfg();if(!PAY.method||!ms.some(function(m){return m.id===PAY.method}))PAY.method=ms[0].id;
 return ms.map(function(m){var on=m.id===PAY.method;return '<label class="pm'+(on?" on":"")+'"><input type="radio" name="pm" value="'+m.id+'" '+(on?"checked":"")+'><span class="pm-h"><span class="pm-ic">'+PIC[m.id]+'</span><span class="pm-n"><b>'+esc(m.t)+'</b><small>'+esc(m.s)+'</small></span><span class="pm-dot"></span></span><span class="pm-b">'+(on?payBody(m):"")+'</span></label>'}).join("")}
function coBtnLabel(){var m=coMethod();return m&&m.id==="link"?"Pay now":(allPre()?"Pre-order":"Place order")}
function openCheckout(){
 if(!cart.length){toast("Your bag is empty");return}
 closeAny("cart");
 var el=Q("#co");if(!el){el=document.createElement("div");el.id="co";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");document.body.appendChild(el)}
 var s=sub();
 el.innerHTML='<div class="co-top"><button class="co-back" data-coback aria-label="Back">'+ic("back")+'</button><b>Checkout</b><span class="co-lock"><svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/></svg>Secure</span></div>'+
 '<div class="co-wrap"><div class="co-main">'+
 '<section class="co-card"><h3><i>1</i>Your details</h3><div class="fld" id="c-name"><label for="coname">Full name</label><input id="coname" autocomplete="name" value="'+esc(form.name)+'"><small>Please enter your name.</small></div><div class="fld" id="c-phone"><label for="cp">Phone / WhatsApp</label><input id="cp" type="tel" inputmode="tel" autocomplete="tel" placeholder="+260 76 612 7803" value="'+esc(form.phone)+'"><small>Please enter a phone number.</small></div></section>'+
 '<section class="co-card"><h3><i>2</i>Delivery</h3><div class="f" style="gap:10px">'+CONFIG.delivery.map(function(d){var fee=lfee(d);return '<label class="dopt"><input type="radio" name="cdl" value="'+d.id+'" '+(delivery===d.id?"checked":"")+'><div><b>'+dName(d)+'</b><small>'+dNote(d)+'</small></div><b class="price">'+(fee?money(fee):"Free")+'</b></label>'}).join("")+'</div><div class="fld" id="c-addr" style="margin-top:14px"><label for="ca">Address / town</label><textarea id="ca" rows="2" autocomplete="street-address">'+esc(form.addr)+'</textarea><small>Add your address or the town for courier.</small></div></section>'+
 '<section class="co-card"><h3><i>3</i>Payment</h3><div class="pms" id="pms">'+coPayHTML()+'</div></section>'+
 '<section class="co-card"><h3><i>4</i>Notes <em>optional</em></h3><div class="fld"><input id="cno" placeholder="Size questions, gift note…" value="'+esc(form.note)+'"></div></section>'+
 '</div><aside class="co-sum"><div class="co-card"><h3>Order summary</h3><div class="cs-list">'+coSummary()+'</div><div class="cs-tot" id="cstot">'+coTotals()+'</div><p class="co-sec"><svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/></svg>Your details are used only to process this order.</p></div></aside></div>'+
 '<div class="co-bar"><button class="btn btn-dark" data-cogo>'+coBtnLabel()+'</button></div>';
 el.classList.add("open");document.body.classList.add("lock");el.scrollTop=0}
function closeCheckout(){var el=Q("#co");if(el)el.classList.remove("open");document.body.classList.remove("lock")}
function coValidate(){var ok=true;[["name","coname"],["phone","cp"],["addr","ca"]].forEach(function(f){var v=(Q("#"+f[1]).value||"").trim(),bad=!v||(f[0]==="phone"&&v.replace(/\D/g,"").length<9);Q("#c-"+f[0]).classList.toggle("bad",bad);if(bad)ok=false});return ok}
function coPlace(){
 if(!coValidate()){var f=Q("#co .fld.bad input,#co .fld.bad textarea");f&&f.focus();toast("Please complete the highlighted fields");return}
 var m=coMethod(),code=coCode(),d=CONFIG.delivery.find(function(x){return x.id===delivery}),total=sub()+dfee(),items=cart.map(function(l){return{id:l.id,ci:l.ci,size:l.size,qty:l.qty}});
 var ref=(Q("#cref")||{}).value||PAY.ref||"";
 var mname=m.id==="momo"?((Q("#cmname")||{}).value||PAY.mname||"").replace(/·/g," ").trim():"";
 var payNote="Order "+code+" · Pay: "+m.t+(m.id==="momo"&&m.nets&&m.nets.length?" ("+(m.nets.find(function(n){return n[0]===PAY.net})||[0,""])[1]+")":"")+(ref?" · Ref "+ref:"")+(mname?" · MM name "+mname:"");
 if(m.id==="link"){var w=window.open(m.url.replace(/\{amount\}/g,total).replace(/\{order\}/g,code).replace(/\{name\}/g,encodeURIComponent(form.name)).replace(/\{phone\}/g,encodeURIComponent(form.phone)),"_blank","noopener")}
 if(window.saveOrder)window.saveOrder({name:form.name,phone:form.phone,address:form.addr,note:(payNote+cart.filter(function(l){return splitQ(byId[l.id],l.ci,l.size,l.qty).pre>0}).map(function(l){var q=splitQ(byId[l.id],l.ci,l.size,l.qty);return " · PRE-ORDER: "+byId[l.id].n+" ×"+q.pre+(q.av?" (+"+q.av+" in stock)":"")}).join("")+(hasPre()?" · ETA "+etaDates():"")+(form.note?" · "+form.note:"")).slice(0,400),delivery:delivery,items:items});
 var snap={code:code,m:m,ref:ref,total:total,d:d,lines:cart.slice(),text:null,eta:etaHTML()};
 var t="Hello CATTLEMAN™! Order "+code+"\n\n"+cart.map(function(l,i){var p=byId[l.id],c=p.col[l.ci];var sq=splitQ(p,l.ci,l.size,l.qty);return (i+1)+". "+(p.preorder?"[PRE-ORDER] ":"")+p.n+" — "+c.n+(l.size&&l.size!=="One size"?", "+l.size:"")+" × "+l.qty+(!p.preorder&&sq.pre?" ("+(sq.av?sq.av+" available, ":"")+sq.pre+" pre-order)":"")+" — "+money(p.price*l.qty)}).join("\n");
 t+="\n\nSubtotal: "+money(sub())+"\nDelivery: "+dName(d)+" — "+(dfee()?money(dfee()):"Free")+"\nTotal: "+money(total)+(hasPre()?"\nEstimated delivery"+(allPre()?"":" (pre-order items)")+": "+etaDates():"")+"\nPayment: "+m.t+(ref?" (ref "+ref+")":"")+(mname?"\nMobile Money name: "+mname:"")+"\n\nName: "+form.name+"\nPhone: "+form.phone+"\nAddress: "+form.addr+(form.note?"\nNotes: "+form.note:"");
 snap.text=t;coDone(snap);cart=[];save();upd()}
function coDone(o){var el=Q("#co"),m=o.m,pay="";
 if(m.id==="momo"){var nets=m.nets,cur=nets.find(function(n){return n[0]===PAY.net});pay=cur?'<div class="pm-box"><small>Send '+money(o.total)+' to '+cur[1]+'</small><b>'+esc(cur[2])+'</b><small>'+esc(m.acc)+' · use <strong>'+o.code+'</strong> as the reference</small><button type="button" class="cp" data-cp="'+esc(cur[2])+'">Copy number</button></div>':'<p class="pm-t">We will send you our mobile money number on WhatsApp now.</p>'}
 else if(m.id==="bank")pay='<div class="pm-box"><small>Transfer '+money(o.total)+' · '+esc(m.bank.name)+'</small><b>'+esc(m.bank.acc)+'</b><small>'+esc(m.bank.holder)+' · reference <strong>'+o.code+'</strong></small><button type="button" class="cp" data-cp="'+esc(m.bank.acc)+'">Copy account number</button></div>';
 else if(m.id==="link")pay='<p class="pm-t">A secure payment page was opened in a new tab. If it did not open, <a href="'+esc(m.url.replace(/\{amount\}/g,o.total).replace(/\{order\}/g,o.code).replace(/\{name\}/g,"").replace(/\{phone\}/g,""))+'" target="_blank" rel="noopener"><b>tap here to pay</b></a>.</p>';
 else pay='<p class="pm-t">Please have '+money(o.total)+' ready when your order is handed to you.</p>';
 el.innerHTML='<div class="co-top"><span></span><b>Order placed</b><span></span></div><div class="co-done"><div class="ok"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l8 8 15-17"/></svg></div><h2>Thank you, '+esc((form.name||"").split(" ")[0])+'!</h2><p class="lead">Your order <b>'+o.code+'</b> is in. Send it to us on WhatsApp so we confirm stock and arrange delivery.</p>'+o.eta+'<div class="co-card">'+pay+'</div><a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/'+CONFIG.wa+'?text='+encodeURIComponent(o.text)+'">'+ic("wa")+' Send order on WhatsApp</a><button class="btn btn-line" data-coclose>Continue shopping</button></div>'}
document.addEventListener("click",function(e){var t=e.target,b;
 if(t.closest("[data-checkout]")&&t.closest("#cartSheet")){e.stopImmediatePropagation();openCheckout();return}
 if(!t.closest("#co"))return;
 if(t.closest("[data-coback]")){closeCheckout();view="cart";openCart();return}
 if(t.closest("[data-coclose]")){closeCheckout();if(HAS_SHOP)Q("#shop").scrollIntoView({behavior:"smooth"});else location.href=HOME+"#shop";return}
 if(t.closest("[data-cogo]")){coPlace();return}
 if(b=t.closest("[data-net]")){PAY.net=b.dataset.net;var m=coMethod();Q(".pm.on .pm-b").innerHTML=payBody(m);return}
 if(b=t.closest("[data-cp]")){e.preventDefault();var v=b.dataset.cp;try{navigator.clipboard.writeText(v).then(function(){toast("Copied "+v)},function(){toast(v)})}catch(err){toast(v)}return}
},true);
function coLive(e){var m={coname:"name",cp:"phone",ca:"addr",cno:"note"}[e.target.id];if(m&&e.target.closest&&e.target.closest("#co")){var v=(e.target.value||"");form[m]=v;var fl=e.target.closest(".fld");if(fl&&m!=="note"){var t=v.trim(),bad=!t||(m==="phone"&&t.replace(/\D/g,"").length<9);if(!bad||e.type==="focusout")fl.classList.toggle("bad",bad&&e.type==="focusout");else fl.classList.remove("bad")}}if(e.target.id==="cref")PAY.ref=e.target.value;if(e.target.id==="cmname")PAY.mname=e.target.value}
["input","change","keyup","focusout"].forEach(function(ev){document.addEventListener(ev,coLive,true)});
document.addEventListener("change",function(e){if(!e.target.closest||!e.target.closest("#co"))return;
 if(e.target.name==="cdl"){delivery=e.target.value;Q("#cstot").innerHTML=coTotals();$Q("#co [data-cototal]").forEach(function(x){x.textContent=money(sub()+dfee())});$Q("#co [data-cogo]").forEach(function(x){x.textContent=coBtnLabel()})}
 if(e.target.name==="pm"){PAY.method=e.target.value;PAY.ref="";$Q("#co .pm").forEach(function(x){var on=x.querySelector("input").checked;x.classList.toggle("on",on);x.querySelector(".pm-b").innerHTML=on?payBody(coMethod()):""});$Q("#co [data-cogo]").forEach(function(x){x.textContent=coBtnLabel()})}});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&Q("#co")&&Q("#co").classList.contains("open")&&Q("#co .co-done")===null)closeCheckout()});

/* ---------- start ---------- */
var qs=new URLSearchParams(location.search);
if(CATEGORY){if(CATEGORY==='best-sellers')BEST_ON=true;else if(CATEGORY==='preorder')S.pre=true;else if(GEN)S.g=CATEGORY;else S.cat=CATEGORY;render();$$("nav.main a").forEach(function(a){a.classList.toggle("on",(a.getAttribute("href")||"").split("/").pop()===location.pathname.split("/").pop())});if(qs.get("search"))setTimeout(function(){$("#q").focus()},350)}
else if(IS_HOME){
 var qc=qs.get("cat");if(qc&&catById[qc])S.cat=qc;
 render();
 var h0=location.hash;if(h0.indexOf("#p-")===0&&byId[h0.slice(3)])location.replace(pageUrl(h0.slice(3))); /* old product links */
 if(qs.get("search"))setTimeout(function(){$("#q").focus()},350);
}else{
 var pp=byId[PRODUCT_ID];
 if(pp){D={p:pp,ci:colOrd(pp)[0]||0,size:pp.sz.length===1&&pp.out.indexOf(pp.sz[0])<0?pp.sz[0]:"",qty:1,img:0};document.body.classList.add("pp");document.title=pp.n+" | CATTLEMAN™ Zambia";renderPDP()}
 else if(PRODUCT_ID){document.body.classList.add("pp");$("#pdpPage").innerHTML='<div class="empty" style="padding:80px 0;text-align:center"><b>This product is no longer available</b><br><br><a class="btn btn-dark" href="'+HOME+'#shop">Back to the shop</a></div>'}
}
upd();spy();
/* ===== Customer reviews: stars on products, review list, write-a-review form ===== */
function rvList(pid){return (window.REVIEWS||{})[pid]||[]}
function rvStat(pid){var l=rvList(pid),n=l.length;if(!n)return null;var s=0;l.forEach(function(r){s+=+r.rating||0});return{n:n,avg:s/n}}
function starsHTML(avg){var f=Math.round(avg*2)/2,h="";for(var i=1;i<=5;i++)h+='<i class="'+(f>=i?"f":f>=i-.5?"h":"e")+'"></i>';return '<span class="stars" aria-hidden="true">'+h+'</span>'}
function rvLine(p,link){var s=rvStat(p.id);if(!s)return "";var t='<span class="rate">'+starsHTML(s.avg)+'<small>'+s.avg.toFixed(1)+' ('+s.n+')</small></span>';return link?'<a class="rate lnk" href="#reviews" data-rvgo aria-label="'+s.avg.toFixed(1)+' out of 5 stars, '+s.n+' reviews">'+starsHTML(s.avg)+'<small>'+s.avg.toFixed(1)+' · '+s.n+' review'+(s.n>1?'s':'')+'</small></a>':t}
function rvDate(a){try{return new Date(a).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})}catch(e){return ""}}
function rvItem(r){var ph=(RV.ph[r.id]||[]);return '<article class="rvi" id="rv-'+esc(r.id)+'"><div class="rvt"><span class="av">'+esc((r.name||"?").trim().charAt(0).toUpperCase())+'</span><div><b>'+esc(r.name)+'</b><small>'+rvDate(r.at)+'</small></div>'+starsHTML(r.rating)+'</div>'+(r.body?'<p>'+esc(r.body)+'</p>':'')+
 (ph.length?'<div class="rvp">'+ph.map(function(u){return '<button type="button" data-rvimg="'+esc(u)+'" aria-label="View photo"><img src="'+esc(u)+'" alt="Customer photo" loading="lazy"></button>'}).join("")+'</div>':(r.np?'<div class="rvp"><span class="rvl">'+r.np+' photo'+(r.np>1?'s':'')+'…</span></div>':''))+'</article>'}
function rvSection(p){var l=rvList(p.id),s=rvStat(p.id),mx=window.RVMAX==null||isNaN(window.RVMAX)?3:window.RVMAX,show=(RV.all||mx<1)?l:l.slice(0,mx);
 var sum=s?'<div class="rvsum"><b>'+s.avg.toFixed(1)+'</b>'+starsHTML(s.avg)+'<small>'+s.n+' review'+(s.n>1?'s':'')+'</small></div>':'<p class="rvno">No reviews yet. Be the first to share how it fits and feels.</p>';
 var stars="";for(var i=1;i<=5;i++)stars+='<button type="button" data-rvstar="'+i+'" aria-label="'+i+' star'+(i>1?'s':'')+'" class="'+(RV.rating>=i?"on":"")+'"></button>';
 var form=RV.sent?'<div class="rvthx"><b>Thank you!</b><p>Your review was sent. It will show here once we have approved it.</p></div>':
 (RV.form?'<form class="rvf" id="rvForm" novalidate><label class="f"><span>Your name</span><input id="rvName" maxlength="60" autocomplete="name" placeholder="e.g. Mutale"></label>'+
 '<div class="f"><span>Your rating</span><div class="rvpick" id="rvPick">'+stars+'</div></div>'+
 '<label class="f"><span>Your review</span><textarea id="rvBody" maxlength="1200" rows="4" placeholder="How is the quality, fit and delivery?"></textarea></label>'+
 '<div class="f"><span>Add photos (optional)</span><div class="rvadd" id="rvAdd">'+RV.photos.map(function(u,i){return '<div class="ph" style="background-image:url(\''+u+'\')"><button type="button" data-rvdel="'+i+'" aria-label="Remove">×</button></div>'}).join("")+(RV.photos.length<3?'<label class="rvup">+<input type="file" accept="image/*" multiple id="rvFile" hidden></label>':'')+'</div></div>'+
 '<input id="rvHp" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><p class="rverr" id="rvErr"></p><div class="rvact"><button type="button" class="btn btn-line" data-rvclose>Cancel</button><button type="submit" class="btn btn-dark" id="rvSend">Send review</button></div></form>':'');
 return '<section class="rvs" id="reviews"><div class="rvh"><div><h2>Customer reviews</h2>'+sum+'</div>'+(RV.form||RV.sent?'':'<button class="btn btn-dark" data-rvopen>Write a review</button>')+'</div>'+form+
 (l.length?'<div class="rvl2">'+show.map(rvItem).join("")+'</div>'+(mx>0&&l.length>mx&&!RV.all?'<button class="btn btn-line rvmore" data-rvall>Show all '+l.length+' reviews</button>':''):'')+'</section>'}
function rvPhotos(pid){var C=window.CATTLEMAN||{};if(!C.supabaseUrl||!C.anonKey||!rvList(pid).some(function(r){return r.np}))return;
 var h={apikey:C.anonKey,"Content-Type":"application/json"};if(C.anonKey.indexOf("sb_")!==0)h.Authorization="Bearer "+C.anonKey;
 fetch(C.supabaseUrl+"/rest/v1/rpc/get_review_photos",{method:"POST",headers:h,body:JSON.stringify({p:pid})}).then(function(r){return r.ok?r.json():{}}).then(function(m){RV.ph=m||{};var s=$("#reviews");if(s&&D&&D.p&&D.p.id===pid&&!RV.form){var y=window.scrollY;s.outerHTML=rvSection(D.p);window.scrollTo(0,y)}}).catch(function(){})}
function rvRedraw(keep){var s=$("#reviews");if(!s||!D)return;var nm=$("#rvName")&&$("#rvName").value,bd=$("#rvBody")&&$("#rvBody").value;s.outerHTML=rvSection(D.p);if(keep){if($("#rvName"))$("#rvName").value=nm||"";if($("#rvBody"))$("#rvBody").value=bd||""}}
function rvShrink(file,cb){var fr=new FileReader();fr.onload=function(){var im=new Image();im.onload=function(){var m=720,k=Math.min(1,m/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);var q=.72,u=c.toDataURL("image/jpeg",q);while(u.length>150000&&q>.3){q-=.1;u=c.toDataURL("image/jpeg",q)}cb(u)};im.onerror=function(){cb(null)};im.src=fr.result};fr.onerror=function(){cb(null)};fr.readAsDataURL(file)}
(function(){var root=document.getElementById("pdpPage");if(!root)return;
 root.addEventListener("click",function(e){var t=e.target,b;
  if(t.closest("[data-rvgo]")){e.preventDefault();var s=$("#reviews");s&&s.scrollIntoView({behavior:"smooth",block:"start"});return}
  if(t.closest("[data-rvopen]")){RV.form=1;RV.sent=0;rvRedraw();var n=$("#rvName");n&&n.focus({preventScroll:true});var f=$("#rvForm");f&&f.scrollIntoView({behavior:"smooth",block:"center"});return}
  if(t.closest("[data-rvclose]")){RV.form=0;RV.photos=[];RV.rating=0;rvRedraw();return}
  if(t.closest("[data-rvall]")){RV.all=1;rvRedraw();return}
  if(b=t.closest("[data-rvstar]")){RV.rating=+b.dataset.rvstar;$$("#rvPick button").forEach(function(x,i){x.classList.toggle("on",i<RV.rating)});return}
  if(b=t.closest("[data-rvdel]")){RV.photos.splice(+b.dataset.rvdel,1);rvRedraw(1);return}
  if(b=t.closest("[data-rvimg]")){var o=document.createElement("div");o.className="rvlb";o.innerHTML='<img src="'+b.dataset.rvimg+'" alt="Customer photo"><button aria-label="Close">×</button>';o.addEventListener("click",function(){o.remove()});document.body.appendChild(o);return}
 });
 root.addEventListener("change",function(e){var f=e.target;if(f.id!=="rvFile")return;var files=[].slice.call(f.files).slice(0,3-RV.photos.length),n=files.length;if(!n)return;
  files.forEach(function(x){rvShrink(x,function(u){if(u)RV.photos.push(u);if(--n===0)rvRedraw(1)})})});
 root.addEventListener("submit",function(e){if(e.target.id!=="rvForm")return;e.preventDefault();
  var name=($("#rvName").value||"").trim(),body=($("#rvBody").value||"").trim(),er=$("#rvErr");
  if($("#rvHp").value)return;
  if(!name){er.textContent="Please enter your name.";return}
  if(!RV.rating){er.textContent="Please choose a star rating.";return}
  var btn=$("#rvSend");btn.disabled=true;btn.textContent="Sending…";
  var C=window.CATTLEMAN||{},pl={pid:D.p.id,name:name,rating:RV.rating,body:body,photos:RV.photos},done=function(){RV.sent=1;RV.form=0;RV.photos=[];RV.rating=0;rvRedraw();var s=$("#reviews");s&&s.scrollIntoView({block:"nearest"})};
  if(!C.supabaseUrl||!C.anonKey){done();return}
  var h={apikey:C.anonKey,"Content-Type":"application/json"};if(C.anonKey.indexOf("sb_")!==0)h.Authorization="Bearer "+C.anonKey;
  fetch(C.supabaseUrl+"/rest/v1/rpc/submit_review",{method:"POST",headers:h,body:JSON.stringify({r:pl})}).then(function(r){if(!r.ok)throw 0;done()}).catch(function(){btn.disabled=false;btn.textContent="Send review";er.textContent="Could not send. Check your connection and try again."})})})();

};

/* ---------- every frame takes its photo's own shape: whole photo, no bars, no cropping ---------- */
(function(){var hero=document.querySelector(".hero"),art=document.getElementById("heroArt");
 /* show the owner's current banner straight away (remembered from the last visit) so the old default photo never flashes */
 /* a different banner photo opens first on every refresh */
 var pick=function(list){return list.length>1?Math.floor(Math.random()*list.length):0};
 try{var cb=JSON.parse(localStorage.getItem("cm_bn")||"null");if(art&&cb&&cb.length){art.classList.remove("wait");var st=pick(cb);cb=cb.slice(st).concat(cb.slice(0,st));art.innerHTML=cb.map(function(u,i){var q=u.replace(/"/g,"");return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(q)?'<video'+(i===0?' class="on"':'')+' src="'+q+'" muted playsinline loop preload="'+(i<2?'auto':'metadata')+'" aria-hidden="true" style="object-position:50% 28%"></video>':'<img'+(i===0?' class="on"':'')+' src="'+q+'" alt="" style="object-position:50% 28%">'}).join("");[].forEach.call(art.querySelectorAll("video"),function(v){v.muted=true})}
  else if(art&&window.CATTLEMAN&&CATTLEMAN.supabaseUrl){art.classList.add("wait");setTimeout(function(){art.classList.remove("wait")},2500)}else if(art)art.classList.remove("wait")}catch(e){if(art)art.classList.remove("wait")}
 if(art&&!(window.CATTLEMAN&&CATTLEMAN.supabaseUrl&&!localStorage.getItem("cm_bn"))){var ims=[].slice.call(art.querySelectorAll("img"));if(ims.length>1&&!art.dataset.shuf){art.dataset.shuf=1;var s0=pick(ims);ims.forEach(function(m){m.classList.remove("on")});ims.slice(s0).concat(ims.slice(0,s0)).forEach(function(m){art.appendChild(m)});art.querySelector("img").classList.add("on")}}
 function r(im){return im&&im.complete&&im.naturalWidth?im.naturalWidth/im.naturalHeight:0}
 var HK="cm_hr2",lock=0,hm={};try{hm=JSON.parse(localStorage.getItem(HK)||"{}")||{}}catch(e){}
 (function(){var f=art&&art.querySelector("img");if(f){var src=f.getAttribute("src"),br=(window.SITE_SETTINGS||{}).bannerR||{},k0=+br[src]||hm[src];if(k0>0)lock=k0}})();
 function heroApply(){}
 function heroFit(){}
 heroApply();
 /* the big photo box keeps one size for every photo (see site.css); fill.js fits each photo into it */
 function gmFit(){}
 window.cmGmFit=gmFit;
 function one(im){var k=r(im);if(!k)return;
  if(im.closest(".card .ph"))return;
  else if(im.closest("#gm"))gmFit();
  else if(art&&art.contains(im))heroFit()}
 function sweep(){document.querySelectorAll(".card .ph img,.gal-thumbs img,#gm img,#heroArt img").forEach(function(im){if(im.dataset.fit!==im.currentSrc+""){if(r(im)){im.dataset.fit=im.currentSrc+"";one(im)}}})}
 document.addEventListener("load",function(e){if(e.target&&e.target.tagName==="IMG"){one(e.target);sweep()}},true);
 try{new MutationObserver(function(){sweep()}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["class"]})}catch(e){}
 addEventListener("resize",heroApply);addEventListener("load",function(){sweep();heroFit()});sweep();heroFit()})();

/* instant page opens: prefetch a product / collection page the moment it is touched or hovered */
(function(){var done={};function pf(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var u=a.href;if(!u||done[u]||a.target==="_blank"||u.indexOf(location.origin)!==0&&location.protocol!=="file:")return;if(/^(mailto|tel|javascript):/.test(u)||u.split("#")[0]===location.href.split("#")[0])return;done[u]=1;var l=document.createElement("link");l.rel="prefetch";l.href=u;document.head.appendChild(l)}
document.addEventListener("touchstart",pf,{passive:true,capture:true});document.addEventListener("mouseover",pf,{passive:true,capture:true})})();

/* never leave a button looking pressed when coming back to a page */
(function(){function clr(){try{var a=document.activeElement;a&&a!==document.body&&a.blur&&a.blur()}catch(e){}document.documentElement.classList.add("nohov");setTimeout(function(){document.documentElement.classList.remove("nohov")},60)}
window.addEventListener("pageshow",clr);window.addEventListener("pagehide",clr);document.addEventListener("visibilitychange",function(){if(!document.hidden)clr()})})();

/* frame colour = the photo's own edge colour, so whole photos sit in their frame with no visible borders */
(function(){var SEL=".card .ph img,.gal-main img,.gal-thumbs img,.th img,.t img,.slide img,.relrow img",cache={},FR=".ph,.gal-main,.th,.t,.slide,button,a";
function paint(im,c){var f=im.closest(FR);if(f)f.style.backgroundColor=c}
var XC={};function ext(im){return;var f=im.closest(".card .ph,.gal-main .slide");if(!f||im.dataset.ext||!im.naturalWidth)return;var fw=f.clientWidth,fh=f.clientHeight;if(!fw||!fh)return;var nw=im.naturalWidth,nh=im.naturalHeight,ir=nw/nh,fr=fw/fh;if(Math.abs(ir-fr)<.025){im.dataset.ext="1";return}
 var u=im.currentSrc||im.src,key=u+"|"+fr.toFixed(2);if(XC[key]){im.dataset.ext="1";im.src=XC[key];return}
 var x=new Image();x.crossOrigin="anonymous";x.onload=function(){try{var cw,ch,c=document.createElement("canvas"),g;
  /* almost the right shape already: trim a sliver of plain edge instead of inventing background, so the picture stays 100% original */
  var cf=ir>fr?1-fr/ir:1-ir/fr;if(cf<=.15){var sw,sh,sx,sy,kk;if(ir>fr){sh=nh;sw=Math.round(nh*fr);sx=Math.round((nw-sw)/2);sy=0}else{sw=nw;sh=Math.round(nw/fr);sx=0;sy=Math.round((nh-sh)/2)}kk=Math.min(1,1100/Math.max(sw,sh));c.width=Math.round(sw*kk);c.height=Math.round(sh*kk);c.getContext("2d").drawImage(x,sx,sy,sw,sh,0,0,c.width,c.height);var dd=c.toDataURL("image/jpeg",.95);XC[key]=dd;im.dataset.ext="1";im.src=dd;return}
  if(ir>fr){cw=nw;ch=Math.round(nw/fr)}else{ch=nh;cw=Math.round(nh*fr)}var k=Math.min(1,1100/Math.max(cw,ch));c.width=Math.round(cw*k);c.height=Math.round(ch*k);g=c.getContext("2d");var dw=Math.round(nw*k),dh=Math.round(nh*k),dx=Math.floor((c.width-dw)/2),dy=Math.floor((c.height-dh)/2);
  /* extend the background: the photo's own outermost pixels continue outward, so grain, gradient and colour carry on as in the original; busy edges (product touching the border) get a plain colour instead, never a copy of the product */
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";
  function side(vert,start){
   var ext=vert?(start?dy:c.height-(dy+dh)):(start?dx:c.width-(dx+dw));if(ext<=0)return;
   var M=vert?nh:nw,sc=vert?dh/nh:dw/nw,ts=Math.max(2,Math.round(M*.012)),sp=start?0:M-ts,i,j,m=[0,0,0],v=0,p=document.createElement("canvas"),q=p.getContext("2d",{willReadFrequently:true});
   p.width=vert?24:1;p.height=vert?1:24;q.imageSmoothingQuality="high";
   if(vert)q.drawImage(x,0,sp,nw,ts,0,0,24,1);else q.drawImage(x,sp,0,ts,nh,0,0,1,24);
   var d=q.getImageData(0,0,p.width,p.height).data;for(i=0;i<24;i++)for(j=0;j<3;j++)m[j]+=d[i*4+j]/24;for(i=0;i<24;i++)for(j=0;j<3;j++)v+=Math.abs(d[i*4+j]-m[j])/72;
   var o0=vert?(start?0:dy+dh-2):(start?0:dx+dw-2);
   if(v>22){if(start)o0=0;if(vert)g.drawImage(p,0,0,24,1,0,o0,c.width,ext+2);else g.drawImage(p,0,0,1,24,o0,0,ext+2,c.height);return}
   var T=Math.max(3,Math.round(M*.015*sc)),sl=Math.max(2,Math.round(T/sc)),sp2=start?0:M-sl,t=document.createElement("canvas"),u;
   t.width=vert?dw:2*T;t.height=vert?2*T:dh;u=t.getContext("2d");u.imageSmoothingEnabled=false;
   function put(off,flip){u.save();if(vert){if(flip){u.translate(0,off+T);u.scale(1,-1);u.drawImage(x,0,sp2,nw,sl,0,0,t.width,T)}else u.drawImage(x,0,sp2,nw,sl,0,off,t.width,T)}
    else{if(flip){u.translate(off+T,0);u.scale(-1,1);u.drawImage(x,sp2,0,sl,nh,0,0,T,t.height)}else u.drawImage(x,sp2,0,sl,nh,off,0,T,t.height)}u.restore()}
   var fl=!start;put(0,fl);put(T,!fl);
   g.save();g.beginPath();g.imageSmoothingEnabled=false;
   if(vert){g.rect(0,start?0:dy+dh-2,c.width,ext+2);g.clip();if(start){g.translate(0,dy+2);g.scale(1,-1)}for(i=0;i<ext+4;i+=2*T)g.drawImage(t,dx,(start?0:dy+dh-2)+i)}
   else{g.rect(start?0:dx+dw-2,0,ext+2,c.height);g.clip();if(start){g.translate(dx+2,0);g.scale(-1,1)}for(i=0;i<ext+4;i+=2*T)g.drawImage(t,(start?0:dx+dw-2)+i,dy)}
   g.restore()}
  if(ir>fr){side(true,true);side(true,false)}else{side(false,true);side(false,false)}
  g.drawImage(x,0,0,nw,nh,dx,dy,dw,dh);
  var d=c.toDataURL("image/jpeg",.95);XC[key]=d;im.dataset.ext="1";im.src=d}catch(e){}};x.src=u}
function tint(im){var u=im.currentSrc||im.src;if(!u||im.dataset.tint===u)return;im.dataset.tint=u;if(cache[u]){paint(im,cache[u]);return}
 var x=new Image();x.crossOrigin="anonymous";x.onload=function(){try{var w=48,h=Math.max(8,Math.round(48*x.naturalHeight/x.naturalWidth)),c=document.createElement("canvas");c.width=w;c.height=h;var g=c.getContext("2d",{willReadFrequently:true});g.drawImage(x,0,0,w,h);var r=0,gg=0,b=0,n=0;function add(px,py){var d=g.getImageData(px,py,1,1).data;r+=d[0];gg+=d[1];b+=d[2];n++}
  for(var i=0;i<w;i++){add(i,0);add(i,h-1)}for(var j=1;j<h-1;j++){add(0,j);add(w-1,j)}
  var col="rgb("+Math.round(r/n)+","+Math.round(gg/n)+","+Math.round(b/n)+")";cache[u]=col;paint(im,col)}catch(e){}};x.src=u}
function scan(){[].forEach.call(document.querySelectorAll(SEL),function(im){if(im.complete&&im.naturalWidth){ext(im);tint(im)}else im.addEventListener("load",function(){ext(im);tint(im)},{once:true})})}
var t;new MutationObserver(function(){clearTimeout(t);t=setTimeout(scan,120)}).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener("load",function(e){if(e.target&&e.target.matches&&e.target.matches(SEL)){ext(e.target);tint(e.target)}},true);scan()})();

/* swipe a card photo sideways to see the product's other pictures */
(function(){var sx,sy,cd=null;document.addEventListener("touchstart",function(e){cd=e.target.closest&&e.target.closest(".card .ph");if(cd&&e.touches.length===1){sx=e.touches[0].clientX;sy=e.touches[0].clientY}else cd=null},{passive:true});
document.addEventListener("touchend",function(e){if(!cd)return;var t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy,c=cd.closest(".card");cd=null;if(Math.abs(dx)>40&&Math.abs(dy)<35&&c&&c.querySelectorAll(".dash i").length>1){e.preventDefault();cardShow(c,(+c.dataset.k||0)+(dx<0?1:-1))}},{passive:false})})();

/* Featured pieces: the name pill turns black only when the pill itself is touched, never when the photo is */
(function(){var t;function on(e){var a=e.target&&e.target.closest&&e.target.closest("#shop .card .nm a,.tile .lab b");if(a){clearTimeout(t);a.classList.add("pp")}}
function off(){clearTimeout(t);t=setTimeout(clr,220)}function clr(){var l=document.querySelectorAll(".card .nm a.pp,.tile .lab b.pp");for(var i=0;i<l.length;i++)l[i].classList.remove("pp")}
document.addEventListener("touchstart",on,{passive:true,capture:true});document.addEventListener("mousedown",on,{passive:true,capture:true});
["touchend","touchcancel","mouseup","dragstart","scroll"].forEach(function(n){document.addEventListener(n,off,{passive:true,capture:true})});
window.addEventListener("pageshow",clr);window.addEventListener("pagehide",clr)})();

/* Zoom the product photo: pinch or double-tap, drag to look around. It goes back to normal on changing photo, tapping elsewhere, scrolling past, leaving or refreshing. */
(function(){
 var s=1,x=0,y=0,el=null,gm=null,pin=null,drag=null,tap=null,moved=false;
 function box(){var r=gm.getBoundingClientRect(),k=r.width/gm.offsetWidth||1;return{r:r,k:k,w:gm.offsetWidth,h:gm.offsetHeight}}
 function at(t){var b=box();return{x:(t.clientX-b.r.left)/b.k,y:(t.clientY-b.r.top)/b.k}}
 function pick(g){var slides=g.querySelectorAll(".slide"),now=[].filter.call(slides,function(n){return n.getAttribute("aria-hidden")!=="true"})[0]||slides[0];if(now!==el){off();el=now;gm=g}return !!el}
 function paint(smooth){var w=gm.offsetWidth,h=gm.offsetHeight;s=Math.max(1,Math.min(4,s));x=Math.min(0,Math.max(w*(1-s),x));y=Math.min(0,Math.max(h*(1-s),y));
  el.style.transformOrigin="0 0";el.style.transition=smooth?"transform .25s ease,opacity .35s":"opacity .35s";el.style.transform=s>1?"translate("+x+"px,"+y+"px) scale("+s+")":"";
  gm.classList.toggle("zoomed",s>1);gm.style.touchAction=s>1?"none":""}
 /* change the zoom while keeping the touched spot under the finger */
 function zoomAt(p,to,smooth){to=Math.max(1,Math.min(4,to));x=p.x-(p.x-x)*to/s;y=p.y-(p.y-y)*to/s;s=to;paint(smooth)}
 function off(){if(el&&s>1){s=1;x=y=0;paint(false)}s=1;x=y=0;pin=drag=null}
 window.cmZoomOff=function(){off();el=null};
 function mid(e){var a=at(e.touches[0]),b=at(e.touches[1]);return{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)||1}}
 function inPhoto(e){var g=e.target.closest&&e.target.closest("#gm");return g&&!e.target.closest("button,a")&&pick(g)}
 document.addEventListener("touchstart",function(e){
  if(!inPhoto(e)){if(!(e.target.closest&&e.target.closest("#gm")))off();return}
  moved=false;
  if(e.touches.length===2){var m=mid(e);pin={d:m.d,s:s,p:m};drag=null;tap=null}
  else drag={p:at(e.touches[0]),cx:e.touches[0].clientX,cy:e.touches[0].clientY}},{passive:true});
 document.addEventListener("touchmove",function(e){
  if(!el||!(pin||drag))return;
  if(pin&&e.touches.length===2){e.preventDefault();var m=mid(e);x+=m.x-pin.p.x;y+=m.y-pin.p.y;pin.p=m;zoomAt(m,pin.s*m.d/pin.d);moved=true;return}
  if(drag){if(Math.hypot(e.touches[0].clientX-drag.cx,e.touches[0].clientY-drag.cy)>8)moved=true;
   if(s>1){e.preventDefault();var p=at(e.touches[0]);x+=p.x-drag.p.x;y+=p.y-drag.p.y;drag.p=p;paint()}}},{passive:false});
 document.addEventListener("touchend",function(e){
  if(!el)return;
  if(pin){if(e.touches.length<2){pin=null;drag=null;moved=true;if(s<1.08)off()}return}
  if(!drag)return;drag=null;if(moved){tap=null;return}
  var t=e.changedTouches[0],now=Date.now();
  if(tap&&now-tap.t<320&&Math.hypot(t.clientX-tap.x,t.clientY-tap.y)<40){e.preventDefault();if(s>1)zoomAt(at(t),1,true);else zoomAt(at(t),2.5,true);tap=null}
  else tap={t:now,x:t.clientX,y:t.clientY}},{passive:false});
 document.addEventListener("touchcancel",function(){pin=drag=null},{passive:true});
 /* computer: double-click, pinch on a trackpad or Ctrl + scroll, then drag */
 var md=null;
 document.addEventListener("dblclick",function(e){if(e.pointerType==="touch"||!inPhoto(e)||("ontouchstart" in window))return;zoomAt(at(e),s>1?1:2.5,true)});
 document.addEventListener("wheel",function(e){if(!e.ctrlKey||!inPhoto(e))return;e.preventDefault();zoomAt(at(e),s*Math.exp(-e.deltaY/200))},{passive:false});
 document.addEventListener("mousedown",function(e){if(s>1&&inPhoto(e)){e.preventDefault();md=at(e)}else if(!(e.target.closest&&e.target.closest("#gm")))off()});
 document.addEventListener("mousemove",function(e){if(!md||s<=1)return;var p=at(e);x+=p.x-md.x;y+=p.y-md.y;md=p;paint()});
 document.addEventListener("mouseup",function(){md=null});
 /* leaving */
 addEventListener("pagehide",off);addEventListener("pageshow",off);
 document.addEventListener("visibilitychange",function(){if(document.hidden)off()});
 addEventListener("scroll",function(){if(s>1&&gm){var r=gm.getBoundingClientRect();if(r.bottom<60||r.top>innerHeight-60)off()}},{passive:true});
})();

/* Opened from a home-page review: show that exact review on the product page */
(function(){var m=/^#rv-(.+)$/.exec(location.hash);if(!m)return;var id=decodeURIComponent(m[1]),t=0,iv=setInterval(function(){t++;var el=document.getElementById("rv-"+id);
 if(!el){var more=document.querySelector("[data-rvall]");if(more)more.click();if(t>50)clearInterval(iv);return}
 clearInterval(iv);var go=function(){var y=el.getBoundingClientRect().top+window.scrollY-110;window.scrollTo({top:Math.max(0,y),behavior:"auto"});el.classList.add("rvhi");setTimeout(function(){el.classList.remove("rvhi")},3500)};go();setTimeout(function(){var e2=document.getElementById("rv-"+id);if(e2){el=e2;go()}},700)},200)})();

setTimeout(function(){document.documentElement.classList.add("gr")},8000);

/* a photo that fails to load (weak signal) tries again instead of staying broken */
document.addEventListener("error",function(e){var t=e.target;if(!t||t.tagName!=="IMG")return;var s=t.src||"";
 if(/^blob:/.test(s)){if(t._src&&!t._nf){t._nf=1;t._cf="";t.style.removeProperty("visibility");t.src=t._src}return}
 if(/^data:/.test(s))return;
 var n=+(t.dataset.rt||0);if(n>=5)return;t.dataset.rt=n+1;var u=t.dataset.o||(t.dataset.o=t.getAttribute("src")||"");if(!u)return;
 if(n>=1&&t.hasAttribute("crossorigin"))t.removeAttribute("crossorigin");
 setTimeout(function(){t.src=u+(u.indexOf("?")<0?"?":"&")+"r="+(n+1)},700*(n+1))},true);
