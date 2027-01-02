// Modo campaña: mapa de la noche, escenas con diálogo y misiones en un trozo del tablero. Los combates usan la pantalla de siempre.
(function () {
  'use strict';
  const D = window.DATOS, T = window.TABLERO, J = window.JUEGO, U = window.UI, S = window.SOLVER, C = window.CAMPANA_DATOS;
  if (!U || !S || !C) return;
  const $ = (id) => document.getElementById(id), esc = U.esc, KEY = 'jdm-campana';
  const pal = (id) => window.ARTE.pal(id);
  const nombre = (id) => D.BYID[id].name;
  const misiones = C.NOCHES.reduce((a, n) => a.concat(n.misiones.map((m) => Object.assign({ noche: n }, m))), []);
  let mem = null; // si el navegador no deja guardar, el progreso dura al menos hasta cerrar la página
  const leer = () => Object.assign({ hechas: [], fallos: {} }, U.store.get(KEY) || mem || {});
  const guardar = (p) => { mem = p; U.store.set(KEY, p); };
  const abierta = (k, p) => k === 0 || p.hechas.includes(misiones[k - 1].id);
  const banda = (p) => ['tydrion'].concat(misiones.filter((m) => p.hechas.includes(m.id)).map((m) => m.une));
  const calma = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let M = null; // misión en marcha: { m, k, g, prob, queda, sel, ficha, t }

  function ver(q) { ['mapa', 'mision', 'escena'].forEach((x) => { $('ca-' + x).hidden = x !== q; }); window.scrollTo(0, 0); }

  // ---------------------------------------------------------------- mapa
  function mapa() {
    parar(); U.poner(null); U.mostrar('campana');
    const p = leer(), n = C.NOCHES[0], sig = misiones.findIndex((m) => !p.hechas.includes(m.id));
    $('ca-mapa').innerHTML =
      '<header class="cr-cab"><button id="ca-salir">Volver</button><h2 class="ca-tit">Campaña</h2></header>' +
      '<div class="ca-dos"><aside class="ca-lado"><div class="ca-cartel"><small>Central de Vex</small><b>Traslado</b><span>en <i>' + n.n + '</i> noches</span><small>' + esc(n.barrio) + '</small></div>' +
      '<h3 class="marcado">Tu banda</h3><div class="ca-banda">' + banda(p).map((id) => '<button data-ver="' + id + '" aria-label="' + esc(nombre(id)) + '">' + window.ARTE.cara(id, 1, 1.2) + '<span>' + esc(nombre(id)) + '</span></button>').join('') + '</div></aside>' +
      '<div class="ca-lista" data-pal="' + n.pal + '"><h3 class="marcado">Noche ' + n.n + ' · ' + esc(n.barrio) + '</h3><ol>' + misiones.map((m, k) => {
        const h = p.hechas.includes(m.id), a = abierta(k, p);
        return '<li><button class="ca-m' + (h ? ' hecha' : '') + (k === sig ? ' sig' : '') + '" data-pal="' + pal(m.rival) + '" data-k="' + k + '"' + (a ? '' : ' disabled') + '><i class="ca-num">' + (k + 1) + '</i>' +
          '<span class="ca-mt"><b>' + esc(m.nombre) + '</b><small>' + (h ? 'Superada' : a ? 'Contra ' + esc(nombre(m.rival)) : 'Supera antes la anterior') + '</small></span>' + (a ? window.ARTE.heroe(m.rival, true) : '') + '</button></li>';
      }).join('') + '</ol>' + (sig < 0 ? '<p class="ca-fin">Noche 6 terminada. La siguiente parada es Calderas.</p>' : '') + '</div></div>';
    ver('mapa'); if (sig >= 0) precarga(misiones[sig]);
  }
  $('ca-mapa').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'ca-salir') { U.alInicio(); return; }
    if (b.dataset.ver) { U.verCarta(b.dataset.ver); return; }
    if (b.dataset.k) { const k = +b.dataset.k; escena(misiones[k].antes, () => empezar(k), misiones[k]); }
  };

  // ---------------------------------------------------------------- escenas
  let E = null;
  const vistas = [];
  function precarga(m) {
    const ids = new Set([m.rival, m.une, 'tydrion'].concat(m.mias.concat(m.suyas).map((x) => x[0]), m.antes.concat(m.despues).map((x) => x[0]).filter((q) => q && q !== 'nixie')));
    ids.forEach((id) => ['img/pj/', 'img/cara/'].forEach((d) => { const im = new Image(); im.src = d + id + '.webp' + window.ARTE.V; vistas.push(im); }));
  }
  function escena(frases, fin, m) { precarga(m); E = { frases, fin, i: 0, izq: null, der: null, m }; ver('escena'); pintarEscena(); }
  function pintarEscena() {
    const [q, t] = E.frases[E.i], radio = q === 'nixie';
    if (!q) { E.izq = null; E.der = null; } // el narrador cambia de escena
    if (radio && !E.izq) E.izq = 'tydrion';
    if (q && !radio) { // Tydrion y su banda a la izquierda, los demás a la derecha
      const mia = q === 'tydrion' || (q !== E.m.rival && banda(leer()).includes(q));
      if (mia) E.izq = q; else E.der = q;
    }
    const pj = (id, lado) => id ? '<div class="es-pj ' + lado + (id === q || (radio && id === 'tydrion') ? ' habla' : '') + '" data-pal="' + pal(id) + '">' + window.ARTE.heroe(id) + '</div>' : '';
    $('ca-escena').innerHTML = '<button class="es-saltar" data-a="saltar">Saltar</button><div class="es-foro">' + pj(E.izq, 'izq') + pj(E.der, 'der') + '</div>' +
      '<div class="es-caja' + (q ? '' : ' narra') + (radio ? ' radio' : '') + '"' + (q ? ' data-pal="' + pal(q) + '"' : '') + '>' + (q ? '<b class="es-quien">' + esc(nombre(q)) + (radio ? ' <small>por la radio</small>' : '') + '</b>' : '') +
      '<p aria-live="polite">' + esc(t) + '</p><div class="es-pie"><span>' + (E.i + 1) + ' / ' + E.frases.length + '</span>' + (E.i ? '<button data-a="atras">Atrás</button>' : '') + '<button class="primario" data-a="sigue">' + (E.i + 1 < E.frases.length ? 'Seguir' : 'Listo') + '</button></div></div>';
    if (window.BOC) window.BOC.todo();
    const b = $('ca-escena').querySelector('[data-a=sigue]'); if (b) b.focus({ preventScroll: true });
    if (radio) U.snd('sel');
  }
  $('ca-escena').onclick = (e) => {
    if (!E) return; const a = (e.target.closest('[data-a]') || { dataset: {} }).dataset.a;
    if (a === 'atras') { if (E.i) { E.i--; pintarEscena(); } return; }
    if (a === 'saltar' || E.i + 1 >= E.frases.length) { const f = E.fin; E = null; f(); return; }
    E.i++; pintarEscena();
  };

  // ---------------------------------------------------------------- misión
  function parar() { if (M) clearTimeout(M.t); M = null; }
  function empezar(k) {
    parar();
    const m = misiones[k], lad = [m.mias, m.suyas];
    const g = J.Game.create({ players: lad.map((l, o) => ({ name: o ? 'Rival' : 'Tu banda', army: l.map((x) => x[0]), leaderNum: o && m.meta ? 0 : 1 })), hide: false, first: 0,
      reglas: { movs: 2, zona: null, portales: m.portales || false, balizas: false, tiempo: 0, celdas: m.celdas, meta: m.meta || null } });
    lad.forEach((l, o) => l.forEach((x, i) => { const p = g.piece('p' + o + '-' + (i + 1)); p.cell = x[1]; g.learn(1 - o, p.id, { card: p.card, fake: false, leader: p.leader, how: 'campaña' }); }));
    g.campana = true; g.s.ia = { jugador: 1, nivel: 'dificil' };
    M = { m, k, g, prob: S.problema(m.celdas, m.meta, m.portales), queda: m.turnos, sel: null, ficha: g.s.pieces.find((p) => p.owner === 1).id, t: 0, aviso: '' };
    U.poner(g); U.mostrar('campana'); ver('mision'); pintar();
  }
  const estado = () => M.g.s.pieces.map((p) => ({ o: p.owner, c: p.alive ? p.cell : -1, id: p.card, l: p.leader }));
  const mio = () => M && !M.g.s.over && M.g.cur === 0 && M.queda > 0;

  // vista: el trozo de tablero de la misión, ampliado
  function marco(celdas) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    celdas.forEach((c) => { const q = T.cells[c], r0 = T.rIn(q), r1 = T.R[q.r + 1]; for (let k = 0; k <= 6; k++) [r0, r1].forEach((r) => { const [x, y] = T.polar(q.r ? r : T.R[1], q.r ? q.a0 + (q.a1 - q.a0) * k / 6 : k * 60); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); });
    const a = 4; return [x0 - a, y0 - a, x1 - x0 + 2 * a, y1 - y0 + 2 * a];
  }
  const casilla = (c, at) => (c.r === 0 ? '<circle r="' + T.R[1] + '" ' + at + '/>' : '<path d="' + T.sectorPath(c) + '" ' + at + '/>');
  const COL = { luz: '#aab0bd', oscuro: '#4b5363', astral: '#7a509e', termico: '#d1483d', acuatico: '#4a8fd6', naturaleza: '#3d8b68' };
  function tablero() {
    const { m, g } = M, th = U.TEMAS[U.tema()] || U.TEMAS.grafito, Z = new Set(m.celdas), v = marco(m.celdas);
    const dest = M.sel ? g.legalMoves(M.sel) : [], usada = (p) => g.cur === p.owner && g.s.turno.movs.includes(p.id);
    let h = '<svg class="ca-tab" viewBox="' + v.map((x) => x.toFixed(1)).join(' ') + '" style="--asp:' + (v[2] / v[3]).toFixed(3) + '" role="group" aria-label="Tablero de la misión"><defs>';
    g.s.pieces.forEach((p) => { if (p.alive) { const [x, y] = T.center(T.cells[p.cell]); h += '<clipPath id="cp-' + p.id + '"><circle cx="' + x + '" cy="' + y + '" r="' + radio(p.cell) + '"/></clipPath>'; } });
    h += '</defs>';
    T.cells.forEach((c) => { if (!Z.has(c.idx)) h += casilla(c, 'class="ca-fuera"'); });
    m.celdas.forEach((i) => { h += casilla(T.cells[i], 'class="ca-cas" data-c="' + i + '" fill="' + th.anillos[T.cells[i].r] + '"'); });
    (m.portales || []).forEach((par) => par.forEach((i) => { const c = T.cells[i], [x, y] = T.center(c); h += casilla(c, 'class="ca-gal"') + '<circle class="ca-esp" cx="' + x + '" cy="' + y + '" r="5"/><circle class="ca-esp" cx="' + x + '" cy="' + y + '" r="2.4"/>'; }));
    (m.meta || []).forEach((i) => { const c = T.cells[i], [x, y] = T.center(c), q = g.pieceAt(i), ok = q && q.owner === 0; h += casilla(c, 'class="ca-rueda' + (ok ? ' ok' : '') + '"') + '<g class="ca-vol" transform="translate(' + x + ' ' + y + ')"><circle r="6.4"/><circle r="1.7"/>' + [0, 60, 120].map((a) => '<path d="M-6.4 0H6.4" transform="rotate(' + a + ')"/>').join('') + '</g>'; });
    const lm = g.s.lastMove; if (lm && lm.from != null) { const a = T.center(T.cells[lm.from]), b = T.center(T.cells[lm.to]); h += '<path class="ca-rastro" d="M' + a + 'L' + b + '"/>'; }
    g.s.pieces.forEach((p) => {
      if (!p.alive) return; const [x, y] = T.center(T.cells[p.cell]), r = radio(p.cell), ene = dest.some((d) => d.enemy === p.id);
      h += '<g class="ca-pz o' + p.owner + (M.sel === p.id ? ' sel' : '') + (usada(p) ? ' usada' : '') + (ene ? ' ene' : '') + '" data-p="' + p.id + '" tabindex="0" role="button" aria-label="' + esc(nombre(p.card)) + (p.owner ? ', rival' : '') + (p.leader ? ', líder' : '') + '"><circle class="aro" cx="' + x + '" cy="' + y + '" r="' + (r + 1.5) + '"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + COL[pal(p.card)] + '"/>' +
        '<image href="img/cara/' + p.card + '.webp' + window.ARTE.V + '" x="' + (x - r * 1.15) + '" y="' + (y - r * 1.15) + '" width="' + r * 2.3 + '" height="' + r * 2.3 + '" preserveAspectRatio="xMidYMid slice" clip-path="url(#cp-' + p.id + ')"/>' +
        (p.leader ? '<path class="cor" transform="translate(' + x + ' ' + (y - r - 1.6) + ')" d="M-4 2.4V-1.8L-2 .2L0 -3.4L2 .2L4 -1.8V2.4Z"/>' : '') + '</g>';
    });
    dest.forEach((d) => { if (!d.enemy) { const [x, y] = T.center(T.cells[d.cell]); h += '<circle class="ca-punto" cx="' + x + '" cy="' + y + '" r="2.6"/>'; } });
    return h + '</svg>';
  }
  function radio(c) { const r = T.cells[c].r; return r === 4 ? 5.4 : r === 0 ? 5.6 : 6.6; }

  function pintar() {
    if (!M) return; const { m, g } = M, f = g.piece(M.ficha), c = D.BYID[f.card];
    const fin = mio() && g.puedeTerminar(), n = M.queda;
    const lado = (o) => '<div class="ca-eq">' + g.s.pieces.filter((p) => p.owner === o).map((p) => '<button data-f="' + p.id + '" class="' + (p.alive ? '' : 'caida') + (p.id === M.ficha ? ' on' : '') + '" aria-label="Ver a ' + esc(nombre(p.card)) + '">' + window.ARTE.cara(p.card, 1, 1.2) + (p.leader ? '<i>♛</i>' : '') + '</button>').join('') + '</div>';
    $('ca-mision').innerHTML =
      '<header class="ca-cab"><button data-a="menu" class="mini-btn" aria-label="Menú">☰</button><h2 class="ca-tit">' + esc(m.nombre) + '</h2><span class="ca-turnos' + (n === 1 ? ' ult' : '') + '"><b>' + Math.max(0, n) + '</b><small>' + (n === 1 ? 'turno' : 'turnos') + '</small></span></header>' +
      '<div class="ca-mesa"><div class="ca-tabcaja">' + tablero() + '</div><aside class="ca-panel">' +
      '<div class="ca-obj"><b>' + esc(m.objetivo) + '</b><p>' + esc(m.regla) + '</p></div>' +
      '<p class="ca-estado" role="status">' + esc(M.aviso || texto()) + '</p>' +
      '<div class="ca-acc"><button data-a="deshacer"' + (mio() && g.puedeDeshacer() ? '' : ' disabled') + '>Deshacer</button><button data-a="terminar"' + (fin ? ' class="primario"' : ' disabled') + '>Terminar turno</button></div>' +
      '<div class="ca-eqs"><div><small>Tu banda</small>' + lado(0) + '</div><div><small>Rival</small>' + lado(1) + '</div></div>' +
      '<button class="ca-ficha" data-a="carta" data-pal="' + pal(c.id) + '" aria-label="Ver la carta de ' + esc(c.name) + ' en grande">' + window.ARTE.cara(c.id, 1, 1.2) + '<span><b>' + esc(c.name) + '</b><small>HP ' + c.hp + ' · SPD ' + c.spd + '</small></span><em>Ver carta</em></button></aside></div>';
    if (window.BOC) window.BOC.todo();
  }
  function texto() {
    const g = M.g; if (g.s.over) return ''; if (g.cur === 1) return 'Mueve tu rival…'; if (M.queda <= 0) return '';
    if (g.s.turno.movs.length) return 'Puedes mover otra criatura o terminar el turno.';
    return M.sel ? 'Toca un punto para moverte o un rival marcado para atacarlo.' : 'Te toca. Elige una de tus criaturas.';
  }
  function tocaCasilla(c) {
    if (!mio() || !M.sel) return;
    const d = M.g.legalMoves(M.sel).find((x) => x.cell === c);
    if (d) mover(M.sel, c); else { M.sel = null; pintar(); }
  }
  $('ca-mision').onclick = (e) => {
    if (!M) return; const g = M.g, pz = e.target.closest('[data-p]'), cs = e.target.closest('[data-c]'), b = e.target.closest('button');
    if (pz) {
      const p = g.piece(pz.dataset.p);
      if (mio() && M.sel && p.owner === 1 && g.legalMoves(M.sel).some((d) => d.enemy === p.id)) { mover(M.sel, p.cell); return; }
      M.ficha = p.id; M.sel = mio() && p.owner === 0 && M.sel !== p.id && g.legalMoves(p.id).length ? p.id : null; U.snd('sel'); pintar(); return;
    }
    if (cs) { tocaCasilla(+cs.dataset.c); return; }
    if (!b) return;
    if (b.dataset.f) { M.ficha = b.dataset.f; pintar(); return; }
    const a = b.dataset.a;
    if (a === 'menu') menu();
    else if (a === 'carta') U.verCarta(g.piece(M.ficha).card);
    else if (a === 'deshacer' && mio() && g.puedeDeshacer()) { g.deshacer(); M.sel = null; pintar(); }
    else if (a === 'terminar' && mio() && g.puedeTerminar()) tras(g.pass());
  };
  $('ca-mision').onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-p]')) { e.preventDefault(); e.stopPropagation(); e.target.closest('[data-p]').dispatchEvent(new MouseEvent('click', { bubbles: true })); } };

  function mover(pid, cell) {
    const r = M.g.move(pid, cell); M.sel = null; M.aviso = '';
    if (r.type === 'combat') { U.snd('combate'); M.ultimo = r.session.pieces.slice(); pintar(); const g = M.g; M.t = setTimeout(() => { if (M && M.g === g) U.abrirCombate(r.session); }, 450); return; }
    U.snd('mover'); tras(r);
  }
  // después de cada acción (también al cerrar un combate, desde ui.js)
  function tras(r) {
    if (!M) return; const g = M.g; clearTimeout(M.t); M.sel = null;
    if (r.type !== 'again' && !g.s.over) { if (g.cur === 1) { M.queda--; M.plan = null; } } // acaba de terminar un turno mío
    pintar();
    if (g.s.over) { espera(() => (g.s.over.winner === 0 ? gana() : pierde(g.s.over.winner === 'draw' ? 'Han caído los dos líderes.' : 'Ha caído ' + nombre(g.leaderOf(0).card) + ', tu líder.')), 700); return; }
    if (g.cur === 1) { if (M.queda <= 0) { espera(() => pierde('Se han acabado los turnos.'), 700); return; } espera(rival, 800); }
  }
  function espera(f, ms) { const g = M.g; clearTimeout(M.t); M.t = setTimeout(() => { if (M && M.g === g) f(); }, calma() ? ms / 2 : ms); }
  // el rival juega la mejor respuesta que existe contra ti
  function rival() {
    const g = M.g; if (g.s.over || g.cur !== 1) return;
    if (!g.anyLegalMove(1)) { tras(g.pass()); return; }
    if (!M.plan) { M.prob.reset(); const s = M.prob.respuesta(estado(), M.queda); M.plan = s ? s[2].slice() : []; }
    const a = M.plan.shift(); if (!a) { tras(g.pass()); return; }
    mover(g.s.pieces[a[0]].id, a[1]);
  }
  function responder(s) { let v = null; try { v = S.responder(s); } catch (e) { console.warn(e); } return v == null ? window.IA.responderCombate(s, 2) : v; }

  function gana() {
    const { m, k } = M, p = leer(), nueva = !p.hechas.includes(m.id); if (nueva) p.hechas.push(m.id); guardar(p);
    U.snd('victoria');
    escena(m.despues, () => {
      mapa();
      const c = D.BYID[m.une], sig = misiones[k + 1];
      U.dialogo(c.name + ' se une a tu banda', '<button class="ca-une" data-une aria-label="Ver la carta"><img class="carta-grande" src="' + 'img/cartas/' + (window.I18N && window.I18N.lang === 'en' ? 'en/' : '') + c.id + '_g.webp" alt="Carta de ' + esc(c.name) + '"></button>' + (sig ? '' : '<p>Has terminado la noche 6.</p>'),
        sig ? [{ t: 'Ver el mapa' }, { t: 'Siguiente misión', primario: true, fn: () => escena(sig.antes, () => empezar(k + 1), sig) }] : [{ t: 'Ver el mapa', primario: true }]);
    }, m);
  }
  function pierde(por) {
    const { m, k } = M, p = leer(); p.fallos[m.id] = (p.fallos[m.id] || 0) + 1; guardar(p); U.snd('derrota');
    const f = p.fallos[m.id];
    U.dialogo('No ha salido', '<p>' + esc(por) + '</p>' + (f >= 2 ? '<p class="nota">Si te atascas, puedes pedir una pista.</p>' : ''),
      [{ t: 'Salir al mapa', fn: mapa }].concat(f >= 2 ? [{ t: 'Pista', fn: () => pista(k) }] : []).concat([{ t: 'Volver a intentarlo', primario: true, fn: () => empezar(k) }]));
  }
  function pista(k) { U.dialogo('Pista', '<p>' + esc(misiones[k].pista) + '</p>', [{ t: 'Volver a intentarlo', primario: true, fn: () => empezar(k) }]); }
  function menu() {
    if (!M) return; const k = M.k;
    U.dialogo('Menú', '', [{ t: 'Seguir jugando', primario: true }, { t: 'Empezar de nuevo', fn: () => empezar(k) }, { t: 'Pista', fn: () => U.dialogo('Pista', '<p>' + esc(misiones[k].pista) + '</p>', [{ t: 'Seguir jugando', primario: true }]) },
      { t: 'Ver los diálogos otra vez', fn: () => escena(misiones[k].antes, () => empezar(k), misiones[k]) }, { t: 'Salir al mapa', fn: mapa }]);
  }
  $('b-campana').onclick = mapa;
  window.CAMPANA = { mapa, empezar, tras, responder, menu, get estado() { return M; } };
})();
