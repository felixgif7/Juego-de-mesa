// Máquina que aprende («maestra»): todo lo que sabe sale de jugar contra sí misma (entrenar.py). No hace trampas: usa game.view.
// Una red valora la posición (probabilidad de ganar) y con ella elige movimientos, equipo, líder y colocación.
// El combate usa una tabla aprendida por situaciones.
(function (G) {
  const nodo = typeof require !== 'undefined';
  const D = G.DATOS || (nodo ? require('./datos.js') : null);
  const T = G.TABLERO || (nodo ? require('./tablero.js') : null);
  const MOTOR = G.MOTOR || (nodo ? require('./motor.js') : null);
  const IA = G.IA || (nodo ? require('./ia.js') : null);
  const NC = D.CHARS.length, CID = {}; D.CHARS.forEach((c, k) => { CID[c.id] = k; });
  const H = 32, ND = 33, NG = 28, NCEL = T.cells.length;

  // ------------------------------------------------------------ geometría
  let DIST, CEL, PASO, MINI = null;
  const GEO = {}, MODELO = {}; // uno por tablero: el completo y el del modo rápido
  const BAL = T.BALIZAS, ESB = new Uint8Array(NCEL), ESP = new Uint8Array(NCEL); BAL.forEach((c) => { ESB[c] = 1; }); T.PORTALES.forEach((p) => p.forEach((c) => { ESP[c] = 1; }));
  function geometria() {
    const DIST = [];
    for (let a = 0; a < NCEL; a++) { const d = new Uint8Array(NCEL).fill(30); d[a] = 0; const q = [a]; while (q.length) { const c = q.shift(); T.MOVES[c].forEach((n) => { if (d[n] > d[c] + 1) { d[n] = d[c] + 1; q.push(n); } }); } DIST.push(d); }
    // rasgos fijos de cada casilla vistos por cada jugador
    const CEL = [0, 1].map((y) => T.cells.map((c) => {
      const f = new Float32Array(15); f[c.r] = 1; const a = (c.am - (y === 0 ? 180 : 0)) * Math.PI / 180;
      f[6] = c.r ? Math.cos(a) * c.r / 5 : 0; f[7] = c.r ? Math.abs(Math.sin(a)) * c.r / 5 : 0; f[8] = c.spawn === y ? 1 : 0; f[9] = c.spawn === 1 - y ? 1 : 0; f[10] = ESB[c.idx]; f[11] = ESP[c.idx]; f[12] = c.idx === T.CENTER ? 1 : 0;
      f[13] = DIST[c.idx][T.CENTER] / 8; f[14] = Math.min(...BAL.map((b) => DIST[c.idx][b])) / 8; return f; }));
    const PASO = T.cells.map((c) => { const s = T.ADJ[c.idx].slice(), q = T.portalDe(c.idx); if (q !== null) s.push(q); return s; });
    return { DIST, CEL, PASO };
  }
  // prepara la geometría y la red del tablero que se está usando
  function tablero() {
    const m = T.mini ? 1 : 0; if (m === MINI) return; MINI = m;
    if (!GEO[m]) GEO[m] = geometria(); DIST = GEO[m].DIST; CEL = GEO[m].CEL; PASO = GEO[m].PASO;
    if (MODELO[m]) ({ W, EQ, PW, POL } = MODELO[m]);
  }

  // ------------------------------------------------------------ pesos y tabla
  let W = null, PW = null, POL = null, EQ = null;
  function hash(s) { let a = 0x811c9dc5, b = 0x1b873593; for (let k = 0; k < s.length; k++) { const c = s.charCodeAt(k); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 13; } return (a >>> 0) * 1048576 + ((b >>> 0) & 1048575); }
  function cargarPesos(w) { const o = {}; Object.keys(w).forEach((k) => { o[k] = Float32Array.from(w[k]); }); W = o; return o; }
  function usarPesos(w) { W = w; }
  function cargarCombate(j) { PW = new Float32Array(NC * NC).fill(0.5); Object.keys(j.PW).forEach((k) => { const [a, b] = k.split('>'); PW[CID[a] * NC + CID[b]] = j.PW[k]; if (a !== b) PW[CID[b] * NC + CID[a]] = 1 - j.PW[k]; }); POL = new Map(); j.POL.forEach((x) => POL.set(typeof x[0] === 'number' ? x[0] : hash(x[0]), [x[1], x[2]])); }
  function cargarEquipos(e) { EQ = e; }

  // ------------------------------------------------------------ posición compacta vista por `yo`
  // 0-15 mías, 16-31 rivales
  class Pos {
    constructor() { this.card = new Int8Array(32); this.lead = new Int8Array(32); this.cell = new Int16Array(32); this.kc = new Int8Array(32); this.kl = new Int8Array(32); this.bal = 1; this.cell.fill(-1); }
    copia() { const p = new Pos(); p.card.set(this.card); p.lead.set(this.lead); p.cell.set(this.cell); p.kc.set(this.kc); p.kl.set(this.kl); Object.assign(p, { yo: this.yo, turno: this.turno, movs: this.movs, cPid: this.cPid, cN: this.cN, res: this.res.slice(), sinC: this.sinC, bal: this.bal, media: this.media, ids: this.ids }); return p; }
  }
  function leer(game, yo) {
    tablero();
    const p = new Pos(); p.yo = yo; p.bal = game.balizas().length ? 1 : 0; p.ids = {}; let m = 0, r = 16; const vistas = new Uint8Array(NC);
    game.s.pieces.forEach((x) => {
      const k = x.owner === yo ? m++ : r++; p.ids[x.id] = k; p.cell[k] = x.alive && x.cell != null ? x.cell : -1;
      if (x.owner === yo) { p.card[k] = CID[x.card]; p.lead[k] = x.leader ? 1 : 0; const w = game.know(1 - yo, x.id) || {}; p.kc[k] = w.card && !w.fake ? 1 : 0; p.kl[k] = w.leader == null ? -1 : w.leader ? 1 : 0; }
      else { const v = game.view(yo, x.id); p.card[k] = v.card && !v.fake ? CID[v.card] : -1; if (p.card[k] >= 0) vistas[p.card[k]] = 1; p.lead[k] = v.leader == null ? -1 : v.leader ? 1 : 0; }
    });
    const tu = game.s.turno; p.turno = game.s.turnNo; p.movs = 0; p.mov1 = tu && tu.movs ? tu.movs.length : 0;
    const c = game.s.centro, pc = game.pieceAt(T.CENTER); p.cPid = pc ? p.ids[pc.id] : -1; p.cN = c && pc && c.pid === pc.id ? c.cuenta : 0;
    p.res = [game.s.players[yo].resUsed ? 0 : 1, game.s.players[1 - yo].resUsed ? 0 : 1];
    const kl = game.s.kills; p.sinC = game.s.turnNo - (kl.length ? kl[kl.length - 1].turn : 0);
    // en el modo rápido no hay resurrección y las 8 criaturas del rival se conocen
    if (game.rapido) { p.res = [0, 0]; const suyas = new Uint8Array(NC); game.s.pieces.forEach((x) => { if (x.owner !== yo) suyas[CID[x.card]] = 1; }); for (let b = 0; b < NC; b++) if (!suyas[b]) vistas[b] = 1; }
    // media de cada carta contra las que aún no he visto
    const media = new Float32Array(NC); let n = 0; for (let b = 0; b < NC; b++) if (!vistas[b]) n++;
    for (let a = 0; a < NC; a++) { let s = 0; for (let b = 0; b < NC; b++) if (!vistas[b]) s += PW[a * NC + b]; media[a] = n ? s / n : 0.5; } p.media = media;
    return p;
  }
  const gana = (p, i, j) => (p.card[j] >= 0 ? PW[p.card[i] * NC + p.card[j]] : p.media[p.card[i]]);
  function pLider(p) { let n = 0; for (let j = 16; j < 32; j++) { if (p.cell[j] < 0) continue; if (p.lead[j] === 1) return -1; if (p.lead[j] < 0) n++; } return n ? 1 / n : 0; }

  // ------------------------------------------------------------ rasgos
  // F: 32 x ND; Gl: NG
  function rasgos(p, F, Gl) {
    F.fill(0); Gl.fill(0); const y = p.yo, pl = pLider(p); let lm = -1, lr = -1, nm = 0, nr = 0;
    for (let i = 0; i < 32; i++) if (p.cell[i] >= 0) { if (i < 16) { nm++; if (p.lead[i] === 1) lm = i; } else { nr++; if (p.lead[i] === 1) lr = i; } }
    for (let i = 0; i < 32; i++) { const c = p.cell[i]; if (c < 0) continue; const o = i * ND, f = CEL[y][c]; for (let k = 0; k < 15; k++) F[o + k] = f[k]; if (!p.bal) F[o + 10] = F[o + 14] = 0; F[o + 18] = 3; }
    for (let i = 0; i < 16; i++) { const ci = p.cell[i]; if (ci < 0) continue; const o = i * ND, di = DIST[ci];
      for (let j = 16; j < 32; j++) { const cj = p.cell[j]; if (cj < 0) continue; const q = j * ND, d = di[cj], w = gana(p, i, j), l = 1 - w, L = p.lead[j] === 1 ? 1 : p.lead[j] < 0 && pl > 0 ? pl : 0;
        if (d <= 3) { F[o + 14 + d] = 1; F[q + 14 + d] = 1; }
        if (d < F[o + 18] * 10) F[o + 18] = d / 10; if (d < F[q + 18] * 10) F[q + 18] = d / 10;
        if (d === 1) { if (l > F[o + 19]) F[o + 19] = l; if (w > F[o + 21]) F[o + 21] = w; if (w > F[q + 19]) F[q + 19] = w; if (l > F[q + 21]) F[q + 21] = l; if (w * L > F[o + 32]) F[o + 32] = w * L; if (p.lead[i] === 1) F[q + 32] = l; }
        if (d <= 2) { if (l > F[o + 20]) F[o + 20] = l; if (w > F[o + 22]) F[o + 22] = w; if (w > F[q + 20]) F[q + 20] = w; if (l > F[q + 22]) F[q + 22] = l; }
        const s = (w - 0.5) / d; F[o + 23] += s; F[q + 23] -= s; F[o + 30] += w / nr; F[q + 30] += l / nm; } }
    for (let i = 0; i < 32; i++) { const c = p.cell[i]; if (c < 0) continue; const o = i * ND;
      if (lm >= 0) { const d = DIST[c][p.cell[lm]]; F[o + 24] = d / 10; F[o + 25] = d === 1 ? 1 : 0; }
      let n = 0; const a = i < 16 ? 0 : 16; for (let j = a; j < a + 16; j++) if (j !== i && p.cell[j] >= 0 && DIST[c][p.cell[j]] === 1) n++; F[o + 26] = n / 3;
      const kl = i < 16 ? p.kl[i] : p.lead[i]; F[o + 27] = i < 16 ? p.kc[i] : p.card[i] >= 0 ? 1 : 0; F[o + 28] = kl === 1 ? 1 : 0; F[o + 29] = kl === 0 ? 1 : 0; F[o + 31] = i < 16 ? (lr >= 0 ? DIST[c][p.cell[lr]] / 10 : 1) : p.lead[i] === 1 ? 1 : p.lead[i] < 0 && pl > 0 ? pl : 0; }
    let bm = 0, br = 0; for (let i = 0; i < 32; i++) if (p.bal && p.cell[i] >= 0 && ESB[p.cell[i]]) { if (i < 16) bm++; else br++; }
    Gl[0] = Math.min(p.turno, 30) / 30; Gl[1] = p.turno >= 30 ? 1 : 0; Gl[2] = Math.min(p.turno, 300) / 300; Gl[3] = p.movs; Gl[4 + bm] = 1; Gl[9 + br] = 1;
    if (p.cPid >= 0 && p.cPid < 16) { Gl[14] = p.cN / 10; Gl[15] = p.lead[p.cPid] === 1 ? (1 + p.cN) / 10 : 0; } else if (p.cPid >= 16) { Gl[16] = p.cN / 10; Gl[17] = (p.lead[p.cPid] === 1 ? 1 : p.lead[p.cPid] < 0 && pl > 0 ? pl : 0) * (1 + p.cN) / 5; }
    Gl[18] = nm / 16; Gl[19] = nr / 16; Gl[20] = (nm - nr) / 8; Gl[21] = p.res[0] && nm < 16 ? 1 : 0; Gl[22] = p.res[1] && nr < 16 ? 1 : 0; Gl[23] = lr >= 0 ? 1 : 0; Gl[24] = lm >= 0 && p.kl[lm] === 1 ? 1 : 0; Gl[25] = pl > 0 ? pl : 0; Gl[26] = Math.min(p.sinC, 40) / 40; Gl[27] = p.bal;
  }
  const F0 = new Float32Array(32 * ND), G0 = new Float32Array(NG);
  const clase = (p, i) => (i >= 16 ? 2 : p.lead[i] === 1 ? 1 : 0);
  // memoria de lo ya calculado por pieza: si sus rasgos no cambian respecto a la posición de partida, se reutiliza
  const MF = new Float32Array(32 * ND), MH = new Float64Array(32 * H), MN = new Int32Array(32), MK = new Int32Array(32), sum = new Float32Array(3 * H), h2 = new Float32Array(48), X = new Float32Array(3 * H + NG); let MW = null;
  function red(p) {
    if (MW !== W) { MK.fill(-1); MW = W; }
    sum.fill(0); const w1 = W.w1, w2 = W.w2;
    for (let i = 0; i < 32; i++) { if (p.cell[i] < 0) continue; const o = i * ND, k = clase(p, i), ca = p.card[i] < 0 ? NC : p.card[i], key = (k * 64 + ca) * 8 + T.cells[p.cell[i]].r;
      const hb = i * H;
      // solo se recalcula lo que ha cambiado desde la última posición valorada
      if (MK[i] !== key || ++MN[i] > 4000) { MK[i] = key; MN[i] = 0; const e = (k * (NC + 1) + ca) * H, z = ((k * (NC + 1) + ca) * 6 + T.cells[p.cell[i]].r) * H, b = k * H;
        for (let q = 0; q < H; q++) MH[hb + q] = W.emb[e + q] + W.zona[z + q] + W.b1[b + q];
        for (let f = 0; f < ND; f++) MF[o + f] = 0; }
      for (let f = 0; f < ND; f++) { const v = F0[o + f] - MF[o + f]; if (v === 0) continue; MF[o + f] = F0[o + f]; const w = (k * ND + f) * H; for (let q = 0; q < H; q++) MH[hb + q] += v * w1[w + q]; }
      const s = k * H; for (let q = 0; q < H; q++) { const v = MH[hb + q]; if (v > 0) sum[s + q] += v; } }
    for (let q = 0; q < 3 * H; q++) X[q] = sum[q] * (q < H || q >= 2 * H ? 0.125 : 1); for (let q = 0; q < NG; q++) X[3 * H + q] = G0[q];
    const n = 3 * H + NG; let z = W.b3[0];
    for (let j = 0; j < 48; j++) { let s = W.b2[j]; const w = j * n; for (let q = 0; q < n; q++) s += w2[w + q] * X[q]; if (s > 0) z += s * W.w3[j]; }
    for (let q = 0; q < NG; q++) z += W.wg[q] * G0[q];
    return z;
  }
  const sig = (z) => 1 / (1 + Math.exp(-z));
  function V(p) { rasgos(p, F0, G0); return sig(red(p)); }

  // ------------------------------------------------------------ cambios hipotéticos
  function mover(p, i, cell) { const q = p.copia(); if (q.cPid === i) { q.cPid = -1; q.cN = 0; } q.cell[i] = cell; if (cell === T.CENTER) { q.cPid = i; q.cN = 0; } return q; }
  function caer(p, i) { const q = p.copia(); if (q.cPid === i) { q.cPid = -1; q.cN = 0; } q.cell[i] = -1; return q; }
  // valor de que mi pieza i (que se queda en `cell`) venza a la rival j, y de que pierda (la rival queda en cellR)
  function trasGanar(p, i, j, cell) { if (p.lead[j] === 1) return 1; let pl = 0; if (p.lead[j] < 0) { pl = pLider(p); if (pl < 0) pl = 0; if (pl >= 1) return 1; } let q = caer(p, j); q = mover(q, i, cell); q.kc[i] = 1; q.kl[i] = p.lead[i]; q.sinC = 0; q.movs = 0; return pl + (1 - pl) * V(q); }
  function trasPerder(p, i, j, cellR) { if (p.lead[i] === 1) return 0; let q = caer(p, i); if (cellR !== q.cell[j]) q = mover(q, j, cellR); if (q.lead[j] < 0) q.lead[j] = 0; q.sinC = 0; q.movs = 0; return V(q); }

  // ------------------------------------------------------------ movimientos
  const OPC = { ruido: 0, eps: 0, busca: 0, peso: 0.5, calma: 12, rng: null };
  const azar = () => (OPC.rng || Math.random)();
  function candidatos(game, yo) {
    const p = leer(game, yo), quedan = game.movsPorTurno() - p.mov1 - 1, out = [];
    game.alivePieces(yo).forEach((x) => { const i = p.ids[x.id]; game.legalMoves(x.id).forEach((m) => {
      let v; if (m.enemy) { const j = p.ids[m.enemy], g = gana(p, i, j); v = g * trasGanar(p, i, j, m.cell) + (1 - g) * trasPerder(p, i, j, m.cell); }
      else { const q = mover(p, i, m.cell); q.movs = quedan > 0 ? 1 : 0; v = V(q); }
      out.push({ pid: x.id, cell: m.cell, enemy: m.enemy, v: v }); }); });
    if (p.mov1 > 0) { const q = p.copia(); q.movs = 0; out.push({ fin: true, v: V(q) }); }
    return out;
  }
  // mirar un paso más: qué es lo mejor que puede hacer el rival después (con lo que sé de sus piezas)
  function peorRespuesta(p) {
    const ocup = new Int8Array(NCEL).fill(-1); for (let i = 0; i < 32; i++) if (p.cell[i] >= 0) ocup[p.cell[i]] = i; let m = 1;
    for (let j = 16; j < 32; j++) { const c = p.cell[j]; if (c < 0) continue; for (const d of PASO[c]) { const i = ocup[d]; if (i >= 16) continue; let v;
      if (i >= 0) { const g = gana(p, i, j); v = g * trasGanar(p, i, j, d) + (1 - g) * trasPerder(p, i, j, d); } else v = V(mover(p, j, d));
      if (v < m) m = v; } }
    return m;
  }
  function elegirMovimiento(game, yo) {
    // en el modo rápido, si pasa mucho sin combates, mueve como la difícil, que va a por el centro: así la partida no se atasca
    if (game.rapido && OPC.calma) { const kl = game.s.kills; if (game.s.turnNo - (kl.length ? kl[kl.length - 1].turn : 0) >= OPC.calma) return IA.elegirMovimiento(game, yo, 'dificil'); }
    const l = candidatos(game, yo); if (!l.length) return null;
    if (OPC.busca) { const p = leer(game, yo); l.sort((a, b) => b.v - a.v); const quedan = game.movsPorTurno() - p.mov1 - 1; l.length = Math.min(l.length, OPC.busca);
      if (l.length > 1) l.forEach((m) => { const L = OPC.peso;
        if (m.fin) m.v = (1 - L) * m.v + L * peorRespuesta(p);
        else { const i = p.ids[m.pid]; if (!m.enemy) { m.v = (1 - L) * m.v + L * peorRespuesta(mover(p, i, m.cell)); }
          else { const j = p.ids[m.enemy], g = gana(p, i, j), pl = p.lead[j] === 1 ? 1 : p.lead[j] < 0 ? Math.max(0, pLider(p)) : 0; let a = 1, b = 0; if (pl < 1) { a = pl + (1 - pl) * peorRespuesta(mover(caer(p, j), i, m.cell)); } if (p.lead[i] !== 1) b = peorRespuesta(caer(p, i)); m.v = (1 - L) * m.v + L * (g * a + (1 - g) * b); } } }); }
    if (OPC.eps && azar() < OPC.eps) return l[Math.floor(azar() * l.length)];
    let b = null, bv = -1e9; l.forEach((m) => { let v = Math.log((m.v + 1e-6) / (1 - m.v + 1e-6)); if (OPC.ruido) v -= OPC.ruido * Math.log(-Math.log(azar() + 1e-12) + 1e-12); if (v > bv) { bv = v; b = m; } });
    return b;
  }
  function resolverPendiente(game, yo) {
    const pd = game.s.pending[0], p = leer(game, yo);
    const mejorCelda = (i, cs) => { let b = cs[0], bv = -1; cs.forEach((c) => { const v = V(mover(p, i, c)); if (v > bv) { bv = v; b = c; } }); return [b, bv]; };
    if (pd.type === 'flee') return mejorCelda(p.ids[pd.piece], game.freeSpawns(game.piece(pd.piece).owner))[0];
    let b = null, bv = V(p); const cs = game.freeSpawns(yo); p.res[0] = 0;
    // la casilla se elige con la primera carta y la carta con esa casilla
    const ca = game.fallen(yo).filter((x) => !x.leader); if (!ca.length || !cs.length) return null;
    const c0 = mejorCelda(p.ids[ca[0].id], cs)[0]; ca.forEach((x) => { const v = V(mover(p, p.ids[x.id], c0)); if (v > bv) { bv = v; b = x.id; } });
    return b ? { piece: b, cell: mejorCelda(p.ids[b], cs)[0] } : null;
  }

  // ------------------------------------------------------------ combate
  const IDX = MOTOR.IDX, ESPK = { board: 1, sacrifice: 1, flee: 1 }, CREC = { growth: 1, double3: 1 };
  const especial = (m) => !!(m && (ESPK[m.kind] || m.sp === 'ppt' || m.sp === 'dilema'));
  const sk = (d) => { let s = ''; for (let k = 0; k < 25; k++) if (d[k]) s += String.fromCharCode(97 + k) + d[k]; return s; };
  function clave(c, st, i, modo, ctx, extra) {
    let s = c.S[i].id + '>' + c.S[1 - i].id + ':' + modo + sk(st[1 + i]) + '|' + sk(st[2 - i]);
    if (CREC[c.S[0].ab] || CREC[c.S[1].ab]) s += 'r' + Math.min(st[0], 8);
    if (ctx) { const j = 1 - i; s += 'c' + [ctx[2 + j] ? ctx[2 + j].join('') : '', ctx[4 + i] ? 1 : 0, ctx[6 + i], ctx[6 + j], ctx[10 + i]].join(','); }
    if (extra != null) s += 'e' + extra; return s;
  }
  const okey = (o) => (o ? o.join('.') : '-');
  function normales(c, st, i, ctx) { const f = c.forcedOption(st, i, ctx); if (f) return [f]; const l = c.options(st, i).filter((o) => typeof o[0] !== 'number' || !especial(c.S[i].moves[o[0]])); return l.length ? l : [['pass']]; }
  const lg = (x) => { x = Math.min(0.97, Math.max(0.03, x)); return Math.log(x / (1 - x)); };
  const pCon = (a, b, fa, fb) => sig(lg(PW[a * NC + b]) + 3 * (fa - fb));
  // [índice en la lista del modo, valor] o null si no conoce la situación
  function tabla(c, st, i, modo, l, ctx, extra) { if (l.length === 1) return [0, null]; const e = POL.get(hash(clave(c, st, i, modo, ctx, extra))); return e && e[0] < l.length ? e : null; }
  const est = { si: 0, no: 0 };
  function responderCombate(s) {
    tablero(); const q = s.prompt(); if (!q) return 0; const i = q.who, c = s.c;
    if (q.type === 'alux') { const e = tabla(c, s.st, i, 'x', [1, 2], null, null); return e ? e[0] : 1; }
    if (q.type === 'target') return objetivo(s, q).r;
    if (q.type !== 'choose') return IA.responderCombate(s, 'normal');
    if (q.options.length === 1) return 0;
    const oculto = s.hidden && s.hidden[1 - i];
    if (oculto) return IA.responderCombate(s, 'normal');
    const st = s.st, sd = [st[1], st[2]], ops = q.options, busca = (o) => ops.findIndex((x) => okey(x.o) === okey(o));
    const ctx = q.mode === 'second' && s.mid ? s.mid[3] : null, l = normales(c, st, i, ctx); let e, r = -1, val = null;
    if (q.mode === 'fprio') {
      const j = 1 - i, lp = normales(c, st, j).filter((o) => c.hasPrio(sd, j, o)), fp = l.filter((o) => c.hasPrio(sd, i, o)).concat([null]);
      if (lp.length) { e = tabla(c, st, i, 'p', fp); if (e) { r = busca(fp[e[0]]); val = e[1]; } } else { e = tabla(c, st, i, 'f', l); if (e) { r = busca(l[e[0]]); if (r < 0) r = ops.length - 1; val = e[1]; } }
    } else if (q.mode === 'jump') { const lp = l.filter((o) => c.hasPrio(sd, i, o)).concat([null]); e = tabla(c, st, i, 'j', lp); if (e) { r = busca(lp[e[0]]); val = e[1]; } }
    else {
      let modo = q.mode === 'second' ? 's' : q.mode === 'announce' ? 'a' : 'f', extra = null;
      if (modo === 'f' && /anunciado/.test(q.text || '')) { modo = 'b'; const a = s.opts(st, 1 - i).find((x) => q.text.indexOf('anunciado ' + x.label + '.') >= 0); extra = a ? okey(a.o) : '?'; }
      e = tabla(c, st, i, modo, l, ctx, extra); if (e) { r = busca(l[e[0]]); val = e[1]; }
    }
    if (r >= 0) est.si++; else { est.no++; r = -1; }
    // movimientos especiales: se comparan por el valor de la posición a la que llevan
    const espe = []; ops.forEach((x, k) => { if (x.o && typeof x.o[0] === 'number' && especial(c.S[i].moves[x.o[0]])) espe.push([k, c.S[i].moves[x.o[0]]]); });
    if (espe.length) {
      const yo = s.owner(i), p = posCombate(s, yo), a = p.ids[s.pieces[i].id], b = p.ids[s.pieces[1 - i].id], cc = s.combatCell, fr = (k) => Math.max(0, st[1 + k][IDX.HP]) / (c.S[k].maxhp || 100);
      if (val == null) val = pCon(CID[s.pieces[i].card], CID[s.pieces[1 - i].card], fr(i), fr(1 - i));
      const cg = cc, cp = cc, vg = trasGanar(p, a, b, i === 0 ? cg : p.cell[a]), vp = trasPerder(p, a, b, i === 0 ? p.cell[b] : cp); let mejor = val * vg + (1 - val) * vp, mk = -1;
      const normalHay = ops.some((x) => !x.o || typeof x.o[0] !== 'number' || !especial(c.S[i].moves[x.o[0]])); if (!normalHay) mejor = -1;
      espe.forEach(([k, m]) => { let v = -1;
        if (m.kind === 'flee') { const cs = s.g.freeSpawns(yo); if (cs.length) { let z = mover(p, a, cs[Math.floor(cs.length / 2)]); if (i === 1) z = mover(z, b, cc); z.kc[a] = 1; z.kl[a] = z.lead[a]; if (z.lead[b] < 0) z.lead[b] = 0; v = V(z) - 0.005; } }
        else if (m.sp === 'ppt' || m.sp === 'dilema') v = 0.5 * vg + 0.5 * vp;
        else if (m.sp === 'relevo' || m.sp === 'conmutacion' || m.sp === 'suplantacion') v = objetivo(s, { sp: m.sp, who: i, candidates: m.sp === 'relevo' ? s.allyCandidates(i) : s.enemyCandidates(i) }).v;
        else if (m.sp === 'revelacion') v = val > 0.45 && val < 0.99 ? -1 : mejor + 0.002;
        else if (m.sp === 'epifania') v = vp + 0.01 * T.ADJ[i === 0 ? s.pieces[0].cell : cc].filter((z) => { const e2 = s.g.pieceAt(z); return e2 && e2.owner !== yo && p.card[p.ids[e2.id]] < 0; }).length - 0.005;
        if (v > mejor) { mejor = v; mk = k; } });
      if (mk >= 0) return mk;
    }
    if (r >= 0) return r;
    const n = IA.responderCombate(s, 'normal'), o = ops[n]; if (!o || !o.o || !espe.some((x) => x[0] === n)) return n;
    const k = ops.findIndex((x, z) => !espe.some((y) => y[0] === z)); return k >= 0 ? k : n;
  }
  function posCombate(s, yo) { const p = leer(s.g, yo); p.mov1 = 1; p.movs = 0; return p; }
  // objetivo de Relevo, Conmutación, Suplantación o Revelación: {r: pieza, v: valor}
  function objetivo(s, q) {
    const i = q.who, yo = s.owner(i), cand = q.candidates; if (q.sp === 'revelacion') return { r: cand[Math.floor(azar() * cand.length)], v: 0 };
    const p = posCombate(s, yo), a = p.ids[s.pieces[i].id], b = p.ids[s.pieces[1 - i].id], cc = s.combatCell, st = s.st, fr = (k) => Math.max(0, st[1 + k][IDX.HP]) / (s.c.S[k].maxhp || 100); let br = cand[0], bv = -1;
    const cb = CID[s.pieces[1 - i].card];
    cand.forEach((pid) => { const x = p.ids[pid]; let v;
      if (q.sp === 'relevo') { const z = mover(caer(p, a), x, p.cell[a]), g = pCon(p.card[x], cb, 1, fr(1 - i)); v = g * trasGanar(z, x, b, i === 0 ? cc : z.cell[x]) + (1 - g) * trasPerder(z, x, b, i === 0 ? z.cell[b] : cc); }
      else { let z = p.copia(); const cbx = p.cell[b]; z.cell[b] = p.cell[x]; z.cell[x] = cbx; if (z.lead[b] < 0) z.lead[b] = 0; const g0 = p.card[x] >= 0 ? PW[p.card[a] * NC + p.card[x]] : p.media[p.card[a]], g = sig(lg(g0) + 3 * (fr(i) - 1)); v = g * trasGanar(z, a, x, i === 0 ? z.cell[x] : z.cell[a]) + (1 - g) * trasPerder(z, a, x, i === 0 ? z.cell[x] : z.cell[a]); }
      if (v > bv) { bv = v; br = pid; } });
    return { r: br, v: bv };
  }

  // ------------------------------------------------------------ equipo, líder y colocación
  // equipo: valor aprendido de cada carta (temp > 0 da variedad); líder y orden: los que más valora la red
  function posInicial(yo, army, lider) {
    tablero();
    const p = new Pos(); p.yo = yo; p.turno = 0; p.movs = 0; p.mov1 = 0; p.cPid = -1; p.cN = 0; p.res = T.mini ? [0, 0] : [1, 1]; if (T.mini) p.bal = 0; p.sinC = 0; p.ids = {};
    p.media = new Float32Array(NC); for (let a = 0; a < NC; a++) { let s = 0; for (let b = 0; b < NC; b++) s += PW[a * NC + b]; p.media[a] = s / NC; }
    for (let n = 0; n < army.length; n++) { p.card[n] = CID[army[n]]; p.lead[n] = n === lider ? 1 : 0; p.cell[n] = T.SPAWNS[yo][n]; p.kl[n] = -1; p.card[16 + n] = -1; p.lead[16 + n] = -1; p.cell[16 + n] = T.SPAWNS[1 - yo][n]; }
    return p;
  }
  const gum = () => -Math.log(-Math.log(azar() + 1e-12) + 1e-12);
  function equipo(temp) { tablero(); return D.CHARS.map((c, k) => [c.id, (EQ ? EQ.carta[k] : 0) / (temp || 1e-6) + gum()]).sort((a, b) => b[1] - a[1]).slice(0, 16).map((x) => x[0]); }
  // devuelve {army (en orden de casilla), leaderNum}
  // mini: se prepara antes de crear la partida, así que aquí se pone un momento el tablero que toca
  function preparar(yo, army, temp, pasos, mini) {
    const antes = T.mini; if (mini != null) T.usar(mini);
    try { return preparar0(yo, army, temp, pasos); } finally { T.usar(antes); }
  }
  function preparar0(yo, army, temp, pasos) {
    tablero();
    army = army.slice(); for (let q = army.length - 1; q > 0; q--) { const k = Math.floor(azar() * (q + 1)); [army[q], army[k]] = [army[k], army[q]]; }
    // líder: media en unas cuantas colocaciones, más lo aprendido de resultados
    let b = 0, bv = -1e9; army.forEach((c, n) => { let s = 0; for (const h of T.mini ? [n, 0, 2, 4, 7] : [n, 0, 5, 8, 15]) { const a = army.slice();[a[n], a[h]] = [a[h], a[n]]; s += lg(V(posInicial(yo, a, h))) / 5; } const v = s + (EQ ? EQ.lider[CID[c]] : 0) + (temp || 0) * gum(); if (v > bv) { bv = v; b = n; } });
    let lider = b, v = V(posInicial(yo, army, lider));
    for (let k = 0; k < (pasos == null ? 60 : pasos); k++) { const x = Math.floor(azar() * army.length), y = Math.floor(azar() * army.length); if (x === y) continue; const a = army.slice();[a[x], a[y]] = [a[y], a[x]]; const l = lider === x ? y : lider === y ? x : lider; const w = V(posInicial(yo, a, l)); if (w > v) { v = w; army = a; lider = l; } }
    return { army: army, leaderNum: lider + 1 };
  }

  // ------------------------------------------------------------ carga en la web (solo cuando se elige este nivel)
  // mini: la del modo rápido, que está en su propio archivo (la del juego completo la actualiza sola el entrenamiento)
  const CARGA = {};
  function cargar(url, mini) {
    const m = mini ? 1 : 0;
    if (!CARGA[m]) CARGA[m] = fetch(url, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then((j) => { usarModelo(j, mini); return API; }).catch((e) => { CARGA[m] = null; throw e; });
    return CARGA[m];
  }
  function usarModelo(j, mini) { cargarCombate(j.combate); cargarPesos(j.w); cargarEquipos(j.eq); API.info = j.info; MODELO[mini ? 1 : 0] = { W, EQ, PW, POL }; MINI = null; }
  const lista = (mini) => !!MODELO[mini ? 1 : 0];

  const API = { cargar, usarModelo, lista, posInicial, equipo, preparar, Pos, leer, V, rasgos, ND, NG, H, NC, CID, clase, cargarPesos, usarPesos, cargarCombate, cargarEquipos, candidatos, elegirMovimiento, resolverPendiente, responderCombate, OPC, est, hash, PW: () => PW, W: () => W, EQ: () => EQ, F0, G0 };
  G.IA2 = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
