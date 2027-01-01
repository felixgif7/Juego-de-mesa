/* Ilustraciones de las cartas: dónde está la cara de cada criatura, para que cualquier recorte salga centrado,
   y los colores de cada elemento sacados de sus cartas. */
(function(){
'use strict';
// cara: x, y y radio en fracciones de la carta; y primera fila útil de la ilustración (px de la carta de 1500x2000)
var C={"agni":[0.36,0.365,0.22,455],"alfred":[0.65,0.275,0.2,390],"alux":[0.5,0.3,0.25,455],"astrion":[0.48,0.34,0.26,455],"atar":[0.49,0.36,0.27,455],"cambiaformas":[0.5,0.36,0.25,455],"chaak":[0.6,0.27,0.23,200],"danica":[0.7,0.36,0.21,330],"ekim":[0.7,0.32,0.2,330],"erebion":[0.6,0.34,0.2,455],"exaeld":[0.545,0.46,0.3,455],"ghular":[0.63,0.41,0.22,455],"giru":[0.6,0.3,0.2,230],"hesper":[0.56,0.345,0.19,455],"hyades":[0.5,0.29,0.2,455],"ifrit":[0.545,0.28,0.18,455],"inti":[0.58,0.42,0.2,455],"keto":[0.3,0.42,0.2,455],"khepri":[0.6,0.34,0.22,420],"kuragis":[0.5,0.31,0.22,455],"lampades":[0.47,0.36,0.25,455],"lilith":[0.5,0.285,0.17,455],"luis":[0.575,0.34,0.21,250],"mahuika":[0.55,0.29,0.2,455],"mavka":[0.62,0.27,0.17,455],"naga":[0.34,0.35,0.2,455],"nixie":[0.47,0.34,0.27,455],"nummo":[0.475,0.41,0.18,455],"nusku":[0.4,0.36,0.2,455],"onibi":[0.36,0.36,0.2,455],"orbak":[0.74,0.3,0.2,360],"orochi":[0.63,0.28,0.2,330],"ovda":[0.34,0.36,0.24,455],"pitsen":[0.47,0.33,0.18,455],"polevic":[0.47,0.48,0.2,455],"rahu":[0.3,0.55,0.2,455],"sango":[0.38,0.42,0.19,455],"seki":[0.47,0.28,0.17,455],"sukra":[0.47,0.38,0.22,455],"sunna":[0.43,0.29,0.2,370],"tydrion":[0.6,0.29,0.19,420],"vayrion":[0.5,0.36,0.18,455],"vetal":[0.46,0.29,0.18,455],"volcuga":[0.42,0.42,0.24,455],"wagyla":[0.3,0.41,0.24,455],"yaksha":[0.33,0.42,0.19,455],"yara":[0.45,0.31,0.17,455],"zuyin":[0.51,0.3,0.19,455]};
// pegatinas con el personaje recortado: ancho y alto
var H={"agni":[834,900],"alfred":[871,900],"atar":[715,900],"cambiaformas":[818,900],"chaak":[900,834],"ekim":[804,900],"erebion":[900,880],"ghular":[900,698],"giru":[818,900],"hyades":[842,900],"ifrit":[747,900],"inti":[900,758],"khepri":[900,773],"kuragis":[900,862],"lilith":[900,895],"luis":[900,831],"mahuika":[900,822],"nummo":[900,829],"onibi":[893,900],"orbak":[900,752],"orochi":[900,891],"rahu":[900,877],"seki":[900,817],"tydrion":[900,774],"vetal":[755,900]};
var X0=62,Y0=200,X1=1438,Y1=1476,V='?v=20270101r';
function lim(px){return px<150?1262:px<690?1262+(px-150)*.385:1380;}
/* recorte de la ilustración para una caja de proporción asp (ancho/alto); z: cuánto se aleja de la cara */
function rec(id,asp,z){var c=C[id];if(!c)return null;var fx=c[0]*1500,fy=c[1]*2000,r=c[2]*1500,T=c[3],w=2*r*(z||1.3),h=w/asp;
  if(h>Y1-T-90){h=Y1-T-90;w=h*asp;} if(w>X1-X0){w=X1-X0;h=w/asp;}
  var m=2*Math.min(fx-X0,X1-fx);if(m>1.5*r&&w>m){w=m;h=w/asp;}
  var x=Math.min(Math.max(fx-w/2,X0),X1-w),y=Math.max(fy-h*.45,T);y=Math.max(T,Math.min(y,lim(x+w*.06)-h));return[x,y,w,h];}
function estilo(id,asp,z,g){var q=rec(id,asp,z);if(!q)return'';var W=X1-X0,A=Y1-Y0,p=function(a,t,n){return n>=t?0:(a/(t-n)*100);};
  return'background-image:url(img/arte/'+(g?'':'p/')+id+'.webp'+V+');background-size:'+(W/q[2]*100).toFixed(1)+'% '+(A/q[3]*100).toFixed(1)+'%;background-position:'+p(q[0]-X0,W,q[2]).toFixed(1)+'% '+p(q[1]-Y0,A,q[3]).toFixed(1)+'%';}
function cara(id,asp,z,cls){ // cls 'g': caja grande, usa la ilustración entera
  return'<span class="arte'+(cls?' '+cls:'')+'" style="aspect-ratio:'+asp+';'+estilo(id,asp,z,cls)+'"></span>';}
function heroe(id,peq){return H[id]?'<img class="pegatina" src="img/heroe/'+(peq?'p/':'')+id+'.webp'+V+'" width="'+H[id][0]+'" height="'+H[id][1]+'" alt="" draggable="false">':'';}
window.ARTE={cara:cara,estilo:estilo,heroe:heroe,HEROES:H,
  PAL:{'Luz':'luz','Oscuro':'oscuro','Astral':'astral','Térmico':'termico','Acuático':'acuatico','Naturaleza':'naturaleza'}};
})();
