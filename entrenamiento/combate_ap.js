// Aprendizaje del combate: tabla de valores por situación exacta, desde cero, jugando contra sí misma.
require('../js/datos.js'); require('../js/motor.js');
const D=globalThis.DATOS,{Combat,Dice,IDX}=globalThis.MOTOR;
const IDS=D.CHARS.map(c=>c.id);
const ESP={board:1,sacrifice:1,flee:1};
// se valoran aparte (con el valor de la posición en el tablero)
const especial=(m)=>!!(m&&(ESP[m.kind]||m.sp==='ppt'||m.sp==='dilema'));
const env={boardMoveOk:()=>false,canFlee:()=>false,isLeader:()=>true,represalia:()=>false,useGameMove(){}};
const CREC={growth:1,double3:1};
const sk=(d)=>{let s='';for(let k=0;k<25;k++)if(d[k])s+=String.fromCharCode(97+k)+d[k];return s;};
function clave(c,st,i,modo,ctx,extra){
  let s=c.S[i].id+'>'+c.S[1-i].id+':'+modo+sk(st[1+i])+'|'+sk(st[2-i]);
  if(CREC[c.S[0].ab]||CREC[c.S[1].ab])s+='r'+Math.min(st[0],8);
  if(ctx){const j=1-i;s+='c'+[ctx[2+j]?ctx[2+j].join(''):'',ctx[4+i]?1:0,ctx[6+i],ctx[6+j],ctx[10+i]].join(',');}
  if(extra!=null)s+='e'+extra;return s;}
const okey=(o)=>o?o.join('.'):'-';
// flujo de una ronda idéntico al de CombatSession.run; elige(i,modo,st,opciones,ctx,extra)->índice
function opciones(c,st,i,ctx){const f=c.forcedOption(st,i,ctx);if(f)return[f];const l=c.options(st,i).filter(o=>typeof o[0]!=='number'||!especial(c.S[i].moves[o[0]]));return l.length?l:[['pass']];}
function jugar(c,elige,R,maxR){
  let st=c.initial();
  for(;;){c.log.length=0;if(st[0]>(maxR||60))return'NULO';
    let out=c.preRound(st,new Dice([],R));if(out[0]==='T')return out[1];st=out[1];
    for(const i of[0,1])if(c.S[i].ab==='type_shift'){const l=[['t'],['k']];if(elige(i,'x',st,l)===0)st=c.typeRoll(st,i,new Dice([],R));}
    const sa=st[1][1],sb=st[2][1];const F=sa!==sb?(sa>sb?0:1):(R()<.5?0:1),L=1-F;
    if(c.S[F].ab==='force_announce'&&c.S[L].ab!=='force_announce'){
      const ol=opciones(c,st,L),a=ol[elige(L,'a',st,ol)],of=opciones(c,st,F),b=of[elige(F,'b',st,of,null,okey(a))];
      const oo=[];oo[L]=a;oo[F]=b;out=c.resolve(st,oo[0],oo[1],new Dice([],R));
    }else{const sd=[st[1],st[2]];const fa=opciones(c,st,F),fp=fa.filter(o=>c.hasPrio(sd,F,o)),lp=opciones(c,st,L).filter(o=>c.hasPrio(sd,L,o));
      let first=F,o=null;
      if(lp.length){ // solo importa si el lento puede adelantarse
        if(fp.length){const l=fp.concat([null]);o=l[elige(F,'p',st,l)];}
        if(!o){const l=lp.concat([null]);o=l[elige(L,'j',st,l)];if(o)first=L;}}
      if(!o)o=fa[elige(F,'f',st,fa)];
      out=c.step1(st,first,o,0,new Dice([],R));
      if(out[0]==='M'){const mid=out[1],s2=[mid[0],mid[1],mid[2]],sec=1-first,os=opciones(c,s2,sec,mid[3]);
        out=c.step1(mid,sec,os[elige(sec,'s',s2,os,mid[3])],1,new Dice([],R));if(out[0]==='M')out=c.finish(out[1]);}}
    if(out[0]==='T')return out[1];st=out[1];}}
