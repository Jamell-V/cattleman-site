/* Loads live products and site settings from Supabase (when configured), saves WhatsApp orders, then starts the store. */
(function(){
var C=window.CATTLEMAN||{},on=!!(C.supabaseUrl&&C.anonKey),started=false;
function go(){if(started)return;started=true;window.startStore()}
function H(){var h={apikey:C.anonKey,"Content-Type":"application/json"};if(C.anonKey.indexOf("sb_")!==0)h.Authorization="Bearer "+C.anonKey;return h}
window.saveOrder=function(o){if(!on)return;try{fetch(C.supabaseUrl+"/rest/v1/rpc/place_order",{method:"POST",headers:H(),body:JSON.stringify({payload:o}),keepalive:true}).catch(function(){})}catch(e){}};
if(!on){go();return}
var timer=setTimeout(go,3500);
function get(p){return fetch(C.supabaseUrl+"/rest/v1/"+p,{headers:H()}).then(function(r){return r.ok?r.json():Promise.reject()}).catch(function(){return null})}
function applySettings(s){
 if(!s)return;window.SITE_SETTINGS=s;
 var fo=+s.freeOver>0?+s.freeOver:2500;
 var txt=s.announce||("Free Lusaka delivery over ZMW "+fo.toLocaleString("en-US"));
 var an=document.querySelector(".announce");if(an&&(s.announce||s.freeOver))an.innerHTML="Order on WhatsApp &middot; <b></b>",an.querySelector("b").textContent=txt;
 var ha=document.getElementById("heroArt");
 if(ha&&s.banners&&s.banners.length){ha.innerHTML="";s.banners.forEach(function(u,i){var im=document.createElement("img");im.src=u;im.alt="";if(i===0)im.className="on";im.style.objectPosition="50% 28%";ha.appendChild(im)})}
}
Promise.all([get("products?select=*&active=eq.true&order=sort.asc"),get("settings?select=value&key=eq.site")]).then(function(res){
 var rows=res[0],st=res[1];
 if(st&&st[0])applySettings(st[0].value);
 if(!rows||!rows.length)return;
 var list=rows.map(function(r,i){var p=r.data;p.id=r.id;p.i=i;p.genders=r.genders||[];p.tone=p.tone||TONES[i%TONES.length];
  var s=r.stock;if(s&&Object.keys(s).length){p.out=p.sz.filter(function(z){return p.col.every(function(c,ci){return !(Number(s[ci+"|"+z])>0)})})}else p.out=p.out||[];if(p.preorder)p.out=[];
  p.stock=s;return p});
 P.length=0;list.forEach(function(p){P.push(p)});Object.keys(byId).forEach(function(k){delete byId[k]});P.forEach(function(p){byId[p.id]=p});
}).catch(function(){}).then(function(){clearTimeout(timer);go()});
})();
