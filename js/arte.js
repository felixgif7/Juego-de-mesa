/* Los personajes: dibujos originales de Felix sin la carta (cuerpo entero en img/pj, cara en img/cara) y el color de cada elemento. */
(function(){
'use strict';
var H={"agni":[879,1000],"alfred":[640,889],"alux":[759,1000],"astrion":[499,947],"atar":[682,1000],"cambiaformas":[1000,723],"chaak":[1000,746],"danica":[1000,831],"ekim":[1000,808],"erebion":[1000,545],"exaeld":[1000,920],"ghular":[1000,680],"giru":[641,1000],"hesper":[1000,577],"hyades":[669,1000],"ifrit":[530,1000],"inti":[1000,703],"keto":[789,1000],"khepri":[1000,985],"kuragis":[761,1000],"lampades":[1000,693],"lilith":[721,908],"luis":[1000,698],"mahuika":[650,1000],"mavka":[938,1000],"naga":[911,1000],"nixie":[879,1000],"nummo":[1000,570],"nusku":[718,1000],"onibi":[659,1000],"orbak":[1000,542],"orochi":[798,1000],"ovda":[1000,993],"pitsen":[1000,987],"polevic":[891,1000],"rahu":[1000,653],"sango":[1000,656],"seki":[1000,671],"sukra":[963,1000],"sunna":[634,1000],"tydrion":[834,1000],"vayrion":[963,1000],"vetal":[692,906],"volcuga":[1000,792],"wagyla":[668,1000],"yaksha":[1000,544],"yara":[1000,530],"zuyin":[756,1000]},V='?v=20270102h';
var PAL={'Luz':'luz','Oscuro':'oscuro','Astral':'astral','Térmico':'termico','Acuático':'acuatico','Naturaleza':'naturaleza'},EL=null;
function pal(id){if(!EL){EL={};(window.DATOS||window.D).CHARS.forEach(function(c){EL[c.id]=PAL[c.el];});}return EL[id]||'oscuro';}
/* cara: la caja lleva el color del elemento y el dibujo va centrado en la cara */
function cara(id,asp,z,cls){return'<span class="arte el-'+pal(id)+(cls?' '+cls:'')+'" style="aspect-ratio:'+asp+';background-image:url(img/cara/'+id+'.webp'+V+')"></span>';}
function heroe(id,peq){return H[id]?'<img class="pj" src="img/pj/'+(peq?'p/':'')+id+'.webp'+V+'" width="'+H[id][0]+'" height="'+H[id][1]+'" alt="" draggable="false">':'';}
window.ARTE={cara:cara,heroe:heroe,HEROES:H,PAL:PAL,pal:pal,V:V};
})();
