// Motor de combate 1 contra 1. Traducción directa de auditoria-2/codigo/motor.py (reglas de la versión 8),
// con el orden de ronda acordado: el más rápido elige y actúa, el otro responde viendo el resultado.
// Añade lo que el simulador dejaba fuera porque depende de la partida: movimientos de tablero, Huida a casilla,
// Represalia, Piedra-papel-tijera y Dilema jugados de verdad.
(function (G) {
  const D = G.DATOS || (typeof require !== 'undefined' ? require('./datos.js') : null);
  const { BYID, BEATS, ELEMS } = D;

  const RULES = {
    seki_mode: 'B', nummo_ignores_cap: true, alux_same: 'keep', inti_secondary: true, cf_elem: 'OSC',
    ghular_limit: 1, inti_heal: 'max', mavka_all_prio: false, eclipse_start: 'turno', endure_mode: 'first',
    ghular_amount: 'full', last_breath_dmg: 25, voragine_base: 'pt', wake_p: 1 / 6, wake_acts: true,
    esporas_turns: 2, rebobinar: 'siguiente'
  };

  // índices del vector de estado de cada lado (idénticos a motor.py)
  const HP = 0, SPD = 1, EL = 2, ACC = 3, IMM = 4, ECK = 5, ECF = 6, ECT = 7, NM1 = 8, NOA = 9, U0 = 10, U1 = 11, FS = 12,
    HITR = 13, RED = 14, SH = 15, HN = 16, FURY = 17, CHG = 18, LAST = 19, CU0 = 20, CU1 = 21, NHIT = 22, GREG = 23, REW = 24, NF = 25;

  const SEKI_B_BLOCKED = new Set(['half_common', 'reduce_first50', 'endure', 'cap60', 'evasion', 'thorns', 'drain', 'ruleta',
    'last_breath', 'heal_block', 'lucky', 'force_announce', 'invert', 'mirror', 'status_immune',
    'nullify', 'prio_immune', 'acc_down5', 'minus10', 'first_hit_null', 'no_escape']);

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const half = (x, r5) => (r5 ? Math.floor(x / 10) * 5 : Math.floor(x / 2)); // r5: modo Duelo, a la baja a múltiplo de 5

  class NeedInput extends Error {
    constructor(key, info) { super('need ' + key); this.key = key; this.info = info; }
  }

  // Dados: registra cada tirada para poder repetir un paso idéntico tras pedir una decisión al jugador.
  class Dice {
    constructor(replay, rng) { this.replay = replay || []; this.k = 0; this.rec = []; this.rng = rng || Math.random; }
    ch(dist) {
      let idx;
      if (this.k < this.replay.length) idx = this.replay[this.k];
      else {
        const u = this.rng(); let c = 0; idx = dist.length - 1;
        for (let q = 0; q < dist.length; q++) { c += dist[q][0]; if (u < c) { idx = q; break; } }
      }
      this.k++; this.rec.push(idx);
      return dist[idx][1];
    }
  }

  class Side {
    constructor(id, spdMod) {
      const c = clone(BYID[id]);
      this.id = id; this.realName = c.name; this.alias = null; this.maxhp = c.hp; this.spd0 = c.spd == null ? null : c.spd + (spdMod || 0);
      this.el0 = c.el; this.moves = c.moves; this.ab = c.ab; this.base_ab = c.ab; this.explorer = c.explorer;
      this.move_el = c.el; this.transformed = false; this.copiedFrom = null; this.spdMod = spdMod || 0;
    }
  }

  Object.defineProperty(Side.prototype, 'name', { get() { return this.alias || this.realName; } });

  function buildPair(a, b, spdMods) {
    const A = new Side(a, spdMods ? spdMods[0] : 0), B = new Side(b, spdMods ? spdMods[1] : 0);
    const notes = [];
    for (const [X, Y] of [[A, B], [B, A]]) {
      if (X.ab === 'transform') {
        if (Y.ab === 'transform') return { pair: null, fail: 'cf_cf', note: 'Cambiaformas contra Cambiaformas: ninguno tiene estadísticas propias.' };
        if (Y.ab === 'nullify') return { pair: null, fail: 'cf_hyades', loser: X === A ? 0 : 1, note: 'Hyades anula la transformación: Cambiaformas no puede hacer nada y pierde el combate.' };
        X.maxhp = Y.maxhp; X.spd0 = Y.spd0 + X.spdMod;
        X.moves = clone(Y.moves);
        X.ab = Y.base_ab !== 'copy' ? Y.base_ab : null;
        X.move_el = RULES.cf_elem === 'OSC' ? X.el0 : Y.el0;
        X.transformed = true; X.copiedFrom = Y.name;
        notes.push('Cambiaformas se transforma en ' + Y.name + '.');
      }
    }
    for (const [X, Y] of [[A, B], [B, A]]) {
      if (X.ab === 'nullify' && Y.ab !== 'nullify') {
        if (!(Y.ab === 'ignore' && RULES.seki_mode === 'B')) { if (Y.ab) notes.push('Hyades anula la habilidad de ' + Y.name + '.'); Y.ab = null; }
      }
    }
    for (const [X, Y] of [[A, B], [B, A]]) {
      if (X.ab === 'ignore') {
        if (SEKI_B_BLOCKED.has(Y.ab)) { notes.push('Seki ignora la habilidad de ' + Y.name + '.'); Y.ab = null; }
      }
    }
    const abA = A.ab, abB = B.ab;
    if (abA === 'copy') { A.ab = (abB !== null && abB !== 'copy') ? abB : null; if (A.ab) notes.push(A.name + ' copia la habilidad de ' + B.name + '.'); }
    if (abB === 'copy') { B.ab = (abA !== null && abA !== 'copy') ? abA : null; if (B.ab) notes.push(B.name + ' copia la habilidad de ' + A.name + '.'); }
    for (const [X, Y] of [[A, B], [B, A]]) {
      if (X.base_ab === 'ignore' && RULES.seki_mode === 'B' && SEKI_B_BLOCKED.has(Y.ab) && X.ab === 'ignore') Y.ab = null;
    }
    return { pair: [A, B], notes: notes };
  }

  class Ctx {
    constructor(r) {
      this.r = r; this.dead = [false, false]; this.escaped = null; this.pos = [null, null]; this.used = [null, null];
      this.forced = [false, false]; this.taken = [0, 0]; this.dmg_round = [0, 0]; this.last_recv = [0, 0];
      this.swap = null; this.reveal = []; this.epifania = null;
    }
    tuple() {
      return [this.pos[0], this.pos[1], this.used[0], this.used[1], this.forced[0], this.forced[1], this.taken[0], this.taken[1],
        this.dmg_round[0], this.dmg_round[1], this.last_recv[0], this.last_recv[1]];
    }
    static from(r, t) {
      const c = new Ctx(r);
      if (t) {
        [c.pos[0], c.pos[1], c.used[0], c.used[1], c.forced[0], c.forced[1], c.taken[0], c.taken[1],
          c.dmg_round[0], c.dmg_round[1], c.last_recv[0], c.last_recv[1]] = t;
      }
      return c;
    }
  }

  class Combat {
    // env (opcional): enlace con la partida. Sin env se comporta exactamente como motor.py.
    constructor(a, b, opts) {
      opts = opts || {};
      this.env = opts.env || null; this.red5 = !!opts.red5;
      const bp = buildPair(a, b, opts.spdMods);
      this.ok = !!bp.pair; this.fail = bp.fail || null; this.failLoser = bp.loser; this.notes = bp.notes || [bp.note];
      if (!this.ok) { this.failNote = bp.note; return; }
      this.S = bp.pair;
      this.inputs = {};
      this.log = [];
    }
    L(t, cls) { const sd = this._sides; this.log.push({ t: t, c: cls || '', hp: sd ? [sd[0][HP], sd[1][HP]] : null }); }
    need(key, info) {
      if (Object.prototype.hasOwnProperty.call(this.inputs, key)) return this.inputs[key];
      throw new NeedInput(key, info);
    }

    initial() {
      const sides = [];
      for (const [X] of [[this.S[0]], [this.S[1]]]) {
        const d = new Array(NF).fill(0);
        d[HP] = X.maxhp; d[SPD] = X.spd0; d[EL] = ELEMS.indexOf(X.el0); d[ACC] = 6; d[ECK] = -1; d[LAST] = -1;
        sides.push(d);
      }
      for (const i of [0, 1]) {
        if (this.S[i].ab === 'acc_down5' && this.S[1 - i].ab !== 'acc_immune') sides[1 - i][ACC] = 5;
      }
      return [1, sides[0], sides[1]];
    }

    // ---------------------------------------------------------------- opciones legales
    options(st, i) {
      const me = st[1 + i], op = st[2 - i];
      const X = this.S[i], Y = this.S[1 - i];
      // «No puede atacar», Interferencia y Eclipse también paran el disparo cargado: la carga se guarda para el turno siguiente
      if (me[CHG] && !(me[NOA] & 1) && !(me[NM1] & 1) && !(me[ECK] === 0 && me[ECF] === 0 && me[ECT] > 0)) return [['fire']];
      const opts = [];
      X.moves.forEach((m, k) => {
        if (me[ECK] === k && me[ECF] === 0 && me[ECT] > 0) return;
        if (k === 0 && (me[NM1] & 1)) return;
        if ((me[NOA] & 1) && m.kind === 'atk') return;
        if (me[CHG] && m.kind === 'charge') return;
        if (m.uses !== null && !m.game && me[U0 + k] >= m.uses) return;
        if (m.kind === 'heal' && Y.ab === 'heal_block' && me[HP] > op[HP]) return;
        if (m.kind === 'board' || m.kind === 'sacrifice') {
          if (!this.env || !this.env.boardMoveOk(i, m, Y)) return;
          opts.push([k]); return;
        }
        if (m.kind === 'flee') {
          if (Y.ab === 'no_escape') return;
          if (this.env && !this.env.canFlee(i)) return;
        }
        // Felix (16-dic): solo contra su mismo tipo y el tipo al que son inmunes, y nunca contra el líder
        if ((m.sp === 'dilema' || m.sp === 'ppt') && Y.el0 !== X.el0 && Y.el0 !== BEATS[X.el0]) return;
        if ((m.sp === 'dilema' || m.sp === 'ppt') && this.env && this.env.isLeader(1 - i)) return;
        if (m.sp === 'eclipse') { opts.push([k, 0]); opts.push([k, 1]); return; }
        opts.push([k]);
      });
      if (!opts.length) return [['pass']];
      return opts;
    }

    // ---------------------------------------------------------------- inicio de ronda: ruleta de Mahuika
    preRound(st, dice) {
      const r = st[0];
      if (!(this.S[0].ab === 'ruleta' || this.S[1].ab === 'ruleta')) return ['S', st];
      const sides = [st[1].slice(), st[2].slice()];
      this._sides = sides; // para que el registro guarde la vida de cada lado
      const ctx = new Ctx(r);
      const hits = [];
      for (const i of [0, 1]) {
        if (this.S[i].ab === 'ruleta') {
          const hit = dice.ch([[1 / 6, true], [5 / 6, false]]);
          this.L('Ruleta de ' + this.S[i].name + ': ' + (hit ? '¡sale su número! El rival se debilita.' : 'no sale su número.'), hit ? 'ab' : 'dim');
          if (hit) hits.push(i);
        }
      }
      for (const i of hits) {
        ctx.dead[1 - i] = false; sides[1 - i][HP] = 0; this.kill(sides, ctx, 1 - i);
      }
      const res = this.checkEnd(ctx);
      if (res) return ['T', res, ctx, sides];
      return ['S', [r, sides[0], sides[1]]];
    }

    typeRoll(st, i, dice) {
      const sides = [st[1].slice(), st[2].slice()];
      this._sides = sides; // para que el registro guarde la vida de cada lado
      const cur = sides[i][EL];
      let nw;
      if (RULES.alux_same === 'keep') nw = dice.ch([0, 1, 2, 3, 4, 5].map((e) => [1 / 6, e]));
      else nw = dice.ch([0, 1, 2, 3, 4, 5].filter((e) => e !== cur).map((e) => [1 / 5, e]));
      sides[i][EL] = nw;
      this.L(this.S[i].name + ' tira el dado de tipo: ahora es ' + ELEMS[nw] + '.', 'ab');
      return [st[0], sides[0], sides[1]];
    }

    // ---------------------------------------------------------------- resolución completa de una ronda (Vayrion)
    resolve(st, oA, oB, dice) {
      const r = st[0];
      const sides = [st[1].slice(), st[2].slice()];
      this._sides = sides; // para que el registro guarde la vida de cada lado
      const ctx = new Ctx(r);
      const opts = [oA, oB];
      const pr = [0, 1].map((i) => this.hasPrio(sides, i, opts[i]));
      let first;
      if (pr[0] !== pr[1]) first = pr[0] ? 0 : 1;
      else if (sides[0][SPD] !== sides[1][SPD]) first = sides[0][SPD] > sides[1][SPD] ? 0 : 1;
      else first = dice.ch([[0.5, 0], [0.5, 1]]);
      const order = [first, 1 - first];
      for (let n = 0; n < 2; n++) {
        const i = order[n];
        if (ctx.dead[0] || ctx.dead[1] || ctx.escaped !== null || ctx.swap || ctx.epifania !== null) break;
        ctx.pos[i] = n;
        this.act(sides, ctx, i, opts[i], dice);
      }
      let res = this.checkEnd(ctx);
      if (res) return ['T', res, ctx, sides];
      const fin = this.endRound(r, sides, ctx);
      if (fin[0] === 'S' && ctx.reveal.length) fin.reveal = ctx.reveal; // Revelación de Nixie contra Vayrion
      return fin;
    }

    // ---------------------------------------------------------------- una acción (modelo por turnos)
    step1(st, i, opt, n, dice) {
      const r = st[0];
      const sides = [st[1].slice(), st[2].slice()];
      this._sides = sides; // para que el registro guarde la vida de cada lado
      const ctx = Ctx.from(r, st.length > 3 ? st[3] : null);
      ctx.pos[i] = n;
      this.act(sides, ctx, i, opt, dice);
      const res = this.checkEnd(ctx);
      if (res) return ['T', res, ctx, sides];
      const mid = [r, sides[0], sides[1], ctx.tuple()];
      if (ctx.reveal.length) mid.reveal = ctx.reveal;
      return ['M', mid];
    }

    finish(mid) {
      const r = mid[0];
      const sides = [mid[1].slice(), mid[2].slice()];
      this._sides = sides; // para que el registro guarde la vida de cada lado
      const ctx = Ctx.from(r, mid[3]);
      return this.endRound(r, sides, ctx);
    }

    endRound(r, sides, ctx) {
      for (const i of [0, 1]) {
        if (this.S[i].ab === 'drain') {
          const d = this.damage(sides, ctx, 1 - i, 10, false, i, true);
          if (d) this.L('Drenaje de ' + this.S[i].name + ': ' + this.S[1 - i].name + ' pierde ' + d + ' HP.', 'ab');
        }
      }
      const res = this.checkEnd(ctx);
      if (res) return ['T', res, ctx, sides];
      for (const s of sides) {
        if (s[ECK] >= 0) {
          if (s[ECF] > 0) s[ECF] -= 1;
          else if (s[ECT] > 0) s[ECT] -= 1;
          if (s[ECF] === 0 && s[ECT] === 0) s[ECK] = -1;
        }
        s[NM1] >>= 1; s[NOA] >>= 1;
      }
      return ['S', [r + 1, sides[0], sides[1]]];
    }

    checkEnd(ctx) {
      if (ctx.swap) return 'SW';
      if (ctx.escaped !== null && !(ctx.dead[0] || ctx.dead[1])) return ctx.escaped === 0 ? 'EA' : 'EB';
      if (ctx.dead[0] && ctx.dead[1]) return 'D';
      if (ctx.dead[0]) return 'B';
      if (ctx.dead[1]) return 'A';
      return null;
    }

    moveOf(i, opt) {
      if (opt[0] === 'pass') return null;
      if (opt[0] === 'fire') { const m = Object.assign({}, this.S[i].moves[0]); m.kind = 'atk'; return m; }
      return this.S[i].moves[opt[0]];
    }

    hasPrio(sides, i, opt) {
      if (this.S[1 - i].ab === 'ignore_prio') return false;
      const m = this.moveOf(i, opt);
      return !!(m && m.prio);
    }

    // opción forzada por Rebobinar (null si no hay)
    forcedOption(st, i, ctxTuple) {
      const me = st[1 + i];
      const forced = ctxTuple ? ctxTuple[4 + i] : false;
      if ((forced || me[REW]) && me[LAST] >= 0 && !me[CHG]) {
        for (const o of this.options(st, i)) if (o[0] === me[LAST]) return o;
      }
      return null;
    }

    act(sides, ctx, i, opt, dice) {
      const me = sides[i], j = 1 - i, X = this.S[i];
      if ((ctx.forced[i] || me[REW]) && me[LAST] >= 0 && !me[CHG]) {
        const k = me[LAST];
        const legal = this.options([ctx.r, sides[0], sides[1]], i);
        for (const o of legal) {
          if (o[0] === k) {
            if (o[0] !== opt[0] || o[1] !== opt[1]) this.L('Rebobinar: ' + X.name + ' tiene que repetir ' + X.moves[k].name + '.', 'ab');
            opt = o; break;
          }
        }
      }
      if (me[IMM] > 0) {
        const wp = RULES.wake_p;
        if (dice.ch([[wp, true], [1 - wp, false]])) {
          me[IMM] = 0;
          this.L(X.name + ' se despierta.', 'st');
          if (!RULES.wake_acts) return;
        } else {
          me[IMM] -= 1;
          this.L(X.name + ' está inmovilizado y no actúa.', 'st');
          return;
        }
      }
      me[REW] = 0;
      if (opt[0] !== 'pass' && this.onAct) this.onAct(i);
      if (opt[0] === 'pass' || (opt[0] === me[ECK] && me[ECF] === 0 && me[ECT] > 0)) {
        this.L(X.name + ' no puede hacer nada este turno.', 'dim');
        return;
      }
      if (opt[0] === 'fire') {
        me[CHG] = 0;
        const m = Object.assign({}, X.moves[0]); m.kind = 'atk';
        ctx.used[i] = [i, 0];
        this.L(X.name + ' lanza ' + m.name + ' cargado.', 'mv');
        this.attack(sides, ctx, i, m, dice);
        me[LAST] = 0;
        return;
      }
      const k = opt[0];
      const m = X.moves[k];
      ctx.used[i] = [i, k];
      me[LAST] = k;
      this.L(X.name + ' usa ' + m.name + '.', 'mv');
      this.execute(sides, ctx, i, m, opt, dice, k, false);
    }

    execute(sides, ctx, i, m, opt, dice, ownIndex, copied) {
      const me = sides[i], j = 1 - i;
      const kind = m.kind;
      if (kind === 'charge') {
        me[CHG] = 1;
        this.L(this.S[i].name + ' carga ' + m.name + ': lo lanzará el turno que viene.', 'st');
        if (this.S[j].ab === 'fury') { sides[j][FURY] += 1; this.L('Furia de ' + this.S[j].name + ': +40 PT a su ataque.', 'ab'); }
        return;
      }
      if (kind === 'flee') {
        ctx.escaped = i;
        this.L(this.S[i].name + ' huye del combate.', 'st');
        return;
      }
      if (kind === 'board') {
        if (m.sp === 'revelacion') {
          const tgt = this.need('reveal' + i, { i: i, sp: 'revelacion' });
          ctx.reveal.push({ i: i, piece: tgt });
          if (this.env) this.env.useGameMove(i, m);
          this.L(this.S[i].name + ' revela una carta enemiga.', 'st');
          return;
        }
        const tgt = this.need('swap' + i, { i: i, sp: m.sp });
        ctx.swap = { i: i, sp: m.sp, piece: tgt };
        if ((m.game || m.combate) && this.env) this.env.useGameMove(i, m);
        return;
      }
      if (kind === 'sacrifice') {
        me[HP] = 0; ctx.epifania = i;
        this.L(this.S[i].name + ' se sacrifica con ' + m.name + '.', 'st');
        this.kill(sides, ctx, i);
        return;
      }
      if (kind === 'heal') { this.healMove(sides, ctx, i, m, dice, ownIndex, copied); return; }
      if (kind === 'status') { this.statusMove(sides, ctx, i, m, opt, dice, ownIndex, copied); return; }
      if (kind === 'atk') { this.attack(sides, ctx, i, m, dice); return; }
      if (kind === 'copy') {
        let owner, kk;
        if (ctx.used[j] !== null) [owner, kk] = ctx.used[j];
        else if (sides[j][LAST] >= 0) { owner = j; kk = sides[j][LAST]; }
        else { this.L('Sombra no tiene nada que imitar.', 'dim'); return; }
        const src = this.S[owner].moves[kk];
        if (src.sp === 'rebobinar' && this.env) { this.L('Sombra no tiene efecto contra Rebobinar.', 'dim'); return; } // Felix, 16-dic
        if (['copy', 'charge', 'board', 'sacrifice'].includes(src.kind)) { this.L('Sombra no puede imitar ' + src.name + '.', 'dim'); return; }
        const cm = Object.assign({}, src);
        cm.prio = false;
        if (src.el === 'T') cm.el = 'X:' + this.S[owner].move_el;
        if (cm.kind === 'heal' && this.S[j].ab === 'heal_block' && me[HP] > sides[j][HP]) { this.L('Pitsen impide la curación.', 'ab'); return; }
        if (cm.uses !== null && me[CU0 + kk] >= cm.uses) { this.L('Ya no quedan usos de ' + cm.name + ' para imitar.', 'dim'); return; }
        let copt = opt;
        if (cm.sp === 'eclipse') copt = [null, sides[j][LAST] >= 0 ? sides[j][LAST] : 1];
        this.L('Sombra imita ' + cm.name + '.', 'mv');
        this.execute(sides, ctx, i, cm, copt, dice, kk, true);
      }
    }

    countUse(me, idx, copied) { if (copied) me[CU0 + idx] += 1; else me[U0 + idx] += 1; }

    elemOf(i, m) {
      const el = m.el;
      if (el === null || el === 'C') return null;
      if (el === 'T') return this.S[i].move_el;
      if (el.startsWith('X:')) return el.slice(2);
      return el;
    }

    immune(sides, j, el) {
      if (el === null) return false;
      return BEATS[ELEMS[sides[j][EL]]] === el;
    }

    accOf(sides, i, m, extraCap, attack) {
      const me = sides[i];
      let a = m.acc;
      if (m.nm) return 1.0;
      if (this.S[i].ab !== 'acc_immune') a = Math.min(a, me[ACC]);
      a = Math.min(a, extraCap === undefined ? 6 : extraCap);
      let p = a / 6;
      if (attack !== false && p < 1 && this.S[1 - i].ab === 'lucky') p = p * p;
      return p;
    }

    healMove(sides, ctx, i, m, dice, idx, copied) {
      const me = sides[i];
      let p = m.acc / 6;
      if (this.S[i].ab !== 'acc_immune') p = Math.min(m.acc, me[ACC]) / 6;
      const ok = p >= 1 ? true : dice.ch([[p, true], [1 - p, false]]);
      if (!m.eff) this.countUse(me, idx, copied);
      if (!ok) { this.L('La curación falla (' + Math.round(p * 6) + '/6).', 'miss'); return; }
      if (m.eff) this.countUse(me, idx, copied);
      const amount = m.sp === 'half_max' ? half(RULES.inti_heal === 'max' ? this.S[i].maxhp : me[HP], this.red5) : m.heal;
      const h = this.heal(sides, i, amount, true);
      this.L(this.S[i].name + ' recupera ' + h + ' HP.', 'heal');
    }

    heal(sides, i, amount, regen) {
      const me = sides[i], X = this.S[i];
      if (me[HP] >= X.maxhp || amount <= 0) return 0;
      const h = Math.min(amount, X.maxhp - me[HP]);
      me[HP] += h;
      const j = 1 - i;
      if (regen !== false && this.S[j].ab === 'copy_regen') {
        const hj = this.heal(sides, j, h, false);
        if (hj) this.L(this.S[j].name + ' también regenera ' + hj + ' HP.', 'ab');
      }
      return h;
    }

    applyStatus(sides, ctx, src, kind, val, isMove) {
      let tgt = 1 - src;
      const T = this.S[tgt];
      if (isMove && T.ab === 'status_immune') { this.L(T.name + ' es inmune a los movimientos de estado.', 'ab'); return false; }
      if (T.ab === 'invert' && (isMove || RULES.inti_secondary)) { this.L('Inversión de ' + T.name + ': el efecto recae sobre ' + this.S[src].name + '.', 'ab'); tgt = src; }
      else if (T.ab === 'mirror' && isMove) { this.L('Espejo de ' + T.name + ': el efecto rebota.', 'ab'); tgt = src; }
      const s = sides[tgt], nm = this.S[tgt].name;
      if (kind === 'acc') {
        if (this.S[tgt].ab === 'acc_immune') { this.L(nm + ' es inmune a bajadas de precisión.', 'ab'); return false; }
        s[ACC] = Math.min(s[ACC], val);
        this.L('La precisión de ' + nm + ' baja a ' + s[ACC] + '/6.', 'st');
      } else if (kind === 'immob') {
        if (this.S[tgt].ab === 'immob_immune') { this.L(nm + ' es inmune a la inmovilización.', 'ab'); return false; }
        s[IMM] = RULES.esporas_turns;
        this.L(nm + ' queda inmovilizado.', 'st');
      } else if (kind === 'spd') {
        s[SPD] += val; this.L(nm + ' pierde 50 SPD (' + s[SPD] + ').', 'st');
      } else if (kind === 'noatk') {
        // Felix (1-ene-2027): si aún no ha actuado en esta ronda, el bloqueo vale ya (bit 1); si no, en la siguiente (bit 2)
        if (ctx.pos[tgt] === null) { s[NOA] |= 1; this.L(nm + ' no puede atacar este turno.', 'st'); }
        else { s[NOA] |= 2; this.L(nm + ' no podrá atacar el turno que viene.', 'st'); }
      } else if (kind === 'nm1') {
        if (ctx.pos[tgt] === null) { s[NM1] |= 1; this.L(nm + ' no puede usar su movimiento 1 este turno.', 'st'); }
        else { s[NM1] |= 2; this.L(nm + ' no podrá usar su movimiento 1 el turno que viene.', 'st'); }
      } else if (kind === 'halfnext') {
        s[HN] = 1; this.L('El siguiente ataque de ' + nm + ' hará la mitad de daño.', 'st');
      } else if (kind === 'eclipse') {
        // Felix (1-ene-2027): bloquea los 2 próximos turnos del rival; si aún no ha actuado en esta ronda, esta ya cuenta
        if (RULES.eclipse_start === 'now' || (RULES.eclipse_start === 'turno' && ctx.pos[tgt] === null)) { s[ECK] = val; s[ECF] = 0; s[ECT] = 2; }
        else { s[ECK] = val; s[ECF] = 1; s[ECT] = 2; }
        const mv = this.S[tgt].moves[val];
        this.L(nm + ' no podrá usar ' + (mv ? mv.name : 'ese movimiento') + ' durante 2 turnos.', 'st');
      } else if (kind === 'rebobinar') {
        if (tgt === src) { this.L('El efecto rebota, pero no tiene efecto.', 'dim'); return false; }
        if (ctx.used[tgt] !== null) {
          if (RULES.rebobinar === 'siguiente') { s[REW] = 1; this.L(nm + ' repetirá su último movimiento en su siguiente acción.', 'st'); }
          else return false;
        } else { ctx.forced[tgt] = true; this.L(nm + ' tendrá que repetir su último movimiento.', 'st'); }
      }
      return true;
    }

    statusMove(sides, ctx, i, m, opt, dice, idx, copied) {
      const me = sides[i], j = 1 - i;
      const sp = m.sp;
      const el = this.elemOf(i, m);
      const imm = this.immune(sides, j, el);
      if (m.uses !== null) this.countUse(me, idx, copied);
      if (sp === 'refraccion') {
        me[SH] = 1;
        this.L(this.S[i].name + ' se protege: bloqueará el siguiente ataque.', 'st');
        if (imm) { this.L(this.S[j].name + ' es inmune al tipo ' + el + ': la bajada de precisión no le afecta.', 'imm'); return; }
        this.applyStatus(sides, ctx, i, 'acc', 5, true);
        return;
      }
      if (imm) { this.L(this.S[j].name + ' es inmune a los movimientos de tipo ' + el + '.', 'imm'); return; }
      if (m.prio && RULES.mavka_all_prio && this.S[j].ab === 'prio_immune') return;
      const p = this.accOf(sides, i, m, 6, false);
      if (p < 1 && !dice.ch([[p, true], [1 - p, false]])) { this.L('Falla (precisión ' + Math.round(p * 6) + '/6).', 'miss'); return; }
      if (sp === 'esporas') this.applyStatus(sides, ctx, i, 'immob', 2, true);
      else if (sp === 'acc3') this.applyStatus(sides, ctx, i, 'acc', 3, true);
      else if (sp === 'eclipse') this.applyStatus(sides, ctx, i, 'eclipse', opt[1], true);
      else if (sp === 'rebobinar') this.applyStatus(sides, ctx, i, 'rebobinar', null, true);
      else if (sp === 'diada') {
        if (this.S[j].ab === 'status_immune') { this.L(this.S[j].name + ' es inmune a los movimientos de estado.', 'ab'); return; }
        const tot = me[HP] + sides[j][HP];
        const h = half(tot, this.red5);
        me[HP] = h; sides[j][HP] = h;
        this.L('Díada: los dos quedan con ' + h + ' HP.', 'st');
        this.afterHp(sides, ctx, j); this.afterHp(sides, ctx, i);
      } else if (sp === 'simbiosis') {
        if (this.S[j].ab === 'status_immune') { this.L(this.S[j].name + ' es inmune a los movimientos de estado.', 'ab'); return; }
        if (me[HP] < this.S[i].maxhp) { this.L('Simbiosis falla: ' + this.S[i].name + ' no está al 100 %.', 'miss'); return; }
        [me[HP], sides[j][HP]] = [sides[j][HP], me[HP]];
        this.L('Simbiosis: intercambian la vida.', 'st');
        this.afterHp(sides, ctx, j); this.afterHp(sides, ctx, i);
      } else if (sp === 'dilema' || sp === 'ppt') {
        if (this.S[j].ab === 'status_immune') { this.L(this.S[j].name + ' es inmune a los movimientos de estado.', 'ab'); return; }
        let loser;
        if (this.env) loser = this.need('mini' + i, { i: i, sp: sp });
        else loser = dice.ch([[0.5, i], [0.5, j]]);
        sides[loser][HP] = 0; ctx.dead[loser] = true;
        this.L(this.S[loser].name + ' pierde ' + (sp === 'ppt' ? 'a piedra, papel, tijera' : 'el dilema') + ' y cae.', 'ko');
      }
    }

    afterHp(sides, ctx, i) {
      const s = sides[i];
      if (s[HP] <= 0) { this.kill(sides, ctx, i); return; }
      if (this.S[i].ab === 'regen20' && s[HP] > 0 && s[HP] <= 20 && s[HP] < this.S[i].maxhp) {
        const lim = RULES.ghular_limit;
        if (lim === null || s[GREG] < lim) {
          s[GREG] += 1;
          const h = RULES.ghular_amount === 'full' ? this.heal(sides, i, this.S[i].maxhp - s[HP]) : this.heal(sides, i, half(this.S[i].maxhp, this.red5));
          this.L(this.S[i].name + ' se regenera: recupera ' + h + ' HP.', 'ab');
        }
      }
    }

    kill(sides, ctx, i) {
      if (ctx.dead[i]) return;
      ctx.dead[i] = true;
      if (this.S[i].ab === 'last_breath') {
        this.L('Último Aliento de ' + this.S[i].name + ': ' + RULES.last_breath_dmg + ' PT al rival.', 'ab');
        this.damage(sides, ctx, 1 - i, RULES.last_breath_dmg, false, i, true);
      }
    }

    damage(sides, ctx, j, dmg, hit, src, ability, pierce) {
      if (this.red5) dmg = Math.floor(dmg / 5) * 5;
      if (dmg <= 0 || ctx.dead[j]) return 0;
      const s = sides[j], T = this.S[j];
      if (T.ab === 'cap60' && !(pierce && RULES.nummo_ignores_cap)) {
        const allowed = Math.max(0, 60 - ctx.taken[j]);
        if (dmg > allowed) this.L('Keto solo recibe 60 de daño por turno.', 'ab');
        dmg = Math.min(dmg, allowed);
      }
      if (hit) {
        if (RULES.endure_mode === 'lethal' && T.ab === 'endure' && dmg < s[HP]) hit = 'nonlethal';
        if (T.ab === 'endure' && !s[HITR] && dmg >= s[HP]) { const q = this.red5 ? Math.min(5, s[HP]) : 1; dmg = s[HP] - q; this.L(T.name + ' aguanta el golpe y se queda con ' + q + ' HP.', 'ab'); } // Duelo: 5, el mínimo del marcador (Felix, 31-dic)
        if (hit === true) s[HITR] = 1;
      }
      if (dmg <= 0) return 0;
      s[HP] -= dmg;
      ctx.taken[j] += dmg; ctx.dmg_round[j] += dmg;
      this.afterHp(sides, ctx, j);
      return dmg;
    }

    inmola(sides, ctx, i) {
      if (ctx.dead[i]) return;
      sides[i][HP] = 0; this.L(this.S[i].name + ' se inmola.', 'ko'); this.kill(sides, ctx, i);
    }

    attack(sides, ctx, i, m, dice) {
      const me = sides[i], j = 1 - i, op = sides[j];
      const X = this.S[i], Y = this.S[j];
      const sp = m.sp;
      const el = this.elemOf(i, m);
      const pierce = X.ab === 'pierce';
      let bonus = 0;
      if (X.ab === 'first_shot' && !me[FS]) { me[FS] = 1; bonus = 30; }
      let extraCap = 6;
      if (this.immune(sides, j, el)) {
        if (X.ab === 'break_imm') { extraCap = 4; this.L(X.name + ' rompe la inmunidad (precisión 4/6).', 'ab'); }
        else { this.L(Y.name + ' es inmune a los ataques de tipo ' + el + '.', 'imm'); if (sp === 'suicide') this.inmola(sides, ctx, i); return; }
      }
      if (m.prio && Y.ab === 'prio_immune') { this.L(Y.name + ' es inmune a los ataques con prioridad.', 'ab'); if (sp === 'suicide') this.inmola(sides, ctx, i); return; }
      let landed = 0, connected = 0, total = 0, failroll = false;
      for (let h = 0; h < m.hits; h++) {
        if (ctx.dead[j]) break;
        const p = this.accOf(sides, i, m, extraCap);
        if (p < 1) {
          if (!dice.ch([[p, true], [1 - p, false]])) { failroll = true; this.L((m.hits > 1 ? 'Golpe ' + (h + 1) + ': ' : '') + 'falla.', 'miss'); continue; }
        }
        if (Y.ab === 'evasion' && !m.nm) {
          if (!dice.ch([[4 / 6, true], [2 / 6, false]])) { this.L(Y.name + ' lo esquiva.', 'ab'); failroll = true; continue; }
        }
        let pw;
        if (sp === 'cataclismo') pw = me[HP];
        else if (sp === 'dice20') { const d = dice.ch([1, 2, 3, 4, 5, 6].map((x) => [1 / 6, x])); pw = 20 * d; this.L('Dado: ' + d + ' → ' + pw + ' PT.', 'dice'); }
        else if (sp === 'evenodd80') {
          pw = dice.ch([[0.5, 80], [0.5, 0]]);
          this.L('Dado: ' + (pw ? 'par → 80 PT.' : 'impar → 0 PT.'), 'dice');
          if (pw === 0) { failroll = true; continue; }
        } else if (sp === 'voragine') {
          pw = 2 * (RULES.voragine_base === 'pt' ? ctx.last_recv[i] : ctx.dmg_round[i]);
          if (pw <= 0) { this.L('Vorágine no tiene nada que devolver.', 'dim'); continue; }
        } else if (sp === 'supernova') pw = op[HP] > 100 ? 120 : 60;
        else if (sp === 'contraq') pw = ctx.pos[i] === 1 ? 60 : 30;
        else if (sp === 'represalia') {
          const doble = !!(this.env && this.env.represalia(i)); pw = doble ? 100 : m.pw;
          if (doble) this.L('Represalia: una pieza aliada cayó hace poco y pega el doble.', 'ab');
        }
        else pw = m.pw;
        if (h === 0 && bonus) pw += bonus;
        if (X.ab === 'growth' && ctx.r > 1) pw += 10 * (ctx.r - 1);
        if (me[FURY]) pw += 40 * me[FURY];
        if (X.ab === 'double3' && ctx.r >= 3) pw *= 2;
        if (Y.ab === 'minus10' && !pierce) pw = Math.max(0, pw - 10);
        if (!pierce) {
          if (Y.ab === 'half_common' && el === null) pw = half(pw, this.red5);
          if (me[HN]) { pw = half(pw, this.red5); me[HN] = 0; }
          if (Y.ab === 'reduce_first50' && !op[RED]) { op[RED] = 1; pw = Math.max(0, pw - 50); this.L(Y.name + ' reduce el ataque 50 PT.', 'ab'); }
        } else {
          if (me[HN]) me[HN] = 0;
          if (Y.ab === 'reduce_first50' && !op[RED]) op[RED] = 1;
        }
        if (op[SH]) { op[SH] = 0; this.L(Y.name + ' bloquea el ataque con Refracción.', 'st'); landed += 1; continue; }
        if (Y.ab === 'first_hit_null' && !op[NHIT]) { op[NHIT] = 1; this.L('El primer golpe no afecta a ' + Y.name + '.', 'ab'); landed += 1; continue; }
        landed += 1;
        if (sp === 'suicide' && Y.ab === 'immol_immune') { this.L(Y.name + ' es inmune a la inmolación.', 'ab'); continue; }
        connected += 1;
        ctx.last_recv[j] += pw;
        const before = op[HP];
        const d = this.damage(sides, ctx, j, pw, true, i, false, pierce);
        total += d;
        this.L((m.hits > 1 ? 'Golpe ' + (h + 1) + ': ' : '') + Y.name + ' recibe ' + d + ' de daño (' + Math.max(0, before - d) + ' HP).', 'dmg');
        if (Y.ab === 'evasion' && !ctx.dead[j]) { op[HP] = 0; this.L('A ' + Y.name + ' le han dado: cae.', 'ab'); this.kill(sides, ctx, j); }
      }
      if (landed === 0 && failroll) {
        if (Y.ab === 'fury') { op[FURY] += 1; this.L('Furia de ' + Y.name + ': +40 PT a su ataque.', 'ab'); }
      }
      if (sp === 'suicide') this.inmola(sides, ctx, i); // «se suicida al usar este movimiento»: también si falla
      if (landed === 0) return;
      if (connected > 0) {
        if (sp === 'acc5' && !ctx.dead[j]) this.applyStatus(sides, ctx, i, 'acc', 5, false);
        else if (sp === 'spd-50' && !ctx.dead[j]) this.applyStatus(sides, ctx, i, 'spd', -50, false);
        else if (sp === 'skip_even' && !ctx.dead[j]) {
          const even = dice.ch([[0.5, true], [0.5, false]]);
          this.L('Dado: ' + (even ? 'par.' : 'impar, sin efecto.'), 'dice');
          if (even) this.applyStatus(sides, ctx, i, 'noatk', null, false);
        } else if (sp === 'interf' && !ctx.dead[j]) this.applyStatus(sides, ctx, i, 'nm1', null, false);
        else if (sp === 'halfnext' && !ctx.dead[j]) this.applyStatus(sides, ctx, i, 'halfnext', null, false);
      }
      if (X.ab === 'lifesteal' && el !== null && total > 0 && !ctx.dead[i]) {
        const hh = this.heal(sides, i, half(total, this.red5));
        if (hh) this.L(X.name + ' recupera ' + hh + ' HP.', 'heal');
      }
      if (sp === 'recoil20' && connected > 0) { const d = this.damage(sides, ctx, i, 20, false, i, false); if (d) this.L(X.name + ' sufre ' + d + ' de retroceso.', 'dmg'); }
      if (Y.ab === 'thorns' && el === null && connected > 0) {
        const d = this.damage(sides, ctx, i, 15, false, j, true);
        if (d) this.L('Espinas de ' + Y.name + ': ' + X.name + ' recibe ' + d + '.', 'ab');
      }
    }
  }

  const API = { Combat, Dice, NeedInput, RULES, IDX: { HP, SPD, EL, ACC, IMM, ECK, ECF, ECT, NM1, NOA, U0, U1, FS, HITR, RED, SH, HN, FURY, CHG, LAST, CU0, CU1, NHIT, GREG, REW, NF } };
  G.MOTOR = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
