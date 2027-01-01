# Bucle: jugar contra sí misma -> aprender -> examen contra la campeona. Uso: python3 entrenar.py minutos
import subprocess, json, glob, os, sys, time, random
import numpy as np, torch
from red import *
torch.set_num_threads(4)
MIN=float(sys.argv[1]); T0=time.time(); NP=4; GU=float(os.environ.get('GU',.12)); PD=float(os.environ.get('PD',5)); AUTO=float(os.environ.get('AUTO',3))
SJ=float(os.environ.get('SJ',40)); ST=float(os.environ.get('ST',25)); LR=float(os.environ.get('LR',1e-3)); VENT=int(os.environ.get('VENT',8))
est=json.load(open('estado.json')) if os.path.exists('estado.json') else {'gen':0,'camp':'pes/v1.json','hist':[],'elo':0,'camps':['pes/v1.json'],'partidas':0}
def corre(cfg,n=NP):
    ps=[]
    for k in range(n):
        c=dict(cfg); c['seed']=random.randrange(1<<30)
        for x in('out','res'):
            if x in c: c[x]=c[x].replace('#',str(k))
        ps.append(subprocess.Popen(['node','partidas.js',json.dumps(c)],stdout=subprocess.PIPE,text=True))
    tot={}
    for p in ps:
        o=json.loads(p.communicate()[0].strip().split('\n')[-1])
        for k,v in o.items():
            if isinstance(v,(int,float)): tot[k]=tot.get(k,0)+v
    return tot
def equipos(fs):
    R=[r for f in fs for r in json.load(open(f))]
    n=len(R); X=np.zeros((n,2*NC),np.float32); y=np.zeros(n,np.float32)
    for i,r in enumerate(R):
        X[i,r[0]]+=1; X[i,r[3]]-=1; X[i,NC+r[1]]+=1; X[i,NC+r[4]]-=1; y[i]=r[2]
    w=torch.zeros(2*NC,requires_grad=True); X=torch.tensor(X); y=torch.tensor(y); o=torch.optim.LBFGS([w],max_iter=60)
    def f():
        o.zero_grad(); l=F.binary_cross_entropy_with_logits(X@w,y)+(6*(w[:NC]**2).sum()+4*(w[NC:]**2).sum())/n; l.backward(); return l
    o.step(f); w=w.detach().numpy(); return {'carta':[round(float(v),4) for v in w[:NC]],'lider':[round(float(v),4) for v in w[NC:]]}
act='pes/act.json'
if not os.path.exists(act): open(act,'w').write(open(est['camp']).read())
while time.time()-T0<MIN*60:
    g=est['gen']=est['gen']+1
    yo={'t':'red','w':act,'ruido':.08,'eps':.01,'eq':'mezcla','guia':GU}
    riv=[[yo,AUTO],[{'t':'dificilT'},PD],[{'t':'dificilT','azar':1},PD/2]]+[[dict(yo,w=c),1.5/len(est['camps'][-4:])] for c in est['camps'][-4:]]
    r=corre({'n':99999,'seg':SJ,'max':420,'todos':1,'sinBal':.15,'frac':.25,'out':f'dat/s{g:05d}_#.bin','res':f'dat/r{g:05d}_#.json','A':yo,'rivales':riv}); est['partidas']+=r['A']+r['B']+r['sin']+r['emp']
    fs=sorted(glob.glob('dat/s*.bin')); [os.remove(f) for f in fs[:-VENT*NP]]; fs=fs[-VENT*NP:]
    rs=sorted(glob.glob('dat/r*.json'))[-40*NP:]
    if len(fs)<4*NP: print(g,'reuniendo partidas',est['partidas'],flush=True); continue # con pocas partidas aprendería de memoria
    m,eq=carga(act); e=entrena(m,fs,ST,LR*max(.15,min(1,(40000/max(1,est['partidas']))**.5))); eq=equipos(rs) if len(rs)>=10*NP else eq; guarda(m,act,eq)
    print(g,int(time.time()-T0),'part',est['partidas'],{k:r[k] for k in('A','B','sin','acc','comb','centro','bal','lider')},e,flush=True)
    if g%5==0:
        f={'t':'red','w':act,'eq':'sabe'}; c={'t':'red','w':est['camp'],'eq':'sabe'}
        a=corre({'n':60,'A':f,'B':c,'eval':1,'max':700}); d=corre({'n':40,'A':f,'B':{'t':'dificilT'},'eval':1,'max':700})
        pa,pd=[100*(q['A']+.5*(q['sin']+q['emp']))/(q['A']+q['B']+q['sin']+q['emp']) for q in(a,d)]
        pr=pa>=54
        if pr:
            nv=f"pes/c{g:05d}.json"; open(nv,'w').write(open(act).read()); est['camp']=nv; est['camps'].append(nv)
            est['elo']+=400*np.log10(pa/max(1,100-pa))
        est['malos']=0 if pr else est.get('malos',0)+1
        if est['malos']>=8: open(act,'w').write(open(est['camp']).read()); est['malos']=0 # se ha estancado: vuelve a la campeona
        est['hist'].append([g,est['partidas'],round(pa,1),round(pd,1),int(pr),round(float(est['elo']))]); print('  EXAMEN campeona %.1f dificil %.1f %s elo %d sin %d'%(pa,pd,'SUBE' if pr else '-',est['elo'],a['sin']),flush=True)
    est['elo']=float(est['elo']); json.dump(est,open('estado.json','w'))
