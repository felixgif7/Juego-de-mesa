// une las tablas de combate en combate.json (claves reducidas a número)
const fs=require('fs');const X=require('../js/ia2.js');const o={PW:{},POL:[]};for(const f of process.argv.slice(2)){const j=JSON.parse(fs.readFileSync(f));Object.assign(o.PW,j.PW);j.POL.forEach(x=>o.POL.push([X.hash(x[0]),x[1],x[2]]));}
fs.writeFileSync('combate.json',JSON.stringify(o));console.log(o.POL.length,new Set(o.POL.map(x=>x[0])).size);
