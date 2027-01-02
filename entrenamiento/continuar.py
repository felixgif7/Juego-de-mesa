# Entrenamiento por tandas (GitHub Actions). El progreso se guarda en la carpeta que indica PROGRESO.
# python3 continuar.py minutos   -> recupera el progreso, entrena, guarda y, si hay campeona nueva, actualiza la web
import os, sys, json, glob, shutil, subprocess, hashlib
P=os.environ.get('PROGRESO','progreso'); os.makedirs('pes',exist_ok=True); os.makedirs('dat',exist_ok=True)
def copia(a,b):
    for f in glob.glob(a): shutil.copy(f,b)
if os.path.exists(P+'/estado.json'):
    shutil.copy(P+'/estado.json','estado.json'); shutil.copy(P+'/combate.json','combate.json'); copia(P+'/pes/*.json','pes/')
e=json.load(open('estado.json')); antes=e['camp']
# si han cambiado las reglas del combate o las cartas, vuelve a aprender a combatir antes de seguir
motor=hashlib.sha256(b''.join(open(f,'rb').read() for f in('../js/motor.js','../js/datos.js','combate_ap.js'))).hexdigest()
reglas=e.get('motor')!=motor
if reglas:
    print('Reglas o cartas cambiadas: aprende otra vez a combatir',flush=True); N=os.environ.get('COMBATES','12000')
    ps=[subprocess.Popen(['node','combate_ap.js',str(k),'4',N,f'dat/c{k}.json']) for k in range(4)]
    if any([p.wait() for p in ps]): sys.exit('Ha fallado el aprendizaje del combate')
    subprocess.run(['node','junta.js']+[f'dat/c{k}.json' for k in range(4)],check=True)
    e['motor']=motor; json.dump(e,open('estado.json','w'))
subprocess.run([sys.executable,'entrenar.py',sys.argv[1]],check=True)
e=json.load(open('estado.json')); usa=set(e['camps'][-5:]+[e['camp'],'pes/act.json'])
os.makedirs(P+'/pes',exist_ok=True); [os.remove(f) for f in glob.glob(P+'/pes/*')]
for f in usa: shutil.copy(f,P+'/'+f)
shutil.copy('estado.json',P); shutil.copy('combate.json',P)
web=json.load(open('../js/ia_maestra.json')).get('info',{}).get('campeona') # si una tanda anterior no llegó a publicar la suya, se publica ahora
if reglas or e['camp']!=antes or web!=os.path.basename(e['camp']): subprocess.run([sys.executable,'exporta.py','../js/ia_maestra.json'],check=True); print('WEB ACTUALIZADA',e['camp'],'(nueva)' if e['camp']!=antes else '(misma campeona, combate nuevo)')
