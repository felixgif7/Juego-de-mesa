// Modo solo con cartas («Duelo»): sin tablero, sin líder y sin cambios de criatura (reglamento confirmado por Felix, 31-dic).
// La partida es una semilla más una lista de acciones, así que se guarda, se continúa y se juega online repitiéndolas.
// Tiene la misma forma que J.Game en lo que usa el combate (s, name, piece, view, learn…), para reutilizar CombatSession y su pantalla.
(function (G) {
  const D = G.DATOS || (typeof require !== 'undefined' ? require('./datos.js') : null);
  const J = G.JUEGO || (typeof require !== 'undefined' ? require('./juego.js') : null);
  const FUERA = ['khepri', 'nixie', 'alfred', 'sukra', 'naga', 'luis', 'giru'];
  const MAZO = D.CHARS.filter((c) => !FUERA.includes(c.id));
  // orden de elección en serpiente: A, B, B, A, A, B
  const SERPIENTE = [0, 1, 1, 0, 0, 1];
  const SERPIENTE12 = [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0]; // con 12 cartas a la vista cada uno elige las seis suyas

  // habilidades de un solo uso: si ya se han gastado, no vuelven mientras la criatura siga en la mesa (Felix, 1-ene)
  const IDX = G.MOTOR.IDX, UN_USO = { wagyla: IDX.HITR, rahu: IDX.RED, ghular: IDX.GREG };

  class Duelo {
    // cfg: { sel: 'doce' (12 cartas al azar a la vista y se elige la que se quiera; Felix, 1-ene) | nada (una pareja por elemento, lo anterior), n (6 o 3), semilla, gasta (las habilidades de un solo uso no se recuperan; sin él, como antes, para poder seguir duelos ya guardados), nombres: [a, b], first, ia: nivel|null, online: {code, asiento}|null }
    constructor(cfg) {
      this.duelo = true; this.cfg = cfg; this.acts = [];
      this.rng = J.rngSemilla(cfg.semilla);
      const baraja = (l) => { l = l.slice(); for (let q = l.length - 1; q > 0; q--) { const k = Math.floor(this.rng() * (q + 1)); [l[q], l[k]] = [l[k], l[q]]; } return l; };
      const n = cfg.n === 3 ? 3 : 6;
      if (cfg.sel === 'doce') {
        this.mesa = baraja(MAZO).slice(0, 12).sort((a, b) => D.ELEMS.indexOf(a.el) - D.ELEMS.indexOf(b.el)).map((c) => ({ id: c.id, de: null, orden: null }));
        this.turnos = SERPIENTE12.map((x) => (cfg.first + x) % 2);
      }
      this.pares = this.mesa ? [] : baraja(D.ELEMS).slice(0, n).map((el, k) => ({
        el: el, cartas: baraja(MAZO.filter((c) => c.el === el)).slice(0, 2).map((c) => c.id), elige: (cfg.first + SERPIENTE[k]) % 2, sel: null }));
      this.s = { duelo: true, players: cfg.nombres.map((x) => ({ name: x })), pieces: [], ia: cfg.ia ? { jugador: 1, nivel: cfg.ia } : null, online: cfg.online || null,
        turnNo: 0, kills: [], log: [], pending: [], over: null };
      this.cur = cfg.first; this.fase = 'elige'; this.k = 0;
      this.en = [null, null]; // criatura en la mesa de cada jugador
      this.falta = []; this.secreto = false; this.ses = null;
    }
    static load(sv) { const d = new Duelo(sv.cfg); sv.acts.forEach((a) => d.apply(a)); return d; }
    guardado() { return { cfg: this.cfg, acts: this.acts }; }

    // ---------------------------------------------------------------- lo que necesita el combate
    name(o) { return this.s.players[o].name; }
    piece(id) { return this.s.pieces.find((p) => p.id === id); }
    view(yo, id) { const p = this.piece(id); return { card: p.card, fake: false, leader: false }; }
    learn() { /* los equipos están a la vista */ }
    alivePieces() { return []; } // nadie más puede entrar en el combate: Conmutación y Suplantación no se aplican
    revealCandidates() { return []; }
    freeSpawns() { return []; } // no se puede huir
    addLog() { /* no hay registro de tablero */ }
    vivas(o) { return this.s.pieces.filter((p) => p.owner === o && p.alive); }
    vida(p) { return p.hp != null ? p.hp : D.BYID[p.card].hp; }

    // ---------------------------------------------------------------- acciones
    // quién decide ahora (fuera del combate)
    decide() { return this.s.over ? null : this.fase === 'elige' ? (this.mesa ? this.turnos[this.k] : this.pares[this.k].elige) : this.fase === 'entra' ? this.falta[0] : null; }
    vale(a) {
      if (this.s.over) return false;
      if (a.t === 'abandona') return a.j === 0 || a.j === 1;
      if (a.t === 'carta') return this.fase === 'elige' && !!this.mesa && !!this.mesa[a.k] && this.mesa[a.k].de === null;
      if (a.t === 'par') return this.fase === 'elige' && !this.mesa && (a.k === 0 || a.k === 1);
      if (a.t === 'entra') { const p = this.piece(a.pid); return this.fase === 'entra' && !!p && p.alive && p.owner === this.falta[0]; }
      const q = this.ses && this.ses.prompt();
      if (a.t === 'resp') return !!q && q.type !== 'end';
      if (a.t === 'fin') return !!q && q.type === 'end';
      return false;
    }
    apply(a) {
      if (!this.vale(a)) throw new Error('Duelo: acción no válida ' + JSON.stringify(a));
      this.acts.push(a);
      if (a.t === 'par') this.elegir(a.k);
      else if (a.t === 'carta') this.coger(a.k);
      else if (a.t === 'entra') { this.falta.shift(); this.en[this.piece(a.pid).owner] = a.pid; this.entrar(); }
      else if (a.t === 'resp') this.ses.answer(a.v);
      else if (a.t === 'fin') { this.ses.answer(0); this.applyCombat(this.ses); }
      else if (a.t === 'abandona') { this.ses = null; this.fin(1 - a.j, this.name(a.j) + ' abandona.'); }
    }
    equipo(o) { return this.mesa ? this.mesa.filter((c) => c.de === o).sort((a, b) => a.orden - b.orden).map((c) => c.id) : this.pares.filter((x) => x.sel !== null).map((x) => x.cartas[o === x.elige ? x.sel : 1 - x.sel]); }
    coger(k) {
      const c = this.mesa[k]; c.de = this.turnos[this.k]; c.orden = this.k;
      if (++this.k < this.turnos.length) return;
      [0, 1].forEach((o) => this.equipo(o).forEach((id, q) => this.s.pieces.push({ id: 1 + o * 10 + q, owner: o, num: q + 1, el: D.BYID[id].el, card: id, hp: null, alive: true, leader: false, ocult: null, uses: {}, cell: -1, kos: 0 })));
      this.pedir([this.cfg.first, 1 - this.cfg.first]);
    }
    elegir(k) {
      const p = this.pares[this.k]; p.sel = k;
      if (++this.k < this.pares.length) return;
      this.pares.forEach((x, q) => [0, 1].forEach((o) => this.s.pieces.push({ id: 1 + o * 10 + q, owner: o, num: q + 1, el: x.el, card: x.cartas[o === x.elige ? x.sel : 1 - x.sel], hp: null, alive: true, leader: false, ocult: null, uses: {}, cell: -1, kos: 0 })));
      this.pedir([this.cfg.first, 1 - this.cfg.first]);
    }
    // piden criatura los jugadores de la lista; si son los dos, eligen en secreto
    pedir(quienes) {
      this.fase = 'entra'; this.secreto = quienes.length === 2; this.falta = [];
      quienes.forEach((o) => { this.en[o] = null; const l = this.vivas(o); if (l.length === 1) this.en[o] = l[0].id; else this.falta.push(o); }); // si solo queda una, entra sola
      this.entrar();
    }
    entrar() {
      if (this.falta.length) return;
      this.fase = 'combate'; this.s.turnNo++;
      const pz = [0, 1].map((o) => this.piece(this.en[o]));
      this.ses = new J.CombatSession(this, pz[0], pz[1], { rng: this.rng, duelo: true, hp: pz.map((p) => p.hp), gastado: pz.map((p) => (this.cfg.gasta && p.gast ? UN_USO[p.card] : null)) });
    }
    applyCombat(sess) {
      const code = sess.result.code, A = sess.pieces;
      const cae = [code === 'B' || code === 'D', code === 'A' || code === 'D'];
      [0, 1].forEach((i) => {
        if (cae[i]) { this.s.kills.push({ turn: this.s.turnNo, killer: A[1 - i].id, victimOwner: A[i].owner }); A[i].alive = false; A[i].hp = 0; if (!cae[1 - i]) A[1 - i].kos++; }
        else if (sess.st) { // la ganadora conserva la vida y no recupera su habilidad de un solo uso
          A[i].hp = Math.max(0, sess.st[1 + i][0]);
          if (this.cfg.gasta && UN_USO[A[i].card] && sess.st[1 + i][UN_USO[A[i].card]]) A[i].gast = 1;
        }
      });
      this.ses = null;
      const v = [this.vivas(0).length, this.vivas(1).length];
      if (!v[0] || !v[1]) this.fin(v[0] ? 0 : v[1] ? 1 : 'draw', v[0] || v[1] ? this.name(v[0] ? 1 : 0) + ' se queda sin criaturas.' : 'Caen a la vez las dos últimas criaturas.');
      else this.pedir([this.cfg.first, 1 - this.cfg.first].filter((o) => cae[o]));
      return { type: this.s.over ? 'over' : 'duelo' };
    }
    fin(winner, reason) { this.fase = 'fin'; this.falta = []; this.s.over = { winner: winner, reason: reason }; }

    // ---------------------------------------------------------------- la máquina
    accionIA(IA) {
      const yo = this.s.ia.jugador, nivel = this.s.ia.nivel, az = (l) => l[Math.floor(Math.random() * l.length)];
      const torpe = nivel === 'facil' && Math.random() < 0.6;
      const prob = (a, b) => { const p = IA.prob(a, b); return p == null ? 0.5 : p; };
      if (this.fase === 'elige' && this.mesa) {
        const libres = this.mesa.map((c, k) => [c, k]).filter((x) => x[0].de === null); if (torpe) return { t: 'carta', k: az(libres)[1] };
        // cada carta vale lo bien que le va contra las del rival y contra las que aún le pueden tocar
        const dif = nivel === 'dificil';
        const v = (x) => { let t = 0, w = 0; this.mesa.forEach((c) => { if (c.id === x || c.de === yo) return; t += prob(x, c.id); w++; }); return w ? t / w : 0.5; };
        return { t: 'carta', k: libres.map((l) => [v(l[0].id) + (dif ? 0 : Math.random() * 0.1), l[1]]).sort((a, b) => b[0] - a[0])[0][1] };
      }
      if (this.fase === 'elige') {
        const par = this.pares[this.k]; if (torpe) return { t: 'par', k: az([0, 1]) };
        // cada carta vale lo bien que le va contra el mazo del modo y contra lo que ya tiene el rival
        const deEl = (o) => this.pares.slice(0, this.k).map((x) => x.cartas[o === x.elige ? x.sel : 1 - x.sel]);
        const mio = deEl(yo), suyo = deEl(1 - yo);
        const v = (x, y) => MAZO.reduce((t, c) => t + prob(x, c.id) - prob(y, c.id), 0) / MAZO.length + (nivel === 'dificil' ? (suyo.reduce((t, r) => t + prob(x, r) - prob(y, r), 0) + mio.reduce((t, m) => t + prob(m, y) - prob(m, x), 0)) / this.pares.length / 2 : 0);
        return { t: 'par', k: v(par.cartas[0], par.cartas[1]) + (nivel === 'dificil' ? 0 : (Math.random() - 0.5) * 0.1) >= 0 ? 0 : 1 };
      }
      const mias = this.vivas(yo), rival = this.secreto ? null : this.piece(this.en[1 - yo]);
      if (torpe) return { t: 'entra', pid: az(mias).id };
      const suyas = this.vivas(1 - yo);
      const fr = (p) => (p.hp == null ? 1 : p.hp / (D.BYID[p.card].hp || 100));
      const pr = (a, fa, b, fb) => { const q = Math.min(0.97, Math.max(0.03, prob(a.card, b.card))); return 1 / (1 + Math.exp(-(Math.log(q / (1 - q)) + 3 * (fa - fb)))); };
      const mejor = (l, n) => l.map((p) => [n(p), p]).sort((x, y) => y[0] - x[0])[0][1];
      // contra la rival que ya está en la mesa o, si se elige en secreto, contra todas las que le quedan
      return { t: 'entra', pid: mejor(mias, (p) => (rival ? pr(p, fr(p), rival, fr(rival)) : suyas.reduce((t, r) => t + pr(p, fr(p), r, fr(r)), 0) / suyas.length) + (nivel === 'dificil' ? 0 : Math.random() * 0.08)).id };
    }
  }

  const API = { UN_USO, Duelo, MAZO, FUERA };
  G.DUELO = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
