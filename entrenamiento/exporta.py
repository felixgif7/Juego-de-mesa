# crea el archivo que usa la web: python3 exporta.py destino.json
import json,sys
e=json.load(open('estado.json')); c=json.load(open(e['camp'])); j=json.load(open('combate.json'))
o={'info':{'gen':e['gen'],'partidas':e['partidas'],'elo':e['elo'],'campeona':e['camp'].split('/')[-1]},'w':{k:[round(x,3) for x in v] for k,v in c['w'].items()},'eq':c['eq'],'combate':{'PW':{k:round(v,2) for k,v in j['PW'].items()},'POL':[[a,b,round(v,2)] for a,b,v in j['POL']]}}
json.dump(o,open(sys.argv[1],'w'),separators=(',',':'))
