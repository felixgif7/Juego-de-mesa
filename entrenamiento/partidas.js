// Juega partidas completas en el motor real. Uso: node partidas.js '{"n":..,"seed":..,"A":{..},"B":{..},"out":"datos.bin","res":"r.json"}'
// jugador: {t:'red',w:'pesos.json',ruido,eps,eq:'sabe|azar|mezcla'} | {t:'normal'|'dificil'} | {t:'dificilT'} (mueve como la difícil, combate con la tabla)
const fs=require('fs');const O=JSON.parse(process.argv[2]);
const D=require('../js/datos.js');require('../js/tablero.js');require('../js/motor.js');require('../js/ia_tabla.js');
const J=require('../js/juego.js'),IA=require('../js/ia.js'),X=require('../js/ia2.js');
const R=J.rngSemilla(O.seed);Math.random=R;X.OPC.rng=R;
J.Game.prototype.addLog=function(t,p){if(/ataca/.test(t))this.s.log=[{t:t,p:p,n:this.s.turnNo}];}; // solo hace falta el último combate
X.cargarCombate(JSON.parse(fs.readFileSync(O.combate||'combate.json')));
const cache={};const pesos=(f)=>cache[f]||(cache[f]=(()=>{const j=JSON.parse(fs.readFileSync(f));return{W:X.cargarPesos(j.w),eq:j.eq};})());
const pon=(p)=>{if(p.t==='red'){const z=pesos(p.w);X.usarPesos(z.W);X.cargarEquipos(z.eq);X.OPC.ruido=p.ruido||0;X.OPC.eps=p.eps||0;X.OPC.busca=p.busca||0;X.OPC.peso=p.peso||.5;}};
const az=(l)=>l[Math.floor(R()*l.length)];
const LISTA=O.rivales||null; // [[jugador,peso],...]
const elige=()=>{let s=0;LISTA.forEach(x=>s+=x[1]);let u=R()*s;for(const x of LISTA){u-=x[1];if(u<0)return x[0];}return LISTA[0][0];};
function arma(p,i,ev){let army,l;
  if(p.t==='red'){pon(p);const m=p.eq||'sabe';const u=R();
    if(m==='azar'||(m==='mezcla'&&u<.45)){army=J.randomArmy(R);if(R()<.5)return X.preparar(i,army,.5,20);return{army,leaderNum:1+Math.floor(R()*16)};}
    return X.preparar(i,X.equipo(m==='mezcla'?.5:p.temp==null?.08:p.temp),m==='mezcla'?.3:0,ev?60:30);}
  const n=p.t==='normal'?'normal':'dificil';army=(!p.azar&&IA.ejercito(n))||J.randomArmy(R);return{army,leaderNum:IA.liderSugerido(army,n)};}
const buf=[];let nm=0;const regs=[];
function guarda(g,yo,tr,fv){const p=X.leer(g,yo);const v=X.V(p);if(R()<(O.frac||1)||fv){const b=Buffer.alloc(32*3+32*X.ND+X.NG+4);let o=0;for(let i=0;i<32;i++){b[o++]=p.cell[i]<0?255:X.clase(p,i);b[o++]=p.card[i]<0?X.NC:p.card[i];b[o++]=p.cell[i]<0?0:TC[p.cell[i]].r;}
   for(let k=0;k<32*X.ND;k++)b.writeInt8(Math.max(-127,Math.min(127,Math.round(X.F0[k]*40))),o++);for(let k=0;k<X.NG;k++)b.writeInt8(Math.max(-127,Math.min(127,Math.round(X.G0[k]*100))),o++);tr.push([b,v]);}else tr.push([null,v]);}
