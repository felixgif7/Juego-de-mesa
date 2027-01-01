# Entrenamiento por tandas (GitHub Actions). El progreso se guarda en la carpeta que indica PROGRESO.
# python3 continuar.py minutos   -> recupera el progreso, entrena, guarda y, si hay campeona nueva, actualiza la web
import os, sys, json, glob, shutil, subprocess
P=os.environ.get('PROGRESO','progreso'); os.makedirs('pes',exist_ok=True); os.makedirs('dat',exist_ok=True)
def copia(a,b):
    for f in glob.glob(a): shutil.copy(f,b)
if os.path.exists(P+'/estado.json'):
    shutil.copy(P+'/estado.json','estado.json'); shutil.copy(P+'/combate.json','combate.json'); copia(P+'/pes/*.json','pes/')
antes=json.load(open('estado.json'))['camp']
subprocess.run([sys.executable,'entrenar.py',sys.argv[1]],check=True)
e=json.load(open('estado.json')); usa=set(e['camps'][-5:]+[e['camp'],'pes/act.json'])
os.makedirs(P+'/pes',exist_ok=True); [os.remove(f) for f in glob.glob(P+'/pes/*')]
for f in usa: shutil.copy(f,P+'/'+f)
shutil.copy('estado.json',P); shutil.copy('combate.json',P)
if e['camp']!=antes: subprocess.run([sys.executable,'exporta.py','../js/ia_maestra.json'],check=True); print('CAMPEONA NUEVA',e['camp'])