module.exports={IDS,clave,okey,especial,opciones,jugar,env,D,Combat,Dice,IDX};
if(require.main===module){
  const J=require('../js/juego.js');const [,,K,NK,N,out]=process.argv;const R=J.rngSemilla(77+ +K);Math.random=R;
  require('../js/ia_tabla.js');require('../js/tablero.js');const fs=require('fs');
  fs.writeFileSync('../js/_ia_p'+K+'.js',fs.readFileSync('../js/ia.js','utf8').replace('const IA = {','const IA = { puntuar,'));const IA=require('../js/_ia_p'+K+'.js');
  const pares=[];IDS.forEach((a,i)=>IDS.forEach((b,j)=>{if(j>=i)pares.push([a,b]);}));
  const PW={},POL=[];const comp={g:0,n:0,nul:0};
  pares.forEach(([a,b],pi)=>{if(pi%NK!=K)return;
    const Q=new Map();let mods=null;
    const c=new Combat(a,b,{env});if(!c.ok||!c.S){PW[a+'>'+b]=c.fail==='cf_hyades'?(c.failLoser===0?0:1):.5;return;}
    const apr=(eps)=>{const tr=[];const f=(i,m,st,l,ctx,ex)=>{if(l.length===1)return 0;const k=clave(c,st,i,m,ctx,ex);let q=Q.get(k);if(!q){q=l.map(()=>[.5,0]);Q.set(k,q);}
        let b=0;if(R()<eps)b=Math.floor(R()*l.length);else{let bv=-1;for(let z=0;z<q.length;z++){const v=q[z][0]+R()*1e-6;if(v>bv){bv=v;b=z;}}}
        tr.push([q,b,i]);return b;};return[f,tr];};
    const greedy=(i,m,st,l,ctx,ex)=>{if(l.length===1)return 0;const q=Q.get(clave(c,st,i,m,ctx,ex));if(!q)return heur(i,m,st,l);let b=0;for(let z=1;z<q.length;z++)if(q[z][0]>q[b][0])b=z;return b;};
    const heur=(i,m,st,l)=>{if(m==='x')return 1;const s={c,st,pieces:[{},{}]};let b=0,bv=-1e9;l.forEach((o,z)=>{const v=(o?IA.puntuar(s,i,o)+(m==='p'||m==='j'?8:0):-6+Math.max(...opciones(c,st,i).map(o=>IA.puntuar(s,i,o))))+R()*4;if(v>bv){bv=v;b=z;}});return b;};
    for(let n=0;n<N;n++){const[f,tr]=apr(n<N*.2?.4:n<N*.7?.15:.05);const r=jugar(c,f,R);const y=r==='A'?[1,0]:r==='B'?[0,1]:r==='D'?[.45,.45]:[.4,.4];
      for(const[q,b,i]of tr){const e=q[b];e[1]++;e[0]+=(y[i]-e[0])*Math.max(1/(e[1]+1),.01);}}
    let w=0;const M=400;for(let n=0;n<M;n++){const r=jugar(c,greedy,R);w+=r==='A'?1:r==='B'?0:.5;}PW[a+'>'+b]=w/M;
    // comparación con las reglas escritas a mano, por los dos lados
    for(let n=0;n<60;n++){const z=n%2;const r=jugar(c,(i,...x)=>i===z?greedy(i,...x):heur(i,...x),R);comp.n++;comp.g+=r==='D'||r==='NULO'?.5:(r==='A')===(z===0)?1:0;}
    for(const[k,q]of Q){let v=0,b=0;q.forEach((e,z)=>{v+=e[1];if(e[0]>q[b][0])b=z;});if(v>=Math.max(12,N/400))POL.push([k,b,+q[b][0].toFixed(3),v]);}
  });
  fs.unlinkSync('../js/_ia_p'+K+'.js');fs.writeFileSync(out,JSON.stringify({PW,POL}));console.log(K,'aprendida contra reglas a mano',(100*comp.g/comp.n).toFixed(1)+'%',comp.n,'situaciones',POL.length);
}
