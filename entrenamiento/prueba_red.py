# comprueba que JS y Python calculan lo mismo
import subprocess,json; from red import *
subprocess.run(['node','partidas.js',json.dumps({'n':3,'seed':9,'max':200,'lam':0,'out':'dat/prueba.bin','A':{'t':'red','w':'pes/act.json','eq':'mezcla'},'B':{'t':'red','w':'pes/act.json','eq':'mezcla'}})])
m,_=carga('pes/act.json'); *x,y=lote(lee(['dat/prueba.bin'])); p=torch.sigmoid(m(*x)); 
# con lam=0 el objetivo de la muestra k es el V de la k+1: se compara por jugador, desplazado
d=(p[1:]-y[:-1]).abs(); print('dif mediana',d.median().item(),'p95',d.quantile(.95).item())
