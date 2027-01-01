/* Bocadillos propios del juego, dibujados a la medida de cada botón o ventana. */
(function(){
'use strict';
function rnd(s){return function(){s=(s*16807)%2147483647;return(s&0xfffffff)/0xfffffff;};}
function d(P){return'M'+P.map(function(p){return p[0].toFixed(1)+' '+p[1].toFixed(1);}).join('L')+'Z';}
function mueve(P,dx,dy){return P.map(function(p){return[p[0]+dx,p[1]+dy];});}
function sale(w,h,L,x){var m=0;L.forEach(function(P){P.forEach(function(p){m=Math.max(m,-p[0],-p[1],p[0]-w,p[1]-h);});});return Math.ceil(m+x);}
function envuelve(w,h,m,defs,c){return"url(\"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+(w+2*m)+'" height="'+(h+2*m)+'" viewBox="'+(-m)+' '+(-m)+' '+(w+2*m)+' '+(h+2*m)+'"><defs>'+defs+'</defs>'+c+'</svg>')+"\")";}
var N='#0f0c12',LOGO=['#e0503f','#8a5bb8','#3f86d6','#46a07a'];
/* estallido dibujado a mano alzada: el rectángulo del texto queda siempre limpio y centrado, las puntas salen hacia fuera */
function estalla(w,h,r,a){
  var P=[],L=[[0,0,w,0,0,-1,w],[w,0,w,h,1,0,h],[w,h,0,h,0,1,w],[0,h,0,0,-1,0,h]];
  L.forEach(function(l,i){var lat=i%2,n=lat?Math.max(2,Math.round(h/30)):Math.max(3,Math.round(w/Math.max(34,h*.62))),dx=(l[2]-l[0])/n,dy=(l[3]-l[1])/n;
    for(var k=0;k<n;k++){var x=l[0]+dx*k,y=l[1]+dy*k,t=.3+r()*.4,c=(k+t)/n-.5,g=a*(lat?1.05:.62)*(.45+r()*.75),e=a*.16*r();
      if(k===0){P.push([x+l[4]*0+(i===0||i===3?-1:1)*a*(.7+r()*.6),y+(i<2?-1:1)*a*(.45+r()*.5)]);}
      P.push([x+dx*.12+l[4]*e,y+dy*.12+l[5]*e]);
      P.push([x+dx*t+l[4]*g+(lat?0:c*a*1.5),y+dy*t+l[5]*g+(lat?c*a*1.1:0)]);
      P.push([x+dx*.86+l[4]*e,y+dy*.86+l[5]*e]);}});
  return P;
}
/* esquirla de color que asoma por una esquina */
function esquirla(w,h,q,a,r){
  var sx=q===0||q===3?-1:1,sy=q<2?-1:1,X=sx<0?0:w,Y=sy<0?0:h,p=function(u,v){return[X+sx*u,Y+sy*v];},b=a*(1+r()*.3);
  return[p(-w*.52,-h*.3),p(-w*(.44+r()*.06),b*.35),p(-w*.3,b*(.8+r()*.35)),p(-w*.24,b*.35),p(-w*.08,b*1.15),p(b*1.35,b*1.25),p(b*.7,b*.1),p(b*(1.25+r()*.4),-h*.24),p(b*.45,-h*.34),p(b*.9,-h*.5)];
}
/* botón principal: papel claro sobre cuatro esquirlas con los colores del logo. Es igual en todo el juego */
function grito(w,h,o){
  var r=rnd(o.semilla*7331+17),a=Math.max(6,Math.min(20,h*.17)),F=estalla(w,h,r,a),m=Math.ceil(a*2.1)+8,sw=Math.max(1.7,Math.min(3.4,h/24)),C=[0,1,2,3].map(function(q){return esquirla(w,h,q,a,r);});
  return{m:m,u:envuelve(w,h,m,'','<g stroke-linejoin="miter" stroke-miterlimit="5"><path d="'+C.map(function(c){return d(mueve(c,2,4));}).join('')+'" fill="'+N+'"/>'+
   C.map(function(c,i){return'<path d="'+d(c)+'" fill="'+LOGO[i]+'" stroke="'+N+'" stroke-width="'+sw*.8+'"/>';}).join('')+
   '<path d="'+d(mueve(F,2,3.5))+'" fill="'+N+'"/><path d="'+d(F)+'" fill="'+o.f+'" stroke="'+N+'" stroke-width="'+sw+'"/></g>')};
}
/* estallido sencillo para avisos cortos */
function pum(w,h,o){
  var r=rnd(o.semilla*977+5),a=Math.max(5,Math.min(16,h*.16)),F=estalla(w,h,r,a),sw=Math.max(1.5,Math.min(3,h/20)),m=Math.ceil(a*1.6)+6;
  return{m:m,u:envuelve(w,h,m,'','<path d="'+d(mueve(F,3,4))+'" fill="'+o.a1+'" stroke="'+N+'" stroke-width="'+sw*.7+'"/><path d="'+d(F)+'" fill="'+o.f+'" stroke="'+N+'" stroke-width="'+sw+'"/>')};
}
/* ventana: hojas pegadas una sobre otra, con una esquina arrancada */
function cuadro(w,h,o){
  var m=20,r=rnd(o.semilla*7919+13),j=function(a){return(r()-.5)*2*a;},k=Math.min(26,w*.09);
  var F=[[-2+j(2),-3+j(2)],[w*.42,j(1.5)-1],[w-k*1.5,-2+j(2)],[w-k*1.1,k*.34],[w-k*.55,k*.3],[w-k*.42,k*.86],[w+2+j(1),k*1.25],[w-1+j(1),h*.55],[w+3+j(2),h+2+j(2)],[w*.6,h+j(2)],[2+j(2),h+4+j(2)],[-3+j(1),h*.45]];
  var A=[[-9,7+j(3)],[w*.5,-7+j(2)],[w+9,-8+j(3)],[w+6,h*.5],[w+10,h+5],[w*.4,h+9+j(2)],[-8,h+6]],B=[[-7,-9],[w*.3,-10+j(2)],[w+5,-2],[w+9,h*.4],[w+5,h+11],[w*.55,h+8],[-11,h+9+j(3)],[-8,h*.5]];
  return{m:m,u:envuelve(w,h,m,'','<path d="'+d(mueve(B,3,4))+'" fill="'+N+'"/><path d="'+d(B)+'" fill="'+o.a2+'" stroke="'+N+'" stroke-width="2"/><path d="'+d(A)+'" fill="'+o.a1+'" stroke="'+N+'" stroke-width="2"/>'+
   '<path d="'+d(F)+'" fill="'+o.f+'" stroke="'+o.l+'" stroke-width="2.4"/>')};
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