const TC=globalThis.TABLERO.cells;
const st={A:0,B:0,emp:0,sin:0,acc:0,comb:0,centro:0,bal:0,lider:0};const t0=Date.now();
const eqReg=[];
for(let n=0;n<O.n;n++){if(O.seg&&Date.now()-t0>O.seg*1000)break;
  const A=O.A,B=O.B||elige();const sw=n%2,P=sw?[B,A]:[A,B];
  const pl=P.map((p,i)=>{const z=arma(p,i,O.eval);const oc={};z.army.forEach((c,k)=>{if(c==='sango'||c==='atar')oc[k+1]=az(D.CHARS.filter(x=>x.id!==c)).id;});return{name:'J'+i,army:z.army,leaderNum:z.leaderNum,sukraX:az(D.CHARS).id,ocult:oc};});
  const g=J.Game.create({players:pl,first:(n>>1)%2});if(R()<(O.sinBal||0))g.s.reglas.balizas=false;const tr=[[],[]];const anota=O.out&&((yo)=>{if(P[yo].t==='red'){pon(P[yo]);guarda(g,yo,tr[yo]);}else if(O.todos){X.usarPesos(pesos(O.A.w).W);guarda(g,yo,tr[yo]);}});
  if(anota)[0,1].forEach(anota);let t=0;
  while(!g.s.over&&t<(O.max||900)){t++;
    if(g.s.pending.length){const pd=g.s.pending[0],yo=pd.player!=null?pd.player:g.piece(pd.piece).owner;pon(P[yo]);g.resolvePending(P[yo].t==='red'?X.resolverPendiente(g,yo):IA.resolverPendiente(g,yo));continue;}
    if(!g.anyLegalMove(g.cur)){g.pass();continue;}
    const yo=g.cur;pon(P[yo]);let mv,r;
    if(P[yo].t==='red'){mv=P[yo].guia&&R()<P[yo].guia?IA.elegirMovimiento(g,yo,'dificil'):X.elegirMovimiento(g,yo);if(mv.fin){g.pass();if(anota&&!g.s.over)anota(yo);continue;}}else mv=IA.elegirMovimiento(g,yo,P[yo].t==='normal'?'normal':'dificil');
    r=g.move(mv.pid,mv.cell);st.acc++;
    if(r.type==='combat'){st.comb++;const s=r.session;let k=0;while(s.prompt()){const q=s.prompt();if(++k>3000)throw new Error('combate sin fin');if(q.type==='end'){s.answer(0);continue;}
        const w=s.owner(q.who);pon(P[w]);const ti=P[w].t;s.answer(ti==='red'||ti==='dificilT'?(ti==='dificilT'?(X.usarPesos(pesos(O.A.w).W),X.responderCombate(s)):X.responderCombate(s)):IA.responderCombate(s,ti));}
      g.applyCombat(s);}
    if(anota&&!g.s.over)anota(yo);}
  const w=g.s.over?g.s.over.winner:null;if(w==null)st.sin++;else if(w==='draw')st.emp++;else{if(P[w]===A&&w===(sw?1:0))st.A++;else st.B++;if(g.s.over.centro)st.centro++;else if(g.s.over.balizas)st.bal++;else st.lider++;}
  const z=[0,1].map(i=>w==null?.05:w==='draw'?.5:w===i?1:0);
  if(O.res)[0,1].forEach(i=>eqReg.push([pl[i].army.map(c=>X.CID[c]),X.CID[pl[i].army[pl[i].leaderNum-1]],z[i],pl[1-i].army.map(c=>X.CID[c]),X.CID[pl[1-i].army[pl[1-i].leaderNum-1]],P[i].t==='red'&&P[1-i].t==='red'?1:0]));
  if(O.out)[0,1].forEach(i=>{let G=z[i];if(w==null&&tr[i].length)G=.9*tr[i][tr[i].length-1][1];const lam=O.lam==null?.95:O.lam;for(let k=tr[i].length-1;k>=0;k--){const[b,v]=tr[i][k];if(b){b.writeFloatLE(G,b.length-4);buf.push(b);nm++;}G=lam*G+(1-lam)*v;}});
}
if(O.out)fs.writeFileSync(O.out,Buffer.concat(buf));if(O.res)fs.writeFileSync(O.res,JSON.stringify(eqReg));
st.s=((Date.now()-t0)/1000).toFixed(1);st.muestras=nm;st.tabla=X.est;console.log(JSON.stringify(st));
