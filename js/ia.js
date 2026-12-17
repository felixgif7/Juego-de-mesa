// Jugador automático («la máquina»). No hace trampas: solo usa lo que su jugador sabe de las piezas rivales
// (game.view). Dos niveles: 'facil' (más despistado) y 'normal'.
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
  const DIST = {};
  function dist(a) {
    if (DIST[a]) return DIST[a];
    const d = new Array(T.cells.length).fill(99); d[a] = 0; const q = [a];
    while (q.length) { const c = q.shift(); T.ADJ[c].forEach((n) => { if (d[n] > d[c] + 1) { d[n] = d[c] + 1; q.push(n); } }); }
    return (DIST[a] = d);
  }

  const azar = (l) => l[Math.floor(Math.random() * l.length)];

  // ---------------------------------------------------------------- tablero
  // probabilidad estimada de que mi pieza `p` gane a la pieza rival `e`, con lo que sé de ella
  function pGana(game, yo, p, e) {
    const v = game.view(yo, e.id);
    if (v.card && !v.fake) return prob(p.card, v.card);
    return MEDIA[p.card] != null ? MEDIA[p.card] : 0.5;
  }
  function pPierde(game, yo, p, e) {
    const v = game.view(yo, e.id);
    if (v.card && !v.fake) return prob(v.card, p.card);
    return MEDIA[p.card] != null ? 1 - MEDIA[p.card] : 0.5;
  }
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
    const mv = elegir(game, yo, nivel);
    if (mv) { const h = historial(game); const l = (h[mv.pid] = h[mv.pid] || []); l.push(game.piece(mv.pid).cell); if (l.length > 6) l.shift(); }
    return mv;
  }
  function elegir(game, yo, nivel) {
    const hist = historial(game);
    const prisa = Math.min(4, turnosSinCombate(game) / 8);
    const mias = game.alivePieces(yo);
    const rivales = game.alivePieces(1 - yo);
    const pl = game.s.players[yo];
    const caidas = game.fallen(yo).filter((f) => !f.leader).length;
    const todas = [];
    mias.forEach((p) => game.legalMoves(p.id).forEach((m) => todas.push({ pid: p.id, cell: m.cell, enemy: m.enemy })));
    if (!todas.length) return null;
    if (nivel === 'facil' && Math.random() < 0.35) return azar(todas);
    const ruido = nivel === 'facil' ? 1.2 : 0.25;
    let mejor = null, mejorV = -1e9;
    todas.forEach((mv) => {
      const p = game.piece(mv.pid);
      const vm = valorMio(p);
      let v = 0;
      if (mv.enemy) {
        const e = game.piece(mv.enemy);
        const g = pGana(game, yo, p, e);
        v = g * valorRival(game, yo, e) - (1 - g) * vm + 0.4 + prisa * 1.2;
        // el líder no se arriesga salvo que sea casi seguro
        if (p.leader && g < 0.9) v -= 40;
      } else {
        const antes = riesgo(game, yo, p, p.cell), despues = riesgo(game, yo, p, mv.cell);
        v += (antes - despues) * vm * (p.leader ? 1 : 0.9);
        if (p.leader) {
          // el líder busca el centro para resucitar si tiene caídas; si no, se queda lejos del peligro
          if (caidas && !pl.resUsed) v += (dist(T.CENTER)[p.cell] - dist(T.CENTER)[mv.cell]) * 1.2;
          else v -= 0.3;
          const cerca = rivales.reduce((m, e) => Math.min(m, dist(mv.cell)[e.cell]), 99);
          if (cerca <= 2) v -= (3 - cerca) * 4;
        } else {
          // avanza hacia piezas rivales que le convienen (o hacia el centro si no hay)
          let obj = 0;
          rivales.forEach((e) => {
            const d0 = dist(p.cell)[e.cell], d1 = dist(mv.cell)[e.cell];
            const g = pGana(game, yo, p, e);
            const atr = (g * valorRival(game, yo, e) - (1 - g) * vm * 1.6) / Math.max(1, d1);
            if (d1 < d0) obj += atr * 0.6;
          });
          v += Math.max(-1, Math.min(3, obj)) * (1 + prisa * 0.5);
          // si no pasa nada, ir a buscar al rival más cercano
          const dmin = (c) => rivales.reduce((m, e) => Math.min(m, dist(c)[e.cell]), 99);
          v += (dmin(p.cell) - dmin(mv.cell)) * 0.35 * prisa;
          if ((hist[p.id] || []).includes(mv.cell)) v -= 0.7;
          v += (dist(T.CENTER)[p.cell] - dist(T.CENTER)[mv.cell]) * 0.08;
          // sale de la zona de aparición
          if (T.cells[p.cell].spawn !== null && T.cells[mv.cell].spawn === null) v += 0.15;
          // proteger al líder: quedarse a su lado da algo de valor
          const L = game.leaderOf(yo);
          if (L.alive && L.cell !== null && dist(L.cell)[mv.cell] === 1) v += 0.1;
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
    if (inmune) return -40;
    if (m.prio && Y.ab === 'prio_immune' && (m.kind === 'atk' || m.kind === 'status')) return -40;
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

  function responderCombate(s, nivel) {
    const q = s.prompt();
    if (!q) return 0;
    const i = q.who;
    const torpe = nivel === 'facil' && Math.random() < 0.35;
    if (q.type === 'choose') {
      const ops = q.options;
      if (ops.length === 1) return 0;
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
  function liderSugerido(army) {
    // un líder resistente, sin ser siempre el mismo
    const orden = army.map((id, k) => ({ k: k, v: (MEDIA[id] || 0.5) + Math.random() * 0.15 })).sort((a, b) => b.v - a.v);
    return orden[Math.floor(Math.random() * 4)].k + 1;
  }

  const IA = { elegirMovimiento, resolverPendiente, responderCombate, liderSugerido, prob, MEDIA };
  G.IA = IA;
  if (typeof module !== 'undefined') module.exports = IA;
})(typeof window !== 'undefined' ? window : globalThis);
