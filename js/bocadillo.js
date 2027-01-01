/* Bocadillos de las cartas: las dos explosiones de HP y SPD y el marco del cuadro de ataques,
   dibujados a la medida de cada botón o ventana. Las puntas no se deforman: solo se estira el centro. */
(function(){
'use strict';
var HP=[[812,1530],[889,1553],[883,1499],[992,1543],[966,1499],[1033,1533],[1090,1506],[1110,1544],[1196,1532],[1192,1562],[1341,1570],[1228,1597],[1294,1632],[1192,1642],[1198,1675],[1034,1650],[1024,1685],[1002,1650],[908,1674],[853,1666],[875,1642],[822,1640],[852,1614]];
var SPD=[[847,1674],[950,1690],[1012,1678],[1026,1701],[1043,1669],[1074,1691],[1140,1676],[1192,1684],[1168,1706],[1332,1680],[1246,1753],[1269,1769],[1190,1800],[1218,1838],[1120,1816],[1082,1831],[1086,1799],[1017,1838],[999,1798],[947,1849],[917,1813],[915,1876],[876,1824],[806,1839],[823,1782],[790,1777],[826,1748],[794,1707],[857,1707]];
function rnd(s){return function(){s=(s*16807)%2147483647;return(s&0xfffffff)/0xfffffff;};}
function nueve(P,x0,x1,y0,y1,w,h,s,jx){return P.map(function(p){var x=p[0],y=p[1];
  x=x<x0?(x-x0)*s:x>x1?w+(x-x1)*s:(x-x0)/(x1-x0)*w;
  y=y<y0?(y-y0)*s:y>y1?h+(y-y1)*s:(y-y0)/(y1-y0)*h;return[jx?w-x:x,y];});}
function d(P){return'M'+P.map(function(p){return p[0].toFixed(1)+' '+p[1].toFixed(1);}).join('L')+'Z';}
function mueve(P,dx,dy){return P.map(function(p){return[p[0]+dx,p[1]+dy];});}
function infla(P,w,h,a,b){var cx=w/2,cy=h/2,fx=(w+2*a)/w,fy=(h+2*b)/h;return P.map(function(p){return[cx+(p[0]-cx)*fx,cy+(p[1]-cy)*fy];});}
function gira(P,w,h,g){var c=Math.cos(g),s=Math.sin(g),x=w/2,y=h/2;return P.map(function(p){var a=p[0]-x,b=p[1]-y;return[x+a*c-b*s,y+a*s+b*c];});}
function sale(w,h,L,x){var m=0;L.forEach(function(P){P.forEach(function(p){m=Math.max(m,-p[0],-p[1],p[0]-w,p[1]-h);});});return Math.ceil(m+x);}
function envuelve(w,h,m,defs,c){return"url(\"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+(w+2*m)+'" height="'+(h+2*m)+'" viewBox="'+(-m)+' '+(-m)+' '+(w+2*m)+' '+(h+2*m)+'"><defs>'+defs+'</defs>'+c+'</svg>')+"\")";}
function puntos(id,t,r,c,o){return'<pattern id="'+id+'" width="'+t+'" height="'+t+'" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><circle cx="'+t/2+'" cy="'+t/2+'" r="'+r+'" fill="'+c+'" opacity="'+(o||1)+'"/></pattern>';}
var N='#0f0c12';
/* botón principal: explosión blanca sobre dos explosiones de color */
function grito(w,h,o){
  var s=Math.min(.27,h/120*.36),g=o.semilla%2;
  var F=g?nueve(SPD,855,1200,1712,1792,w,h,s):nueve(HP,868,1205,1556,1638,w,h,s);
  var A=infla(gira(nueve(SPD,855,1200,1712,1792,w,h,s*1.25,!g),w,h,-.006),w,h,3,3);
  var B=infla(nueve(HP,868,1205,1556,1638,w,h,s*1.3,true),w,h,3,2);
  A=mueve(A,-2,3);B=mueve(B,2,-1);
  var m=sale(w,h,[A,B,F],6);
  var g1=h>70?1.5:1.15,sw=Math.max(1.6,Math.min(3,h/24));
  return{m:m,u:envuelve(w,h,m,puntos('p',6.2,g1,N)+puntos('q',5.4,g1*.9,N)+'<linearGradient id="g"><stop offset="0" stop-color="#fff"/><stop offset=".34" stop-color="#000"/></linearGradient><mask id="k"><rect x="-60" y="-60" width="'+(w+120)+'" height="'+(h+120)+'" fill="url(#g)"/></mask>',
   '<g stroke-linejoin="miter" stroke-miterlimit="6"><path d="'+d(mueve(A,3,4))+'" fill="'+N+'"/><path d="'+d(A)+'" fill="'+o.a1+'" stroke="'+N+'" stroke-width="'+sw*.8+'"/><path d="'+d(A)+'" fill="url(#p)" opacity=".75"/>'+
   '<path d="'+d(B)+'" fill="'+o.a2+'" stroke="'+N+'" stroke-width="'+sw*.8+'"/><path d="'+d(mueve(F,2,3))+'" fill="'+N+'"/>'+
   '<path d="'+d(F)+'" fill="'+o.f+'" stroke="'+N+'" stroke-width="'+sw+'"/><path d="'+d(F)+'" fill="url(#q)" mask="url(#k)" opacity=".8"/></g>')};
}
/* explosión sencilla para números y avisos cortos */
function pum(w,h,o){
  var s=Math.min(.3,h/120*.46),g=o.semilla%2,F=g?nueve(SPD,855,1200,1712,1792,w,h,s):nueve(HP,868,1205,1556,1638,w,h,s,o.semilla%3==0),sw=Math.max(1.5,Math.min(3,h/18)),m=sale(w,h,[F],6);
  return{m:m,u:envuelve(w,h,m,'','<path d="'+d(mueve(F,2,2.5))+'" fill="'+(o.a1)+'" stroke="'+N+'" stroke-width="'+sw*.7+'"/><path d="'+d(F)+'" fill="'+o.f+'" stroke="'+N+'" stroke-width="'+sw+'"/>')};
}
/* ventana: el cuadro grande de la carta, con capas de color que asoman */
function cuadro(w,h,o){
  var m=22,r=rnd(o.semilla*7919+13),j=function(a){return(r()-.5)*2*a;};
  function forma(e){var y1=h*.36+j(h*.05),y2=h*.44+j(h*.04),x1=w*.62+j(w*.08),b=w*.3+j(w*.08),rr=h*.3+j(h*.05);
    return[[-9-e,-8-e],[w*.4,1-e],[x1,-e],[x1+12,-8-e*1.4],[x1+20,1-e],[w+2+e,-5-e],[w+e,rr],[w+12+e*1.5,rr+14],[w+e,rr+24],[w+1+e,h-8],[w+10+e,h+9+e],[w*.72,h+1+e],[w*.7-10,h+8+e*1.3],[w*.7-24,h+1+e],[b,h+2+e],[-8-e,h+8+e],[-e,h*.72],[-11-e*1.5,h*.72-16],[-e,h*.72-30],[1-e,y2],[-1-e,y1]];}
  var F=forma(0),A=mueve(forma(5),-3,4),B=mueve(forma(3),4,-3);
  return{m:m,u:envuelve(w,h,m,puntos('p',7,1.5,N)+puntos('q',7,1.35,o.l)+'<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="'+Math.min(260,w*.7)+'"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient><mask id="k"><rect x="-30" y="-30" width="'+(w+60)+'" height="'+(h+60)+'" fill="url(#g)"/></mask>',
   '<path d="'+d(mueve(A,4,4))+'" fill="'+N+'"/><path d="'+d(A)+'" fill="'+o.a1+'" stroke="'+N+'" stroke-width="2"/><path d="'+d(A)+'" fill="url(#p)" opacity=".7"/><path d="'+d(B)+'" fill="'+o.a2+'" stroke="'+N+'" stroke-width="2"/>'+
   '<path d="'+d(F)+'" fill="'+o.f+'" stroke="'+o.l+'" stroke-width="2.6"/><path d="'+d(F)+'" fill="url(#q)" mask="url(#k)" opacity=".32"/>')};
}
/* recuadro a mano, como los de PT */
function marco(w,h,o){
  var r=rnd(o.semilla*104729+7),j=function(a){return(r()-.5)*2*a;},q=function(e){return'M'+(1+j(1.5)+e)+' '+(1+j(1.5))+'L'+(w*.5)+' '+(j(1.2)+1)+'L'+(w-1+j(1.5))+' '+(1+j(2))+'L'+(w-1+j(1.6))+' '+(h-1+j(1.5))+'L'+(w*.45)+' '+(h-1+j(1.3))+'L'+(1+j(1.8))+' '+(h-1+j(1.6))+'Z';};
  return{m:4,u:envuelve(w,h,4,'','<path d="'+q(0)+'" fill="'+(o.f||'none')+'" stroke="'+o.l+'" stroke-width="1.7" stroke-linejoin="round"/><path d="'+q(1)+'" fill="none" stroke="'+o.l+'" stroke-width=".7" opacity=".7"/>')};
}
var T={grito:grito,pum:pum,cuadro:cuadro,marco:marco},cache={},vistos=new WeakMap(),nn=0;
/* qué elemento lleva qué bocadillo */
var REG=window.__BOC_REG=[['.primario','grito'],['.boc-pum','pum'],['.boc-cuadro','cuadro'],['.boc-marco','marco']];
var SEL=REG.map(function(r){return r[0];}).join(',');
function tipo(e){for(var i=0;i<REG.length;i++)if(e.matches(REG[i][0]))return REG[i][1];}
function pinta(e){
  var t=tipo(e);if(!t)return;var w=Math.round(e.offsetWidth),h=Math.round(e.offsetHeight);if(!w||!h)return;
  var v=vistos.get(e);if(!v){v={s:++nn};vistos.set(e,v);}
  var c=getComputedStyle(e),g=function(n,x){return(c.getPropertyValue(n)||x).trim();};
  var o={a1:g('--ac1','#e8481f'),a2:g('--ac2','#f5821f'),f:g('--boc-f','#fff'),l:g('--boc-l',N),semilla:+g('--boc-s','')||((w*7+h*3+(e.id||'').length)%9+1)};
  var k=[t,w,h,o.a1,o.a2,o.f,o.l,o.semilla].join('|');if(v.k===k)return;v.k=k;
  var r=cache[k]||(cache[k]=T[t](w,h,o));
  e.style.setProperty('--boc',r.u);e.style.setProperty('--bm',r.m+'px');
}
var ro=new ResizeObserver(function(l){l.forEach(function(x){pinta(x.target);});});
function mira(n){if(n.nodeType!==1)return;if(n.matches(SEL)&&!vistos.has(n)){vistos.set(n,{s:++nn});ro.observe(n);pinta(n);}
  var q=n.querySelectorAll(SEL);for(var i=0;i<q.length;i++)if(!vistos.has(q[i])){vistos.set(q[i],{s:++nn});ro.observe(q[i]);pinta(q[i]);}}
function todo(){var q=document.querySelectorAll(SEL);for(var i=0;i<q.length;i++){if(!vistos.has(q[i]))mira(q[i]);else pinta(q[i]);}}
function inicia(){mira(document.body);
  new MutationObserver(function(l){for(var i=0;i<l.length;i++){var m=l[i];if(m.type==='childList'){for(var j=0;j<m.addedNodes.length;j++)mira(m.addedNodes[j]);}
    else if(m.target.matches&&m.target.matches(SEL)){if(!vistos.has(m.target))mira(m.target);else pinta(m.target);}}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});}
window.BOC={todo:todo,tipos:T,limpia:function(){cache={};}};
if(document.body)inicia();else document.addEventListener('DOMContentLoaded',inicia);
})();
