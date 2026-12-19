/* Every photo is shown WHOLE and still fills its card: where the photo's shape differs from the card's,
   the photo's own background is carried on to the card's edges. Nothing is cut and no empty bands are left.
   Used by the website and the manager app. */
(function(){
var IMGS=".card .ph img,.gal-main img,.gal-thumbs img,.th img,.t img,.cs-t img,.tile img,.rvp img",
    BGS=".th,.pc .im,.ph,.wsth,.cimg,.smimg,.rvph i",
    done={},srcs={},busy={};
function load(src,cb){
 if(srcs[src])return cb(srcs[src]);
 var tryIt=function(u,again){var o=new Image();if(!/^(data|blob):/.test(u))o.crossOrigin="anonymous";
  o.onload=function(){srcs[src]=o;cb(o)};
  o.onerror=function(){if(!again&&!/^(data|blob):/.test(u))tryIt(u+(u.indexOf("?")<0?"?":"&")+"cors=1",1);else cb(null)};o.src=u};
 tryIt(src)}
/* Fit a photo to a frame shape with nothing invented: a near fit is trimmed by a sliver of its own edge; otherwise the
   photo's own background carries on (plain colour for plain backgrounds, a thin strip of the real edge for textured ones).
   No blur, no mirrored product, no soft edges. */
function compose(o,R,cb){
 var nw=o.naturalWidth,nh=o.naturalHeight,k=nw/nh,c=document.createElement("canvas"),g,cf=k>R?1-R/k:1-k/R;
 if(cf<=.15){var sw,sh,sx,sy,kk;if(k>R){sh=nh;sw=Math.round(nh*R);sx=Math.round((nw-sw)/2);sy=0}else{sw=nw;sh=Math.round(nw/R);sx=0;sy=Math.round((nh-sh)/2)}
  kk=Math.min(1,1400/Math.max(sw,sh));c.width=Math.max(1,Math.round(sw*kk));c.height=Math.max(1,Math.round(sh*kk));g=c.getContext("2d");g.imageSmoothingQuality="high";g.drawImage(o,sx,sy,sw,sh,0,0,c.width,c.height);
  return c.toBlob(function(b){cb(b?URL.createObjectURL(b):null)},"image/jpeg",.95)}
 var W,H;if(k>R){W=nw;H=nw/R}else{H=nh;W=nh*R}var sc=Math.min(1,1400/Math.max(W,H));
 c.width=Math.round(W*sc);c.height=Math.round(H*sc);g=c.getContext("2d");g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";
 var dw=Math.round(nw*sc),dh=Math.round(nh*sc),dx=Math.floor((c.width-dw)/2),dy=Math.floor((c.height-dh)/2),x=o;
 g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);
 function side(vert,start){
  var ext=vert?(start?dy:c.height-(dy+dh)):(start?dx:c.width-(dx+dw));if(ext<=0)return;
  var M=vert?nh:nw,s2=vert?dh/nh:dw/nw,ts=Math.max(2,Math.round(M*.012)),sp=start?0:M-ts,i,j,m=[0,0,0],v=0,p=document.createElement("canvas"),q=p.getContext("2d",{willReadFrequently:true});
  p.width=vert?24:1;p.height=vert?1:24;q.imageSmoothingQuality="high";
  if(vert)q.drawImage(x,0,sp,nw,ts,0,0,24,1);else q.drawImage(x,sp,0,ts,nh,0,0,1,24);
  var d=q.getImageData(0,0,p.width,p.height).data;for(i=0;i<24;i++)for(j=0;j<3;j++)m[j]+=d[i*4+j]/24;for(i=0;i<24;i++)for(j=0;j<3;j++)v+=Math.abs(d[i*4+j]-m[j])/72;
  var o0=start?0:(vert?dy+dh-2:dx+dw-2);
  if(v<2.5){if(vert)g.drawImage(p,0,0,24,1,0,o0,c.width,ext+2);else g.drawImage(p,0,0,1,24,o0,0,ext+2,c.height);return}
  g.fillStyle="rgb("+Math.round(m[0])+","+Math.round(m[1])+","+Math.round(m[2])+")";if(vert)g.fillRect(0,o0,c.width,ext+2);else g.fillRect(o0,0,ext+2,c.height);return;
  var T=Math.max(3,Math.round(M*.015*s2)),sl=Math.max(2,Math.round(T/s2)),sp2=start?0:M-sl,t=document.createElement("canvas"),u;
  t.width=vert?dw:2*T;t.height=vert?2*T:dh;u=t.getContext("2d");u.imageSmoothingEnabled=false;
  function put(off,flip){u.save();if(vert){if(flip){u.translate(0,off+T);u.scale(1,-1);u.drawImage(x,0,sp2,nw,sl,0,0,t.width,T)}else u.drawImage(x,0,sp2,nw,sl,0,off,t.width,T)}
   else{if(flip){u.translate(off+T,0);u.scale(-1,1);u.drawImage(x,sp2,0,sl,nh,0,0,T,t.height)}else u.drawImage(x,sp2,0,sl,nh,off,0,T,t.height)}u.restore()}
  var fl=!start;put(0,fl);put(T,!fl);
  g.save();g.beginPath();g.imageSmoothingEnabled=false;
  if(vert){g.rect(0,o0,c.width,ext+2);g.clip();if(start){g.translate(0,dy+2);g.scale(1,-1)}for(i=0;i<ext+4;i+=2*T)g.drawImage(t,dx,(start?0:o0)+i)}
  else{g.rect(o0,0,ext+2,c.height);g.clip();if(start){g.translate(dx+2,0);g.scale(-1,1)}for(i=0;i<ext+4;i+=2*T)g.drawImage(t,(start?0:o0)+i,dy)}
  g.restore()}
 if(k>R){side(true,true);side(true,false)}else{side(false,true);side(false,false)}
 g.imageSmoothingEnabled=true;g.drawImage(o,0,0,nw,nh,dx,dy,dw,dh);
 c.toBlob(function(b){cb(b?URL.createObjectURL(b):null)},"image/jpeg",.95)}
/* src + card shape -> {url,k}. url is "" when the photo already has the card's shape */
function get(src,R,cb){
 var key=src+"|"+R.toFixed(2);
 if(done[key])return cb(done[key]);
 if(busy[key]){busy[key].push(cb);return}
 busy[key]=[cb];
 var end=function(v){if(v)done[key]=v;var l=busy[key];delete busy[key];l.forEach(function(f){f(v||{fail:1})})};
 load(src,function(o){if(!o||!o.naturalWidth)return end(null);var k=o.naturalWidth/o.naturalHeight;
  if(Math.abs(k/R-1)<.015)return end({url:"",k:k});
  try{compose(o,R,function(u){end(u?{url:u,k:k}:null)})}catch(e){end(null)}})}
function imgShape(im){var m=im.closest("#gm");if(m){var a=parseFloat(m.style.aspectRatio);if(a>0)return a}
 var w=im.clientWidth,h=im.clientHeight;return w>8&&h>8?w/h:0}
function doImg(im){
 if(im.closest(".hero"))return;                              /* the banner is simply filled, edge to edge */
 var cur=im.getAttribute("src");if(!cur||/\.svg(\?|$)/i.test(cur))return;
 if(cur!==im._cf)im._src=cur,im._R=0;                       /* a new photo was put in this element */
 var R=imgShape(im),src=im._src;if(!R||!src||Math.abs((im._R||0)-R)<.005)return;
 im._R=R;
 var inFrame=im.closest(".card .ph,.gal-main,.gal-thumbs");if(inFrame&&!im._cf){im.style.setProperty("visibility","hidden","important");clearTimeout(im._vt);im._vt=setTimeout(function(){im.style.removeProperty("visibility")},3500)}
 get(src,R,function(v){if(im._src!==src||Math.abs(im._R-R)>.005)return;
  clearTimeout(im._vt);im.style.removeProperty("visibility");if(v.fail)return;
  im.dataset.k=v.k;im._cf=v.url||src;if(im.getAttribute("src")!==im._cf)im.src=im._cf;
  im.style.setProperty("object-fit","cover","important");im.style.setProperty("object-position","center","important")})}
function doBg(el){
 if(el.classList.contains("bnr"))return;
 var cur=el.style.backgroundImage;if(!cur||cur.indexOf("url(")<0||/contain/.test(el.getAttribute("style")||""))return;
 if(cur!==el._cf){var m=/url\(["']?(.*?)["']?\)/.exec(cur);if(!m)return;el._src=m[1];el._R=0}
 var w=el.clientWidth,h=el.clientHeight,src=el._src;if(w<8||h<8||!src)return;var R=w/h;if(Math.abs((el._R||0)-R)<.005)return;
 el._R=R;
 get(src,R,function(v){if(el._src!==src||Math.abs(el._R-R)>.005||v.fail)return;
  el.style.backgroundImage='url("'+(v.url||src)+'")';el._cf=el.style.backgroundImage;
  el.style.setProperty("background-size","cover","important")})}
var q=0;
function scan(){q=0;
 [].forEach.call(document.querySelectorAll(IMGS),function(i){if(i.complete&&i.naturalWidth)doImg(i)});
 [].forEach.call(document.querySelectorAll(BGS),doBg)}
function sch(){if(!q){q=1;setTimeout(scan,30)}}
try{new MutationObserver(sch).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["src","style","class"]})}catch(e){}
document.addEventListener("load",sch,true);document.addEventListener("transitionend",sch,true);
addEventListener("resize",sch);addEventListener("load",sch);sch();
})();
