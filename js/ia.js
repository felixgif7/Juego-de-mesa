// Jugador automático («la máquina»). No hace trampas: solo usa lo que su jugador sabe de las piezas rivales
// (game.view). Tres niveles: 'facil' (más despistado), 'normal' y 'dificil' (simula los combates, pesos ajustados jugando contra sí misma).
(function (G) {
  const D = G.DATOS || (typeof require !== 'undefined' ? require('./datos.js') : null);
  const T = G.TABLERO || (typeof require !== 'undefined' ? require('./tablero.js') : null);
  const P = G.IA_TABLA || (typeof require !== 'undefined' ? require('./ia_tabla.js') : null);
  const MOTOR = G.MOTOR || (typeof require !== 'undefined' ? require('./motor.js') : null);
  const IDX = MOTOR.IDX;

  // media de victorias de cada carta contra todas (para cartas rivales desconocidas)
  const MEDIA = {};
  Object.keys(P).forEach((a) => { const v = Object.values(P[a]); MEDIA[a] = v.reduce((x, y) => x + y, 0) / v.length; });
  const prob = (a, b) => (a && b && P[a] && P[a][b] != null ? P[a][b] : 0.5);

  // distancias en casillas (BFS sobre las conexiones del tablero)
  let DIST = {}, DIST_MINI = false;
  function dist(a) {
    if (DIST_MINI !== !!T.mini) { DIST = {}; DIST_MINI = !!T.mini; } // el modo rápido usa otro tablero
    if (DIST[a]) return DIST[a];
    const d = new Array(T.cells.length).fill(99); d[a] = 0; const q = [a];
    while (q.length) { const c = q.shift(); (T.MOVES || T.ADJ)[c].forEach((n) => { if (d[n] > d[c] + 1) { d[n] = d[c] + 1; q.push(n); } }); }
    return (DIST[a] = d);
  }

  const azar = (l) => l[Math.floor(Math.random() * l.length)];
  // pesos del nivel difícil (ajustados jugando la máquina contra sí misma)
  const PARAMS = { atk: 0.4, prisa: 1.2, liderG: 1.01, acerc: 0.6, miedo: 1.6, amenaza: 2, N: 120, centro: 0.08, prisaDiv: 8, lejos: 4, arm: 1, lid: 1, caza: 0, cazaDesde: 2, lcentro: 1.0, quedarse: 3, presion: 1, dejar: 1.5, baliza: 1.5 };
  const NEUTRO = { atk: 0.4, prisa: 1.2, liderG: 0.9, acerc: 0.6, miedo: 1.6, amenaza: 0, N: 120, centro: 0.08, prisaDiv: 8, lejos: 4, lcentro: 0.6, quedarse: 2, presion: 1, dejar: 1.0, baliza: 1.5 };

  // ---------------------------------------------------------------- tablero
  // probabilidad estimada de que mi pieza `p` gane a la pieza rival `e`, con lo que sé de ella
  // nivel difícil: una carta rival desconocida es alguna de las que aún no le he visto (un ejército no repite criaturas)
  let NIVEL = 'normal';
  function posiblesRival(game, yo) {
    const vistas = new Set();
    game.alivePieces(1 - yo).concat(game.fallen(1 - yo)).forEach((x) => { const v = game.view(yo, x.id); if (v.card && !v.fake) vistas.add(v.card); });
    // en el modo rápido las 8 criaturas del rival se conocen desde el principio (no qué pieza es cada una)
    const base = game.rapido ? game.s.pieces.filter((x) => x.owner !== yo).map((x) => x.card) : Object.keys(P);
    return base.filter((id) => P[id] && !vistas.has(id));
  }
  let CACHE_POS = null;
  function mediaContra(game, yo, mia, inversa) {
    if (!CACHE_POS || CACHE_POS.g !== game.s || CACHE_POS.t !== game.s.turnNo || CACHE_POS.yo !== yo) CACHE_POS = { g: game.s, t: game.s.turnNo, yo: yo, l: posiblesRival(game, yo), m: {} };
    const k = mia + (inversa ? '-' : '+');
    if (CACHE_POS.m[k] == null) { const l = CACHE_POS.l; CACHE_POS.m[k] = l.length ? l.reduce((a, x) => a + (inversa ? prob(x, mia) : prob(mia, x)), 0) / l.length : 0.5; }
    return CACHE_POS.m[k];
  }
  function pGana(game, yo, p, e) {
    const v = game.view(yo, e.id);
    if (v.card && !v.fake) return prob(p.card, v.card);
    if (NIVEL === 'dificil') return mediaContra(game, yo, p.card, false);
    return MEDIA[p.card] != null ? MEDIA[p.card] : 0.5;
  }
  function pPierde(game, yo, p, e) {
    const v = game.view(yo, e.id);
    if (v.card && !v.fake) return prob(v.card, p.card);
    if (NIVEL === 'dificil') return mediaContra(game, yo, p.card, true);
    return MEDIA[p.card] != null ? 1 - MEDIA[p.card] : 0.5;
  }
  // probabilidad de que la pieza rival e gane a mi pieza q (con lo que sé de e)
  function pPierdeVista(game, yo, q, e) { return pPierde(game, yo, q, e); }
  // valor de una pieza: el líder vale la partida
  const valorMio = (p) => (p.leader ? 60 : 1 + (MEDIA[p.card] || 0.5));
  function valorRival(game, yo, e) {
    const v = game.view(yo, e.id);
    if (v.leader === true) return 60;
    // un líder desconocido puede ser cualquiera de las que no sé que no lo son
    const posibles = game.alivePieces(e.owner).filter((x) => game.view(yo, x.id).leader !== false).length || 1;
    return v.leader === false ? 1.5 : 1.5 + 58 / posibles;
  }
  // riesgo de que me ataquen en una casilla: piezas rivales al lado
  function riesgo(game, yo, p, cell, ignorar) {
    let r = 0;
    T.ADJ[cell].forEach((c) => {
      const e = game.pieceAt(c);
      if (e && e.owner !== yo && e.id !== ignorar) r = Math.max(r, pPierde(game, yo, p, e));
    });
    return r;
  }

  // casillas recientes de cada pieza (para no ir y volver) y turnos sin combate (para no eternizar la partida)
  const HIST = new WeakMap();
  function historial(game) { let h = HIST.get(game.s); if (!h) { h = {}; HIST.set(game.s, h); } return h; }
  function turnosSinCombate(game) {
    const lg = game.s.log;
    for (let k = lg.length - 1; k >= 0; k--) if (/ataca/.test(lg[k].t)) return game.s.turnNo - lg[k].n;
    return game.s.turnNo;
  }

  function elegirMovimiento(game, yo, nivel) {
    NIVEL = nivel;
    const mv = elegir(game, yo, nivel);
    if (mv) { const h = historial(game); const l = (h[mv.pid] = h[mv.pid] || []); l.push(game.piece(mv.pid).cell); if (l.length > 6) l.shift(); }
    return mv;
  }
  function elegir(game, yo, nivel) {
    const hist = historial(game);
    const W = nivel === 'dificil' ? PARAMS : NEUTRO;
    const prisa = Math.min(4, turnosSinCombate(game) / W.prisaDiv);
    const mias = game.alivePieces(yo);
    const rivales = game.alivePieces(1 - yo);
    const pl = game.s.players[yo];
    const caidas = game.fallen(yo).filter((f) => !f.leader).length;
    const todas = [];
    mias.forEach((p) => game.legalMoves(p.id).forEach((m) => todas.push({ pid: p.id, cell: m.cell, enemy: m.enemy })));
    if (!todas.length) return null;
    if (nivel === 'facil' && Math.random() < 0.35) return azar(todas);
    const ruido = nivel === 'facil' ? 1.2 : nivel === 'dificil' ? 0.1 : 0.25;
    let mejor = null, mejorV = -1e9;
    // casilla central: quién está y cuántos turnos lleva (regla de los 10 turnos)
    const pc = game.pieceAt(T.CENTER), cuentaC = game.turnosCentro ? game.turnosCentro() : 0;
    const enemigoEnCentro = pc && pc.owner !== yo ? pc : null;
    // modo rápido: con 5 turnos en el centro hay que correr a echar a quien esté allí, y con pocas piezas ir a por el centro
    const RAP = !!game.rapido, obC = (game.s.reglas && game.s.reglas.centro) || 10;
    const urge = RAP && enemigoEnCentro && cuentaC >= obC - 1 && game.view(yo, enemigoEnCentro.id).leader !== false;
    const fin = RAP && rivales.length <= 2;
    const parada = RAP && turnosSinCombate(game) > 24; // nadie ataca: el líder se atreve a ir al centro
    todas.forEach((mv) => {
      const p = game.piece(mv.pid);
      const vm = valorMio(p);
      let v = 0;
      if (mv.enemy) {
        const e = game.piece(mv.enemy);
        const g = pGana(game, yo, p, e);
        v = g * valorRival(game, yo, e) - (1 - g) * vm + W.atk + prisa * W.prisa;
        // la pieza rival del centro puede ser su líder a punto de ganar
        if (enemigoEnCentro && e.id === enemigoEnCentro.id && game.view(yo, e.id).leader !== false) { v += g * W.presion * (2 + cuentaC * 1.5); if (RAP && cuentaC >= obC - 3) v += g * 50 * cuentaC / obC + (p.leader ? 0 : 5); }
        // el líder no se arriesga salvo que sea casi seguro
        if (p.leader && g < W.liderG && !(urge && e.id === enemigoEnCentro.id) && !(fin && g > 0.55)) v -= 40;
        // difícil: quitar de en medio a una pieza que amenaza a otra mía (sobre todo al líder)
        if (W.amenaza) {
          let am = 0;
          T.ADJ[e.cell].forEach((c) => { const q = game.pieceAt(c); if (q && q.owner === yo && q.id !== p.id) am = Math.max(am, pPierdeVista(game, yo, q, e) * valorMio(q)); });
          v += g * am * W.amenaza;
          // y si pierdo, la pieza rival se queda en su casilla junto a las mías: ya contado arriba
        }
      } else {
        const antes = riesgo(game, yo, p, p.cell), despues = riesgo(game, yo, p, mv.cell);
        v += (antes - despues) * vm * (p.leader ? 1 : 0.9);
        if (p.leader) {
          // el líder busca el centro: para resucitar si tiene caídas y para ganar aguantando allí 10 turnos
          const dc = dist(T.CENTER)[p.cell] - dist(T.CENTER)[mv.cell];
          if (caidas && !pl.resUsed && !RAP) v += dc * 1.2;
          v += dc * W.lcentro * (1 - Math.min(1, antes + despues));
          if (p.cell === T.CENTER) v -= W.quedarse * (1 + cuentaC);
          // reglas de prueba: el líder que sigue en su zona de aparición a partir del turno X se revela o cae
          const Z = game.s.reglas && game.s.reglas.zona;
          if (Z) {
            const falta = Z.desde - game.s.turnNo, enZ = (c) => (T.cells[c].spawn === yo ? 1 : 0);
            const peso = Z.modo === 'muere' ? 50 : Z.modo === 'carta' ? 4 : 3;
            if (falta <= 6) v += (enZ(p.cell) - enZ(mv.cell)) * peso * (falta <= 2 ? 1 : 0.4);
          }
          if (!dc) v -= 0.3;
          const cerca = rivales.reduce((m, e) => Math.min(m, dist(mv.cell)[e.cell]), 99);
          if (cerca <= 2 && !fin) v -= (3 - cerca) * W.lejos;
          if (fin) { const pm = rivales.reduce((m, e) => Math.max(m, pPierde(game, yo, p, e)), 0); if (pm <= 0.5) v += dc * 6 + (antes < despues ? (despues - antes) * vm * 0.95 : 0); if (p.cell === T.CENTER && pm <= 0.5) v -= 20; }
          if (urge && dc > 0) v += 30;
          if (parada) v += p.cell === T.CENTER ? -45 : dc * 30;
        } else {
          // avanza hacia piezas rivales que le convienen (o hacia el centro si no hay)
          let obj = 0;
          rivales.forEach((e) => {
            const d0 = dist(p.cell)[e.cell], d1 = dist(mv.cell)[e.cell];
            const g = pGana(game, yo, p, e);
            const atr = (g * valorRival(game, yo, e) - (1 - g) * vm * W.miedo) / Math.max(1, d1);
            if (d1 < d0) obj += atr * W.acerc;
          });
          v += Math.max(-1, Math.min(3, obj)) * (1 + prisa * 0.5);
          // si no pasa nada, ir a buscar al rival más cercano
          const dmin = (c) => rivales.reduce((m, e) => Math.min(m, dist(c)[e.cell]), 99);
          v += (dmin(p.cell) - dmin(mv.cell)) * 0.35 * prisa;
          // difícil: cada pieza persigue su mejor presa (la que más le conviene atacar), sobre todo al final
          if (W.caza && prisa >= W.cazaDesde) {
            let presa = null, pv = 0;
            rivales.forEach((e) => { const g = pGana(game, yo, p, e); const x = g * valorRival(game, yo, e) - (1 - g) * vm; if (x > pv) { pv = x; presa = e; } });
            if (presa) v += (dist(p.cell)[presa.cell] - dist(mv.cell)[presa.cell]) * W.caza * (1 + prisa) * (rivales.length <= 5 ? 2 : 1) * Math.min(2, pv);
          }
          if ((hist[p.id] || []).includes(mv.cell)) v -= 0.7;
          v += (dist(T.CENTER)[p.cell] - dist(T.CENTER)[mv.cell]) * W.centro;
          // reglas de prueba: una antena sin usar vale información
          const AN = game.s.reglas && game.s.reglas.antenas;
          if (AN) {
            const us = (game.s.antUsadas || [[], []])[yo];
            const libres = AN.filter((c) => !us.includes(c));
            if (libres.includes(mv.cell)) v += 2.2;
            else if (libres.length) { const dm = (c) => libres.reduce((m, a) => Math.min(m, dist(a)[c]), 99); v += (dm(p.cell) - dm(mv.cell)) * 0.15; }
          }
          // reglas de prueba: entrar en la zona rival descubre a su líder si está allí
          if (game.s.reglas && game.s.reglas.infiltra && T.cells[mv.cell].spawn === 1 - yo && T.cells[p.cell].spawn !== 1 - yo && !rivales.some((e) => game.view(yo, e.id).leader === true)) v += 1.5;
          // si el rival ocupa el centro, ir a por él cuanto más tiempo lleve
          if (enemigoEnCentro && game.view(yo, enemigoEnCentro.id).leader !== false) v += (dist(T.CENTER)[p.cell] - dist(T.CENTER)[mv.cell]) * W.presion * 0.25 * (1 + cuentaC / 2) * (RAP ? 3 : 1);
          // una pieza mía que no es el líder deja libre el centro para que entre mi líder (los líderes ganan allí)
          if (p.cell === T.CENTER) v += W.dejar;
          // sale de la zona de aparición
          if (T.cells[p.cell].spawn !== null && T.cells[mv.cell].spawn === null) v += 0.15;
          // proteger al líder: quedarse a su lado da algo de valor
          const L = game.leaderOf(yo);
          if (L.alive && L.cell !== null && dist(L.cell)[mv.cell] === 1) v += 0.1;
        }
      }
      // reglas de prueba: balizas
      const BA = game.balizas ? game.balizas() : null;
      if (BA && BA.length) {
        const need = game.s.reglas.balizasN || 4;
        const de = (o) => BA.filter((c) => { const q = game.pieceAt(c); return q && q.owner === o; }).length;
        const yoT = de(yo), elT = de(1 - yo);
        const sale = BA.includes(p.cell), entra = BA.includes(mv.cell);
        if (mv.enemy) {
          const e = game.piece(mv.enemy), g = pGana(game, yo, p, e);
          if (BA.includes(e.cell)) v += g * W.baliza * (elT >= need - 1 ? 5 : 1) + (g * (yoT + 1 - (sale ? 1 : 0) >= need ? 8 : 0));
        } else {
          const despues = yoT + (entra ? 1 : 0) - (sale ? 1 : 0);
          if (entra && !sale) v += W.baliza * (despues >= need ? 6 : despues >= need - 1 ? 2 : 1) * (p.leader ? 0.5 : 1);
          if (sale && !entra) v -= W.baliza * (yoT >= need - 1 ? 3 : 1.2);
          if (!sale && !entra && !p.leader) {
            const obj = BA.filter((c) => { const q = game.pieceAt(c); return !q || q.owner !== yo; });
            if (obj.length) { const dm = (c) => obj.reduce((m, a) => Math.min(m, dist(a)[c]), 99); v += (dm(p.cell) - dm(mv.cell)) * W.baliza * 0.12 * (elT >= need - 1 ? 3 : 1); }
          }
        }
      }
      v += (Math.random() - 0.5) * ruido;
      if (v > mejorV) { mejorV = v; mejor = mv; }
    });
    return mejor;
  }

  // casilla de aparición más alejada de los rivales
  function casillaSegura(game, yo, celdas) {
    const rivales = game.alivePieces(1 - yo);
    let mejor = celdas[0], mv = -1;
    celdas.forEach((c) => { const d = rivales.reduce((m, e) => Math.min(m, dist(c)[e.cell]), 99) + Math.random() * 0.5; if (d > mv) { mv = d; mejor = c; } });
    return mejor;
  }
  function resolverPendiente(game, yo) {
    const pd = game.s.pending[0];
    if (pd.type === 'flee') return casillaSegura(game, yo, game.freeSpawns(game.piece(pd.piece).owner));
    if (pd.type === 'resurrect') {
      const caidas = game.fallen(pd.player).filter((p) => !p.leader);
      if (!caidas.length) return null;
      caidas.sort((a, b) => (MEDIA[b.card] || 0) - (MEDIA[a.card] || 0));
      return { piece: caidas[0].id, cell: casillaSegura(game, yo, game.freeSpawns(pd.player)) };
    }
    return null;
  }

  // ---------------------------------------------------------------- combate
  // puntúa una opción de la lista del motor para el lado i
  function puntuar(s, i, o) {
    const c = s.c, st = s.st, X = c.S[i], Y = c.S[1 - i];
    const me = st[1 + i], op = st[2 - i];
    if (!o) return null;
    if (o[0] === 'pass' || o[0] === 'fire') return 50;
    const m = X.moves[o[0]];
    const hp = me[IDX.HP], ophp = op[IDX.HP];
    const sides = [st[1], st[2]];
    const el = c.elemOf ? c.elemOf(i, m) : m.el;
    const inmune = (m.kind === 'atk' || m.kind === 'charge' || m.kind === 'status') && m.sp !== 'refraccion' && c.immune(sides, 1 - i, el) && !(m.kind !== 'status' && X.ab === 'break_imm');
    if (inmune) return m.sp === 'suicide' ? -80 : -40;
    if (m.prio && Y.ab === 'prio_immune' && m.kind === 'atk') return -40;
    if (m.kind === 'status' && Y.ab === 'status_immune') return -40;
    const acc = Math.min(m.acc, X.ab === 'acc_immune' ? 6 : me[IDX.ACC]) / 6;
    if (m.kind === 'atk' || m.kind === 'charge') {
      let pw = m.pw * (m.hits || 1);
      if (m.sp === 'cataclismo') pw = hp;
      else if (m.sp === 'dice20') pw = 70;
      else if (m.sp === 'evenodd80') pw = 40;
      else if (m.sp === 'voragine') pw = 45;
      else if (m.sp === 'supernova') pw = 90;
      else if (m.sp === 'contraq') pw = 45;
      else if (m.sp === 'represalia') pw = c.env && c.env.represalia(i) ? 100 : 50;
      if (m.el === 'T') pw *= 1.05;
      let v = Math.min(pw, ophp) * acc;
      if (pw >= ophp) v += 60 * acc; // lo deja K.O.
      if (m.kind === 'charge') v *= 0.55;
      if (m.uses !== null) v -= 3;
      return v;
    }
    if (m.kind === 'heal') {
      const falta = X.maxhp ? (X.maxhp - hp) / X.maxhp : 0;
      return falta > 0.5 ? 35 + falta * 40 : falta > 0.25 ? 15 : -15;
    }
    if (m.kind === 'flee') {
      const apuro = hp < (X.maxhp || 100) * 0.3 && ophp > hp;
      return apuro ? (s.pieces[i].leader ? 90 : 45) : -25;
    }
    if (m.sp === 'ppt' || m.sp === 'dilema') return 20 + Math.min(80, ophp) * 0.5;
    if (m.kind === 'board') {
      if (m.sp === 'relevo') return hp < (X.maxhp || 100) * 0.35 ? 45 : -5;
      if (m.sp === 'conmutacion' || m.sp === 'suplantacion') return ophp > hp * 1.6 ? 35 : 0;
      if (m.sp === 'revelacion') return 25;
      return 5;
    }
    if (m.kind === 'sacrifice') return -30;
    if (m.kind === 'copy') return 30;
    if (m.sp === 'eclipse') return 22;
    if (m.kind === 'status') return 22;
    return 10;
  }


  // ---------------------------------------------------------------- nivel difícil: simulación de combates
  // Juega muchas veces el resto del combate desde cada opción (con la política «normal» para los dos lados)
  // y se queda con la que más gana. Solo usa lo que está a la vista: si el rival esconde su carta (Ocultismo), no simula.
  const NO_SIM = { board: 1, sacrifice: 1, flee: 1 };
  function simulable(c, i, o) {
    if (!o || o[0] === 'pass' || o[0] === 'fire') return true;
    const m = c.S[i].moves[o[0]];
    return !NO_SIM[m.kind] && m.sp !== 'ppt' && m.sp !== 'dilema';
  }
  function politica(s, c, st, i, ctxT) {
    const f = c.forcedOption(st, i, ctxT);
    if (f) return f;
    const ops = c.options(st, i).filter((o) => simulable(c, i, o));
    if (!ops.length) return c.options(st, i)[0];
    let best = ops[0], bv = -1e9;
    const fake = { c: c, st: st, pieces: s.pieces };
    ops.forEach((o) => { const v = puntuar(fake, i, o) + (Math.random() - 0.5) * 4; if (v > bv) { bv = v; best = o; } });
    return best;
  }
  // valor final para el lado i
  function valorFin(s, i, code) {
    const yoL = s.pieces[i].leader, elL = s.pieces[1 - i].leader;
    const gana = i === 0 ? 'A' : 'B', pierde = i === 0 ? 'B' : 'A';
    if (code === gana) return 1;
    if (code === pierde) return 0;
    if (code === 'D') return yoL ? 0 : elL ? 1 : 0.5;
    if (code === 'EA' || code === 'EB') { const huyoYo = (code === 'EA') === (i === 0); return huyoYo ? 0.4 : 0.6; }
    return 0.5;
  }
  // en el Duelo la vida que queda se conserva para el combate siguiente, así que también cuenta
  function valorDuelo(c, i, code, sides) {
    const fr = (k) => Math.max(0, sides[k][IDX.HP]) / (c.S[k].maxhp || 100);
    if (code === 'D') return 0.5;
    return (code === 'A') === (i === 0) ? 0.6 + 0.4 * fr(i) : 0.4 - 0.4 * fr(1 - i);
  }
  // termina el combate desde el comienzo de una ronda (st) o desde mitad de ronda (mid, con el lado que falta)
  function terminar(s, c, i, out, Dice) {
    for (let guard = 0; guard < 40; guard++) {
      if (out[0] === 'T') return s.duelo && out[3] ? valorDuelo(c, i, out[1], out[3]) : valorFin(s, i, out[1]);
      let st = out[1];
      if (st[0] > 100) return 0.5;
      const d = new Dice([], Math.random);
      out = c.preRound(st, d);
      if (out[0] === 'T') continue;
      st = out[1];
      const sa = st[1][IDX.SPD], sb = st[2][IDX.SPD];
      const F = sa !== sb ? (sa > sb ? 0 : 1) : (Math.random() < 0.5 ? 0 : 1), L = 1 - F;
      const oF = politica(s, c, st, F, null), oL = politica(s, c, st, L, null);
      const sides = [st[1], st[2]];
      const first = !c.hasPrio(sides, F, oF) && c.hasPrio(sides, L, oL) ? L : F;
      out = c.step1(st, first, first === F ? oF : oL, 0, d);
      if (out[0] === 'M') {
        const mid = out[1], sec = 1 - first;
        const o2 = politica(s, c, [mid[0], mid[1], mid[2]], sec, mid[3]);
        out = c.step1(mid, sec, o2, 1, d);
        if (out[0] === 'M') out = c.finish(out[1]);
      }
    }
    return 0.5;
  }
  function simular(s, i, primero, o, mid, N) {
    const c = s.c, Dice = MOTOR.Dice;
    const guarda = { log: c.log.length, sides: c._sides, inputs: c.inputs, env: c.env, onAct: c.onAct };
    c.inputs = {}; c.onAct = null;
    c.env = Object.assign({}, guarda.env, { useGameMove() {} });
    let tot = 0, n = 0;
    try {
      for (let k = 0; k < N; k++) {
        try {
          const d = new Dice([], Math.random);
          let out;
          if (mid) {
            out = c.step1(mid, i, o, 1, d);
            if (out[0] === 'M') out = c.finish(out[1]);
          } else {
            const st = s.st;
            out = c.step1(st, primero, o, 0, d);
            if (out[0] === 'M') {
              const m1 = out[1], sec = 1 - primero;
              const o2 = politica(s, c, [m1[0], m1[1], m1[2]], sec, m1[3]);
              out = c.step1(m1, sec, o2, 1, d);
              if (out[0] === 'M') out = c.finish(out[1]);
            }
          }
          tot += terminar(s, c, i, out, Dice); n++;
          if (c.log.length > guarda.log + 400) c.log.length = guarda.log;
        } catch (e) { if (!(e instanceof MOTOR.NeedInput)) throw e; }
      }
    } finally {
      c.log.length = guarda.log; c._sides = guarda.sides; c.inputs = guarda.inputs; c.env = guarda.env; c.onAct = guarda.onAct;
    }
    return n ? tot / n : null;
  }
  // devuelve el índice elegido, o -1 si prefiere dejar la decisión a la política normal
  function decidirDificil(s, q) {
    const i = q.who, c = s.c;
    if (!c.ok || !s.st || (s.hidden && s.hidden[1 - i]) || q.mode === 'announce') return -1;
    // si la política normal elige una jugada especial (huir, relevo, conmutación…), la respetamos
    const normal = responderCombate(s, 'normal');
    const opN = q.options[normal];
    if (opN && opN.o && !simulable(c, i, opN.o)) return normal;
    const N = PARAMS.N;
    let mejor = -1, mv = -1;
    const mid = q.mode === 'second' ? s.mid : null;
    if (q.mode === 'second' && !mid) return -1;
    q.options.forEach((op, k) => {
      let v;
      if (!op.o) {
        // «no usar prioridad» / «esperar»: lo mejor que haría sin prioridad
        if (q.mode === 'fprio') {
          v = -1;
          c.options(s.st, i).forEach((o) => { if (simulable(c, i, o) && !c.hasPrio([s.st[1], s.st[2]], i, o)) { const x = simular(s, i, i, o, null, N / 2); if (x != null && x > v) v = x; } });
        } else {
          // espero: actúa primero el rival con lo que elegiría
          const o2 = politica(s, c, s.st, 1 - i, null);
          v = simular(s, 1 - i, 1 - i, o2, null, N);
          v = v == null ? -1 : 1 - v;
        }
      } else if (!simulable(c, i, op.o)) return;
      else v = simular(s, i, i, op.o, mid, N);
      if (v != null && v > mv) { mv = v; mejor = k; }
    });
    return mejor;
  }

  function responderCombate(s, nivel) {
    const q = s.prompt();
    if (!q) return 0;
    const i = q.who;
    const torpe = nivel === 'facil' && Math.random() < 0.35;
    if (q.type === 'choose') {
      const ops = q.options;
      if (ops.length === 1) return 0;
      if (nivel === 'dificil') { const k = decidirDificil(s, q); if (k >= 0) return k; nivel = 'normal'; }
      if (torpe) return Math.floor(Math.random() * ops.length);
      const ruido = nivel === 'facil' ? 14 : 4;
      // referencia para las opciones «no usar prioridad» / «esperar»: lo mejor que haría sin prioridad
      let ref = 0;
      if (q.mode === 'fprio' || q.mode === 'jump') {
        ref = s.c.options(s.st, i).reduce((m, o) => Math.max(m, puntuar(s, i, o)), -50);
      }
      let mejor = 0, mv = -1e9;
      ops.forEach((op, k) => {
        let v = op.o ? puntuar(s, i, op.o) : ref - 6;
        if (op.o && (q.mode === 'fprio' || q.mode === 'jump')) v += 8; // actuar antes vale algo
        v += (Math.random() - 0.5) * ruido;
        if (v > mv) { mv = v; mejor = k; }
      });
      return mejor;
    }
    if (q.type === 'target') {
      const yo = s.owner(i);
      const cand = q.candidates;
      if (torpe || q.sp === 'revelacion') return azar(cand);
      const otra = s.pieces[1 - i];
      if (q.sp === 'relevo') {
        // el aliado que mejor le va contra el rival que ve
        const vista = s.shown(1 - i).card;
        let best = cand[0], bv = -1;
        cand.forEach((pid) => { const p = s.g.piece(pid); if (p.leader) return; const v = prob(p.card, vista) + Math.random() * 0.05; if (v > bv) { bv = v; best = pid; } });
        return best;
      }
      // conmutación / suplantación: trae al rival que peor le va contra mi pieza
      const mia = s.pieces[i].card;
      let best = cand[0], bv = -1;
      cand.forEach((pid) => { const e = s.g.piece(pid); const v = (game2v(s.g, yo, e, mia)) + Math.random() * 0.05; if (v > bv) { bv = v; best = pid; } });
      return best;
    }
    if (q.type === 'mini' || q.type === 'alux') return Math.floor(Math.random() * q.options.length);
    return 0;
  }
  function game2v(game, yo, e, mia) {
    const v = game.view(yo, e.id);
    if (v.leader === true) return 2; // nunca se sabe… pero traer al líder es lo más valioso
    return v.card && !v.fake ? prob(mia, v.card) : (MEDIA[mia] || 0.5);
  }

  // ---------------------------------------------------------------- ejército de la máquina
  function liderSugerido(army, nivel) {
    if (nivel === 'dificil' && PARAMS.lid) {
      const clave = PARAMS.lid === 1 ? (id) => MEDIA[id] || 0 : (id) => (D.BYID[id] ? D.BYID[id].hp : 0) + 100 * (MEDIA[id] || 0);
      const orden = army.map((id, j) => ({ j: j, v: clave(id) })).sort((a, b) => b.v - a.v);
      return orden[Math.floor(Math.random() * Math.min(3, orden.length))].j + 1;
    }
    // un líder resistente, sin ser siempre el mismo
    const orden = army.map((id, k) => ({ k: k, v: (MEDIA[id] || 0.5) + Math.random() * 0.15 })).sort((a, b) => b.v - a.v);
    return orden[Math.floor(Math.random() * 4)].k + 1;
  }

  // ejército de la máquina: al azar en fácil y normal; en difícil, de las cartas más fuertes (con algo de variedad)
  function ejercito(nivel) {
    if (nivel !== 'dificil') return null;
    const fijas = PARAMS.arm === 0 ? ['hesper', 'ekim'] : PARAMS.arm === 3 ? ['hesper', 'ekim', 'nixie'] : [];
    const tope = PARAMS.arm === 1 ? 18 : 22;
    const resto = Object.keys(P).filter((id) => !fijas.includes(id)).sort((a, b) => MEDIA[b] - MEDIA[a]).slice(0, tope);
    for (let q = resto.length - 1; q > 0; q--) { const k = Math.floor(Math.random() * (q + 1)); [resto[q], resto[k]] = [resto[k], resto[q]]; }
    const army = fijas.concat(resto.slice(0, 16 - fijas.length));
    for (let q = army.length - 1; q > 0; q--) { const k = Math.floor(Math.random() * (q + 1)); [army[q], army[k]] = [army[k], army[q]]; }
    return army;
  }

  const IA = { PARAMS, ejercito, elegirMovimiento, resolverPendiente, responderCombate, liderSugerido, prob, MEDIA };
  G.IA = IA;
  if (typeof module !== 'undefined') module.exports = IA;
})(typeof window !== 'undefined' ? window : globalThis);
