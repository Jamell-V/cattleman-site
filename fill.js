/* Every photo is shown WHOLE and still fills its card: where the photo's shape differs from the card's,
   the photo's own background is carried on to the card's edges. Nothing is cut and no empty bands are left.
   Used by the website and the manager app. */
(function(){
var IMGS=".card .ph img,.gal-main img,.gal-thumbs img,.th img,.t img,.cs-t img,.tile img,.gt img,img.sp,.rvp img",
    BGS=".th,.pc .im,.ph,.wsth,.cimg,.smimg,.rvph i",
    done={},srcs={},busy={};
function load(src,cb){
 if(srcs[src])return cb(srcs[src]);
 var tryIt=function(u,again){var o=new Image();if(!/^(data|blob):/.test(u))o.crossOrigin="anonymous";
  o.onload=function(){srcs[src]=o;cb(o)};
  o.onerror=function(){if(!again&&!/^(data|blob):/.test(u))tryIt(u+(u.indexOf("?")<0?"?":"&")+"cors=1",1);else cb(null)};o.src=u};
 tryIt(src)}
/* a thin strip from one side of the photo, smoothed, then stretched over the gap on that side */
function strip(x,o,sx,sy,sw,sh,dx,dy,dw,dh,across){
 var s=document.createElement("canvas");s.width=across?12:1;s.height=across?1:12;
 var g=s.getContext("2d");g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";g.drawImage(o,sx,sy,sw,sh,0,0,s.width,s.height);
 x.drawImage(s,dx,dy,dw,dh)}
function compose(o,R,cb){
 var nw=o.naturalWidth,nh=o.naturalHeight,k=nw/nh,W,H,dw,dh,dx,dy;
 if(k>R){W=Math.min(nw,1400);dw=W;dh=W/k;H=W/R}else{H=Math.min(nh,1400);dh=H;dw=H*k;W=H*R}
 W=Math.round(W);H=Math.round(H);dx=(W-dw)/2;dy=(H-dh)/2;
 var c=document.createElement("canvas");c.width=W;c.height=H;var x=c.getContext("2d");
 x.imageSmoothingEnabled=true;x.imageSmoothingQuality="high";x.fillStyle="#fff";x.fillRect(0,0,W,H);
 var t=Math.max(1,Math.round(Math.min(nw,nh)*.03)),tall=dy>.5,o2=Math.ceil(Math.max(2,(tall?dh:dw)*.02))+2; /* the background runs under the softened edge */
 if(tall){strip(x,o,0,0,nw,t,0,0,W,dy+o2,1);strip(x,o,0,nh-t,nw,t,0,dy+dh-o2,W,H-dy-dh+o2,1)}
 else{strip(x,o,0,0,t,nh,0,0,dx+o2,H,0);strip(x,o,nw-t,0,t,nh,dx+dw-o2,0,W-dx-dw+o2,H,0)}
 /* the photo itself, its two joining edges softened into the background */
 var p=document.createElement("canvas");p.width=Math.max(1,Math.round(dw));p.height=Math.max(1,Math.round(dh));
 var q=p.getContext("2d");q.imageSmoothingQuality="high";q.drawImage(o,0,0,p.width,p.height);
 var len=tall?p.height:p.width,f=Math.min(.45,Math.max(2,len*.02)/len),gr=tall?q.createLinearGradient(0,0,0,len):q.createLinearGradient(0,0,len,0);
 gr.addColorStop(0,"rgba(0,0,0,0)");gr.addColorStop(f,"#000");gr.addColorStop(1-f,"#000");gr.addColorStop(1,"rgba(0,0,0,0)");
 q.globalCompositeOperation="destination-in";q.fillStyle=gr;q.fillRect(0,0,p.width,p.height);
 x.drawImage(p,dx,dy,dw,dh);
 c.toBlob(function(b){cb(b?URL.createObjectURL(b):null)},"image/jpeg",.92)}
/* src + card shape -> {url,k}. url is "" when the photo already has the card's shape */
function get(src,R,cb){
 var key=src+"|"+R.toFixed(2);
 if(done[key])return cb(done[key]);
 if(busy[key]){busy[key].push(cb);return}
 busy[key]=[cb];
 var end=function(v){if(v)done[key]=v;var l=busy[key];delete busy[key];if(v)l.forEach(function(f){f(v)})};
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
 get(src,R,function(v){if(im._src!==src||Math.abs(im._R-R)>.005)return;
  im.dataset.k=v.k;im._cf=v.url||src;if(im.getAttribute("src")!==im._cf)im.src=im._cf;
  im.style.setProperty("object-fit","cover","important");im.style.setProperty("object-position","center","important")})}
function doBg(el){
 if(el.classList.contains("bnr"))return;
 var cur=el.style.backgroundImage;if(!cur||cur.indexOf("url(")<0||/contain/.test(el.getAttribute("style")||""))return;
 if(cur!==el._cf){var m=/url\(["']?(.*?)["']?\)/.exec(cur);if(!m)return;el._src=m[1];el._R=0}
 var w=el.clientWidth,h=el.clientHeight,src=el._src;if(w<8||h<8||!src)return;var R=w/h;if(Math.abs((el._R||0)-R)<.005)return;
 el._R=R;
 get(src,R,function(v){if(el._src!==src||Math.abs(el._R-R)>.005)return;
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
