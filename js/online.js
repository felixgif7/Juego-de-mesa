// Partidas online: salas con código guardadas en Firebase (Firestore, con acceso anónimo).
// Cada sala: salas/<código> (datos de la sala), salas/<código>/asientos/<0|1> (jugador y ejército) y
// salas/<código>/acc/j<asiento>-b<bloque> (acciones de cada jugador). Los dos dispositivos aplican las mismas
// acciones con la misma semilla, así que la partida es idéntica en ambos.
// Para las pruebas locales, si no hay configuración de Firebase se usa window.claude.use('db') (simulación).
(function (G) {
  const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const POR_BLOQUE = 250;
  let db = null, room = null, sala = null, subs = [], bloques = {}, sub = null, refrescar = () => {}, miAsiento = 0, mias = {};

  let uid = null, fb = false;
  const cargarJs = (src) => new Promise((ok, mal) => { const sc = document.createElement('script'); sc.src = src; sc.onload = ok; sc.onerror = () => mal(new Error('No se pudo cargar ' + src)); document.head.appendChild(sc); });
  const conTiempo = (p, ms) => Promise.race([p, new Promise((_, mal) => setTimeout(() => mal(new Error('tiempo')), ms))]);
  async function disponible() {
    if (db) return true;
    try {
      if (G.FIREBASE_CONFIG) {
        if (!G.firebase) {
          await cargarJs('js/lib/firebase/firebase-app-compat.js');
          await Promise.all([cargarJs('js/lib/firebase/firebase-auth-compat.js'), cargarJs('js/lib/firebase/firebase-firestore-compat.js')]);
        }
        if (!G.firebase.apps.length) G.firebase.initializeApp(G.FIREBASE_CONFIG);
        const cred = await conTiempo(G.firebase.auth().signInAnonymously(), 15000);
        uid = cred.user.uid;
        db = G.firebase.firestore();
        fb = true;
        return true;
      }
      if (!G.claude || typeof G.claude.use !== 'function') return false;
      db = await conTiempo(G.claude.use('db'), 15000);
      try { room = await conTiempo(G.claude.use('room'), 8000); } catch (e) { room = null; }
    } catch (e) { console.error(e); db = null; }
    return !!db;
  }
  // identificador de este jugador (con Firebase, su usuario anónimo; sirve para recuperar el asiento al recargar)
  function cid() {
    if (uid) return uid;
    let c = null;
    try { c = sessionStorage.getItem('jdm-cid'); } catch (e) { /* nada */ }
    if (!c) { c = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); try { sessionStorage.setItem('jdm-cid', c); } catch (e) { /* nada */ } }
    return c;
  }
  function usarCid(c) { if (uid) return; try { sessionStorage.setItem('jdm-cid', c); } catch (e) { /* nada */ } }
  const codigoNuevo = () => Array.from({ length: 5 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('');
  const limpiar = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

  async function crear(nombre, reglas) {
    for (let k = 0; k < 6; k++) {
      const code = codigoNuevo();
      const ref = db.doc('salas/' + code);
      const snap = await ref.get();
      if (snap.exists) continue;
      await ref.set({ v: 1, creada: Date.now(), semilla: Math.floor(Math.random() * 4294967296), apuesta: null, balizas: !(reglas && reglas.balizas === false), duelo: (reglas && reglas.duelo) || 0, rapido: !!(reglas && reglas.rapido) });
      await db.doc('salas/' + code + '/asientos/0').set({ cid: cid(), nombre: nombre, listo: false, ejercito: null, t: Date.now(), visto: Date.now() });
      return { code: code, asiento: 0 };
    }
    throw new Error('No se pudo crear la sala. Prueba otra vez.');
  }
  async function unirse(codigo, nombre) {
    const code = limpiar(codigo);
    if (!code) throw new Error('Escribe el código de la sala.');
    const meta = await db.doc('salas/' + code).get();
    if (!meta.exists) throw new Error('No existe ninguna sala con el código ' + code + '.');
    const yo = cid();
    for (const a of [0, 1]) {
      const s = await db.doc('salas/' + code + '/asientos/' + a).get();
      if (s.exists && s.data().cid === yo) return { code: code, asiento: a, vuelta: true };
    }
    const ref = db.doc('salas/' + code + '/asientos/1');
    const nuevo = { cid: yo, nombre: nombre, listo: false, ejercito: null, t: Date.now(), visto: Date.now() };
    if (fb) {
      // con Firebase, una transacción impide que entren dos a la vez
      await db.runTransaction(async (tx) => {
        const s1 = await tx.get(ref);
        if (s1.exists && s1.data().cid) throw new Error('La sala ' + code + ' ya está completa.');
        tx.set(ref, nuevo);
      });
    } else {
      const s1 = await ref.get();
      if (s1.exists && s1.data().cid) throw new Error('La sala ' + code + ' ya está completa.');
      await ref.set(nuevo);
    }
    return { code: code, asiento: 1 };
  }
  async function guardarAsiento(code, asiento, datos) {
    const ref = db.doc('salas/' + code + '/asientos/' + asiento);
    const s = await ref.get();
    const base = s.exists ? Object.assign({}, s.data()) : { cid: cid() };
    await ref.set(Object.assign(base, datos, { t: Date.now() }));
  }
  async function apostar(code, apuesta) { await db.doc('salas/' + code).update({ apuesta: apuesta }); }

  // escuchar la sala: h.meta(data), h.asientos([a0, a1]), h.acciones(listaCompleta, confirmada), h.error(texto), h.rival(conectado)
  function escuchar(code, h) {
    dejar();
    sala = code; bloques = {}; mias = {}; miAsiento = h.asiento;
    const asientos = [null, null];
    const err = (e) => h.error && h.error(e && e.code === 'revoked' ? 'Se ha perdido la conexión con la sala.' : 'Problema de conexión (' + (e && e.code || 'desconocido') + ').');
    subs.push(db.doc('salas/' + code).onSnapshot((s) => { if (s.exists) h.meta(s.data()); }, err));
    subs.push(db.collection('salas/' + code + '/asientos').onSnapshot((q) => {
      q.docs.forEach((d) => { if (d.id === '0' || d.id === '1') asientos[+d.id] = d.data(); });
      h.asientos(asientos.slice());
      // ¿está el rival con la partida abierta? (lo dice su última señal de vida)
      const r = asientos[1 - h.asiento];
      if (!room && h.rival) h.rival(!!(r && r.visto && Date.now() - r.visto < 75000));
    }, err));
    // señal de vida cada 30 s mientras la sala esté abierta
    if (!room) {
      const latido = () => { if (sala === code) db.doc('salas/' + code + '/asientos/' + h.asiento).update({ visto: Date.now() }).catch(() => {}); };
      latido(); const id = setInterval(latido, 30000); subs.push(() => clearInterval(id));
      const id2 = setInterval(() => { const r = asientos[1 - h.asiento]; if (h.rival) h.rival(!!(r && r.visto && Date.now() - r.visto < 75000)); }, 15000);
      subs.push(() => clearInterval(id2));
    }
    const alLlegar = (q) => {
      q.docs.forEach((d) => {
        const a = d.data().acc; if (!Array.isArray(a)) return;
        bloques[d.id] = a;
        // mis propias acciones guardadas (al volver a la sala)
        if (d.id.indexOf('j' + miAsiento + '-') === 0) a.forEach((x) => { if (x && typeof x.n === 'number' && !mias[x.n]) mias[x.n] = x; });
      });
      h.acciones(todas(), !q.metadata.fromCache);
    };
    subs.push(db.collection('salas/' + code + '/acc').onSnapshot(alLlegar, err));
    // por si el aviso en directo se pierde: mientras se espera al rival, se pregunta cada pocos segundos
    // con Firebase se pide al servidor (por si el aviso en directo se retrasa)
    refrescar = () => db.collection('salas/' + code + '/acc').get(fb ? { source: 'server' } : undefined).then(alLlegar).catch(() => {});
    if (room) {
      const nombre = 'sala-' + code.toLowerCase();
      room.join(nombre).then((r) => {
        if (sala !== code) { r.leave(); return; }
        sub = r;
        subs.push(r.on('acc', (m) => {
          if (m.sameTab) return;
          const d = m.data;
          if (d && typeof d.n === 'number' && d.a && typeof d.a === 'object') h.aviso && h.aviso(d.n, d.a);
        }, () => {}));
        r.presence({ asiento: h.asiento }).catch(() => {});
        subs.push(r.onPeers((ch) => {
          const otro = (ch.peers || []).some((p) => !p.isMe && p.presence && p.presence.asiento === 1 - h.asiento);
          h.rival && h.rival(otro);
        }, () => {}));
      }).catch(() => { sub = null; });
    }
  }
  function todas() {
    const m = {};
    Object.keys(bloques).forEach((k) => bloques[k].forEach((x) => { if (x && typeof x.n === 'number') m[x.n] = x; }));
    return Object.keys(m).map(Number).sort((a, b) => a - b).map((n) => m[n]);
  }
  // añade la acción número n (empezando por 1). Cada jugador escribe solo en sus propios documentos
  // (acc/j<asiento>-b<bloque>), así nunca se pisan dos escrituras; las escrituras van de una en una.
  function enviar(code, n, a) {
    const item = Object.assign({ n: n }, a);
    mias[n] = item;
    const mis = Object.keys(mias).map(Number).sort((x, y) => x - y).map((k) => mias[k]);
    const k = Math.floor((mis.length - 1) / POR_BLOQUE), id = 'j' + miAsiento + '-b' + String(k).padStart(3, '0');
    const lista = mis.slice(k * POR_BLOQUE);
    bloques[id] = lista;
    const cuerpo = { asiento: miAsiento, acc: lista };
    if (sub) sub.emit('acc', { n: n, a: a }).catch(() => { /* solo es un aviso */ });
    // Cada escritura lleva la lista completa del bloque y el SDK las manda en orden, así que no hace falta esperar
    // a que el servidor confirme la anterior (antes se encadenaban y, con una conexión lenta, el rival recibía
    // las jugadas con 20-30 s de retraso).
    return db.doc('salas/' + code + '/acc/' + id).set(cuerpo);
  }
  function dejar() {
    subs.forEach((u) => { try { u(); } catch (e) { /* nada */ } }); subs = [];
    if (sub) sub.leave().catch(() => { /* nada */ });
    sub = null; sala = null;
  }

  G.ONLINE = { refrescar: () => refrescar(), disponible, cid, usarCid, crear, unirse, guardarAsiento, apostar, escuchar, enviar, dejar, limpiar };
})(window);
