import numpy as np, torch, json, sys
import torch.nn as nn, torch.nn.functional as F
H,ND,NG,NC=32,33,28,48
REC=32*3+32*ND+NG+4
class Red(nn.Module):
    def __init__(s):
        super().__init__()
        s.emb=nn.Parameter(torch.randn(3*(NC+1),H)*.03); s.zona=nn.Parameter(torch.zeros(3*(NC+1)*6,H))
        s.b1=nn.Parameter(torch.rand(3,H)*.1); s.w1=nn.Parameter(torch.randn(3,ND,H)*.12)
        n=3*H+NG; s.w2=nn.Parameter(torch.randn(48,n)*.1); s.b2=nn.Parameter(torch.zeros(48)); s.w3=nn.Parameter(torch.randn(48)*.05); s.b3=nn.Parameter(torch.zeros(1)); s.wg=nn.Parameter(torch.zeros(NG))
    def forward(s,cl,ca,ri,f,g):
        viva=(cl<3).float(); k=cl.clamp(max=2); e=k*(NC+1)+ca
        h=s.emb[e]+s.zona[e*6+ri]+s.b1[k]
        for c in range(3): h=h+(f@s.w1[c])*(k==c).unsqueeze(-1)
        h=F.relu(h)*viva.unsqueeze(-1)
        S=[(h*((k==c)).unsqueeze(-1)).sum(1)*(1. if c==1 else .125) for c in range(3)]
        x=torch.cat(S+[g],1); return F.relu(x@s.w2.T+s.b2)@s.w3+s.b3+g@s.wg
def lee(fs):
    a=np.concatenate([np.fromfile(f,dtype=np.uint8).reshape(-1,REC) for f in fs]); return a
def lote(a):
    p=a[:,:96].reshape(-1,32,3); cl=torch.from_numpy(np.minimum(p[:,:,0],3).astype(np.int64)); ca=torch.from_numpy(p[:,:,1].astype(np.int64)); ri=torch.from_numpy(p[:,:,2].astype(np.int64))
    f=torch.from_numpy(a[:,96:96+32*ND].astype(np.int8).astype(np.float32)/40).reshape(-1,32,ND); g=torch.from_numpy(a[:,96+32*ND:-4].astype(np.int8).astype(np.float32)/100)
    y=torch.from_numpy(np.ascontiguousarray(a[:,-4:]).view(np.float32).reshape(-1).copy()); return cl,ca,ri,f,g,y
def guarda(m,f,eq):
    json.dump({'w':{k:[round(float(x),5) for x in v.detach().reshape(-1)] for k,v in m.state_dict().items()},'eq':eq},open(f,'w'))
def carga(f):
    j=json.load(open(f)); m=Red(); sd=m.state_dict(); m.load_state_dict({k:torch.tensor(j['w'][k]).reshape(sd[k].shape) for k in sd}); return m,j.get('eq')
def entrena(m,fs,seg,lr=1e-3,bs=1024):
    import time
    a=lee(fs); n=len(a); r=np.random.permutation(n); val=a[r[:min(20000,n//10)]]; tr=r[len(val):]; opt=torch.optim.AdamW(m.parameters(),lr=lr,weight_decay=1e-4); t0=time.time(); it=0
    def perd():
        with torch.no_grad(): *x,y=lote(val); z=m(*x); return F.binary_cross_entropy_with_logits(z,y).item(),(((z>0)==(y>.5)).float().mean().item())
    ini=perd()
    while time.time()-t0<seg:
        for gr in opt.param_groups: gr['lr']=lr*max(.05,1-(time.time()-t0)/seg)
        *x,y=lote(a[np.random.choice(tr,bs)]); l=F.binary_cross_entropy_with_logits(m(*x),y); opt.zero_grad(); l.backward(); nn.utils.clip_grad_norm_(m.parameters(),1.); opt.step(); it+=1
    fin=perd(); return dict(n=n,it=it,ini=[round(v,4) for v in ini],fin=[round(v,4) for v in fin])
EQ0={'carta':[0]*NC,'lider':[0]*NC}
if __name__=='__main__' and sys.argv[1]=='nueva': torch.manual_seed(1); guarda(Red(),sys.argv[2],EQ0)
