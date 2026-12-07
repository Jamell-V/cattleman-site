/* Loads live products from Supabase (when configured), saves WhatsApp orders, then starts the store. */
(function(){
var C=window.CATTLEMAN||{},on=!!(C.supabaseUrl&&C.anonKey),started=false;
function go(){if(started)return;started=true;window.startStore()}
function H(){var h={apikey:C.anonKey,"Content-Type":"application/json"};if(C.anonKey.indexOf("sb_")!==0)h.Authorization="Bearer "+C.anonKey;return h}
window.saveOrder=function(o){if(!on)return;try{fetch(C.supabaseUrl+"/rest/v1/rpc/place_order",{method:"POST",headers:H(),body:JSON.stringify({payload:o}),keepalive:true}).catch(function(){})}catch(e){}};
if(!on){go();return}
var timer=setTimeout(go,3500);
fetch(C.supabaseUrl+"/rest/v1/products?select=*&active=eq.true&order=sort.asc",{headers:H()}).then(function(r){return r.ok?r.json():Promise.reject()}).then(function(rows){
 if(!rows||!rows.length)return;
 var list=rows.map(function(r,i){var p=r.data;p.id=r.id;p.i=i;p.genders=r.genders||[];p.tone=p.tone||TONES[i%TONES.length];
  var st=r.stock;if(st&&Object.keys(st).length){p.out=p.sz.filter(function(s){return p.col.every(function(c,ci){return !(Number(st[ci+"|"+s])>0)})})}else p.out=p.out||[];
  p.stock=st;return p});
 P.length=0;list.forEach(function(p){P.push(p)});Object.keys(byId).forEach(function(k){delete byId[k]});P.forEach(function(p){byId[p.id]=p});
 CATS.forEach(function(c){});
}).catch(function(){}).then(function(){clearTimeout(timer);go()});
})();
