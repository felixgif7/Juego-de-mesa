// Campaña: resuelve combates 1 contra 1 (minimax exacto, con todas las tiradas) y problemas de tablero en zona cerrada.
// Lo usan el rival de las misiones (js/campana.js) y las pruebas que comprueban que cada problema tiene solución.
(function (G) {
  const D = G.DATOS || require('./datos.js');
  const MO = G.MOTOR || require('./motor.js');
  const T = G.TABLERO || require('./tablero.js');
  const { Combat, IDX } = MO;
  // en una zona cerrada nadie puede huir ni cambiar de casilla
  const ENV = { boardMoveOk: () => false, canFlee: () => false, isLeader: () => true, represalia: () => false, useGameMove() {} };

  class Enum {
    constructor(rep) { this.rep = rep; this.k = 0; this.p = 1; this.sz = []; }
    ch(d) { if (this.k >= this.rep.length) this.rep.push(0); const i = this.rep[this.k]; this.sz[this.k] = d.length; this.k++; this.p *= d[i][0]; return d[i][1]; }
  }
  function todos(fn) {
    let rep = []; const out = [];
    for (;;) {
      const e = new Enum(rep.slice()); const r = fn(e); out.push([e.p, r]);
      rep = e.rep.slice(0, e.k); let k = rep.length - 1;
      while (k >= 0 && rep[k] + 1 >= e.sz[k]) k--;
      if (k < 0) break;
      rep = rep.slice(0, k + 1); rep[k]++;
    }
    return out;
  }
  // valor = probabilidad de que gane el lado 0. estilo[i]: null juega perfecto, 'bruto' usa siempre el ataque más fuerte
  function combate(a, b, estilo) {
    estilo = estilo || [null, null];
    const c = new Combat(a, b, { env: ENV }); if (!c.ok) return null;
    if (c.S.some((s) => ['type_shift', 'force_announce'].includes(s.ab))) return null;
    const memo = new Map(); let n = 0; const val = { A: 1, B: 0, D: 0.5, EA: 0, EB: 1, SW: 0.5 };
    const ops = (st, i, t) => { const f = c.forcedOption(st, i, t); return f ? [f] : c.options(st, i); };
    const pot = (i, o, st) => {
      if (o === null) return -1; if (o[0] === 'pass') return -5; if (o[0] === 'fire') return 999;
      const m = c.S[i].moves[o[0]]; if (m.kind !== 'atk' && m.kind !== 'charge') return 0;
      let p = m.pw * m.hits; if (m.sp === 'dice20') p = 70; if (m.sp === 'evenodd80') p = 40;
      return m.el === 'T' && c.immune(st.slice(1, 3), 1 - i, c.elemOf(i, m)) ? 1 : p * m.acc / 6 + 2;
    };
    const elige = (i, os, f, st) => {
      if (estilo[i] === 'bruto') { let bo = os[0], bv = -9; os.forEach((o) => { const v = pot(i, o, st); if (v > bv) { bv = v; bo = o; } }); return f(bo); }
      let best = i === 0 ? -1 : 2; for (const o of os) { const v = f(o); if (i === 0 ? v > best : v < best) best = v; } return best;
    };
    const E = (fn, g) => { const l = c.log.length; let s = 0; for (const [p, r] of todos(fn)) s += p * g(r); c.log.length = l; return s; };
    const fin = (out) => (out[0] === 'T' ? val[out[1]] : V(out[1]));
    const usaSeg = (mid, sec, o) => E((d) => c.step1(mid, sec, o, 1, d), (out) => (out[0] === 'T' ? val[out[1]] : fin(c.finish(out[1]))));
    const seg = (mid, sec) => elige(sec, ops([mid[0], mid[1], mid[2]], sec, mid[3]), (o) => usaSeg(mid, sec, o), mid);
    const usa = (st, i, o) => E((d) => c.step1(st, i, o, 0, d), (out) => (out[0] === 'T' ? val[out[1]] : seg(out[1], 1 - i)));
    const conPrio = (st, i) => ops(st, i).filter((o) => c.hasPrio([st[1], st[2]], i, o));
    const libre = (st, F) => elige(F, ops(st, F), (o) => usa(st, F, o), st);
    const salta = (st, F) => { const L = 1 - F, lp = conPrio(st, L); return lp.length ? elige(L, lp.concat([null]), (o) => (o ? usa(st, L, o) : libre(st, F)), st) : libre(st, F); };
    const ronda = (st, F) => {
      const fp = conPrio(st, F); if (!fp.length) return salta(st, F);
      if (estilo[F] === 'bruto') { const all = ops(st, F); let bo = all[0], bv = -9; all.forEach((o) => { const v = pot(F, o, st); if (v > bv) { bv = v; bo = o; } }); return c.hasPrio([st[1], st[2]], F, bo) ? usa(st, F, bo) : salta(st, F); }
      return elige(F, fp.concat([null]), (o) => (o ? usa(st, F, o) : salta(st, F)), st);
    };
    function V(st) {
      if (st[0] > 25) return 0.5;
      const k = JSON.stringify(st); if (memo.has(k)) return memo.get(k); if (++n > 60000) throw new Error('combate demasiado grande');
      const r = E((d) => c.preRound(st, d), (o) => { if (o[0] === 'T') return val[o[1]]; const s = o[1]; return s[1][IDX.SPD] !== s[2][IDX.SPD] ? ronda(s, s[1][IDX.SPD] > s[2][IDX.SPD] ? 0 : 1) : 0.5 * ronda(s, 0) + 0.5 * ronda(s, 1); });
      memo.set(k, r); return r;
    }
    return { c, V, usa, usaSeg, salta, libre, valor: () => V(c.initial()) };
  }
  const cacheC = {}, cacheV = {};
  const sol = (a, b, e) => { const k = a + '/' + b + '/' + (e || ''); if (!(k in cacheC)) cacheC[k] = combate(a, b, e ? (e === 'b0' ? ['bruto', null] : [null, 'bruto']) : null); return cacheC[k]; };
  const valor = (a, b) => { const k = a + '/' + b; if (!(k in cacheV)) { const s = sol(a, b); cacheV[k] = s ? s.valor() : null; } return cacheV[k]; };

  // respuesta perfecta a la pregunta de un combate en marcha; si da igual, la que más castiga a quien pega sin pensar
  function responder(s) {
    const q = s.prompt(), i = q.who; if (q.type !== 'choose' || q.mode === 'announce') return null;
    const ids = s.pieces.map((p) => p.card), st = s.mid && q.mode === 'second' ? s.mid : s.st;
    const nota = (X) => q.options.map((op) => {
      const o = op.o; let v;
      if (q.mode === 'second') v = X.usaSeg(st, i, o);
      else if (q.mode === 'free') v = X.usa(st, i, o);
      else if (q.mode === 'fprio') v = o ? X.usa(st, i, o) : X.salta(st, i);
      else v = o ? X.usa(st, i, o) : X.libre(st, 1 - i);
      return i === 0 ? v : 1 - v;
    });
    const A = sol(ids[0], ids[1]); if (!A) return null;
    const v1 = nota(A), v2 = nota(sol(ids[0], ids[1], i === 0 ? 'b1' : 'b0'));
    let m = 0; v1.forEach((v, k) => { if (v > v1[m] + 1e-9 || (v > v1[m] - 1e-9 && v2[k] > v2[m] + 1e-9)) m = k; });
    return m;
  }

  // ---------------------------------------------------------------- tablero
  // pieza: { o: dueño, c: casilla (-1 caída), id, l: líder }. meta: null (cazar al líder) o lista de casillas que hay que ocupar a la vez
  function problema(celdas, meta, portales) {
    const S = new Set(celdas), ADJ = {}; celdas.forEach((c) => { ADJ[c] = T.ADJ[c].filter((x) => S.has(x)); });
    (portales || []).forEach(([a, b]) => { if (!ADJ[a].includes(b)) { ADJ[a].push(b); ADJ[b].push(a); } });
    const clave = (p) => p.map((x) => x.c).join(',');
    const cumple = (p) => !!meta && meta.every((c) => p.some((x) => x.o === 0 && x.c === c));
    // turnos posibles: [piezas, ganador o null, acciones [[índice, casilla, índice del rival o -1]…], algún combate perdido]
    function turnos(p, o) {
      const out = new Map();
      const add = (q, fin, ac, mal) => { if (fin === null && o === 0 && cumple(q)) fin = 0; const k = clave(q) + '|' + fin; if (!out.has(k)) out.set(k, [q, fin, ac, mal]); };
      const paso = (p0, i) => ADJ[p0[i].c].map((d) => {
        const j = p0.findIndex((x) => x.c === d); if (j >= 0 && p0[j].o === o) return null;
        const q = p0.map((x) => Object.assign({}, x));
        if (j < 0) { q[i].c = d; return [q, false, null, [i, d, -1], false]; }
        const v = valor(p0[i].id, p0[j].id);
        if (v > 0.999) { q[j].c = -1; q[i].c = d; return [q, true, q[j].l ? o : null, [i, d, j], false]; }
        q[i].c = -1; return [q, true, q[i].l ? 1 - o : null, [i, d, j], true];
      }).filter(Boolean);
      p.forEach((x, i) => {
        if (x.o !== o || x.c < 0) return;
        for (const a of paso(p, i)) {
          add(a[0], a[2], [a[3]], a[4]); if (a[1]) continue;
          p.forEach((y, j) => { if (j === i || y.o !== o || y.c < 0) return; for (const b of paso(a[0], j)) add(b[0], b[2], [a[3], b[3]], b[4]); });
        }
      });
      if (!out.size) add(p, null, [], false);
      return [...out.values()];
    }
    let memo = new Map(), nodos = 0; const LIM = 400000;
    function gana(p, n) { // ¿gano seguro en n turnos míos?
      if (n < 1) return false;
      const k = clave(p) + '/' + n; if (memo.has(k)) return memo.get(k); if (++nodos > LIM) throw new Error('problema demasiado grande');
      let r = false; const ts = turnos(p, 0);
      if (ts.some((t) => t[1] === 0)) r = true; else if (n > 1) for (const t of ts) { if (t[1] === null && aguanta(t[0], n)) { r = true; break; } }
      memo.set(k, r); return r;
    }
    function aguanta(p, n) { // mueve el rival y a mí me quedan n-1 turnos
      const k = clave(p) + '\\' + n; if (memo.has(k)) return memo.get(k);
      let r = true; for (const s of turnos(p, 1)) { if (s[1] === 1 || (s[1] !== 0 && !gana(s[0], n - 1))) { r = false; break; } }
      memo.set(k, r); return r;
    }
    const buenas = (p, n) => turnos(p, 0).filter((t) => t[1] === 0 || (t[1] === null && n > 1 && aguanta(t[0], n)));
    // la mejor respuesta del rival cuando a ti te quedan n turnos después de la suya
    function respuesta(p, n) {
      let best = null, bv = -1e9;
      turnos(p, 1).forEach((s) => {
        let v;
        if (s[1] === 1) v = 1e6; else if (s[1] === 0) v = -1e6;
        else if (!gana(s[0], n)) v = 1e4 + s[0].filter((x) => x.o === 0 && x.c < 0).length * 10;
        else v = -buenas(s[0], n).length;
        if (s[3]) v -= 500; v -= s[2].length * 0.01;
        if (v > bv) { bv = v; best = s; }
      });
      return best;
    }
    return { turnos, gana, aguanta, buenas, respuesta, cumple, reset() { memo = new Map(); nodos = 0; } };
  }
  const API = { valor, combate: sol, responder, problema };
  G.SOLVER = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
