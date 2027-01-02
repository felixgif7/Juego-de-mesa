// Lógica de la partida: piezas, turnos, información oculta, combates y habilidades de tablero.
// No toca la pantalla: la interfaz (ui.js) y las pruebas automáticas usan esta misma lógica.
(function (G) {
  const D = G.DATOS || require('./datos.js');
  const T = G.TABLERO || require('./tablero.js');
  const MO = G.MOTOR || require('./motor.js');
  const { Combat, Dice, NeedInput, IDX } = MO;

  const COLORS = ['#d23a2f', '#2a5bd7'];
  const CENTRO_TURNOS = 10;
  const ZONA_TURNO = 30;
  // Modo rápido con tablero (Felix, 1-ene-2027): 8 criaturas, sin anillo exterior, portales, balizas, resurrección ni
  // zona al descubierto; el líder gana con 5 turnos seguidos en el centro
  const reglasRapido = () => ({ movs: 2, rapido: true, centro: 5, zona: null, portales: false, balizas: false, tiempo: 120 });
  // equipos preparados del modo rápido: se pueden usar tal cual, cambiar o no usar
  // hechos por la Maestra (1-ene); el líder es solo el recomendado
  const PREPARADOS = [
    { id: 'asalto', nombre: 'Asalto', lider: 'erebion', army: ['yaksha', 'keto', 'erebion', 'nusku', 'kuragis', 'sunna', 'onibi', 'hesper'],
      estrategia: 'Pega primero y elige los combates: Yaksha, Erebion y Sunna golpean antes que casi todos, y Keto y Onibi aguantan si la pelea se alarga.' },
    { id: 'muro', nombre: 'Muro', lider: 'lampades', army: ['lampades', 'nummo', 'seki', 'exaeld', 'chaak', 'zuyin', 'ifrit', 'yara'],
      estrategia: 'Ocupa el centro y deja que vengan: Chaak, Seki, Exaeld y Zuyin desgastan al rival, e Ifrit y Nummo rematan.' },
    { id: 'trampa', nombre: 'Trampa', lider: 'danica', army: ['atar', 'cambiaformas', 'mavka', 'danica', 'orochi', 'mahuika', 'tydrion', 'hyades'],
      estrategia: 'Estropea el plan del rival: Atar esconde su carta, Cambiaformas lo copia, Mavka lo inmoviliza y Hyades anula su habilidad; Danica y Tydrion rematan.' },
  ];
  const rnd = (n, rng) => Math.floor((rng || Math.random)() * n);
  // generador pseudoaleatorio con semilla (mulberry32): en una partida online los dos dispositivos sacan las mismas tiradas
  function rngSemilla(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0; let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ------------------------------------------------------------------ partida
  class Game {
    static create(setup) {
      const g = new Game();
      T.usar(!!setup.rapido);
      g.s = {
        v: 1, theme: setup.theme || 'grafito', hide: setup.hide !== false,
        players: setup.players.map((p, i) => ({ name: p.name || ('Jugador ' + (i + 1)), color: COLORS[i], sukraX: p.sukraX || null, resUsed: false })),
        reglas: setup.reglas !== undefined ? setup.reglas : setup.rapido ? reglasRapido() : { movs: 2, zona: { desde: ZONA_TURNO, modo: 'pos' }, portales: true, balizas: true, tiempo: 120 }, turno: { movs: [], combate: false }, pieces: [], know: [{}, {}], cur: setup.first || 0, turnNo: 1, kills: [], log: [], over: null, lastMove: null, pending: [],
      };
      setup.players.forEach((p, i) => {
        p.army.forEach((card, n) => {
          const id = 'p' + i + '-' + (n + 1);
          g.s.pieces.push({ id: id, owner: i, num: n + 1, card: card, leader: n + 1 === p.leaderNum, cell: T.SPAWNS[i][n], alive: true, uses: {}, ocult: (p.ocult || {})[n + 1] || null });
        });
      });
      g.addLog('Empieza ' + g.s.players[g.s.cur].name + '.', -1);
      if (setup.semilla != null) g.rng = rngSemilla(setup.semilla);
      return g;
    }
    static load(s) { const g = new Game(); g.s = s; T.usar(g.rapido); return g; }
    get rapido() { return !!(this.s.reglas && this.s.reglas.rapido); }

    get cur() { return this.s.cur; }
    piece(id) { return this.s.pieces.find((p) => p.id === id); }
    pieceAt(cell) { return this.s.pieces.find((p) => p.alive && p.cell === cell) || null; }
    alivePieces(owner) { return this.s.pieces.filter((p) => p.alive && p.owner === owner); }
    fallen(owner) { return this.s.pieces.filter((p) => !p.alive && p.owner === owner); }
    leaderOf(owner) { return this.s.pieces.find((p) => p.owner === owner && p.leader); }
    addLog(t, p, cell) { const e = { t: t, p: p === undefined ? this.s.cur : p, n: this.s.turnNo }; if (cell != null) e.c = cell; this.s.log.push(e); }
    freeSpawns(owner) { return T.SPAWNS[owner].filter((c) => !this.pieceAt(c)); }
    name(i) { return this.s.players[i].name; }

    legalMoves(pid) {
      const p = this.piece(pid);
      if (!p || !p.alive || p.owner !== this.s.cur || this.s.over || this.s.pending.length) return [];
      if (this.s.turno && this.s.turno.movs.includes(pid)) return [];
      const out = T.ADJ[p.cell].map((c) => {
        const o = this.pieceAt(c);
        if (o && o.owner === p.owner) return null;
        return { cell: c, enemy: o ? o.id : null };
      }).filter(Boolean);
      // prueba de reglas: portales (las dos casillas de una pareja cuentan como contiguas)
      // Felix (24-dic): portales 2↔8 y 4↔10 del anillo 5 (las reglas de prueba pueden dar otras parejas)
      const PR = this.s.reglas && this.s.reglas.portales;
      const PO = PR === true ? T.PORTALES : PR;
      if (PO) PO.forEach((par) => { const i = par.indexOf(p.cell); if (i >= 0) { const c = par[1 - i], o = this.pieceAt(c); if (!(o && o.owner === p.owner) && !out.some((m) => m.cell === c)) out.push({ cell: c, enemy: o ? o.id : null, portal: true }); } });
      // pasillos: avance de golpe hasta la primera casilla desde la que se entra al medio; para en la primera pieza
      T.CARRIL[p.cell].forEach((l) => {
        for (const c of l) {
          const o = this.pieceAt(c);
          if (o && o.owner === p.owner) break;
          if (!out.some((m) => m.cell === c)) out.push({ cell: c, enemy: o ? o.id : null, carril: true });
          if (o) break;
        }
      });
      // campaña: la misión se juega en un trozo cerrado del tablero
      const ZC = this.s.reglas && this.s.reglas.celdas;
      return ZC ? out.filter((m) => ZC.includes(m.cell)) : out;
    }
    anyLegalMove(owner) { return this.alivePieces(owner).some((p) => this.legalMoves(p.id).length); }

    // ---------------------------------------------------------- conocimiento (información oculta)
    know(viewer, pid) { return this.s.know[viewer][pid] || null; }
    learn(viewer, pid, info) {
      const k = this.s.know[viewer][pid] || {};
      Object.assign(k, info);
      this.s.know[viewer][pid] = k;
    }
    // lo que el jugador `viewer` sabe de una pieza
    view(viewer, pid) {
      const p = this.piece(pid);
      if (p.owner === viewer || this.s.over) return { card: p.card, leader: p.leader, own: true };
      const k = this.know(viewer, pid) || {};
      return { card: k.card || null, fake: !!k.fake, leader: k.leader === undefined ? null : k.leader, own: false, how: k.how };
    }

    // ---------------------------------------------------------- acciones del turno
    move(pid, cell) {
      const mv = this.legalMoves(pid).find((m) => m.cell === cell);
      if (!mv) throw new Error('Movimiento no permitido');
      const p = this.piece(pid);
      // Felix (25-dic): se puede deshacer el primer movimiento del turno mientras no se haya hecho el segundo
      // (no si provoca un combate ni si descubre algo). La copia va fuera de this.s, que se compara online.
      const tu0 = this.s.turno;
      const copia = !mv.enemy && this.movsPorTurno() > 1 && (!tu0 || !tu0.movs.length) ? JSON.stringify(this.s) : null;
      this.deshacible = null;
      if (this.movsPorTurno() > 1) { const tu = this.s.turno || (this.s.turno = { movs: [], combate: false }); tu.movs.push(pid); if (mv.enemy) tu.combate = true; }
      if (mv.enemy) {
        const e = this.piece(mv.enemy);
        this.addLog(this.name(p.owner) + ': la pieza ' + p.num + ' ataca a la pieza ' + e.num + ' del rival.', undefined, e.cell);
        this.combat = new CombatSession(this, p, e, this.rng ? { rng: this.rng } : undefined);
        return { type: 'combat', session: this.combat };
      }
      const from = p.cell;
      p.cell = cell;
      this.s.lastMove = { from: from, to: cell, owner: p.owner };
      this.addLog(this.name(p.owner) + ' mueve la pieza ' + p.num + (mv.portal ? ' por un portal.' : '.'), undefined, cell);
      const saber = copia ? JSON.stringify(this.s.know) : null;
      this.arrived(p);
      const r = this.afterAction();
      if (copia && r.type === 'again' && JSON.stringify(this.s.know) === saber && JSON.stringify(JSON.parse(copia).know) === saber) this.deshacible = copia;
      return r;
    }
    puedeDeshacer() { const tu = this.s.turno; return !!this.deshacible && !!tu && tu.movs.length === 1 && !tu.fin && !this.combat && !this.s.pending.length && !this.s.over; }
    deshacer() {
      if (!this.puedeDeshacer()) throw new Error('No se puede deshacer');
      this.s = JSON.parse(this.deshacible); this.deshacible = null;
      return { type: 'again' };
    }

    // el jugador no tiene ningún movimiento posible
    pass() {
      this.deshacible = null;
      const tu = this.s.turno;
      if (tu && tu.movs.length > 0) {
        tu.fin = true;
        this.addLog(this.name(this.s.cur) + ' termina su turno sin mover otra pieza.');
        return this.afterAction();
      }
      if (this.anyLegalMove(this.s.cur)) throw new Error('Hay movimientos posibles');
      this.addLog(this.name(this.s.cur) + ' no puede mover y pasa.');
      return this.afterAction();
    }
    // Felix (24-dic): tiempo máximo por turno; al acabarse, el turno termina aunque no se haya movido
    tiempoAgotado() {
      if (this.s.over || this.s.pending.length || this.combat) throw new Error('Ahora no se puede cerrar el turno por tiempo');
      const tu = this.s.turno || (this.s.turno = { movs: [], combate: false });
      tu.fin = true;
      this.addLog('Se acaba el tiempo de ' + this.name(this.s.cur) + '.');
      this.endTurn();
      return this.s.over ? { type: 'over' } : { type: 'turn' };
    }
    // piezas que se mueven por turno (las partidas guardadas antes del 23-dic siguen con 1)
    movsPorTurno() { return (this.s.reglas && this.s.reglas.movs) || 1; }
    // ya ha movido una pieza este turno y puede mover otra o terminar
    puedeTerminar() { const tu = this.s.turno; return !!tu && tu.movs.length > 0 && !this.s.pending.length && !this.s.over; }

    resign(player) {
      this.s.over = { winner: 1 - player, reason: this.name(player) + ' abandona la partida.' };
      this.addLog(this.s.over.reason, player);
    }

    // acciones de tablero sin combate (Revelación de Nixie, Epifanía de Khepri)
    boardActions(pid) {
      return []; // Felix (16-dic): los movimientos solo se usan en combate
      const p = this.piece(pid);
      if (!p || !p.alive || p.owner !== this.s.cur || this.s.over || this.s.pending.length) return [];
      const c = D.BYID[p.card]; const out = [];
      c.moves.forEach((m, k) => {
        if (m.sp === 'revelacion' && !p.uses.revelacion && this.revealCandidates(p.owner).length) out.push({ k: k, sp: 'revelacion', name: m.name });
        if (m.sp === 'epifania') out.push({ k: k, sp: 'epifania', name: m.name });
      });
      return out;
    }
    revealCandidates(owner, exclude) {
      return this.alivePieces(1 - owner).filter((e) => !(exclude || []).includes(e.id) && !(this.know(owner, e.id) || {}).card).map((e) => e.id);
    }
    doReveal(pid, target) {
      const p = this.piece(pid), e = this.piece(target);
      p.uses.revelacion = 1;
      this.learn(p.owner, e.id, { card: e.card, fake: false, leader: e.leader, how: 'Revelación' });
      this.addLog(this.name(p.owner) + ' usa Revelación con la pieza ' + p.num + ' y descubre la pieza ' + e.num + ' del rival.');
      return this.afterAction();
    }
    doEpifania(pid) {
      const p = this.piece(pid);
      const adj = T.ADJ[p.cell].map((c) => this.pieceAt(c)).filter((e) => e && e.owner !== p.owner);
      adj.forEach((e) => this.learn(p.owner, e.id, { card: e.card, fake: false, how: 'Epifanía' }));
      this.addLog(this.name(p.owner) + ' sacrifica la pieza ' + p.num + ' con Epifanía y descubre ' + (adj.length ? adj.length + ' pieza(s) enemiga(s).' : 'que no hay piezas enemigas al lado.'));
      this.killPiece(p, null);
      return this.afterAction({ revealed: adj.map((e) => e.id) });
    }

    // una pieza llega a una casilla: resurrección si es el líder en el centro
    arrived(p) {
      if (this.s.reglas && this.s.reglas.celdas) return; // campaña: ni resurrección ni zonas
      // prueba de reglas: una pieza que llega a la zona de aparición rival revela al líder rival si está en esa zona
      const R = this.s.reglas;
      // prueba de reglas: antenas (la pieza que llega descubre una carta rival; cada jugador usa cada antena una vez)
      if (R && R.antenas && p.alive && R.antenas.includes(p.cell)) {
        const us = this.s.antUsadas || (this.s.antUsadas = [[], []]);
        if (!us[p.owner].includes(p.cell)) {
          const ocultas = this.alivePieces(1 - p.owner).filter((e) => !(this.know(p.owner, e.id) || {}).card);
          if (ocultas.length) {
            us[p.owner].push(p.cell);
            const dd = (c) => Math.abs(T.cells[c].am - T.cells[p.cell].am) + 30 * Math.abs(T.cells[c].r - T.cells[p.cell].r);
            ocultas.sort((a, b) => dd(a.cell) - dd(b.cell));
            const e = ocultas[0];
            this.learn(p.owner, e.id, { card: e.card, fake: false, leader: e.leader, how: 'antena' });
            this.s.antenaUsos = (this.s.antenaUsos || 0) + 1;
          }
        }
      }
      if (R && R.infiltra && p.alive && p.cell != null && T.cells[p.cell].spawn === 1 - p.owner) {
        const L = this.leaderOf(1 - p.owner);
        if (L.alive && L.cell != null && T.cells[L.cell].spawn === L.owner) this.learn(p.owner, L.id, { leader: true, how: 'infiltración' });
      }
      if (p.alive && p.leader) this.revelarZona(p);
      if (p.alive && p.leader && p.cell === T.CENTER) {
        const pl = this.s.players[p.owner];
        const fallen = this.fallen(p.owner).filter((f) => !f.leader);
        if (!this.rapido && !pl.resUsed && fallen.length && this.freeSpawns(p.owner).length) {
          this.s.pending.push({ type: 'resurrect', player: p.owner });
        }
      }
    }

    killPiece(p, killer) {
      p.alive = false; p.cell = null;
      if (killer) this.s.kills.push({ turn: this.s.turnNo, killer: killer.id, victimOwner: p.owner });
    }

    checkLeaders() {
      // campaña: hay misiones sin líder rival, que se ganan ocupando a la vez unas casillas
      const META = this.s.reglas && this.s.reglas.meta;
      if (META) {
        if (!this.leaderOf(0).alive) this.s.over = { winner: 1, reason: 'Ha caído tu líder.' };
        else if (META.every((c) => { const q = this.pieceAt(c); return q && q.owner === 0; })) this.s.over = { winner: 0, reason: 'Objetivo cumplido.' };
        return;
      }
      const dead = [0, 1].filter((i) => !this.leaderOf(i).alive);
      if (dead.length === 2) this.s.over = { winner: 'draw', reason: 'Los dos líderes han caído: empate.' };
      else if (dead.length === 1) this.s.over = { winner: 1 - dead[0], reason: 'Ha caído el líder de ' + this.name(dead[0]) + '.' };
      if (this.s.over) this.addLog(this.s.over.reason, -1);
    }

    // tras una acción: si no queda nada pendiente, pasa el turno
    afterAction(extra) {
      this.checkLeaders();
      if (this.s.over) return Object.assign({ type: 'over' }, extra || {});
      if (this.s.pending.length) return Object.assign({ type: 'pending', pending: this.s.pending[0] }, extra || {});
      // Felix (23-dic): en cada turno se mueven dos piezas distintas; si la primera combate, el turno acaba ahí
      const tu = this.s.turno;
      if (tu && !tu.combate && !tu.fin && tu.movs.length > 0 && tu.movs.length < this.movsPorTurno() && this.anyLegalMove(this.s.cur)) {
        return Object.assign({ type: 'again' }, extra || {});
      }
      this.endTurn();
      if (this.s.over) return Object.assign({ type: 'over' }, extra || {});
      return Object.assign({ type: 'turn' }, extra || {});
    }
    endTurn() {
      this.deshacible = null;
      const next = this.s.nextPlayer !== undefined && this.s.nextPlayer !== null ? this.s.nextPlayer : 1 - this.s.cur;
      this.s.nextPlayer = null;
      this.s.cur = next;
      this.s.turnNo += 1;
      this.combat = null;
      this.s.turno = { movs: [], combate: false };
      this.contarCentro();
    }
    // Felix (23-dic): si el líder de un jugador empieza 10 turnos seguidos suyos en la casilla central, gana.
    // El contador es público (se ve qué pieza está en el centro y cuántos turnos lleva); si es el líder, no.
    contarCentro() {
      const R = this.s.reglas;
      // Felix (23-dic): desde el turno 30, el líder que está o entra en su zona de aparición queda revelado
      [this.s.cur, 1 - this.s.cur].forEach((o) => this.revelarZona(this.leaderOf(o)));
      // prueba de reglas: balizas (quien empieza su turno con piezas en N balizas gana)
      if (R && R.balizas && !this.s.over) {
        const n = this.balizas().filter((c) => { const q = this.pieceAt(c); return q && q.owner === this.s.cur; }).length;
        const bc = this.s.balCuenta || (this.s.balCuenta = [0, 0]);
        bc[this.s.cur] = n >= (R.balizasN || 4) ? bc[this.s.cur] + 1 : 0;
        if (bc[this.s.cur] >= (R.balizasT || 1)) { this.s.over = { winner: this.s.cur, reason: this.name(this.s.cur) + ' controla las ' + n + ' balizas.', balizas: true }; this.addLog(this.s.over.reason, -1); return; }
      }
      const p = this.pieceAt(T.CENTER);
      const c = this.s.centro;
      if (!p) { this.s.centro = null; return; }
      if (!c || c.pid !== p.id) this.s.centro = { pid: p.id, cuenta: 0 };
      if (p.owner !== this.s.cur) return;
      this.s.centro.cuenta += 1;
      const objetivo = (this.s.reglas && this.s.reglas.centro) || CENTRO_TURNOS;
      if (this.s.centro.cuenta >= objetivo && p.leader && !this.s.over) {
        this.s.over = { winner: p.owner, reason: 'El líder de ' + this.name(p.owner) + ' ha resistido ' + objetivo + ' turnos en el centro.', centro: true };
        this.learn(1 - p.owner, p.id, { card: p.card, fake: false, leader: true, how: 'centro' });
        this.addLog(this.s.over.reason, -1, T.CENTER);
      } else if (this.rapido && this.s.centro.cuenta === objetivo && !p.leader && !this.s.over) {
        // en el modo rápido su dueño dice si es el líder: si no lo es, la partida sigue
        this.learn(1 - p.owner, p.id, { leader: false });
        this.addLog('La pieza ' + p.num + ' de ' + this.name(p.owner) + ' lleva ' + objetivo + ' turnos en el centro, pero no es su líder.', -1, T.CENTER);
      }
    }
    // casillas de baliza de la partida (Felix, 24-dic); las reglas de prueba pueden dar otras
    balizas() { const B = this.s.reglas && this.s.reglas.balizas; return B === true ? T.BALIZAS : (B || []); }
    balizasDe(o) { return this.balizas().filter((c) => { const q = this.pieceAt(c); return q && q.owner === o; }).length; }
    revelarZona(L) {
      const Z = this.s.reglas && this.s.reglas.zona;
      if (!Z || this.s.over || this.s.turnNo < Z.desde || !L || !L.alive || L.cell == null || T.cells[L.cell].spawn !== L.owner) return;
      if (Z.modo === 'muere') { this.killPiece(L, null); this.addLog('El líder de ' + this.name(L.owner) + ' seguía en su zona de aparición y cae.', -1); this.checkLeaders(); this.s.zonaMuerte = true; return; }
      const v = this.know(1 - L.owner, L.id) || {};
      if (v.leader === true && (Z.modo !== 'carta' || v.card)) return;
      this.learn(1 - L.owner, L.id, Z.modo === 'carta' ? { card: L.card, fake: false, leader: true, how: 'zona de aparición' } : { leader: true, how: 'zona de aparición' });
      this.addLog('El líder de ' + this.name(L.owner) + ' está en su zona de aparición: queda al descubierto (pieza ' + L.num + ').', -1, L.cell);
    }
    turnosCentro() { const c = this.s.centro; const p = this.pieceAt(T.CENTER); return c && p && c.pid === p.id ? c.cuenta : 0; }

    // ---------------------------------------------------------- pendientes (huida, resurrección)
    resolvePending(answer) {
      const pd = this.s.pending[0];
      if (pd.type === 'flee') {
        const p = this.piece(pd.piece);
        if (!this.freeSpawns(p.owner).includes(answer)) throw new Error('Casilla no válida');
        p.cell = answer;
        this.addLog('La pieza ' + p.num + ' de ' + this.name(p.owner) + ' vuelve a su zona de aparición.', p.owner);
        if (p.leader) this.revelarZona(p);
      } else if (pd.type === 'resurrect') {
        const pl = this.s.players[pd.player];
        if (answer) {
          const p = this.piece(answer.piece);
          if (p.owner !== pd.player || p.alive || !this.freeSpawns(pd.player).includes(answer.cell)) throw new Error('Resurrección no válida');
          p.alive = true; p.cell = answer.cell; p.uses = {};
          pl.resUsed = true;
          this.addLog(this.name(pd.player) + ' resucita la pieza ' + p.num + '.', pd.player);
        } else this.addLog(this.name(pd.player) + ' decide no resucitar por ahora.', pd.player);
      }
      this.s.pending.shift();
      return this.afterAction();
    }

    // ---------------------------------------------------------- final de un combate
    applyCombat(sess) {
      const r = sess.result;
      const [A, B] = sess.pieces; // A atacante (lado 0), B defensor (lado 1)
      const combatCell = sess.combatCell;
      let attackerOrigin = A.cell;
      const sideName = (i) => this.name(sess.pieces[i].owner);
      const dead = [false, false];
      if (r.code === 'A') dead[1] = true;
      else if (r.code === 'B') dead[0] = true;
      else if (r.code === 'D') { dead[0] = dead[1] = true; }

      // habilidades al morir y al ganar (Alfred, Sukra), con la habilidad efectiva del combate
      const eff = sess.effAbs();
      [0, 1].forEach((i) => {
        if (dead[i]) {
          const p = sess.pieces[i];
          const killer = sess.pieces[1 - i];
          const dondeCae = p.cell;
          this.killPiece(p, r.epifania === i ? null : killer);
          this.addLog('Cae la pieza ' + p.num + ' de ' + sideName(i) + ' (' + D.BYID[p.card].name + ').', p.owner, dondeCae);
          if (eff[i] === 'board_reveal_leader') {
            const L = this.leaderOf(1 - p.owner);
            this.learn(p.owner, L.id, { leader: true, how: 'Alfred' });
            this.addLog('Alfred revela a ' + this.name(p.owner) + ' dónde está el líder rival.', p.owner);
          }
        }
      });
      if (r.epifania !== null && r.epifania !== undefined) {
        const kp = sess.pieces[r.epifania];
        const cell = r.epifania === 0 ? attackerOrigin : combatCell;
        const adj = T.ADJ[cell].map((c) => this.pieceAt(c)).filter((e) => e && e.owner !== kp.owner);
        adj.forEach((e) => this.learn(kp.owner, e.id, { card: e.card, fake: false, leader: e.leader, how: 'Epifanía' }));
        this.addLog('Epifanía descubre ' + adj.length + ' pieza(s) enemiga(s)' + (adj.some((e) => e.leader) ? ', entre ellas el líder' : '') + '.', kp.owner);
      }
      [0, 1].forEach((i) => {
        if (!dead[i] && dead[1 - i] && eff[i] === 'board_card_x' && r.code !== 'D') {
          const p = sess.pieces[i]; const X = this.s.players[p.owner].sukraX;
          const vic = X && this.alivePieces(1 - p.owner).find((e) => e.card === X && !e.leader);
          if (vic) {
            this.killPiece(vic, p);
            this.learn(p.owner, vic.id, { card: vic.card, fake: false, how: 'Sukra' });
            this.addLog('Sukra gana: la pieza ' + vic.num + ' del rival (' + D.BYID[X].name + ') cae debilitada.', p.owner);
          }
        }
      });

      // posiciones
      if (r.code === 'A') { A.cell = combatCell; this.s.lastMove = { from: attackerOrigin, to: combatCell, owner: A.owner }; this.arrived(A); }
      else if (r.code === 'B' || r.code === 'D') { this.s.lastMove = { from: attackerOrigin, to: combatCell, owner: A.owner }; }
      else if (r.code === 'EA' || r.code === 'EB') {
        const fi = r.code === 'EA' ? 0 : 1; const fp = sess.pieces[fi];
        if (fi === 1) { fp.cell = null; A.cell = combatCell; this.arrived(A); }
        else { fp.cell = null; }
        this.s.pending.unshift({ type: 'flee', piece: fp.id });
        // Felix (16-dic): los turnos siguen alternándose con normalidad
        this.addLog('La pieza ' + fp.num + ' de ' + sideName(fi) + ' huye del combate.', fp.owner);
      } else if (r.code === 'NULO') {
        this.addLog('Combate nulo: la pieza atacante se queda en su casilla.', A.owner);
      }
      this.combat = null;
      return this.afterAction();
    }
  }

  // ------------------------------------------------------------------ combate en la partida
  // Lado 0 = pieza atacante, lado 1 = pieza defensora. Las preguntas se hacen con un generador:
  // prompt() devuelve la pregunta actual y answer(v) la responde.
  class CombatSession {
    constructor(game, att, def, opts) {
      this.g = game; this.pieces = [att, def]; this.combatCell = def.cell; this.rng = (opts && opts.rng) || Math.random;
      this.history = []; // combates anteriores encadenados (relevos y cambios)
      this.usosCombate = {}; // movimientos de un uso por combate ya gastados (pieza:movimiento)
      this.spdMods = (opts && opts.spdMods) || [0, 0];
      this.duelo = !!(opts && opts.duelo); // modo solo con cartas: redondeo a 5 y vida conservada
      this.start(opts && opts.hp, opts && opts.gastado);
    }
    start(hp, gastado) {
      this.newCombat();
      this.st = this.c.ok ? this.c.initial() : null;
      if (this.st && hp) [0, 1].forEach((i) => { if (hp[i] != null) this.st[1 + i][IDX.HP] = hp[i]; }); // la vida que le queda, aunque supere la de su carta (Simbiosis, Díada)
      if (this.st && gastado) gastado.forEach((k, i) => { if (k == null) return; this.st[1 + i][k] = 1; this.c.L(this.c.S[i].name + ' ya ha gastado su habilidad en este duelo.', 'ab'); });
      this.hp0 = this.st ? [this.st[1][IDX.HP], this.st[2][IDX.HP]] : null;
      this.result = null;
      this.q = null;
      this.it = this.run();
      this.advance(undefined);
    }
    newCombat(vista) {
      this.c = new Combat(this.pieces[0].card, this.pieces[1].card, { env: this.env(), spdMods: this.spdMods, red5: this.duelo });
      this.hidden = [false, false];
      if (this.c.ok) {
        [0, 1].forEach((i) => {
          const p = this.pieces[i], ab = this.c.S[i].ab, opp = this.c.S[1 - i];
          if (i !== vista && ab === 'board_ocultismo' && p.ocult && opp.ab !== 'board_see_true_card' && opp.ab !== 'board_mark') {
            this.hidden[i] = true; this.c.S[i].alias = D.BYID[p.ocult].name;
          }
        });
        this.c.onAct = (i) => {
          if (this.hidden[i]) {
            this.hidden[i] = false; this.c.S[i].alias = null;
            const p = this.pieces[i];
            this.g.learn(1 - p.owner, p.id, { card: p.card, fake: false, how: 'combate' });
            this.c.L('¡Era ' + this.c.S[i].realName + '! Al actuar se revela su carta real.', 'ab');
          }
        };
      }
      this.reveal();
    }
    owner(i) { return this.pieces[i].owner; }
    effAbs() { return this.c.ok ? [this.c.S[0].ab, this.c.S[1].ab] : [null, null]; }

    env() {
      const self = this;
      return {
        boardMoveOk(i, m, Y) {
          const p = self.pieces[i], g = self.g;
          if (m.sp === 'epifania') return true;
          if (m.game && p.uses[m.sp]) return false;
          if (m.combate && self.usosCombate[p.id + ':' + m.sp]) return false; // Felix (16-dic): Conmutación y Suplantación, 1 uso por combate
          if (m.sp === 'revelacion') return g.revealCandidates(p.owner, self.pieces.map((x) => x.id)).length > 0;
          if (Y.ab === 'no_escape' || Y.ab === 'board_mark') return false;
          if (m.sp === 'relevo') return !p.leader && self.allyCandidates(i).length > 0;
          if (m.sp === 'conmutacion' || m.sp === 'suplantacion') return self.enemyCandidates(i).length > 0;
          return false;
        },
        canFlee(i) { return !(self.g.s.reglas && self.g.s.reglas.celdas) && self.g.freeSpawns(self.owner(i)).length > 0; },
        isLeader(j) { return self.pieces[j].leader; },
        represalia(i) {
          // «en el turno anterior»: el último turno del rival o el último propio (un aliado que atacó y cayó)
          const me = self.pieces[i], t = self.g.s.turnNo;
          // en el Duelo cada turno es un combate: cuenta solo el combate anterior
          return self.g.s.kills.some((k) => k.turn >= t - (self.g.duelo ? 1 : 2) && k.turn < t && k.victimOwner === me.owner);
        },
        useGameMove(i, m) { self.pendingUses.push([i, m.sp, !!m.combate && !m.game]); },
      };
    }
    allyCandidates(i) { const ids = this.pieces.map((x) => x.id); return this.g.alivePieces(this.owner(i)).filter((p) => !ids.includes(p.id)).map((p) => p.id); }
    enemyCandidates(i) { const ids = this.pieces.map((x) => x.id); return this.g.alivePieces(1 - this.owner(i)).filter((p) => !ids.includes(p.id)).map((p) => p.id); }

    // qué carta ve cada jugador de cada lado (Ocultismo)
    shown(i) {
      const p = this.pieces[i];
      if (this.hidden && this.hidden[i]) return { card: p.ocult, fake: true };
      return { card: p.card, fake: false };
    }
    reveal() {
      [0, 1].forEach((i) => {
        const p = this.pieces[i], sh = this.shown(i);
        this.g.learn(1 - p.owner, p.id, { card: sh.card, fake: sh.fake, leader: p.leader, how: 'combate' });
      });
    }

    prompt() { return this.q; }
    answer(v) { this.advance(v); }
    advance(v) {
      const r = this.it.next(v);
      if (r.done) { this.q = null; this.result = r.value; }
      else this.q = r.value;
    }

    // ejecuta un paso del motor; si necesita una decisión (objetivo, minijuego) la pregunta y repite el paso con las mismas tiradas
    *attempt(fn) {
      let rec = [];
      for (;;) {
        const d = new Dice(rec, this.rng);
        const logLen = this.c.log.length;
        this.pendingUses = [];
        try {
          const out = fn(d);
          this.pendingUses.forEach(([i, sp, porCombate]) => { if (porCombate) this.usosCombate[this.pieces[i].id + ':' + sp] = 1; else this.pieces[i].uses[sp] = 1; });
          return out;
        } catch (e) {
          if (!(e instanceof NeedInput)) throw e;
          rec = d.rec.slice();
          this.c.log.length = logLen;
          this.c.inputs[e.key] = yield* this.askInput(e);
        }
      }
    }
    *askInput(e) {
      const i = e.info.i, sp = e.info.sp;
      if (sp === 'relevo') return yield { type: 'target', who: i, sp: sp, candidates: this.allyCandidates(i), text: 'Elige el aliado que entra en combate.' };
      if (sp === 'conmutacion' || sp === 'suplantacion') return yield { type: 'target', who: i, sp: sp, candidates: this.enemyCandidates(i), text: 'Elige la pieza enemiga que pasa a combatir.' };
      if (sp === 'revelacion') return yield { type: 'target', who: i, sp: sp, candidates: this.g.revealCandidates(this.owner(i), this.pieces.map((x) => x.id)), text: 'Elige la carta enemiga que quieres ver.' };
      if (sp === 'ppt') {
        const names = ['Piedra', 'Papel', 'Tijera'];
        for (;;) {
          const a = yield { type: 'mini', who: i, secret: true, sp: sp, options: names, text: 'Elige en secreto.' };
          const b = yield { type: 'mini', who: 1 - i, secret: true, sp: sp, options: names, text: 'Elige en secreto.' };
          this.c.L(this.c.S[i].name + ' saca ' + names[a] + '; ' + this.c.S[1 - i].name + ' saca ' + names[b] + '.', 'dice');
          if (a === b) { this.c.L('Empate: se repite.', 'dim'); continue; }
          const iWins = (a === 0 && b === 2) || (a === 1 && b === 0) || (a === 2 && b === 1);
          return iWins ? 1 - i : i;
        }
      }
      if (sp === 'dilema') {
        const keep = yield { type: 'mini', who: i, secret: true, sp: sp, options: ['Me quedo la carta ganadora', 'Me quedo la carta perdedora'], text: 'Mira las dos cartas y elige cuál te quedas. La otra se la das al rival boca abajo.' };
        const sw = yield { type: 'mini', who: 1 - i, secret: true, sp: sp, options: ['Me quedo mi carta', 'Cambio de carta'], text: 'El rival te da una carta boca abajo. ¿La cambias por la suya?' };
        let aliceWins = keep === 0;
        if (sw === 1) aliceWins = !aliceWins;
        this.c.L(this.c.S[1 - i].name + (sw ? ' cambia de carta.' : ' se queda su carta.'), 'dice');
        return aliceWins ? 1 - i : i;
      }
      throw new Error('Decisión desconocida ' + e.key);
    }

    optInfo(i, o, st) {
      const c = this.c;
      if (o[0] === 'pass') return { label: 'No puede hacer nada', tags: [] };
      if (o[0] === 'fire') { const m = c.S[i].moves[0]; return { label: m.name + ' (lanzar)', tags: [m.pw + ' PT'] }; }
      const m = c.S[i].moves[o[0]];
      const tags = [];
      if (m.kind === 'atk' || m.kind === 'charge') {
        if (m.sp === 'cataclismo') tags.push((st ? st[1 + i][IDX.HP] : '?') + ' PT');
        else if (m.sp === 'dice20') tags.push('dado × 20');
        else if (m.sp === 'evenodd80') tags.push('par 80 / impar 0');
        else if (m.sp === 'voragine') tags.push('×2 lo recibido');
        else if (m.sp === 'supernova') tags.push('60 / 120 PT');
        else if (m.sp === 'contraq') tags.push('30 / 60 PT');
        else if (m.sp === 'represalia') tags.push((c.env && c.env.represalia(i) ? 100 : 50) + ' PT');
        else tags.push((m.hits > 1 ? m.pw + '×' + m.hits : m.pw) + ' PT');
      }
      if (m.el === 'T') tags.push('de tipo'); else if (m.el === 'C') tags.push('común');
      if (m.prio) tags.push('prioridad');
      if (m.acc < 6) tags.push(m.acc + '/6');
      if (m.uses !== null) tags.push(m.game ? 'uso único' : ((n) => n + (n === 1 ? ' uso' : ' usos'))(m.uses - (st ? st[1 + i][IDX.U0 + o[0]] : 0)));
      let label = m.name;
      if (m.sp === 'eclipse') { const tm = c.S[1 - i].moves[o[1]]; label += ' → bloquear ' + (tm ? tm.name : 'movimiento ' + (o[1] + 1)); }
      return { label: label, tags: tags, txt: m.txt };
    }

    opts(st, i, ctxTuple, filter) {
      const forced = this.c.forcedOption(st, i, ctxTuple);
      let list = forced ? [forced] : this.c.options(st, i);
      if (filter) list = list.filter(filter);
      return list.map((o) => Object.assign({ o: o }, this.optInfo(i, o, st), forced ? { forced: true } : {}));
    }

    *run() {
      const c = this.c;
      if (!c.ok) {
        c.log = [{ t: c.failNote, c: 'ab' }];
        this.lastCode = c.fail === 'cf_hyades' ? (c.failLoser === 0 ? 'B' : 'A') : 'NULO';
        if (c.fail === 'cf_cf') {
          const a = yield { type: 'mini', who: 0, sp: 'cfcf', options: ['Par', 'Impar'], text: 'Cambiaformas contra Cambiaformas: elige par o impar. Si aciertas, ganas; si no, tu pieza cae.' };
          const v = yield* this.attempt((d) => d.ch([1, 2, 3, 4, 5, 6].map((x) => [1 / 6, x])));
          const ok = (v % 2 === 0) === (a === 0);
          c.L('Sale ' + v + ' (' + (v % 2 === 0 ? 'par' : 'impar') + '): ' + (ok ? 'acierta el atacante.' : 'falla el atacante.'), 'dice');
          this.lastCode = ok ? 'A' : 'B';
        }
        yield { type: 'end' };
        return { code: this.lastCode };
      }
      (c.notes || []).forEach((n) => c.L(n, 'ab'));
      let st = this.st;
      for (;;) {
        this.st = st;
        if (st[0] > 100) {
          if (this.duelo) { c.L('Tras 100 rondas no cae ninguna: caen las dos.', 'ab'); this.lastCode = 'D'; yield { type: 'end' }; return { code: 'D' }; }
          c.L('El combate no termina (bucle de 100 rondas): se declara nulo y cada pieza se queda donde estaba.', 'ab');
          this.lastCode = 'NULO'; yield { type: 'end' }; return { code: 'NULO' };
        }
        c.L('Ronda ' + st[0], 'round');
        let out = yield* this.attempt((d) => c.preRound(st, d));
        if (out[0] === 'T') return yield* this.end(out);
        st = out[1]; this.st = st;
        for (const i of [0, 1]) {
          if (c.S[i].ab === 'type_shift') {
            const a = yield { type: 'alux', who: i, options: [{ label: 'Tirar el dado de tipo' }, { label: 'Mantener el tipo' }], text: '¿Quieres cambiar de tipo esta ronda?' };
            if (a === 0) { st = yield* this.attempt((d) => c.typeRoll(st, i, d)); this.st = st; }
          }
        }
        const sa = st[1][IDX.SPD], sb = st[2][IDX.SPD];
        const F = sa !== sb ? (sa > sb ? 0 : 1) : yield* this.attempt((d) => { const v = d.ch([[0.5, 0], [0.5, 1]]); c.L('Empate de velocidad: se sortea y empieza ' + c.S[v].name + '.', 'dice'); return v; });
        const L = 1 - F;
        if (c.S[F].ab === 'force_announce' && c.S[L].ab !== 'force_announce') {
          const ol = this.opts(st, L);
          const al = yield { type: 'choose', who: L, mode: 'announce', options: ol, text: 'Vayrion te obliga a anunciar tu movimiento antes de que él elija.' };
          c.L(c.S[L].name + ' anuncia ' + ol[al].label + '.', 'st');
          const of = this.opts(st, F);
          const af = yield { type: 'choose', who: F, mode: 'free', options: of, text: 'El rival ha anunciado ' + ol[al].label + '. Elige tu movimiento.' };
          const oo = []; oo[L] = ol[al].o; oo[F] = of[af].o;
          out = yield* this.attempt((d) => c.resolve(st, oo[0], oo[1], d));
          if (out[0] === 'S') this.applyReveals(out.reveal);
        } else {
          const sides = [st[1], st[2]];
          const fp = this.opts(st, F, null, (o) => c.hasPrio(sides, F, o));
          const lp = this.opts(st, L, null, (o) => c.hasPrio(sides, L, o));
          let first = F, o = null;
          if (fp.length) {
            const a = yield { type: 'choose', who: F, mode: 'fprio', options: fp.concat([{ o: null, label: 'No usar prioridad', tags: [] }]), text: 'Eres más rápido. ¿Usas un movimiento con prioridad?' };
            if (fp[a]) o = fp[a].o;
          }
          if (!o && lp.length) {
            const a = yield { type: 'choose', who: L, mode: 'jump', options: lp.concat([{ o: null, label: 'Esperar', tags: [] }]), text: 'El rival no usa prioridad. ¿Te adelantas con un movimiento con prioridad?' };
            if (lp[a]) { o = lp[a].o; first = L; }
          }
          if (!o) {
            const of = this.opts(st, F);
            const a = yield { type: 'choose', who: F, mode: 'free', options: of, text: 'Actúas primero. Elige tu movimiento.' };
            o = of[a].o;
          }
          const st0 = st;
          out = yield* this.attempt((d) => c.step1(st0, first, o, 0, d));
          if (out[0] === 'M') {
            const mid = out[1]; this.applyReveals(mid.reveal); this.st = [mid[0], mid[1], mid[2]]; this.mid = mid;
            const sec = 1 - first;
            const os = this.opts([mid[0], mid[1], mid[2]], sec, mid[3]);
            const a = yield { type: 'choose', who: sec, mode: 'second', options: os, text: 'Te toca responder.' };
            this.mid = null; out = yield* this.attempt((d) => c.step1(mid, sec, os[a].o, 1, d));
            if (out[0] === 'M') { this.applyReveals(out[1].reveal); const m2 = out[1]; out = c.finish(m2); }
          }
        }
        if (out[0] === 'T') return yield* this.end(out);
        st = out[1];
      }
    }

    applyReveals(list) {
      (list || []).forEach((rv) => {
        const p = this.g.piece(rv.piece);
        // Felix (16-dic): si la pieza revelada es el líder, también se sabe
        this.g.learn(this.owner(rv.i), p.id, { card: p.card, fake: false, leader: p.leader, how: 'Revelación' });
        this.c.L(this.g.name(this.owner(rv.i)) + ' descubre la pieza ' + p.num + ' del rival' + (p.leader ? ': ¡es su líder!' : '.'), 'st');
      });
    }

    *end(out) {
      const code = out[1], ctx = out[2];
      this.lastCode = code;
      if (ctx && ctx.reveal) this.applyReveals(ctx.reveal);
      if (out[3]) this.st = [this.st ? this.st[0] : 1, out[3][0], out[3][1]];
      if (code === 'SW') {
        const sw = ctx.swap; const i = sw.i;
        const g = this.g;
        const old = this.pieces.slice();
        if (sw.sp === 'relevo') {
          const giru = this.pieces[i], ally = g.piece(sw.piece);
          const pos = giru.cell;
          g.killPiece(giru, null);
          g.addLog('La pieza ' + giru.num + ' de ' + g.name(giru.owner) + ' se debilita y entra la pieza ' + ally.num + ' en su lugar.', giru.owner);
          ally.cell = pos;
          this.pieces[i] = ally;
          this.spdMods = [0, 0]; this.spdMods[i] = 0; // Felix (16-dic noche): sin penalización (antes -20, luego -10)
        } else {
          const j = 1 - i; const out2 = this.pieces[j], inn = g.piece(sw.piece);
          const a = out2.cell; out2.cell = inn.cell; inn.cell = a;
          g.addLog(g.name(this.owner(i)) + ' cambia a la pieza ' + out2.num + ' del rival por la pieza ' + inn.num + '.', this.owner(i));
          this.pieces[j] = inn;
          this.spdMods = [0, 0];
        }
        this.combatCell = this.pieces[1].cell;
        const stay = sw.sp === 'relevo' ? 1 - i : i;
        const keep = this.st ? { r: this.st[0], hp: this.st[1 + stay][IDX.HP] } : null;
        // el combate sigue: los usos por combate y las habilidades de una sola vez ya gastados no se recuperan (Cambiaformas sí, porque pasa a ser otra criatura)
        if (keep && !this.c.S[stay].transformed) keep.usos = [IDX.U0, IDX.U1, IDX.CU0, IDX.CU1, IDX.GREG, IDX.HITR, IDX.RED, IDX.NHIT].map((k) => [k, this.st[1 + stay][k]]);
        if (keep) { keep.vista = !this.hidden[stay]; } // Ocultismo: si ya se descubrió, no vuelve a taparse
        this.c.L('Entra un nuevo combatiente; el combate sigue.', 'round');
        yield { type: 'end', swap: true };
        this.history.push({ pieces: old, log: this.c.log });
        // nuevo combate
        this.newCombat(keep && keep.vista ? stay : -1);
        this.st = this.c.ok ? this.c.initial() : null;
        if (this.st && keep) { this.st[0] = keep.r + 1; this.st[1 + stay][IDX.HP] = keep.hp; (keep.usos || []).forEach(([k, v]) => { this.st[1 + stay][k] = v; }); }
        this.hp0 = this.st ? [this.st[1][IDX.HP], this.st[2][IDX.HP]] : null;
        return yield* this.run();
      }
      yield { type: 'end' };
      return { code: code, epifania: ctx ? ctx.epifania : null };
    }
  }

  // ------------------------------------------------------------------ ayudas para crear ejércitos
  function randomArmy(rng, n) {
    const ids = D.CHARS.map((c) => c.id);
    for (let q = ids.length - 1; q > 0; q--) { const k = rnd(q + 1, rng); [ids[q], ids[k]] = [ids[k], ids[q]]; }
    return ids.slice(0, n || 16);
  }

  const API = { PREPARADOS, Game, CombatSession, randomArmy, COLORS, rngSemilla, CENTRO_TURNOS, ZONA_TURNO };
  G.JUEGO = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
