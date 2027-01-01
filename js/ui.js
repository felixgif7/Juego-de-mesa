// Interfaz: pantallas, tablero en SVG, combate y cambio de turno.
{
  const D = window.DATOS, T = window.TABLERO, J = window.JUEGO, IDX = window.MOTOR.IDX;
  // zoom y desplazamiento del tablero 2D: pellizco o rueda para acercar, arrastrar con un dedo para mover
  const ZM = { s: 1, x: 0, y: 0, ptrs: new Map(), d0: 0, s0: 1, ini: null, movido: false };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // en inglés se usan las cartas con los textos traducidos (img/cartas/en/)
  const CARTAS = (window.I18N && I18N.lang === 'en') ? 'img/cartas/en/' : 'img/cartas/';
  const img = (id, mini) => CARTAS + id + (mini ? '_m' : '') + '.webp';
  const imgG = (id) => CARTAS + id + '_g.webp'; // versión grande y nítida para el combate
  const elColor = (el) => (D.ELEM_INFO[el] || {}).color || '#888';
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* nada */ } },
  };
  const KEY_AJ = 'jdm-ajustes', KEY_PART = 'jdm-partida', KEY_ON = 'jdm-online', KEY_CB = 'jdm-combate', KEY_DU = 'jdm-duelo';

  const TEMAS = {
    grafito: { anillos: ['#d9d6ce', '#ece9e2', '#34373b', '#5d6166', '#8c9199'], lateral: '#b2b3b7', spawn: '#efece4', linea: '#f4f3ef', muro: '#060606', borde: '#202225', img: 'img/tablero-grafito-plata.webp' },
    taupe: { anillos: ['#b08a78', '#a17c6b', '#3f3936', '#77706a', '#a8a09b'], lateral: '#c4bbb5', spawn: '#a47d6d', linea: '#f3eee9', muro: '#060606', borde: '#2c2522', img: 'img/tablero-taupe-gris.webp' },
  };

  // colores de las piezas: cuerpo y tinta del número de cada jugador
  const PIEZAS = {
    metal: { nombre: 'Metal claro y oscuro', cuerpo: ['#c9ccd1', '#3a3d44'], tinta: ['#1d1f23', '#eef0f3'], metal: 0.6 },
    bn: { nombre: 'Marfil y ébano', cuerpo: ['#efe9dc', '#1b1b1d'], tinta: ['#1b1b1d', '#efe9dc'], metal: 0.08 },
  };
  const S = Object.assign({ tema: 'grafito', pase: true, todo: false, vista3d: true, piezas: 'metal', tiempo: 120, balizas: true, amenazas: true, memoria: 'ayuda', memoriaV: 0, ordenEj: 'rol', ui: 'nueva', vibrar: true, riesgo: true, zurdo: false, camElev: null, camCerca: true }, store.get(KEY_AJ) || {});
  // los botones de claro/oscuro e idioma también tienen la clase .tema y dejaban el tema del tablero vacío (Felix, 26-dic)
  if (!TEMAS[S.tema]) S.tema = 'grafito';
  // Felix (28-dic): por defecto se ve lo ya revelado del rival. Los ajustes guardados antes llevaban «mesa» sin haberlo elegido: se pasan una sola vez
  if (S.memoriaV !== 1) { S.memoria = 'ayuda'; S.memoriaV = 1; }
  // tercer estudio de UX (25-dic): la interfaz nueva se puede apagar en Ajustes para volver a la de la fase A
  const nueva = () => S.ui !== 'anterior';
  const aplicarUi = () => { document.body.classList.toggle('ui-nueva', nueva()); document.body.classList.toggle('zurdo', !!S.zurdo); };
  if (!PIEZAS[S.piezas]) S.piezas = 'metal';
  const colorJ = (i) => PIEZAS[S.piezas].cuerpo[i];
  const tintaJ = (i) => PIEZAS[S.piezas].tinta[i];
  const HAY3D = !!(window.TABLERO3D && window.TABLERO3D.disponible());
  let b3d = null, vistaCam = null;
  const usa3d = () => HAY3D && S.vista3d;
  let game = null, sel = null, modo = null, sesion = null;

  function guardarAjustes() { store.set(KEY_AJ, { tema: S.tema, pase: S.pase, todo: S.todo, vista3d: S.vista3d, piezas: S.piezas, tiempo: S.tiempo, balizas: S.balizas, amenazas: S.amenazas, memoria: S.memoria, memoriaV: S.memoriaV, ordenEj: S.ordenEj, ui: S.ui, vibrar: S.vibrar, riesgo: S.riesgo, zurdo: S.zurdo, camElev: S.camElev, camCerca: S.camCerca }); }
  const SND = window.SONIDO || { fx() {}, musica() {}, ajustar() {}, conf: {} };
  const snd = (n, o) => SND.fx(n, o);
  function mostrar(id) {
    if (id !== 'partida' && typeof cerrarDock === 'function') cerrarDock();
    SND.musica(id === 'partida' && sesion ? 'combate' : 'tablero');
    if (id !== 'partida' && CO && CO.activo) cerrarColocar();
    cerrarPaginas();
    ['inicio', 'crear', 'ejercito', 'sorteo', 'partida', 'duelo'].forEach((s) => { $(s).hidden = s !== id; });
    const el = $(id); el.classList.remove('aparece'); void el.offsetWidth; el.classList.add('aparece');
    window.scrollTo(0, 0);
    if (id === 'inicio') pintarHero();
    if (id !== 'partida' && typeof tutoFin === 'function' && tuto.activo) tutoFin();
  }
  // portada: una criatura de cuerpo entero sobre el tablero y cuatro siluetas de otros elementos detrás, en los colores del logo
  function pintarHero() {
    const caja = $('hero-cartas'); if (!caja || !window.ARTE) return;
    const H = ARTE.HEROES, al = (l) => l[Math.floor(Math.random() * l.length)], todos = Object.keys(H);
    const id = al(todos.filter((x) => x !== pintarHero.ult && x !== 'nummo')), c = D.BYID[id]; if (!c) return;
    pintarHero.ult = id; caja.style.setProperty('--hr', H[id][0] / H[id][1]); caja.classList.toggle('ancha', H[id][0] > H[id][1] * 1.15);
    const sil = ['termico', 'astral', 'acuatico', 'naturaleza'].map((p, k) => {
      const x = al(todos.filter((i) => ARTE.pal(i) === p && i !== id && !/^(alux|mavka|astrion|volcuga|exaeld|hesper|nummo|rahu|sukra|seki|ovda|yaksha|luis|yara)$/.test(i)));
      return '<i class="sil s' + k + '" style="--r:' + (H[x][0] / H[x][1]).toFixed(3) + ';--m:url(img/pj/p/' + x + '.webp' + ARTE.V + ')"></i>';
    }).join('');
    caja.innerHTML = '<div class="suelo"><svg viewBox="-100 -100 200 200" aria-hidden="true">' + [96, 78, 60, 42, 24].map((r, k) => '<circle r="' + r + '" class="a' + k + '"/>').join('') +
      Array.from({ length: 24 }, (_, k) => { const t = k * Math.PI / 12, r = k % 2 ? 42 : 24; return '<path d="M' + (Math.cos(t) * r).toFixed(1) + ' ' + (Math.sin(t) * r).toFixed(1) + 'L' + (Math.cos(t) * 96).toFixed(1) + ' ' + (Math.sin(t) * 96).toFixed(1) + '"/>'; }).join('') + '</svg></div>' +
      sil + '<button class="hero-pieza" data-ver="' + id + '" title="Ver la carta" aria-label="' + esc(c.name) + '">' + ARTE.heroe(id) + '</button>';
    caja.onclick = (e) => { const b = e.target.closest('[data-ver]'); if (b) verCarta(b.dataset.ver); };
  }
  function aplicarTema() {
    document.body.dataset.tema = S.tema;
    document.querySelectorAll('.tema[data-tema]').forEach((b) => b.classList.toggle('activo', b.dataset.tema === S.tema));
    if (game) dibujarTablero();
  }

  // ------------------------------------------------------------------ diálogo genérico y pase de dispositivo
  function dialogo(titulo, cuerpoHtml, botones, onRender) {
    $('dialogo').classList.remove('es-victoria', 'es-carta'); delete $('dialogo').dataset.pal;
    $('dl-titulo').textContent = titulo;
    $('dl-cuerpo').innerHTML = cuerpoHtml; $('dl-cuerpo').onclick = null;
    const bb = $('dl-botones'); bb.innerHTML = '';
    (botones || []).forEach((b) => {
      const el = document.createElement('button'); el.textContent = b.t; if (b.primario) el.className = 'primario'; if (b.peligro) el.className = 'peligro';
      el.onclick = () => { if (!b.mantener) $('dialogo').hidden = true; if (b.fn) b.fn(); };
      bb.appendChild(el);
    });
    $('dialogo').hidden = false;
    if (onRender) onRender($('dl-cuerpo'));
  }
  // HP y SPD dentro de una explosión, como en las cartas
  const hpspd = (c) => '<div class="stats">' + (c.hp == null ? '<span class="pum largo">Copia al rival</span>' : '<span class="pum">HP ' + c.hp + '</span><span class="pum">SPD ' + c.spd + '</span>') + '</div>';
  function verCarta(id) {
    snd('carta');
    const c = D.BYID[id];
    dialogo(c.name, '<img class="carta-grande" src="' + imgG(id) + '" alt="Carta de ' + esc(c.name) + '"><p class="nota lupa-pista">Pasa el ratón o desliza el dedo por la carta para leer la letra pequeña.</p>', [{ t: 'Cerrar', primario: true }]);
    $('dialogo').classList.add('es-carta'); if (window.ARTE) { $('dialogo').dataset.pal = ARTE.PAL[c.el]; if (window.BOC) BOC.todo(); }
  }
  function pase(titulo, texto, sub, fn, jugador) {
    $('pa-titulo').textContent = titulo; $('pa-texto').textContent = texto || ''; $('pa-sub').textContent = sub || 'Cambio de turno';
    const caja = $('pase');
    if (jugador != null) { caja.style.setProperty('--jc', colorJ(jugador)); $('pa-ficha').innerHTML = '<span class="pa-pieza" style="background:' + colorJ(jugador) + '"></span>'; }
    else { caja.style.removeProperty('--jc'); $('pa-ficha').innerHTML = ''; }
    caja.hidden = false; caja.classList.remove('aparece'); void caja.offsetWidth; caja.classList.add('aparece');
    $('pa-ok').onclick = () => { caja.hidden = true; if (fn) fn(); };
    $('pa-ok').focus();
  }
  // en el cambio de turno: lo que hizo el rival, con lo que es público (lo mismo que dice el registro)
  function resumenRival() {
    const t = game.s.turnNo - 1, rival = 1 - game.cur;
    const ls = game.s.log.filter((l) => l.n === t && l.p === rival && !/termina su turno|Empieza/.test(l.t)).slice(-3);
    if (!ls.length) return;
    $('pa-texto').innerHTML = esc($('pa-texto').textContent) + '<span class="pa-resumen">' + ls.map((l) => '<span>' + esc(l.t) + '</span>').join('') + '</span>';
  }
  // aviso breve de a quién le toca
  function bannerTurno(texto, jugador) {
    const b = $('banner-turno');
    b.innerHTML = '<span class="bola" style="background:' + colorJ(jugador) + '"></span><span>' + esc(texto) + '</span>';
    snd('turno');
    b.hidden = false; b.classList.remove('sale'); void b.offsetWidth; b.classList.add('sale');
    clearTimeout(bannerTurno.t); bannerTurno.t = setTimeout(() => { b.hidden = true; }, 1900);
  }

  // ------------------------------------------------------------------ inicio
  document.querySelectorAll('.tema[data-tema]').forEach((b) => { b.onclick = () => { S.tema = b.dataset.tema; guardarAjustes(); aplicarTema(); }; });
  function pintarPiezasAjuste() {
    $('a-piezas').innerHTML = Object.keys(PIEZAS).map((k) => '<button class="tema' + (S.piezas === k ? ' activo' : '') + '" data-piezas="' + k + '"><span class="muestra-p" style="background:' + PIEZAS[k].cuerpo[0] + '"></span><span class="muestra-p" style="background:' + PIEZAS[k].cuerpo[1] + '"></span>' + PIEZAS[k].nombre + '</button>').join('');
  }
  $('a-piezas').onclick = (e) => {
    const b = e.target.closest('[data-piezas]'); if (!b) return;
    S.piezas = b.dataset.piezas; guardarAjustes(); pintarPiezasAjuste();
    if (b3d) b3d.setColores(PIEZAS[S.piezas]);
    if (game) renderPartida();
  };
  pintarPiezasAjuste();
  $('a-pase').checked = S.pase; $('a-todo').checked = S.todo;
  $('a-pase').onchange = (e) => { S.pase = e.target.checked; guardarAjustes(); };
  // crear partida (Felix, 1-ene): primero contra quién se juega y después el modo; al pulsar el modo se sigue adelante
  const CREAR = { quien: null };
  const QUIEN = { ia: 'Contra la máquina', dos: 'Dos jugadores', online: 'Jugar online' };
  function pasoCrear(quien) {
    document.querySelectorAll('.cr-heroe img[loading=lazy]').forEach((i) => { i.loading = 'eager'; }); // los personajes del paso siguiente ya están listos
    CREAR.quien = quien;
    $('cr-quien').hidden = !!quien; $('cr-modos').hidden = !quien;
    $('cr-titulo').textContent = quien ? QUIEN[quien] : 'Crear partida';
    $('cr-unirse').hidden = quien !== 'online'; $('cr-tiempo').hidden = quien === 'online'; // online siempre son 2 minutos
    $('cr-modos-tit').textContent = quien === 'online' ? 'Crear una sala: elige el modo' : 'Elige el modo';
    pintarModo(); window.scrollTo(0, 0);
  }
  function pintarModo() {
    const du = !!S.duelo, ra = !du && !!S.rapido, marca = (id, si) => $(id).classList.toggle('activo', si); // el último que se jugó
    marca('m-balizas', !du && !ra && !!S.balizas); marca('m-clasico', !du && !ra && !S.balizas); marca('m-rapido', ra); marca('m-duelo', du);
  }
  function elegirModo(m) {
    if (m === 'balizas' || m === 'clasico') S.balizas = m === 'balizas';
    S.rapido = m === 'rapido'; S.duelo = m === 'duelo'; guardarAjustes(); pintarModo(); snd('sel');
    if (CREAR.quien === 'ia') elegirNivel();
    else if (CREAR.quien === 'online') abrirOnline('crear');
    else if (S.duelo) sorteoDuelo(null); else empezarEjercitos();
  }
  ['balizas', 'clasico', 'rapido', 'duelo'].forEach((m) => { $('m-' + m).onclick = () => elegirModo(m); });
  pintarModo();
  $('a-tiempo').value = String(S.tiempo); $('a-tiempo').onchange = (e) => { S.tiempo = +e.target.value; guardarAjustes(); };
  $('a-amenazas').checked = S.amenazas !== false;
  $('a-memoria').checked = S.memoria === 'ayuda';
  $('a-memoria').onchange = (e) => { S.memoria = e.target.checked ? 'ayuda' : 'mesa'; guardarAjustes(); };
  $('a-amenazas').onchange = (e) => { S.amenazas = e.target.checked; guardarAjustes(); };
  $('a-ui').checked = nueva(); $('a-vibrar').checked = S.vibrar !== false; $('a-riesgo').checked = S.riesgo !== false;
  $('a-ui').onchange = (e) => { S.ui = e.target.checked ? 'nueva' : 'anterior'; guardarAjustes(); aplicarUi(); if (game && !$('partida').hidden) renderPartida(); };
  $('a-vibrar').onchange = (e) => { S.vibrar = e.target.checked; guardarAjustes(); };
  $('a-riesgo').onchange = (e) => { S.riesgo = e.target.checked; guardarAjustes(); };
  // informe de errores (25-dic): lo apuntado por el registro de index.html, con botón para copiarlo
  $('a-err-ver').onclick = () => {
    let l = []; try { l = JSON.parse(localStorage.getItem('jdm-errores') || '[]'); } catch (e) { /* nada */ }
    const txt = l.length ? l.map((x) => new Date(x.t).toLocaleString() + ' · v' + x.v + ' · ' + x.p + ' · ' + x.w + '\n' + x.m).join('\n\n') : '';
    dialogo('Informe de errores', l.length ? '<p class="nota">' + l.length + (l.length === 1 ? ' error apuntado' : ' errores apuntados') + '. Cópialo y envíamelo.</p><textarea id="err-txt" readonly rows="10" style="width:100%;font:12px monospace">' + esc(txt) + '</textarea>' : '<p>No hay ningún error apuntado.</p>',
      l.length ? [{ t: 'Borrar', fn: () => { localStorage.removeItem('jdm-errores'); } }, { t: 'Copiar', primario: true, fn: () => { const t = $('err-txt'); try { navigator.clipboard.writeText(txt).then(() => toast('Copiado'), () => {}); } catch (e) { if (t) { t.select(); document.execCommand('copy'); } } } }] : [{ t: 'Cerrar', primario: true }]);
  };
  // cámara 3D (Felix, 26-dic): ángulo a gusto y cámara cercana a tu lado; también se cambia con dos dedos (arriba y abajo) o con el ratón
  const ELEV_DEF = 0.56, ELEV_R = [0.34, 1.35];
  function pintarCamAjuste() { const v = S.camElev == null ? ELEV_DEF : S.camElev; $('a-cam-elev').value = Math.round((v - ELEV_R[0]) / (ELEV_R[1] - ELEV_R[0]) * 100); $('a-cam-cerca').checked = S.camCerca !== false; }
  pintarCamAjuste();
  $('a-cam-elev').oninput = (e) => { S.camElev = Math.round((ELEV_R[0] + (ELEV_R[1] - ELEV_R[0]) * e.target.value / 100) * 100) / 100; guardarAjustes(); if (b3d) b3d.setCamara({ elev: S.camElev }); };
  $('a-cam-cerca').onchange = (e) => { S.camCerca = e.target.checked; guardarAjustes(); if (b3d) b3d.setCamara({ cerca: S.camCerca }); };
  $('a-cam-def').onclick = () => { S.camElev = null; S.camCerca = true; guardarAjustes(); pintarCamAjuste(); if (b3d) b3d.setCamara({ elev: null, cerca: true }); };
  $('a-zurdo').checked = !!S.zurdo; $('a-zurdo').onchange = (e) => { S.zurdo = e.target.checked; guardarAjustes(); aplicarUi(); };
  aplicarUi();
  $('a-todo').onchange = (e) => { S.todo = e.target.checked; guardarAjustes(); if (game) renderPartida(); };
  $('b-jugar').onclick = () => { snd('sel'); pasoCrear(null); mostrar('crear'); };
  // páginas a pantalla completa: Ajustes y Cómo se juega (se abren encima de la portada o de la partida)
  function abrirPagina(id) {
    snd('sel');
    if (id === 'reglas') { if (game && game.duelo && (!$('duelo').hidden || !$('combate').hidden)) RG.tab = 'duelo'; else if (game && game.rapido && !$('partida').hidden) RG.tab = 'rapido'; else if (RG.tab === 'duelo' || RG.tab === 'rapido') RG.tab = 'reglas'; pintarReglas(); }
    $(id).hidden = false; $(id).scrollTop = 0;
  }
  function cerrarPaginas() { $('ajustes').hidden = true; $('reglas').hidden = true; }
  $('b-ajustes').onclick = () => abrirPagina('ajustes');
  $('b-reglas').onclick = () => abrirPagina('reglas');
  $('aj-cerrar').onclick = () => { $('ajustes').hidden = true; if (game && !$('partida').hidden) renderPartida(); };
  $('rg-cerrar').onclick = () => { $('reglas').hidden = true; };
  const RG = { tab: 'reglas', filtro: 'Todos' };
  function pintarReglas() {
    $('rg-reglas').hidden = RG.tab !== 'reglas'; $('rg-cartas').hidden = RG.tab !== 'cartas'; $('rg-duelo').hidden = RG.tab !== 'duelo'; $('rg-rapido').hidden = RG.tab !== 'rapido';
    $('reglas').querySelectorAll('[data-rg]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.rg === RG.tab)));
    // las condiciones del modo con balizas solo se marcan como activas si es el modo elegido
    const conB = game && !$('partida').hidden ? !!(game.balizas && game.balizas().length) : !!S.balizas;
    $('reglas').classList.toggle('sin-balizas', !conB);
    $('reglas').querySelectorAll('[data-el]').forEach((e) => { e.className = 'rg-el'; e.style.setProperty('--ec', elColor(e.dataset.el)); e.style.backgroundImage = 'url(' + elImg(e.dataset.el) + ')'; });
    if (RG.tab !== 'cartas') return;
    $('rg-filtros').innerHTML = ['Todos'].concat(D.ELEMS).map((f) => '<button data-rf="' + esc(f) + '" aria-label="' + esc(f) + '" title="' + esc(f) + '" class="' + (RG.filtro === f ? 'activo' : '') + '">' + (f === 'Todos' ? '' : chipEl(f)) + '<span>' + esc(f) + '</span></button>').join('');
    $('rg-lista').innerHTML = D.CHARS.filter((c) => RG.filtro === 'Todos' || c.el === RG.filtro).map((c) => {
      const tipo = (m) => m.el === 'T' ? c.el : m.el === 'C' ? 'Común' : 'sin tipo';
      const movs = (c.moves || []).map((m) => {
        const d = [];
        if (m.pw) d.push((m.hits > 1 ? m.hits + ' × ' : '') + m.pw + ' PT');
        if (m.heal) d.push('cura ' + m.heal);
        d.push(m.nm ? 'nunca falla' : 'precisión ' + m.acc + '/6');
        if (m.pw) d.push(tipo(m));
        if (m.prio) d.push('prioridad');
        if (m.uses) d.push(m.uses === 1 ? '1 uso' : m.uses + ' usos');
        return '<li><b>' + esc(m.name) + '</b> <span>' + esc(d.join(' · ')) + '</span>' + (m.txt ? '<small>' + esc(m.txt) + '</small>' : '') + '</li>';
      }).join('');
      return '<article class="rg-carta"><img src="' + img(c.id, true) + '" alt="Carta de ' + esc(c.name) + '" loading="lazy" data-ver="' + c.id + '"><div class="rg-txt"><h4>' + esc(c.name) + '</h4>' +
        '<div class="rol">' + chipEl(c.el) + '' + esc(c.el) + ' · ' + esc(c.rol) + '</div>' +
        hpspd(c) +
        (c.abTxt ? '<p class="cb-hab"><b>Habilidad:</b> ' + esc(c.abTxt) + '</p>' : '') + (movs ? '<ul class="cb-movs">' + movs + '</ul>' : '') + '</div></article>';
    }).join('');
  }
  $('reglas').addEventListener('click', (e) => {
    const t = e.target.closest('[data-rg]'); if (t) { RG.tab = t.dataset.rg; pintarReglas(); return; }
    const f = e.target.closest('[data-rf]'); if (f) { RG.filtro = f.dataset.rf; pintarReglas(); return; }
    const v = e.target.closest('[data-ver]'); if (v) verCarta(v.dataset.ver);
  });
  $('cr-volver').onclick = () => { if (CREAR.quien) pasoCrear(null); else mostrar('inicio'); };
  $('b-nueva').onclick = () => { snd('sel'); pasoCrear('dos'); };
  $('b-ia').onclick = () => { snd('sel'); pasoCrear('ia'); };
  $('b-online').onclick = () => { snd('sel'); pasoCrear('online'); };
  $('b-unirse').onclick = () => abrirOnline('unir');
  $('b-tuto').onclick = () => { EJ.online = false; tutoEmpezar(); };
  $('b-continuar-on').onclick = () => { const so = store.get(KEY_ON); if (so) volverSala(so); };
  function elegirNivel() {
    let ult = store.get('jdm-ia-nivel') || 'normal'; if (S.duelo && ult === 'maestra') ult = 'dificil'; // la Maestra no ha aprendido el Duelo
    const PN = { facil: 'naturaleza', normal: 'acuatico', dificil: 'astral', maestra: 'termico' };
    const op = (k, t, d) => '<button data-pal="' + PN[k] + '" class="nivel-ia' + (ult === k ? ' activo' : '') + '" data-nivel="' + k + '"><span class="cr-txt"><b>' + t + '</b><small>' + d + '</small></span><i class="cr-heroe" aria-hidden="true">' + ARTE.heroe({ facil: 'pitsen', normal: 'vetal', dificil: 'sukra', maestra: 'onibi' }[k], true) + '</i></button>';
    dialogo('Jugar contra la máquina', S.duelo ? '<p>Elige la dificultad.</p><div class="niveles-ia">' + op('facil', 'Fácil', 'Se despista a menudo. Para aprender.') + op('normal', 'Normal', 'Elige bien sus cartas y calcula sus ataques.') + op('dificil', 'Difícil', 'Simula cada combate antes de decidir.') + '</div>' : S.rapido ? '<p>Elige la dificultad. Después eliges un equipo preparado o haces el tuyo.</p><div class="niveles-ia">' + op('facil', 'Fácil', 'Se despista a menudo. Para aprender.') + op('normal', 'Normal', 'Calcula sus ataques y protege a su líder.') + op('dificil', 'Difícil', 'Simula cada combate antes de decidir.') + op('maestra', 'Maestra', 'Ha aprendido sola, jugando miles de partidas.') + '</div><label class="chk"><input type="checkbox" id="ia-azar"> Empezar ya con un equipo preparado</label>' : '<p>Elige la dificultad. Después formas tu ejército.</p><div class="niveles-ia">' +
      op('facil', 'Fácil', 'Se despista a menudo. Para aprender.') + op('normal', 'Normal', 'Calcula sus ataques y protege a su líder.') + op('dificil', 'Difícil', 'Simula cada combate antes de decidir y forma un ejército fuerte.') + op('maestra', 'Maestra', 'Ha aprendido sola, jugando miles de partidas.') + '</div>' +
      '<label class="chk"><input type="checkbox" id="ia-azar"> Mi ejército también al azar (empezar ya)</label>', [{ t: 'Cancelar' }], (el) => {
      el.querySelector('.niveles-ia').onclick = (e) => {
        const b = e.target.closest('[data-nivel]'); if (!b) return;
        const nv = b.dataset.nivel;
        if (nv === 'maestra' && !window.IA2.lista(!!S.rapido)) { if (b.disabled) return; b.disabled = true; b.querySelector('small').textContent = 'Cargando…'; cargarMaestra(!!S.rapido).then(() => { b.disabled = false; if (!$('dialogo').hidden && b.isConnected) b.click(); }, () => { b.disabled = false; b.querySelector('small').textContent = 'No se ha podido cargar. Vuelve a intentarlo.'; }); return; }
        store.set('jdm-ia-nivel', nv);
        $('dialogo').hidden = true;
        if (S.duelo) { sorteoDuelo(nv); return; }
        if ($('ia-azar').checked) {
          EJ.ia = nv; EJ.online = false; EJ.rapido = !!S.rapido;
          EJ.players = [EJ.rapido ? ejercitoPreparado('Jugador', 'normal') : ejercitoAzar('Jugador'), ejercitoMaquina(nv)];
          irSorteo();
        } else empezarEjercitos(nv);
      };
    });
  }
  $('b-continuar').onclick = () => {
    const sv = store.get(KEY_PART);
    if (!sv) return;
    game = J.Game.load(sv); sel = null; modo = null; CBG = null;
    if (retomarCombate(sv)) return;
    mostrar('partida'); dibujarTablero(); inicioTurno();
  };
  $('b-continuar-du').onclick = () => continuarDuelo();
  function refrescarInicio() {
    const sv = store.get(KEY_PART); $('b-continuar').hidden = !(sv && !sv.over);
    const du = store.get(KEY_DU); $('b-continuar-du').hidden = !(du && du.acts);
    const so = store.get(KEY_ON); $('b-continuar-on').hidden = !(so && so.code);
    if (so && so.code) $('b-continuar-on').textContent = 'Volver a la sala online ' + so.code;
  }

  // ------------------------------------------------------------------ ejército
  const EJ = { i: 0, players: [], sel: null, filtro: 'Todos' };
  // criaturas por jugador: 16, u 8 en el modo rápido
  const NP = () => (EJ.rapido ? 8 : 16);
  function nuevoJugador(name) { return { name: name, army: new Array(NP()).fill(null), leaderNum: null, ocult: {}, sukraX: null }; }
  function ejercitoAzar(name) {
    const p = nuevoJugador(name);
    p.army = J.randomArmy(null, NP());
    p.leaderNum = 1 + Math.floor(Math.random() * NP());
    completarExtras(p);
    return p;
  }
  // hay dos: la del juego completo y la del modo rápido, cada una en su archivo
  const cargarMaestra = (rapido) => window.IA2.cargar('js/ia_maestra' + (rapido ? '_rapido' : '') + '.json?v=' + window.__VER, rapido);
  // la inteligencia de cada nivel; si la maestra no se ha podido cargar, juega la difícil
  if (window.IA2) window.IA2.OPC.busca = 16;
  const maestra = (nivel, rapido) => nivel === 'maestra' && window.IA2.lista(!!rapido);
  const nivelIA = (nivel) => (nivel === 'maestra' ? 'dificil' : nivel);
  // modo rápido: uno de los equipos preparados, con las piezas barajadas
  function ejercitoPreparado(name, nivel) {
    const p = nuevoJugador(name), l = J.PREPARADOS[Math.floor(Math.random() * J.PREPARADOS.length)].army.slice();
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    p.army = l; p.leaderNum = window.IA.liderSugerido(l, nivelIA(nivel));
    if (maestra(nivel, true)) { const z = window.IA2.preparar(1, l, 0.1, 60, true); p.army = z.army; p.leaderNum = z.leaderNum; }
    completarExtras(p);
    return p;
  }
  function ejercitoMaquina(nivel) {
    if (EJ.rapido) return ejercitoPreparado('Máquina', nivel);
    const m = ejercitoAzar('Máquina');
    if (maestra(nivel)) { window.TABLERO.usar(false); const z = window.IA2.preparar(1, window.IA2.equipo(0.08), 0.1, 60); m.army = z.army; m.leaderNum = z.leaderNum; m.ocult = {}; completarExtras(m); return m; }
    nivel = nivelIA(nivel);
    const fuerte = window.IA.ejercito(nivel);
    if (fuerte) { m.army = fuerte; m.ocult = {}; completarExtras(m); }
    m.leaderNum = window.IA.liderSugerido(m.army, nivel);
    return m;
  }
  function completarExtras(p) {
    // en el modo rápido el rival conoce tus 8 criaturas: la carta falsa de Ocultismo sale de tu propio equipo
    const otra = (no) => { const l = D.CHARS.filter((c) => c.id !== no && (!EJ.rapido || no === 'sukra' || p.army.filter(Boolean).length < 2 || p.army.includes(c.id))); return l[Math.floor(Math.random() * l.length)].id; };
    p.army.forEach((c, k) => {
      if ((c === 'sango' || c === 'atar') && (!p.ocult[k + 1] || (EJ.rapido && !p.army.includes(p.ocult[k + 1])))) p.ocult[k + 1] = otra(c);
    });
    Object.keys(p.ocult).forEach((n) => { const c = p.army[n - 1]; if (c !== 'sango' && c !== 'atar') delete p.ocult[n]; });
    if (p.army.includes('sukra') && !p.sukraX) p.sukraX = otra('sukra');
  }
  function empezarEjercitos(nivelIA) {
    EJ.ia = nivelIA || null; EJ.online = false; EJ.rapido = !!S.rapido;
    EJ.players = [nuevoJugador(EJ.ia ? 'Jugador' : 'Jugador 1'), nuevoJugador(EJ.ia ? 'Máquina' : 'Jugador 2')];
    EJ.i = 0; EJ.sel = null;
    mostrar('ejercito'); renderEj();
  }
  function renderEj() {
    const p = EJ.players[EJ.i], NT = NP();
    $('ej-prep').hidden = !EJ.rapido;
    if (EJ.rapido) $('ej-prep').innerHTML = '<span>Equipos preparados</span>' + J.PREPARADOS.map((e) => '<button data-prep="' + e.id + '" class="' + (e.army.every((id) => p.army.includes(id)) ? 'activo' : '') + '">' + esc(e.nombre) + '</button>').join('') + J.PREPARADOS.filter((e) => e.army.every((id) => p.army.includes(id))).map((e) => '<p>' + esc(e.estrategia) + '</p>').join('');
    $('ej-max').textContent = NT; $('ej-tira').classList.toggle('ocho', NT === 8);
    $('ej-ayuda').textContent = EJ.rapido ? 'Usa un equipo preparado, cámbialo o haz el tuyo con 8 criaturas. Pulsa la corona para elegir a tu líder. El rival verá qué criaturas llevas, pero no en qué pieza va cada una ni quién es tu líder.' : 'Toca una carta para añadirla y mantenla pulsada para verla en grande. Elige 16 criaturas y pulsa la corona para elegir a tu líder. Después las colocarás sobre tus piezas viendo el tablero.';
    const titEj = EJ.online && ON ? 'Tu ejército · sala ' + ON.code : EJ.ia ? 'Tu ejército contra la máquina (' + (EJ.ia === 'facil' ? 'fácil' : EJ.ia === 'dificil' ? 'difícil' : EJ.ia === 'maestra' ? 'maestra' : 'normal') + ')' : 'Ejército de ' + p.name;
    $('ej-titulo').textContent = EJ.online || EJ.ia ? 'Tu ejército' : p.name; $('ej-titulo').setAttribute('aria-label', titEj);
    $('ej-nombre').value = p.name;
    const filtros = ['Todos'].concat(D.ELEMS);
    $('ej-filtros').innerHTML = filtros.map((f) => '<button data-f="' + esc(f) + '" class="' + (EJ.filtro === f ? 'activo' : '') + '" aria-label="' + esc(f) + '" title="' + esc(f) + '">' + (f === 'Todos' ? '' : chipEl(f)) + '<span>' + esc(f) + '</span></button>').join('');
    const lista = D.CHARS.filter((c) => EJ.filtro === 'Todos' || c.el === EJ.filtro);
    // interfaz nueva: las cartas se agrupan por rol o por elemento (Felix, 31-dic), con un título por grupo
    const ROLES = ['Atacante', 'Mixto', 'Tanque', 'Explorador', 'Especial'];
    const rolDe = (c) => String(c.rol).replace(/\s*\d+$/, '');
    const porEl = S.ordenEj === 'elemento', grupoDe = (c) => (porEl ? c.el : rolDe(c));
    const nRol = (c) => ROLES.indexOf(rolDe(c)), nEl = (c) => D.ELEMS.indexOf(c.el);
    if (nueva()) lista.sort((x, y) => (porEl ? nEl(x) - nEl(y) || nRol(x) - nRol(y) : nRol(x) - nRol(y) || nEl(x) - nEl(y)));
    $('ej-orden').querySelectorAll('[data-o]').forEach((b) => { const a = (b.dataset.o === 'elemento') === porEl; b.classList.toggle('activo', a); b.setAttribute('aria-pressed', String(a)); });
    let grupoAnt = null;
    $('ej-cartas').innerHTML = lista.map((c) => {
      const g = grupoDe(c), tit = nueva() && g !== grupoAnt ? '<h4 class="ej-rol">' + (porEl ? chipEl(g) : '') + '<span>' + esc(g) + '</span></h4>' : ''; grupoAnt = g;
      return tit + cartaEj(c);
    }).join('');
    function cartaEj(c) {
      const k = p.army.indexOf(c.id);
      return '<div class="carta-mini' + (k >= 0 ? ' elegida' : '') + '" data-id="' + c.id + '" data-num="' + (k + 1) + '" role="button" tabindex="0" aria-pressed="' + (k >= 0) + '">' +
        '<img src="' + img(c.id, true) + '" alt="" loading="lazy"><div class="pie"><b>' + esc(c.name) + '</b>' + chipEl(c.el) + '' + esc(c.rol) +
        '<br>' + (c.hp == null ? 'copia al rival' : 'HP ' + c.hp + ' · SPD ' + c.spd) + (c.abTxt ? '<small class="hab-linea" title="' + esc(c.abTxt) + '">' + esc(c.abTxt) + '</small>' : '') + '</div><button class="lupa" data-ver="' + c.id + '" aria-label="Ver la carta">+</button></div>';
    }
    const n = p.army.filter(Boolean).length; $('ej-cartas').classList.toggle('completo', n === p.army.length);
    // medidor: cuántas cartas de cada rol llevas y cuántas son inmunes a cada tipo de ataque por su elemento
    if (nueva() && n) {
      const elegidas = p.army.filter(Boolean).map((id) => D.BYID[id]);
      const roles = ROLES.map((r) => [r, elegidas.filter((c) => rolDe(c) === r).length]).filter((x) => x[1]);
      const media = (k) => Math.round(elegidas.reduce((a, c) => a + c[k], 0) / elegidas.length);
      const inm = D.ELEMS.map((e) => [e, elegidas.filter((c) => D.BEATS[c.el] === e).length]);
      $('ej-medidor').innerHTML = '<div class="em-fila">' + roles.map((x) => '<span>' + esc(x[0]) + ' <b>' + x[1] + '</b></span>').join('') + '</div>' +
        '<div class="em-fila" title="Cartas inmunes a los ataques de cada tipo por su elemento">Inmunes a ' + inm.map((x) => '<span class="' + (x[1] ? '' : 'cero') + '">' + chipEl(x[0]) + '<b>' + x[1] + '</b></span>').join('') + '</div>' +
        '<div class="em-fila"><span>De media</span><span>HP <b>' + media('hp') + '</b></span><span>SPD <b>' + media('spd') + '</b></span></div>';
      $('ej-medidor').hidden = false;
    } else $('ej-medidor').hidden = true;
    $('ej-cuenta').textContent = n; $('ej-cuenta').closest('.ej-cab').classList.toggle('lista', n === NT && !!p.leaderNum);
    $('ej-huecos').innerHTML = p.army.map((id, k) => {
      const c = id ? D.BYID[id] : null;
      return '<li class="hueco' + (EJ.sel === k ? ' sel' : '') + '" data-k="' + k + '"><span class="n">' + (k + 1) + '</span>' +
        (c ? ARTE.cara(id, 1, 1.15) + '<span>' + esc(c.name) + '<br><small class="nota">' + esc(c.rol) + '</small></span>' : '<span></span><span class="vacío">vacío</span>') +
        '<button class="lider' + (p.leaderNum === k + 1 ? ' si' : '') + '" data-lider="' + k + '" aria-label="Elegir líder" title="Líder">♛</button>' +
        '<button data-quitar="' + k + '" aria-label="Quitar"' + (c ? '' : ' disabled') + '>×</button></li>';
    }).join('');
    completarExtras(p);
    let extra = '';
    p.army.forEach((id, k) => {
      if (id === 'sango' || id === 'atar') {
        extra += '<label>Ocultismo de la pieza ' + (k + 1) + ' (' + D.BYID[id].name + '): carta que mostrará<select data-ocult="' + (k + 1) + '">' +
          D.CHARS.filter((c) => c.id !== id && (!EJ.rapido || p.army.includes(c.id))).map((c) => '<option value="' + c.id + '"' + (p.ocult[k + 1] === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select></label>';
      }
    });
    if (p.army.includes('sukra')) {
      extra += '<label>Carta «x» de Sukra: si Sukra gana un combate y el rival tiene esta carta, esa pieza cae (salvo el líder)<select data-sukra="1">' +
        D.CHARS.map((c) => '<option value="' + c.id + '"' + (p.sukraX === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select></label>';
    }
    $('ej-extra').innerHTML = extra;
    const listo = n === NT && p.leaderNum && p.army[p.leaderNum - 1];
    $('ej-estado').textContent = n < NT ? 'elige ' + (NT - n) + ' más' : (listo ? 'listo' : 'elige a tu líder con la corona');
    $('ej-listo').disabled = !listo;
    // el botón dice lo que falta (estudio de UX, 25-dic)
    $('ej-listo').textContent = n < NT ? (NT - n === 1 ? 'Falta 1 carta' : 'Faltan ' + (NT - n) + ' cartas') : listo ? 'Listo' : 'Elige a tu líder';
    $('ej-listo2').disabled = !listo; $('ej-listo2').textContent = n === NT && !listo ? 'Elige líder' : 'Listo';
    $('ej-huecos').classList.toggle('pide-lider', n === NT && !listo);
    $('ej-tira').classList.toggle('pide-lider', n === NT && !listo);
    $('ej-volver').hidden = !!EJ.online;
    // tira fija del móvil: las 16 miniaturas y la corona del líder
    $('ej-tira').innerHTML = p.army.map((id, k) => '<button class="et' + (id ? '' : ' vacio') + (p.leaderNum === k + 1 ? ' lider' : '') + '" data-et="' + k + '" title="' + esc('Pieza ' + (k + 1) + (id ? ': ' + D.BYID[id].name : '')) + '">' + (id ? ARTE.cara(id, 1, 1.15) : '') + '<span>' + (k + 1) + '</span></button>').join('');
    const tira = $('ej-tira'), ult = tira.children[Math.min(NT, p.army.reduce((m, id, k) => id ? k + 1 : m, 0) + 1) - 1];
    if (ult && tira.scrollWidth > tira.clientWidth + 1) tira.scrollLeft = ult.offsetLeft + ult.offsetWidth - tira.clientWidth + 4;
  }
  function listaEj(abrir) { const a = abrir == null ? !$('ej-huecos').closest('.mi-ejercito').classList.contains('abierto') : abrir; $('ej-huecos').closest('.mi-ejercito').classList.toggle('abierto', a); $('ej-abrir').setAttribute('aria-expanded', String(a)); $('ej-abrir').textContent = a ? 'Cerrar lista' : 'Ver lista'; }
  $('ej-abrir').onclick = () => listaEj();
  $('ej-listo2').onclick = () => $('ej-listo').click();
  $('ej-tira').onclick = (e) => { if (e.target.closest('[data-et]')) listaEj(true); };
  $('ej-volver').onclick = () => mostrar('crear');
  $('ej-prep').onclick = (e) => {
    const b = e.target.closest('[data-prep]'); if (!b) return;
    const q = J.PREPARADOS.find((x) => x.id === b.dataset.prep), p = EJ.players[EJ.i];
    Object.assign(p, { army: q.army.slice(), leaderNum: q.lider ? q.army.indexOf(q.lider) + 1 : null, ocult: {}, sukraX: null });
    EJ.sel = null; snd('sel'); renderEj(); toast('Equipo «' + q.nombre + '» listo para usar o cambiar');
  };
  $('ej-filtros').onclick = (e) => { const b = e.target.closest('[data-f]'); if (b) { EJ.filtro = b.dataset.f; if (window.PUNK) PUNK.filtro(EJ.filtro); renderEj(); } };
  $('ej-orden').onclick = (e) => { const b = e.target.closest('[data-o]'); if (b && b.dataset.o !== S.ordenEj) { S.ordenEj = b.dataset.o; guardarAjustes(); renderEj(); } };
  function toggleCarta(id) {
    const p = EJ.players[EJ.i];
    const k = p.army.indexOf(id);
    if (k >= 0) { p.army[k] = null; if (p.leaderNum === k + 1) p.leaderNum = null; }
    else { const libre = p.army.indexOf(null); if (libre < 0) return; p.army[libre] = id; }
    renderEj();
  }
  // Felix (25-dic): sin el botón redondo; mantener pulsada una carta (o clic derecho) la abre en grande
  // (Felix, 31-dic: también al colocar el ejército)
  const PULS = { t: null, largo: false };
  function mantenerParaVer(caja, dato) {
    const idDe = (e) => { const c = e.target.closest('[data-' + dato + ']'); return c && c.dataset[dato]; };
    const abrir = (id) => { clearTimeout(PULS.t); if (PULS.largo && !$('dialogo').hidden) return; PULS.largo = true; verCarta(id); };
    caja.addEventListener('pointerdown', (e) => {
      const id = idDe(e); if (!id || e.button > 0) return;
      PULS.largo = false; clearTimeout(PULS.t); PULS.x = e.clientX; PULS.y = e.clientY;
      PULS.t = setTimeout(() => abrir(id), 450);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => caja.addEventListener(ev, () => clearTimeout(PULS.t)));
    caja.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - PULS.x, e.clientY - PULS.y) > 10) clearTimeout(PULS.t); });
    caja.addEventListener('contextmenu', (e) => { const id = idDe(e); if (!id) return; e.preventDefault(); abrir(id); });
  }
  mantenerParaVer($('ej-cartas'), 'id');
  mantenerParaVer($('co-cartas'), 'co');
  $('ej-cartas').onclick = (e) => {
    if (PULS.largo) { PULS.largo = false; return; }
    const v = e.target.closest('[data-ver]'); if (v) { verCarta(v.dataset.ver); return; }
    const c = e.target.closest('[data-id]'); if (c) toggleCarta(c.dataset.id);
  };
  $('ej-cartas').onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.id) { e.preventDefault(); toggleCarta(e.target.dataset.id); } };
  $('ej-huecos').onclick = (e) => {
    const p = EJ.players[EJ.i];
    const l = e.target.closest('[data-lider]');
    if (l) { const k = +l.dataset.lider; if (p.army[k]) p.leaderNum = k + 1; renderEj(); return; }
    const q = e.target.closest('[data-quitar]');
    if (q) { const k = +q.dataset.quitar; p.army[k] = null; if (p.leaderNum === k + 1) p.leaderNum = null; renderEj(); return; }
    const h = e.target.closest('[data-k]'); if (!h) return;
    const k = +h.dataset.k;
    if (EJ.sel === null) EJ.sel = k;
    else {
      const a = EJ.sel; EJ.sel = null;
      [p.army[a], p.army[k]] = [p.army[k], p.army[a]];
      if (p.leaderNum === a + 1) p.leaderNum = k + 1; else if (p.leaderNum === k + 1) p.leaderNum = a + 1;
      const oa = p.ocult[a + 1], ok = p.ocult[k + 1]; delete p.ocult[a + 1]; delete p.ocult[k + 1];
      if (oa) p.ocult[k + 1] = oa; if (ok) p.ocult[a + 1] = ok;
    }
    renderEj();
  };
  $('ej-extra').onchange = (e) => {
    const p = EJ.players[EJ.i];
    if (e.target.dataset.ocult) p.ocult[e.target.dataset.ocult] = e.target.value;
    if (e.target.dataset.sukra) p.sukraX = e.target.value;
  };
  $('ej-nombre').oninput = (e) => { EJ.players[EJ.i].name = e.target.value.trim() || (EJ.ia ? 'Jugador' : 'Jugador ' + (EJ.i + 1)); if (!EJ.ia && !EJ.online) $('ej-titulo').textContent = EJ.players[EJ.i].name; };
  $('ej-azar').onclick = () => { const p = EJ.players[EJ.i]; const n = ejercitoAzar(p.name); Object.assign(p, n); renderEj(); };
  $('ej-vaciar').onclick = () => { const p = EJ.players[EJ.i]; Object.assign(p, nuevoJugador(p.name)); renderEj(); };
  // Felix (24-dic): tras elegir las cartas y el líder, se colocan sobre las piezas en la misma pantalla de la partida
  // (tablero 2D o 3D, que se puede girar y ampliar). Las piezas del rival no se ven hasta que empieza la partida.
  var CO = { activo: false, asig: [], sel: null, sigue: null, yo: 0 };
  function irColocar(sigue) {
    const p = EJ.players[EJ.i];
    CO.yo = EJ.online && ON ? ON.asiento : EJ.i;
    CO.asig = new Array(NP()).fill(null); CO.sel = null; CO.sigue = sigue;
    CO.lider = p.army[p.leaderNum - 1];
    CO.ocult = {}; Object.keys(p.ocult || {}).forEach((n) => { if (p.army[n - 1]) CO.ocult[p.army[n - 1]] = p.ocult[n]; });
    CO.titulo = EJ.online && ON ? 'Coloca tu ejército · sala ' + ON.code : 'Coloca el ejército de ' + p.name;
    // partida provisional solo para dibujar el tablero; el ejército del otro lado no se muestra
    const otro = ejercitoAzar('—');
    const jug = [0, 1].map((k) => (k === CO.yo ? { name: p.name, army: p.army.slice(), leaderNum: p.leaderNum, ocult: {}, sukraX: p.sukraX } : { name: otro.name, army: otro.army, leaderNum: otro.leaderNum, ocult: otro.ocult, sukraX: otro.sukraX }));
    game = J.Game.create({ rapido: EJ.rapido, players: jug, first: CO.yo, theme: S.tema });
    game.s.reglas.tiempo = 0; CO.game = game;
    // el tablero de colocar muestra el modo elegido (Felix, 26-dic: salían balizas en el modo sin balizas)
    if (!EJ.rapido) game.s.reglas.balizas = EJ.online && ON ? !(ON.meta && ON.meta.balizas === false) : !!S.balizas;
    sel = null; modo = null; CAIDA = null;
    CO.activo = true;
    mostrar('partida'); $('partida').classList.add('colocando'); $('p-colocar').hidden = false;
    // tercer estudio: se empieza con todo colocado al azar; el jugador solo cambia lo que quiera y confirma
    // Felix (26-dic): en el mismo orden en que las elegiste; con «Vaciar» se colocan a mano
    if (nueva()) CO.asig = p.army.slice();
    dibujarTablero(); renderPartida();
  }
  function cerrarColocar() {
    if (!CO.activo) return;
    coSuelta(false); CO.activo = false; CO.sel = null; coEtiqueta([]);
    if (game === CO.game) { game = null; sel = null; }
    CO.game = null;
    $('partida').classList.remove('colocando'); $('p-colocar').hidden = true;
  }
  const piezaCo = (k) => game.s.pieces.find((q) => q.owner === CO.yo && q.num === k + 1);
  function renderColocar() {
    const p = EJ.players[EJ.i];
    sel = CO.sel && CO.sel.tipo === 'pieza' ? piezaCo(CO.sel.k).id : null;
    $('co-titulo').textContent = EJ.ia || EJ.online ? 'Coloca tu ejército' : CO.titulo;
    // las cartas sin pieza (la mano) van delante; las colocadas solo se atenúan cuando queda alguna por colocar
    const faltan = p.army.some((id) => !CO.asig.includes(id)), dx = $('co-cartas').scrollLeft;
    $('co-cartas').classList.toggle('faltan', faltan);
    $('co-cartas').innerHTML = p.army.slice().sort((a, b) => CO.asig.includes(a) - CO.asig.includes(b)).map((id) => {
      const c = D.BYID[id], k = CO.asig.indexOf(id);
      return '<div class="carta-mini' + (k >= 0 ? ' puesta' : '') + (CO.sel && (CO.sel.tipo === 'carta' ? CO.sel.id === id : CO.sel.k === k) ? ' sel' : '') + '" data-co="' + id + '" data-num="' + (k + 1) + '" role="button" tabindex="0">' +
        (id === CO.lider ? '<span class="corona-l" title="Líder">♛</span>' : '') + '<img src="' + img(id, true) + '" alt=""><div class="pie"><b>' + esc(c.name) + '</b>' + esc(c.rol) + '</div></div>';
    }).join('');
    const n = CO.asig.filter(Boolean).length;
    const kl = CO.asig.indexOf(CO.lider);
    $('co-estado').textContent = n < NP() ? 'Colocadas ' + n + ' de ' + NP() : nueva() && kl >= 0 ? '♛ Tu líder va en la pieza ' + (kl + 1) : 'Todas colocadas';
    $('co-listo').disabled = n < NP();
    $('co-cartas').scrollLeft = dx;
    if (CO.sel && CO.sel.tipo === 'pieza') coALaVista(CO.asig[CO.sel.k]);
    renderTablero();
    coEtiqueta(CO.sel && CO.sel.tipo === 'pieza' ? [CO.sel.k] : []);
  }
  // en la tira del móvil, la carta de la pieza elegida se desliza hasta verse
  function coALaVista(id) {
    const t = $('co-cartas'), el = id && t.querySelector('[data-co="' + id + '"]'); if (!el || t.scrollWidth <= t.clientWidth + 1) return;
    const r = el.getBoundingClientRect(), q = t.getBoundingClientRect();
    if (r.left < q.left || r.right > q.right) t.scrollLeft += r.left - q.left - (q.width - r.width) / 2;
  }
  // Felix (1-ene): al cambiar piezas solo se notaba con el líder; ahora cada pieza tocada enseña la carta que lleva
  function coEtiqueta(ks, ms) {
    document.querySelectorAll('.co-etq').forEach((x) => x.remove()); clearTimeout(coEtiqueta.t);
    if (!CO.activo) return;
    const caja = document.querySelector('#partida .tablero-caja'), q = caja.getBoundingClientRect();
    ks.forEach((k) => {
      const id = CO.asig[k], pt = posPantalla(piezaCo(k).cell); if (!pt) return;
      const el = document.createElement('div'); el.className = 'co-etq' + (ms ? ' cambio' : '');
      el.innerHTML = (id ? '<img src="' + img(id, true) + '" alt="">' : '') + '<b>' + (k + 1) + '</b> <span>' + (id ? esc(D.BYID[id].name) : 'vacía') + '</span>';
      caja.appendChild(el);
      const w = el.offsetWidth, h = el.offsetHeight;
      el.style.left = Math.max(4, Math.min(q.width - w - 4, pt.x - q.left - w / 2)) + 'px';
      el.style.top = Math.max(4, pt.y - q.top - h - 20) + 'px';
    });
    // si dos etiquetas se pisan, la segunda sube por encima de la primera
    const es = [...caja.querySelectorAll('.co-etq')];
    if (es.length === 2) { const a = es[0].getBoundingClientRect(), b = es[1].getBoundingClientRect(); if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) es[1].style.top = Math.max(4, a.top - q.top - b.height - 4) + 'px'; }
    if (ms) coEtiqueta.t = setTimeout(() => coEtiqueta([]), ms);
  }
  // pone una carta en una pieza; si la carta venía de otra, las dos se intercambian
  function coPoner(id, k) {
    const j = CO.asig.indexOf(id);
    if (j === k) { CO.sel = null; renderColocar(); return; }
    if (j >= 0) CO.asig[j] = CO.asig[k];
    CO.asig[k] = id; CO.sel = null; snd('mover'); renderColocar(); coEtiqueta(j >= 0 ? [k, j] : [k], 1800);
  }
  function coQuitar(k) { CO.asig[k] = null; CO.sel = null; snd('sel'); renderColocar(); $('co-cartas').scrollLeft = 0; } // la carta suelta queda la primera de la mano
  function coPieza(k) {
    const s = CO.sel;
    if (s && s.tipo === 'carta') { coPoner(s.id, k); return; }
    if (s && s.k === k) { CO.sel = null; renderColocar(); return; }
    if (s && CO.asig[s.k]) { coPoner(CO.asig[s.k], k); return; }
    if (s && CO.asig[k]) { coPoner(CO.asig[k], s.k); return; }
    CO.sel = { tipo: 'pieza', k: k }; snd('sel'); renderColocar();
  }
  function coCarta(id) {
    const s = CO.sel;
    if (s && s.tipo === 'pieza') { coPoner(id, s.k); return; }
    CO.sel = s && s.tipo === 'carta' && s.id === id ? null : { tipo: 'carta', id: id };
    renderColocar();
  }
  // Felix (1-ene): arrastrar una carta hasta una pieza, de una pieza a otra, o de la pieza a la mano (la pieza queda vacía)
  const COD = { ptr: null, id: null, k: null, activo: false, x0: 0, y0: 0, dest: null, t: null, fin: 0 };
  function coCerca(x, y, r) {
    let mejor = null, dm = r;
    for (let k = 0; k < NP(); k++) { const q = posPantalla(piezaCo(k).cell); if (!q) continue; const d = Math.hypot(q.x - x, q.y - (usa3d() ? 7 : 0) - y); if (d < dm) { dm = d; mejor = k; } }
    return mejor;
  }
  const coSobreMano = (x, y) => { const r = $('p-colocar').getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  function coEmpieza(e, id, k) { clearTimeout(COD.t); Object.assign(COD, { ptr: e.pointerId, id: id, k: k, activo: false, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, dest: null, tipo: e.pointerType }); }
  function coSaca() {
    if (COD.activo || !COD.id) return;
    COD.activo = true; COD.antes = CO.sel; COD.lejos = false; clearTimeout(PULS.t); CO.sel = null; coEtiqueta([]); snd('carta'); // sin redibujar: si desaparece lo que toca el dedo, el móvil corta el gesto
    if (S.vibrar && navigator.vibrate) try { navigator.vibrate(8); } catch (er) { /* nada */ }
    const g = document.createElement('div'); g.className = 'co-fantasma'; g.innerHTML = '<img src="' + img(COD.id, true) + '" alt="">' + (COD.id === CO.lider ? '<span>♛</span>' : '');
    document.body.appendChild(g); document.body.classList.add('co-arrastra'); COD.g = g; coMueve(COD.x, COD.y);
  }
  function coMueve(x, y) {
    COD.x = x; COD.y = y; if (!COD.activo) return; if (Math.hypot(x - COD.x0, y - COD.y0) >= 8) COD.lejos = true;
    COD.g.style.left = x + 'px'; COD.g.style.top = y + 'px';
    const d = coSobreMano(x, y) ? null : coCerca(x, y, 44), mano = COD.k != null && coSobreMano(x, y);
    $('p-colocar').classList.toggle('recibe', mano);
    if (d !== COD.dest) { COD.dest = d; coEtiqueta(d == null || d === COD.k ? [] : [d]); }
  }
  function coSuelta(ok) {
    clearTimeout(COD.t); const c = Object.assign({}, COD); COD.ptr = null; COD.id = null; COD.activo = false;
    if (!c.activo) return false;
    c.g.remove(); document.body.classList.remove('co-arrastra'); $('p-colocar').classList.remove('recibe'); COD.fin = performance.now();
    if (!CO.activo) return true;
    if (ok && c.k != null && !c.lejos) { CO.sel = c.antes; coPieza(c.k); } // un toque lento, sin moverse, es un toque
    else if (ok && c.dest != null) coPoner(c.id, c.dest);
    else if (ok && c.k != null && coSobreMano(c.x, c.y)) coQuitar(c.k);
    else renderColocar();
    return true;
  }
  const cajaCo = document.querySelector('#partida .tablero-caja');
  cajaCo.addEventListener('pointerdown', (e) => {
    if (!CO.activo || e.button > 0 || e.target.closest('button')) return;
    if (COD.ptr !== null) { coSuelta(false); COD.ptr = null; return; } // segundo dedo: girar o ampliar
    const k = coCerca(e.clientX, e.clientY, e.pointerType === 'mouse' ? 20 : 26); if (k == null) return;
    e.stopPropagation(); if (e.pointerType === 'mouse') e.preventDefault();
    coEmpieza(e, CO.asig[k], k);
    if (CO.asig[k]) COD.t = setTimeout(coSaca, 320);
  }, true);
  cajaCo.addEventListener('click', (e) => { if (CO.activo && e.timeStamp - COD.fin < 80 && !e.target.closest('button')) { e.stopPropagation(); e.preventDefault(); } }, true);
  $('co-cartas').addEventListener('pointerdown', (e) => {
    const c = e.target.closest('[data-co]'); if (!c || !CO.activo || e.button > 0) return;
    const k = CO.asig.indexOf(c.dataset.co); coEmpieza(e, c.dataset.co, null); COD.carta = k;
  });
  document.addEventListener('pointermove', (e) => {
    if (COD.ptr !== e.pointerId) return;
    if (!COD.activo) {
      const dx = Math.abs(e.clientX - COD.x0), dy = Math.abs(e.clientY - COD.y0);
      if (Math.hypot(dx, dy) < 8) return;
      // con el dedo, a lo largo de la tira se desliza la lista; hacia el tablero se saca la carta
      if (COD.k == null && e.pointerType !== 'mouse' && ($('co-cartas').scrollWidth > $('co-cartas').clientWidth + 24 ? dx > dy : dy > dx)) { COD.ptr = null; COD.id = null; return; }
      if (!COD.id) return;
      COD.x = e.clientX; COD.y = e.clientY; coSaca();
    }
    coMueve(e.clientX, e.clientY);
  });
  document.addEventListener('pointerup', (e) => {
    if (COD.ptr !== e.pointerId) return;
    const k = COD.k, id = COD.id; if (coSuelta(true)) return;
    if (k == null && id && CO.activo) { if (PULS.largo) PULS.largo = false; else coCarta(id); return; } // el toque se atiende aquí: en 3D algunos móviles no mandan el «click»
    if (k != null && CO.activo) { COD.fin = performance.now(); coPieza(k); }
  });
  document.addEventListener('pointercancel', (e) => { if (COD.ptr === e.pointerId) coSuelta(false); });
  $('co-cartas').onclick = (e) => { if (e.detail) return; const c = e.target.closest('[data-co]'); if (c) coCarta(c.dataset.co); };
  $('co-cartas').onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.co) { e.preventDefault(); coCarta(e.target.dataset.co); } };
  $('co-orden').onclick = () => { CO.asig = EJ.players[EJ.i].army.slice(); CO.sel = null; renderColocar(); };
  $('co-azar').onclick = () => { const l = EJ.players[EJ.i].army.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } CO.asig = l; CO.sel = null; renderColocar(); };
  $('co-vaciar').onclick = () => { CO.asig = new Array(NP()).fill(null); CO.sel = null; renderColocar(); };
  $('co-volver').onclick = () => { cerrarColocar(); mostrar('ejercito'); renderEj(); };
  $('co-listo').onclick = () => {
    if (!CO.activo || CO.asig.some((x) => !x)) return;
    const p = EJ.players[EJ.i];
    p.army = CO.asig.slice();
    p.leaderNum = p.army.indexOf(CO.lider) + 1;
    p.ocult = {}; p.army.forEach((id, k) => { if (CO.ocult[id]) p.ocult[k + 1] = CO.ocult[id]; });
    completarExtras(p);
    const f = CO.sigue;
    if (!(EJ.online && ON)) { CO.sigue = null; cerrarColocar(); }
    if (f) f();
  };
  // al empezar la partida, las piezas del rival (invisibles hasta ahora) caen sobre el tablero
  let CAIDA = null;
  function retrasoCaida(p) {
    if (!CAIDA || p.owner !== CAIDA.owner) return null;
    const d = CAIDA.t0 + (p.num - 1) * 45 - performance.now();
    return d > -800 ? d : null;
  }

  $('ej-listo').onclick = () => irColocar(trasColocar);
  function trasColocar() {
    if (EJ.online && ON) {
      const p = EJ.players[EJ.i], sala = ON;
      // un segundo toque mientras se guarda repetía el envío y, al llegar tarde, tapaba la partida ya empezada con la sala
      if (sala.guardando) return; sala.guardando = true;
      $('co-listo').disabled = true;
      OL.guardarAsiento(ON.code, ON.asiento, { nombre: p.name, listo: true, ejercito: { army: p.army.slice(), leaderNum: p.leaderNum, ocult: Object.assign({}, p.ocult), sukraX: p.sukraX || null } })
        .then(() => { sala.guardando = false; if (ON !== sala) return; CO.sigue = null; cerrarColocar(); ON.fase = 'sala'; mostrar('sorteo'); renderSala(); })
        .catch(() => { sala.guardando = false; $('co-listo').disabled = false; toast('No se pudo guardar tu ejército. Inténtalo otra vez.'); });
      return;
    }
    if (EJ.ia) {
      EJ.players[1] = ejercitoMaquina(EJ.ia);
      irSorteo(); return;
    }
    if (EJ.i === 0) {
      EJ.i = 1; EJ.sel = null; EJ.filtro = 'Todos';
      const go = () => { renderEj(); window.scrollTo(0, 0); };
      mostrar('ejercito');
      if (S.pase && !S.todo) pase('Ejército de ' + EJ.players[1].name, 'Pasa el dispositivo al segundo jugador para que forme su ejército sin que el primero lo vea.', 'Preparación', go);
      else go();
      renderEj();
    } else irSorteo();
  }

  // ------------------------------------------------------------------ ejércitos guardados (5 espacios)
  const N_EJS = 5, claveEjs = () => (EJ.rapido ? 'jdm-ejercitos-8' : 'jdm-ejercitos');
  const ejsGuardados = () => { const l = store.get(claveEjs()); return Array.from({ length: N_EJS }, (_, k) => (l && l[k]) || null); };
  function miniEjercito(e) {
    return '<div class="ejg-minis">' + e.army.map((id, k) => '<span class="ejg-m' + (e.leaderNum === k + 1 ? ' lider' : '') + '" title="' + esc((k + 1) + '. ' + D.BYID[id].name + (e.leaderNum === k + 1 ? ' (líder)' : '')) + '">' + ARTE.cara(id, 0.8, 1.15) + '</span>').join('') + '</div>';
  }
  function abrirGuardados() {
    const p = EJ.players[EJ.i], l = ejsGuardados();
    const completo = p.army.every(Boolean) && p.leaderNum;
    const fila = (e, k) => '<li class="ejg' + (e ? '' : ' vacio') + '">' +
      '<div class="ejg-cab"><span class="ejg-n">' + (k + 1) + '</span>' + (e ? '<b>' + esc(e.nombre) + '</b><small>' + esc(new Date(e.fecha).toLocaleDateString(window.I18N && window.I18N.lang === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short' })) + '</small>' : '<span class="nota">Espacio libre</span>') + '</div>' +
      (e ? miniEjercito(e) : '') +
      '<div class="ejg-bot">' + (e ? '<button class="primario mini-btn" data-cargar="' + k + '">Usar este ejército</button>' : '') +
      '<button class="mini-btn" data-guardar="' + k + '"' + (completo ? '' : ' disabled title="Completa los ' + NP() + ' y elige líder para guardarlo"') + '>' + (e ? 'Sobrescribir con el actual' : 'Guardar el actual aquí') + '</button>' +
      (e ? '<button class="mini-btn" data-borrar="' + k + '" aria-label="Borrar">Borrar</button>' : '') + '</div></li>';
    dialogo('Mis ejércitos', (completo ? '' : '<p class="nota">Para guardar el ejército actual, completa los ' + NP() + ' huecos y elige a tu líder.</p>') + '<ol class="ejg-lista">' + l.map(fila).join('') + '</ol>', [{ t: 'Cerrar' }], (cuerpo) => {
      cuerpo.onclick = (ev) => {
        const c = ev.target.closest('[data-cargar]'), g = ev.target.closest('[data-guardar]'), b = ev.target.closest('[data-borrar]');
        if (c) {
          const e = l[+c.dataset.cargar];
          Object.assign(p, { army: e.army.slice(), leaderNum: e.leaderNum, ocult: Object.assign({}, e.ocult), sukraX: e.sukraX || null });
          $('dialogo').hidden = true; EJ.sel = null; renderEj(); toast('Ejército «' + e.nombre + '» cargado');
        } else if (g) {
          const k = +g.dataset.guardar;
          dialogo('Guardar en el espacio ' + (k + 1), '<label class="campo">Nombre del ejército<input id="ejg-nombre" maxlength="28" value="' + esc(l[k] ? l[k].nombre : 'Ejército ' + (k + 1)) + '"></label>', [
            { t: 'Cancelar', fn: abrirGuardados },
            { t: 'Guardar', primario: true, fn: () => {
              const nombre = ($('ejg-nombre').value || '').trim() || 'Ejército ' + (k + 1);
              l[k] = { nombre: nombre, army: p.army.slice(), leaderNum: p.leaderNum, ocult: Object.assign({}, p.ocult), sukraX: p.sukraX, fecha: Date.now() };
              store.set(claveEjs(), l); toast('Guardado en el espacio ' + (k + 1)); abrirGuardados();
            } },
          ], () => { const i = $('ejg-nombre'); i.focus(); i.select(); i.onkeydown = (ev2) => { if (ev2.key === 'Enter') $('dl-botones').lastChild.click(); }; });
        } else if (b) {
          const k = +b.dataset.borrar;
          dialogo('Borrar «' + l[k].nombre + '»', '<p>Se borrará este ejército guardado.</p>', [{ t: 'Cancelar', fn: abrirGuardados }, { t: 'Borrar', primario: true, fn: () => { l[k] = null; store.set(claveEjs(), l); abrirGuardados(); } }]);
        }
      };
    });
  }
  $('ej-guardados').onclick = abrirGuardados;
  $('ej-opc').onclick = () => { const a = $('ej-barra').classList.toggle('abierta'); $('ej-opc').setAttribute('aria-expanded', String(a)); };
  // aviso breve en la parte de abajo
  function toast(t) {
    let el = $('toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast boc-pum'; document.body.appendChild(el); }
    el.textContent = t; el.classList.remove('sale'); void el.offsetWidth; el.classList.add('sale');
  }

  // ------------------------------------------------------------------ sorteo
  // modo rápido: las 8 criaturas de cada uno se enseñan antes de empezar, siempre en el orden de la lista general
  // (nunca por número de pieza, que es secreto)
  function htmlEquipo(nombre, army, k) {
    return '<div class="eq-vista"><div class="eq-nom"><span class="bola" style="background:' + colorJ(k) + '"></span><span>' + esc(nombre) + '</span></div><div class="eq-cartas">' +
      D.CHARS.filter((c) => army.includes(c.id)).map((c) => '<button data-ver="' + c.id + '" title="' + esc(c.name) + '" aria-label="' + esc(c.name) + '">' + ARTE.cara(c.id, 0.8, 1.2) + '</button>').join('') + '</div></div>';
  }
  $('so-equipos').onclick = (e) => { const v = e.target.closest('[data-ver]'); if (v) verCarta(v.dataset.ver); };
  function irSorteo(alEmpezar) {
    mostrar('sorteo'); $('so-titulo').textContent = '¿Quién empieza?'; document.querySelector('#sorteo .dado-escena').hidden = false;
    const [a, b] = EJ.players;
    $('so-equipos').innerHTML = EJ.rapido && !alEmpezar ? EJ.players.map((p, k) => htmlEquipo(p.name, p.army, k)).join('') : '';
    caraDado($('so-dado'), 0); $('so-dado').classList.remove('rueda', 'cae');
    $('so-texto').innerHTML = '<b>' + esc(a.name) + '</b>, ¿par o impar? Si aciertas, empiezas tú.';
    $('so-botones').innerHTML = '<button data-p="0" class="primario grande">Par</button><button data-p="1" class="primario grande">Impar</button>';
    $('so-botones').onclick = (e) => {
      const bt = e.target.closest('[data-p]'); if (!bt) return;
      const apuesta = +bt.dataset.p;
      $('so-botones').innerHTML = '';
      const d = $('so-dado'); d.classList.remove('cae'); d.classList.add('rueda');
      $('so-texto').innerHTML = esc(a.name) + ' dice <b>' + (apuesta === 0 ? 'par' : 'impar') + '</b>…';
      snd('dado'); let n = 0; const tick = setInterval(() => { caraDado(d, 1 + Math.floor(Math.random() * 6)); if (++n > 11) fin(); }, 85);
      function fin() {
        clearInterval(tick); d.classList.remove('rueda'); void d.offsetWidth; d.classList.add('cae'); snd('dadoCae');
        const v = 1 + Math.floor(Math.random() * 6); caraDado(d, v);
        const acierta = (v % 2 === 0) === (apuesta === 0);
        const first = acierta ? 0 : 1;
        $('so-texto').innerHTML = 'Sale ' + v + ' (' + (v % 2 === 0 ? 'par' : 'impar') + '). ' + (acierta ? '¡Acierta!' : 'Falla.') + ' Empieza <b>' + esc(EJ.ia && first === 1 ? 'la máquina' : EJ.players[first].name) + '</b>.';
        $('so-botones').innerHTML = '<button class="primario" id="so-ir">Empezar la partida</button>';
        $('so-ir').onclick = () => {
          if (alEmpezar) { alEmpezar(first); return; }
          game = J.Game.create({ rapido: EJ.rapido, players: EJ.players.map((p) => ({ name: p.name, army: p.army, leaderNum: p.leaderNum, ocult: p.ocult, sukraX: p.sukraX })), first: first, theme: S.tema });
          CBG = null; store.del(KEY_CB);
          game.s.reglas.tiempo = S.tiempo; if (!EJ.rapido) game.s.reglas.balizas = !!S.balizas;
          if (EJ.ia) game.s.ia = { jugador: 1, nivel: EJ.ia };
          sel = null; modo = null;
          guardarPartida();
          CAIDA = { owner: null, t0: null };
          mostrar('partida'); dibujarTablero(); inicioTurno();
        };
      }
    };
  }

  // cara del dado con sus puntos (0 = interrogante)
  function caraDado(el, v) {
    const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
    if (!v) { el.innerHTML = '<span class="dado-q">?</span>'; el.setAttribute('aria-label', 'Dado'); return; }
    el.innerHTML = '<span class="pips">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => '<i' + (P[v].includes(k) ? ' class="on"' : '') + '></i>').join('') + '</span>';
    el.setAttribute('aria-label', 'Dado: ' + v);
  }

  // ------------------------------------------------------------------ partida
  function guardarPartida() { if (game && game.duelo) { guardarDuelo(); return; } if (game && !esOnline() && !CO.activo && game !== CO.game && !(CBG && sesion)) store.set(KEY_PART, game.s); }
  // partida contra la máquina: game.s.ia = { jugador, nivel }
  const IAJ = () => (game && game.s.ia ? game.s.ia.jugador : null);
  const esIA = () => IAJ() !== null;
  // partida online: game.s.online = { code, asiento }
  const esOnline = () => !!(game && game.s.online);
  const yoOn = () => game.s.online.asiento;
  const viewer = () => (modo && modo.combate ? modo.dueno : esOnline() ? yoOn() : esIA() ? 1 - IAJ() : game.cur);
  const usaPase = () => S.pase && !S.todo && !esIA() && !esOnline();
  // quién controla a cada jugador en este dispositivo: 'local', 'ia' o 'remoto'
  const controlador = (j) => (esOnline() ? (j === yoOn() ? 'local' : 'remoto') : esIA() && j === IAJ() ? 'ia' : 'local');
  // de quién es la decisión que se espera ahora en el tablero
  function quienDecide() {
    if (modo && modo.combate) return modo.dueno;
    const pd = game.s.pending[0];
    if (pd) return pd.type === 'flee' ? game.piece(pd.piece).owner : pd.player;
    return game.cur;
  }
  const turnoIA = () => esIA() && !game.s.over && quienDecide() === IAJ();
  // le toca decidir a alguien que no está en este dispositivo (la máquina o el rival online)
  const turnoAjeno = () => !!game && !game.s.over && controlador(quienDecide()) !== 'local';
  const nombreAjeno = () => (esIA() ? nombreIA() : game.name(1 - yoOn()));
  const nombreIA = () => 'la máquina';
  const RITMO = { pensar: 750, mostrar: 650 };
  function jugarIA() {
    clearTimeout(jugarIA.t);
    if (!game || !turnoIA() || !$('combate').hidden || sesion) return;
    const g = game;
    jugarIA.t = setTimeout(() => {
      if (game !== g || !turnoIA() || !$('combate').hidden) return;
      const yo = IAJ();
      if (game.s.ia.nivel === 'maestra' && !window.IA2.lista(game.rapido) && !jugarIA.fallo) { cargarMaestra(game.rapido).catch(() => { jugarIA.fallo = true; }).then(() => { if (game === g) jugarIA(); }); return; }
      const nivel = nivelIA(game.s.ia.nivel), IAx = maestra(game.s.ia.nivel, game.rapido) ? window.IA2 : window.IA;
      if (game.s.pending.length) { trasAccion(game.resolvePending(IAx.resolverPendiente(game, yo))); return; }
      if (!game.anyLegalMove(yo)) { trasAccion(game.pass()); return; }
      const mv = IAx.elegirMovimiento(game, yo, nivel);
      if (mv.fin) { trasAccion(game.pass()); return; }
      sel = mv.pid; renderPartida();
      jugarIA.t = setTimeout(() => { if (game === g) mover(mv.pid, mv.cell); }, RITMO.mostrar);
    }, RITMO.pensar);
  }
  function vista(pid) {
    const p = game.piece(pid);
    if (CO.activo) { const id = CO.asig[p.num - 1]; return { card: id, leader: !!id && id === CO.lider, own: true, all: true }; }
    if (S.todo || game.s.over) return { card: p.card, leader: p.leader, own: p.owner === viewer(), all: true };
    const v = game.view(viewer(), pid);
    // «De memoria» (Felix, 25-dic): fuera del combate, el juego no recuerda por ti lo que has visto del rival
    if (!v.own && S.memoria !== 'ayuda' && !game.rapido) return { card: null, leader: null, own: false };
    return v;
  }

  function inicioTurno() {
    sel = null; modo = null;
    if (game.s.over) { renderPartida(); fin(); return; }
    const p = game.s.players[game.cur];
    if (esIA()) {
      renderPartida();
      bannerTurno(game.cur === IAJ() ? 'Turno de ' + nombreIA() : 'Tu turno', game.cur);
      jugarIA();
      return;
    }
    if (esOnline()) {
      renderPartida();
      bannerTurno(game.cur === yoOn() ? 'Tu turno' : 'Turno de ' + game.name(game.cur), game.cur);
      return;
    }
    if (usaPase()) {
      renderPartida(true);
      pase('Turno de ' + p.name, 'Pasa el dispositivo a ' + p.name + '. Su ejército quedará a la vista.', 'Turno ' + game.s.turnNo, () => { renderPartida(); bannerTurno('Turno de ' + p.name, game.cur); }, game.cur);
      if (nueva()) resumenRival();
    } else { renderPartida(); bannerTurno('Turno de ' + p.name, game.cur); }
  }

  // tablero estático
  function dibujarTablero() {
    const th = TEMAS[S.tema];
    let h = '<defs><filter id="sombra" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy=".6" stdDeviation=".6" flood-opacity=".55"/></filter></defs>';
    // base del tablero con el hueco de los lados recortado (Felix, 26-dic): a través se ve el fondo de la pantalla
    if (T.mini) { const q = T.R[5] + 3; h += '<g id="t-raiz"><circle r="' + q + '" fill="' + th.borde + '"/>' + [[135, 225], [315, 405]].map(([a0, a1], i) => '<path d="' + T.anilloPath(q - 2, q - .6, a0 + .5, a1 - .5) + '" fill="' + colorJ(i) + '"/>').join(''); } else
    h += '<g id="t-raiz"><path fill-rule="evenodd" fill="' + th.borde + '" d="M0 -103A103 103 0 1 1 0 103A103 103 0 1 1 0 -103Z' + T.HUECOS.map(([k0, k1]) => T.anilloPath(T.R[5], T.R_HUECO, k0 * 5.625, k1 * 5.625)).join('') + '"/>';
    T.cells.forEach((c) => {
      if (T.mini && c.r === 5) return; // modo rápido: sin anillo exterior
      let fill = c.spawn !== null ? th.spawn : c.r < 5 ? th.anillos[c.r] : th.lateral;
      if (c.r === 0) h += '<circle class="casilla" data-cell="0" r="' + T.R[1] + '" fill="' + fill + '" stroke="' + th.linea + '"/>';
      else h += '<path class="casilla" data-cell="' + c.idx + '" d="' + T.sectorPath(c) + '" fill="' + fill + '" stroke="' + th.linea + '"/>';
    });
    // balizas (Felix, 24-dic): casilla dorada con una estrella
    if (game && game.balizas) game.balizas().forEach((cell) => {
      const c = T.cells[cell], [x, y] = T.center(c), oc = nueva() ? game.pieceAt(cell) : null, cb = oc ? colorJ(oc.owner) : '#e8b730';
      h += '<path d="' + T.sectorPath(c) + '" fill="' + cb + '" fill-opacity="' + (oc ? '.55' : '.32') + '" stroke="' + cb + '" stroke-width="1.3" pointer-events="none"/>';
      h += '<path d="' + estrella(x, y, 3.4) + '" fill="#e8b730" stroke="#3a2a05" stroke-width=".35" pointer-events="none"/><title>Baliza: gana quien empiece su turno con piezas en las 4 balizas</title>';
    });
    // portales (Felix, 24-dic): cada pareja con su color, borde de la casilla y espiral en el centro
    if (hayPortales()) T.PORTALES.forEach((par, i) => par.forEach((cell) => {
      const c = T.cells[cell], [x, y] = T.center(c), co = COLOR_PORTAL[i];
      h += '<path d="' + T.sectorPath(c) + '" fill="' + co + '" fill-opacity=".28" stroke="' + co + '" stroke-width="1.3" pointer-events="none"/>';
      h += '<circle cx="' + x + '" cy="' + y + '" r="2.4" fill="none" stroke="' + co + '" stroke-width=".7" pointer-events="none"/><circle cx="' + x + '" cy="' + y + '" r="1.1" fill="' + co + '" pointer-events="none"/>';
      h += '<title>Portal: se pasa a la otra casilla del mismo color en un movimiento</title>';
    }));
    // anillo de tiempo del turno (segundo estudio de UX, fase A): se vacía en el sentido del reloj
    h += '<circle id="t-anillo" r="' + (T.mini ? 83.4 : 101.6) + '" fill="none" stroke-width="1.4" pathLength="100" transform="rotate(-90)" stroke-linecap="round" pointer-events="none" style="display:none"/>';
    h += '<g id="t-dinamico"></g></g>';
    $('tablero').innerHTML = h;
    $('tablero').style.display = usa3d() ? 'none' : '';
    $('tablero3d').hidden = !usa3d();
    $('p-centrar').hidden = !(usa3d() && b3d && b3d.tocada && b3d.tocada()); $('p-zoom').hidden = usa3d(); if (!usa3d()) aplicarZoom();
    $('p-vista').textContent = usa3d() ? 'Vista 2D' : 'Vista 3D';
    $('p-vista').hidden = !HAY3D;
    if (usa3d()) {
      // si el móvil quitó el contexto 3D, se rehace el tablero en lugar de dejar la pantalla vacía
      if (b3d && b3d.perdido && b3d.perdido()) { b3d.destruir(); b3d = null; }
      if (!b3d) b3d = window.TABLERO3D.crear($('tablero3d'), { colores: PIEZAS[S.piezas], onClick: (cell, pid, e) => { pistaPieza(null); if (nueva() && e && e.pointerType !== 'mouse' && game && !CO.activo) { const c = cercanoPant(e.clientX, e.clientY); if (c) { cell = c.cell; pid = c.pid; } } clickTablero(cell, pid); }, onHover: (pid, x, y) => pistaPieza(pid, x, y),
        onDragStart: (pid, e) => empezarArrastre(pid, e), piezaCerca: (x, y, e) => (nueva() && e.pointerType !== 'mouse' ? piezaCercaPant(x, y) : null), onDrag: (x, y, e) => moverArrastre(x, y, e), onDrop: (x, y, ok) => soltarArrastre(ok), elev: S.camElev, cerca: S.camCerca !== false, onCamara: (v) => { if (usa3d()) $('p-centrar').hidden = !v; }, onElev: (v) => { S.camElev = Math.round(v * 100) / 100; guardarAjustes(); pintarCamAjuste(); }, onPerdido: () => setTimeout(() => { if (b3d && b3d.perdido() && !$('partida').hidden) dibujarTablero(); }, 1500) });
      b3d.setTema(th); b3d.seguir();
      vistaCam = null;
    } else if (b3d) b3d.parar();
    renderTablero();
  }

  const COLOR_PORTAL = ['#2fb8c9', '#a76ee0'];
  const estrella = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + (x + q * Math.cos(a)).toFixed(2) + ' ' + (y + q * Math.sin(a)).toFixed(2); } return d + 'Z'; };
  function hayPortales() { return !!(game && game.s.reglas && game.s.reglas.portales); }
  function radioFicha(cell) { const r = T.cells[cell].r; return r === 5 ? 4.2 : r === 4 ? 5.2 : 5.8; }
  const corona = (x, y, s) => '<path d="M' + (x - s) + ' ' + (y + s * .55) + 'L' + (x - s) + ' ' + (y - s * .35) + 'L' + (x - s * .5) + ' ' + y + 'L' + x + ' ' + (y - s * .75) + 'L' + (x + s * .5) + ' ' + y + 'L' + (x + s) + ' ' + (y - s * .35) + 'L' + (x + s) + ' ' + (y + s * .55) + 'Z" fill="#f0b93a" stroke="#3a2a05" stroke-width=".3"/>';

  function destinos() {
    if (!sel || modo || !game || game.s.over || CO.activo) return [];
    return game.legalMoves(sel);
  }

  function iniciarCaida(oculto) {
    if (!CAIDA || oculto || !game) return;
    if (CAIDA.t0 === null) { CAIDA.owner = 1 - viewer(); CAIDA.t0 = performance.now() + 250; setTimeout(() => snd('dadoCae'), 250); setTimeout(() => { CAIDA = null; }, 2600); }
  }
  function renderTablero(oculto) {
    if (usa3d() && b3d) { render3d(oculto); return; }
    const g = $('t-dinamico'); if (!g) return;
    let h = '';
    iniciarCaida(oculto);
    const lm = game.s.lastMove;
    if (lm && lm.from !== null && lm.to !== null && !oculto) {
      const [x0, y0] = T.center(T.cells[lm.from]), [x1, y1] = T.center(T.cells[lm.to]);
      if (T.portalDe(lm.from) === lm.to) h += '<circle cx="' + x0 + '" cy="' + y0 + '" r="3.2" fill="none" stroke="' + colorJ(lm.owner) + '" stroke-width=".9" stroke-dasharray="1.2 .9" opacity=".8"/>';
      else h += '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + x1 + '" y2="' + y1 + '" stroke="' + colorJ(lm.owner) + '" stroke-width="1.2" stroke-dasharray="1.6 1.2" opacity=".75"/>';
      h += '<circle cx="' + x0 + '" cy="' + y0 + '" r="1.3" fill="' + colorJ(lm.owner) + '" opacity=".75"/>';
    }
    // casillas destacadas (huida, resurrección, objetivos)
    if (foco != null && !oculto) { const [x, y] = T.center(T.cells[foco]); h += '<circle class="foco" cx="' + x + '" cy="' + y + '" r="6" fill="none" stroke="#f0b93a" stroke-width="1.4"/>'; }
    if (modo && (modo.tipo === 'huida' || modo.tipo === 'res-casilla')) {
      modo.celdas.forEach((c) => { const [x, y] = T.center(T.cells[c]); h += '<circle class="punto" cx="' + x + '" cy="' + y + '" r="2.6" fill="#f0b93a" stroke="#000" stroke-width=".3"/>'; });
    }
    const dest = oculto ? [] : destinos();
    dest.forEach((m) => {
      const [x, y] = T.center(T.cells[m.cell]);
      if (m.enemy) h += '<circle class="punto" cx="' + x + '" cy="' + y + '" r="' + (radioFicha(m.cell) + 1.4) + '" fill="none" stroke="#ff4a3d" stroke-width="1" stroke-dasharray="1.4 .9"/>';
      else h += '<circle class="punto" cx="' + x + '" cy="' + y + '" r="1.9" fill="#36c26b" stroke="#0c3a1d" stroke-width=".35"/>';
    });
    const amen = oculto ? new Set() : amenazadas();
    const tu = game.s.turno;
    game.s.pieces.forEach((p) => {
      if (!p.alive || p.cell === null) return;
      if (CO.activo && p.owner !== CO.yo) return;
      const [x, y] = T.center(T.cells[p.cell]);
      const r = radioFicha(p.cell);
      const rc = oculto ? null : retrasoCaida(p);
      const usada = !oculto && !game.s.over && tu && p.owner === game.cur && tu.movs.includes(p.id);
      const nt = oculto ? null : notaDe(p);
      const v = oculto ? { card: null, leader: null } : vista(p.id);
      const c = v.card ? D.BYID[v.card] : null;
      h += '<g class="pieza' + (rc !== null ? ' cae' : '') + (usada ? ' usada' : '') + '" data-pid="' + p.id + '" filter="url(#sombra)"' + (rc !== null ? ' style="animation-delay:' + Math.round(rc) + 'ms"' : '') + '>';
      if (sel === p.id) h += '<circle class="halo" cx="' + x + '" cy="' + y + '" r="' + (r + 1.3) + '"/>';
      if (modo && modo.tipo === 'revelar' && modo.candidatos.includes(p.id)) h += '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 1.4) + '" fill="none" stroke="#f0b93a" stroke-width=".9"/>';
      h += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + colorJ(p.owner) + '" stroke="' + (p.owner ? '#9a9da3' : '#fff') + '" stroke-width=".55"/>';
      h += '<text x="' + x + '" y="' + (y + .1) + '" font-size="' + (r * 1.05).toFixed(2) + '" style="fill:' + tintaJ(p.owner) + '">' + p.num + '</text>';
      if (c) h += simboloEl(c.el, x + r * .74, y + r * .74, r * .4);
      if (v.leader) h += corona(x, y - r - .4, r * .55);
      // tus notas sobre las piezas del rival (cuaderno del rival): solo las ve quien las escribió
      if (nt) {
        if (nt.card && !c && D.BYID[nt.card]) h += simboloEl(D.BYID[nt.card].el, x + r * .74, y + r * .74, r * .4, true);
        if (nt.marca === 'lider' && !v.leader) h += '<g opacity=".95">' + corona(x, y - r - .4, r * .5).replace('fill="#f0b93a"', 'fill="none" stroke-dasharray=".6 .4"').replace('stroke="#3a2a05" stroke-width=".3"', 'stroke="#f0b93a" stroke-width=".45"') + '</g>';
        if (nt.marca === 'nolider') h += '<g opacity=".8">' + corona(x, y - r - .3, r * .38).replace('fill="#f0b93a"', 'fill="#9aa0a6"') + '<line x1="' + (x - r * .45) + '" y1="' + (y - r - .1) + '" x2="' + (x + r * .45) + '" y2="' + (y - r - .9) + '" stroke="#e0533f" stroke-width=".5"/></g>';
        if (nt.marca === 'peligro') h += '<circle cx="' + (x - r * .74).toFixed(2) + '" cy="' + (y - r * .74).toFixed(2) + '" r="' + (r * .36).toFixed(2) + '" fill="#e0533f" stroke="#fff" stroke-width=".3"/><text x="' + (x - r * .74).toFixed(2) + '" y="' + (y - r * .72).toFixed(2) + '" font-size="' + (r * .5).toFixed(2) + '" style="fill:#fff">!</text>';
      }
      // aviso de amenaza: tu pieza puede ser atacada en el próximo movimiento del rival
      if (amen.has(p.id)) h += '<path class="amenaza" d="M' + (x - r * .74).toFixed(2) + ' ' + (y - r * 1.12).toFixed(2) + 'l' + (r * .42).toFixed(2) + ' ' + (r * .74).toFixed(2) + 'h-' + (r * .84).toFixed(2) + 'z" fill="#ff4a3d" stroke="#fff" stroke-width=".3"><title>Puede ser atacada en el próximo movimiento del rival</title></path>';
      if (!v.own && c && v.fake === false && !v.all) { /* conocida */ }
      h += '<title>' + esc('Pieza ' + p.num + ' de ' + game.name(p.owner) + (c ? ': ' + c.name : '') + (v.leader ? ' (líder)' : '') + (usada ? '. Ya ha movido este turno' : '') + (amen.has(p.id) ? '. El rival puede atacarla' : '')) + '</title></g>';
    });
    g.innerHTML = h;
  }

  function render3d(oculto) {
    const vis = oculto ? null : viewer();
    if (vis !== null && vis !== vistaCam) { b3d.setVista(vis, vistaCam === null); vistaCam = vis; }
    const dest = oculto ? [] : destinos();
    iniciarCaida(oculto);
    const pieces = game.s.pieces.filter((p) => p.alive && p.cell !== null && !(CO.activo && p.owner !== CO.yo)).map((p) => {
      const v = oculto ? { card: null, leader: null } : vista(p.id);
      const nt = oculto ? null : notaDe(p);
      const c = v.card ? D.BYID[v.card] : (nt && nt.card ? D.BYID[nt.card] : null);
      return { id: p.id, cell: p.cell, owner: p.owner, num: p.num, el: c ? elColor(c.el) : null, leader: !!v.leader, sel: !oculto && sel === p.id,
        mark: !!(modo && modo.tipo === 'revelar' && modo.candidatos.includes(p.id)), cae: oculto ? null : retrasoCaida(p) };
    });
    const marks = modo && (modo.tipo === 'huida' || modo.tipo === 'res-casilla') ? modo.celdas : [];
    const lm = game.s.lastMove;
    b3d.update({ caida: CAIDA && CAIDA.t0, pieces, dest, marks, last: oculto || !lm ? null : lm, foco: oculto ? null : foco, portales: hayPortales(), balizas: game.balizas ? game.balizas() : [], balizasDe: nueva() && game.balizas ? game.balizas().reduce((o, c) => { const q = game.pieceAt(c); if (q) o[c] = q.owner; return o; }, {}) : null });
  }

  const notaPosible = () => !!game && !game.s.over && !S.todo && viewer() != null && !(typeof tuto !== 'undefined' && tuto.activo);
  function clickTablero(cell, pid) {
    if (CO.activo) { const p = pid ? game.piece(pid) : cell != null ? game.pieceAt(cell) : null; if (p && p.owner === CO.yo) coPieza(p.num - 1); else if (CO.sel) { CO.sel = null; renderColocar(); } return; }
    if (!game || game.s.over) return;
    if (turnoAjeno()) { toast('Le toca a ' + nombreAjeno() + '. Espera un momento.'); return; }
    if (pid && cell == null) cell = game.piece(pid).cell;
    // pulsar una pieza enemiga marcada como destino equivale a pulsar su casilla
    if (modo) { clickModo(cell, pid); return; }
    if (sel) {
      const m = game.legalMoves(sel).find((x) => x.cell === cell);
      if (m) { mover(sel, cell); return; }
      const ps = game.piece(sel);
      if (ps.owner === game.cur && !(pid && game.piece(pid).owner === ps.owner)) {
        const rz = razonNo(sel, cell);
        if (rz) { notaTablero(esc(rz), cell, 'error'); snd('nopuede'); return; }
      }
    }
    if (pid) {
      sel = sel === pid ? null : pid;
      if (sel) { snd('sel'); pestana('ficha'); }
      renderPartida();
      if (sel && nueva() && ultimoPuntero !== 'mouse' && puedeArrastrar(sel)) abrirPetalos(sel);
      const ps = sel && game.piece(sel);
      if (ps && ps.owner === game.cur && game.s.turno && game.s.turno.movs.includes(sel)) notaTablero(esc(razonNo(sel, null)), ps.cell, 'error');
      if (sel && game.piece(sel).owner === viewer()) tutoEvento('sel');
    }
    else { sel = null; renderPartida(); }
  }
  $('tablero').addEventListener('click', (e) => {
    if (ZM.movido) { ZM.movido = false; return; } // fue un arrastre o un pellizco, no una pulsación
    const pe = e.target.closest('[data-pid]'), ce = e.target.closest('[data-cell]');
    let pid = pe ? pe.dataset.pid : null, cell = pid ? null : (ce ? +ce.dataset.cell : null);
    // con el dedo, una pulsación algo desviada va a la pieza o al destino más cercano (estudio de UX, 25-dic)
    if (e.pointerType !== 'mouse' && game && !CO.activo) { const c = cercano(e.clientX, e.clientY); if (c) { pid = c.pid; cell = c.cell; } }
    clickTablero(cell, pid);
  });
  function puntoSvg(cx, cy) {
    const sv = $('tablero'), m = sv.getScreenCTM(); if (!m) return null;
    const pt = sv.createSVGPoint(); pt.x = cx; pt.y = cy; return pt.matrixTransform(m.inverse());
  }
  // destino legal o pieza más cercana a la pulsación, dentro de un radio que equivale a unos 22 px de pantalla
  function cercano(cx, cy) {
    const sv = $('tablero'), q = puntoSvg(cx, cy); if (!q) return null;
    const r = sv.getBoundingClientRect(), vb = sv.viewBox.baseVal, upx = vb.width / r.width;
    let mejor = null, dm = Math.max(3, 22 * upx);
    const ver = (x, y, o) => { const d = Math.hypot(x - q.x, y - q.y); if (d < dm) { dm = d; mejor = o; } };
    const dest = destinos();
    dest.forEach((m) => { const [x, y] = T.center(T.cells[m.cell]); ver(x, y, { cell: m.cell, pid: null, pri: 1 }); });
    const mejorDest = mejor; mejor = null; const dmDest = dm; dm = Math.max(3, 22 * upx);
    game.s.pieces.forEach((p) => { if (!p.alive || p.cell === null) return; const [x, y] = T.center(T.cells[p.cell]); ver(x, y, { cell: null, pid: p.id }); });
    // un destino gana a una pieza propia que esté casi igual de cerca (pulsar al lado de la pieza elegida para moverla)
    if (mejorDest && (!mejor || dmDest <= dm + 1.2)) return mejorDest;
    return mejor;
  }
  const anchoTab = () => (T.mini ? 170 : 208); // el tablero del modo rápido es más pequeño y se ve más grande
  function aplicarZoom() {
    ZM.s = Math.min(4, Math.max(1, ZM.s));
    const W0 = anchoTab(), w = W0 / ZM.s, lim = (W0 - w) / 2;
    ZM.x = Math.min(lim, Math.max(-lim, ZM.x)); ZM.y = Math.min(lim, Math.max(-lim, ZM.y));
    $('tablero').setAttribute('viewBox', (ZM.x - w / 2).toFixed(2) + ' ' + (ZM.y - w / 2).toFixed(2) + ' ' + w.toFixed(2) + ' ' + w.toFixed(2));
    if (!usa3d()) $('p-centrar').hidden = ZM.s <= 1.01;
    if (PET.pid) cerrarPetalos();
  }
  function zoomEn(f, cx, cy) {
    const q = cx != null ? puntoSvg(cx, cy) : { x: ZM.x, y: ZM.y };
    const s1 = Math.min(4, Math.max(1, ZM.s * f)), k = ZM.s / s1;
    ZM.x = q.x - (q.x - ZM.x) * k; ZM.y = q.y - (q.y - ZM.y) * k; ZM.s = s1; aplicarZoom();
  }
  function resetZoom() { ZM.s = 1; ZM.x = 0; ZM.y = 0; aplicarZoom(); }
  $('tablero').addEventListener('wheel', (e) => { if (usa3d()) return; e.preventDefault(); zoomEn(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
  $('tablero').addEventListener('pointerdown', (e) => {
    ZM.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    clearTimeout(largoT);
    if (ZM.ptrs.size === 2) { const [a, b] = [...ZM.ptrs.values()]; ZM.d0 = Math.hypot(a.x - b.x, a.y - b.y) || 1; ZM.s0 = ZM.s; ZM.movido = true; soltarArrastre(false); }
    else {
      ZM.ini = { x: e.clientX, y: e.clientY, zx: ZM.x, zy: ZM.y }; ZM.movido = false;
      if (game && !CO.activo && e.button === 0) {
        let pid = piezaCerca(e.clientX, e.clientY, e);
        if (nueva() && e.pointerType !== 'mouse' && !(pid && puedeArrastrar(pid))) pid = piezaCercaPant(e.clientX, e.clientY) || pid;
        if (pid && empezarArrastre(pid, e)) { try { $('tablero').setPointerCapture(e.pointerId); } catch (er) { /* nada */ } }
        // mantener pulsada una pieza rival abre tus notas sobre ella
        else if (pid && game.piece(pid).owner !== viewer() && notaPosible()) largoT = setTimeout(() => { if (ZM.ptrs.size === 1 && !ZM.movido) { ZM.movido = true; snd('sel'); abrirNotas(pid); } }, 550);
      }
    }
  });
  $('tablero').addEventListener('contextmenu', (e) => {
    const pe = e.target.closest('[data-pid]'); if (!pe || !game || CO.activo) return;
    if (game.piece(pe.dataset.pid).owner !== viewer() && notaPosible()) { e.preventDefault(); abrirNotas(pe.dataset.pid); }
  });
  $('tablero').addEventListener('pointermove', (e) => {
    if (!ZM.ptrs.has(e.pointerId)) return;
    ZM.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ZM.ini && Math.hypot(e.clientX - ZM.ini.x, e.clientY - ZM.ini.y) > 8) clearTimeout(largoT);
    if (DR.pid && ZM.ptrs.size === 1) {
      if (DR.activo || Math.hypot(e.clientX - DR.x0, e.clientY - DR.y0) > 8) moverArrastre(e.clientX, e.clientY, e);
      return;
    }
    if (ZM.ptrs.size === 2) {
      const [a, b] = [...ZM.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomEn((ZM.s0 * d / ZM.d0) / ZM.s, (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (ZM.ini && ZM.s > 1 && e.pointerType !== 'mouse' || ZM.ini && ZM.s > 1 && e.buttons === 1) {
      const dx = e.clientX - ZM.ini.x, dy = e.clientY - ZM.ini.y;
      if (!ZM.movido && Math.hypot(dx, dy) < 8) return;
      ZM.movido = true;
      const upx = (anchoTab() / ZM.s) / $('tablero').getBoundingClientRect().width;
      ZM.x = ZM.ini.zx - dx * upx; ZM.y = ZM.ini.zy - dy * upx; aplicarZoom();
    }
  });
  const finPtr = (e) => { clearTimeout(largoT); if (DR.pid) soltarArrastre(e.type === 'pointerup'); ZM.ptrs.delete(e.pointerId); if (ZM.ptrs.size < 2) ZM.ini = ZM.ptrs.size === 1 ? Object.assign({ zx: ZM.x, zy: ZM.y }, [...ZM.ptrs.values()][0]) : null; if (ZM.movido) setTimeout(() => { ZM.movido = false; }, 350); };
  $('tablero').addEventListener('pointerup', finPtr);
  $('tablero').addEventListener('pointercancel', finPtr);
  $('p-zmas').onclick = () => zoomEn(1.5);
  $('p-zmenos').onclick = () => zoomEn(1 / 1.5);
  // ------------------------------------------------------------ segundo estudio de UX, fase A (25-dic)
  // símbolo de cada elemento: la esfera del círculo superior derecho de las cartas de Felix
  const EL_IMG = { 'Oscuro': 'oscuro', 'Luz': 'luz', 'Astral': 'astral', 'Térmico': 'termico', 'Naturaleza': 'naturaleza', 'Acuático': 'acuatico' };
  const elImg = (el) => 'img/elem/' + (EL_IMG[el] || 'oscuro') + '.webp';
  // tercer estudio de UX: un signo por elemento que no depende del color (provisional, Felix puede rediseñarlo)
  // en una caja de -1 a 1: Oscuro luna, Luz sol, Astral estrella de cuatro puntas, Térmico llama, Naturaleza hoja, Acuático gota
  const GLIFO = {
    'Oscuro': 'M.3 -.78A.82 .82 0 1 0 .3 .78A.62 .62 0 1 1 .3 -.78Z',
    'Luz': 'M0 -.42A.42 .42 0 1 1 0 .42A.42 .42 0 1 1 0 -.42ZM0 -.92L.13 -.6H-.13ZM0 .92L.13 .6H-.13ZM-.92 0L-.6 .13V-.13ZM.92 0L.6 .13V-.13ZM.65 -.65L.55 -.36L.36 -.55ZM-.65 .65L-.55 .36L-.36 .55ZM.65 .65L.36 .55L.55 .36ZM-.65 -.65L-.36 -.55L-.55 -.36Z',
    'Astral': 'M0 -.9L.2 -.2L.9 0L.2 .2L0 .9L-.2 .2L-.9 0L-.2 -.2Z',
    'Térmico': 'M0 -.9C.2 -.45 .62 -.2 .62 .25A.62 .62 0 0 1 -.62 .25C-.62 -.05 -.4 -.25 -.3 -.45C-.22 -.2 -.12 -.1 0 -.05C.08 -.35 0 -.6 0 -.9Z',
    'Naturaleza': 'M-.72 .72C-.8 -.1 -.2 -.75 .78 -.78C.75 .2 .1 .8 -.72 .72ZM-.72 .72L.3 -.3',
    'Acuático': 'M0 -.9C.3 -.45 .66 -.1 .66 .28A.66 .62 0 0 1 -.66 .28C-.66 -.1 -.3 -.45 0 -.9Z',
  };
  const glifoSvg = (el, x, y, r) => GLIFO[el] ? '<path d="' + GLIFO[el] + '" transform="translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') scale(' + (r * .72).toFixed(3) + ')" fill="#fff" stroke="#111" stroke-width="' + (0.16).toFixed(2) + '" stroke-linejoin="round" paint-order="stroke" pointer-events="none"/>' : '';
  function simboloEl(el, x, y, r, nota) {
    const f = (v) => v.toFixed(2);
    if (nueva()) r = r * 1.3;
    return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r + .25) + '" fill="' + elColor(el) + '" stroke="' + (nota ? '#f0b93a' : '#fff') + '" stroke-width="' + (nota ? '.45' : '.3') + '"' + (nota ? ' stroke-dasharray=".7 .45"' : '') + '/>' +
      '<image href="' + elImg(el) + '" x="' + f(x - r) + '" y="' + f(y - r) + '" width="' + f(2 * r) + '" height="' + f(2 * r) + '" pointer-events="none"/>'; // Felix (25-dic): solo sus iconos, sin símbolo encima
  }
  const chipEl = (el) => nueva() && GLIFO[el]
    ? '<svg class="el-sim" viewBox="-1 -1 2 2" role="img" aria-label="' + esc(el) + '"><title>' + esc(el) + '</title><image href="' + elImg(el) + '" x="-1" y="-1" width="2" height="2"/></svg>'
    : '<img class="el-sim" src="' + elImg(el) + '" alt="" title="' + esc(el) + '">';

  // cuaderno del rival: notas propias sobre las piezas del rival, guardadas solo en este dispositivo
  const KEY_NOTAS = 'subvex-notas';
  // la partida se reconoce por sus ejércitos iniciales (no se añade nada al estado, que se comparte online)
  function idPartida() {
    if (!game) return null;
    const t = game.s.pieces.map((p) => p.card + (p.leader ? '*' : '')).join(',') + '|' + game.s.players.map((p) => p.name).join('|');
    let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  function notasDe(quien) { const t = store.get(KEY_NOTAS) || {}, id = idPartida(); return ((t[id] || {})[quien]) || {}; }
  function notaDe(p) {
    if (!game || CO.activo || game.s.over || S.todo) return null;
    const yo = viewer(); if (yo == null || p.owner === yo) return null;
    return notasDe(yo)[p.id] || null;
  }
  function guardarNota(pid, cambio) {
    const t = store.get(KEY_NOTAS) || {}, id = idPartida(), yo = viewer();
    const n = Object.assign({}, ((t[id] || {})[yo] || {})[pid] || {}, cambio, { t: Date.now() });
    Object.keys(n).forEach((k) => { if (n[k] == null) delete n[k]; });
    t[id] = t[id] || {}; t[id][yo] = t[id][yo] || {};
    if (Object.keys(n).length <= 1) delete t[id][yo][pid]; else t[id][yo][pid] = n;
    t[id].t = Date.now();
    // se guardan las notas de las 6 partidas más recientes
    const ids = Object.keys(t).sort((a, b) => (t[b].t || 0) - (t[a].t || 0)); ids.slice(6).forEach((k) => delete t[k]);
    store.set(KEY_NOTAS, t);
  }
  const MARCAS = [['lider', '♛ ¿Líder?'], ['nolider', 'No es el líder'], ['peligro', '! Peligrosa']];
  function htmlNotas(p) {
    const n = notaDe(p) || {}, c = n.card ? D.BYID[n.card] : null;
    let h = '<div class="notas-pieza"><div class="np-tit">Tus notas <small>solo las ves tú</small></div><div class="np-marcas">';
    MARCAS.forEach(([k, t]) => { h += '<button class="mini-btn' + (n.marca === k ? ' si' : '') + '" data-nota-marca="' + k + '" aria-pressed="' + (n.marca === k) + '">' + t + '</button>'; });
    h += '</div><button class="mini-btn np-carta" data-nota-carta>' + (c ? chipEl(c.el) + 'Crees que es ' + esc(c.name) + ' · cambiar' : 'Apuntar qué carta crees que es') + '</button></div>';
    return h;
  }
  function elegirCartaNota(pid) {
    const p = game.piece(pid), n = notaDe(p) || {};
    const enJuego = (c) => !game.rapido || game.s.pieces.some((q) => q.owner === p.owner && q.card === c.id); // en el modo rápido, solo sus 8
    const elems = D.ELEMS.filter((e) => D.CHARS.some((c) => c.el === e && enJuego(c)));
    let filtro = n.card ? D.BYID[n.card].el : elems[0];
    const pintar = (el) => {
      el.querySelector('#nc-filtros').innerHTML = elems.map((e) => '<button class="mini-btn' + (e === filtro ? ' si' : '') + '" data-nc-f="' + esc(e) + '">' + chipEl(e) + esc(e) + '</button>').join('');
      el.querySelector('#nc-lista').innerHTML = D.CHARS.filter((c) => c.el === filtro && enJuego(c)).map((c) => '<button class="carta-mini' + (c.id === n.card ? ' elegida' : '') + '" data-nc="' + c.id + '"><img src="' + img(c.id, true) + '" alt=""><div class="pie"><b>' + esc(c.name) + '</b></div></button>').join('');
    };
    dialogo('¿Qué carta crees que es la pieza ' + p.num + '?', '<p class="nota">Es solo una nota para ti: el juego no te dice si aciertas.</p><div class="np-filtros" id="nc-filtros"></div><div class="rejilla" id="nc-lista"></div>',
      [{ t: 'Borrar la nota de carta', fn: () => { guardarNota(pid, { card: null }); renderPartida(); } }, { t: 'Cancelar' }], (el) => {
        pintar(el);
        el.querySelector('#nc-filtros').onclick = (e) => { const b = e.target.closest('[data-nc-f]'); if (b) { filtro = b.dataset.ncF; pintar(el); } };
        el.querySelector('#nc-lista').onclick = (e) => { const b = e.target.closest('[data-nc]'); if (!b) return; guardarNota(pid, { card: b.dataset.nc }); $('dialogo').hidden = true; snd('sel'); renderPartida(); };
      });
  }
  function abrirNotas(pid) {
    const p = game.piece(pid);
    dialogo('Tus notas sobre la pieza ' + p.num + ' del rival', htmlNotas(p) + '<p class="nota">Lo que apuntes aquí se ve en la pieza del tablero. En partidas en el mismo dispositivo, tu rival no lo ve en su turno.</p>', [{ t: 'Listo', primario: true, fn: () => renderPartida() }], (el) => {
      el.onclick = (e) => {
        const m = e.target.closest('[data-nota-marca]');
        if (m) { const n = notaDe(p) || {}; guardarNota(pid, { marca: n.marca === m.dataset.notaMarca ? null : m.dataset.notaMarca }); el.querySelector('.notas-pieza').outerHTML = htmlNotas(p); renderTablero(); return; }
        if (e.target.closest('[data-nota-carta]')) elegirCartaNota(pid);
      };
    });
  }

  // alcance de una pieza si le tocara mover (para los avisos de amenaza)
  function alcance(p) {
    const out = new Set(T.ADJ[p.cell]);
    const PR = game.s.reglas && game.s.reglas.portales, PO = PR === true ? T.PORTALES : PR;
    if (PO) PO.forEach((par) => { const i = par.indexOf(p.cell); if (i >= 0) out.add(par[1 - i]); });
    T.CARRIL[p.cell].forEach((l) => { for (const c of l) { const o = game.pieceAt(c); if (o && o.owner === p.owner) break; out.add(c); if (o) break; } });
    return out;
  }
  function amenazadas() {
    const out = new Set();
    if (S.amenazas === false || !game || game.s.over || CO.activo || S.todo) return out;
    const yo = viewer(); if (yo == null) return out;
    game.alivePieces(1 - yo).forEach((e) => { if (e.cell === null) return; alcance(e).forEach((c) => { const o = game.pieceAt(c); if (o && o.owner === yo) out.add(o.id); }); });
    return out;
  }

  // por qué no se puede mover ahí: se explica en una línea junto a la casilla
  function razonNo(pid, cell) {
    const p = game.piece(pid);
    if (game.s.turno && game.s.turno.movs.includes(pid)) return 'Esta pieza ya ha movido este turno. Mueve otra distinta o termina el turno.';
    if (cell == null || cell === p.cell) return null;
    const a = T.cells[p.cell], b = T.cells[cell];
    const muro = (x, y) => x.r === 5 && x.wall && y.r === 4 && T.at(4, Math.floor(x.k / 2)) === y.idx;
    if (muro(a, b) || muro(b, a)) return 'Hay un hueco entre estas dos casillas.';
    if (T.portalDe(p.cell) === cell && !hayPortales()) return 'En este modo no hay portales.';
    if (T.MOVES[p.cell].includes(cell)) return 'Hay una pieza en medio del pasillo.';
    const cerca = T.MOVES[p.cell].some((c) => T.MOVES[c].includes(cell));
    return cerca ? 'Solo se mueve a una casilla que toque, como la torre: nunca en diagonal ni dos de golpe.' : null;
  }
  let notaT = null;
  function notaTablero(texto, cell, tipo) {
    let el = $('arr-et');
    if (!el) { el = document.createElement('div'); el.id = 'arr-et'; el.className = 'arr-et'; el.hidden = true; document.body.appendChild(el); }
    clearTimeout(notaT);
    if (!texto) { el.hidden = true; return; }
    const q = cell != null ? posPantalla(cell) : null;
    el.className = 'arr-et' + (tipo ? ' ' + tipo : '');
    el.innerHTML = texto; el.hidden = false;
    const W = el.offsetWidth, H = el.offsetHeight;
    const x = q ? q.x : innerWidth / 2, y = q ? q.y : innerHeight / 2;
    el.style.left = Math.max(6, Math.min(innerWidth - W - 6, x - W / 2)) + 'px';
    el.style.top = Math.max(6, y - H - 30) + 'px';
    if (tipo === 'error') notaT = setTimeout(() => { el.hidden = true; }, 2600);
  }

  // arrastrar y soltar con imán, vista previa y lupa
  const DR = { pid: null, x0: 0, y0: 0, activo: false, dest: null, tipo: '' };
  let largoT = null;
  function puedeArrastrar(pid) {
    if (!game || game.s.over || CO.activo || modo || turnoAjeno() || game.s.pending.length) return false;
    const p = game.piece(pid); return !!p && p.owner === game.cur && game.legalMoves(pid).length > 0;
  }
  function posPantalla(cell) {
    if (usa3d() && b3d && b3d.proyectar) return b3d.proyectar(cell);
    const sv = $('tablero'), m = sv.getScreenCTM(); if (!m) return null;
    const [x, y] = T.center(T.cells[cell]); const pt = sv.createSVGPoint(); pt.x = x; pt.y = y; const q = pt.matrixTransform(m); return { x: q.x, y: q.y };
  }
  // la casilla válida más cercana al dedo, a menos de 56 px; si el origen está más cerca, no hay destino (soltar cancela)
  function iman(cx, cy) {
    const p = game.piece(DR.pid), o = posPantalla(p.cell);
    let mejor = null, dm = 56;
    if (o) dm = Math.min(dm, Math.hypot(o.x - cx, o.y - cy));
    game.legalMoves(DR.pid).forEach((m) => { const q = posPantalla(m.cell); if (!q) return; const d = Math.hypot(q.x - cx, q.y - cy); if (d < dm) { dm = d; mejor = m; } });
    return mejor;
  }
  // tercer estudio de UX: el destino se elige por la dirección del dedo, no por su distancia (rosa de destinos)
  // ángulo de cada destino visto desde la pieza; los que van casi en la misma dirección (pasillos) forman un grupo
  function rosa(pid) {
    const p = game.piece(pid), o = posPantalla(p.cell); if (!o) return null;
    const lista = game.legalMoves(pid).map((m) => { const q = posPantalla(m.cell); return q ? { m: m, x: q.x, y: q.y, a: Math.atan2(q.y - o.y, q.x - o.x), d: Math.hypot(q.x - o.x, q.y - o.y) } : null; }).filter(Boolean);
    const dif = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
    const grupos = [];
    lista.sort((a, b) => a.d - b.d).forEach((it) => { const g = grupos.find((gr) => dif(gr[0].a, it.a) < 12 * Math.PI / 180); if (g) g.push(it); else grupos.push([it]); });
    return { o: o, grupos: grupos, dif: dif };
  }
  function imanDir(cx, cy) {
    const R = rosa(DR.pid); if (!R) return null;
    const dx = cx - R.o.x, dy = cy - R.o.y, d = Math.hypot(dx, dy);
    if (d < 18) return null; // soltar sobre la propia pieza cancela
    const a = Math.atan2(dy, dx);
    let mejor = null, dm = 75 * Math.PI / 180;
    R.grupos.forEach((g) => { const e = R.dif(g[0].a, a); if (e < dm) { dm = e; mejor = g; } });
    if (!mejor) return null;
    // dentro de un pasillo, la distancia del dedo elige hasta dónde se llega
    let it = mejor[0], de = Infinity;
    if (mejor.length > 1) mejor.forEach((x) => { const e = Math.abs(x.d - d); if (e < de) { de = e; it = x; } });
    return it.m;
  }
  // piezas rivales que podrían atacar la casilla de destino en su próximo movimiento (solo lo que se ve en el tablero)
  function riesgoEn(pid, cell) {
    const p = game.piece(pid), antes = p.cell; let n = 0;
    p.cell = cell; // se prueba la pieza en el destino (la casilla de origen queda libre) y se devuelve enseguida
    try { game.alivePieces(1 - p.owner).forEach((e) => { if (e.cell !== null && e.cell !== cell && alcance(e).has(cell)) n++; }); } finally { p.cell = antes; }
    return n;
  }
  function etiquetaDestino(m) {
    let t = etiquetaBase(m);
    if (nueva() && S.riesgo !== false && !m.enemy && DR.pid) { const n = riesgoEn(DR.pid, m.cell); t += ' <span class="riesgo' + (n ? ' si' : '') + '">· ' + (n === 0 ? 'ningún rival llega' : n === 1 ? '1 rival llega' : n + ' rivales llegan') + '</span>'; }
    return t;
  }
  function etiquetaBase(m) {
    if (m.enemy) return '<b>⚔ Combate</b> con la pieza ' + game.piece(m.enemy).num;
    if (m.portal) return '<b>◎ Portal</b>';
    if (m.carril) return '<b>» Pasillo</b> hasta aquí';
    if (game.balizas && game.balizas().includes(m.cell)) return '<b>★ Baliza</b>';
    if (m.cell === T.CENTER) return '<b>✦ Centro</b>';
    return '<b>Mover aquí</b>';
  }
  // pieza propia que se puede mover más cercana al dedo, en pantalla (vale para 2D y 3D)
  function piezaCercaPant(cx, cy) {
    let mejor = null, dm = 24;
    game.alivePieces(game.cur).forEach((p) => { if (p.cell === null || !puedeArrastrar(p.id)) return; const q = posPantalla(p.cell); if (!q) return; const d = Math.hypot(q.x - cx, q.y - cy); if (d < dm) { dm = d; mejor = p.id; } });
    return mejor;
  }
  // con el dedo en 3D: destino o pieza más cercana a la pulsación, en pantalla
  function cercanoPant(cx, cy) {
    let mejor = null, dm = 24;
    destinos().forEach((m) => { const q = posPantalla(m.cell); if (!q) return; const d = Math.hypot(q.x - cx, q.y - cy); if (d < dm) { dm = d; mejor = { cell: m.cell, pid: null }; } });
    if (mejor) return mejor;
    dm = 24;
    game.s.pieces.forEach((p) => { if (!p.alive || p.cell === null) return; const q = posPantalla(p.cell); if (!q) return; const d = Math.hypot(q.x - cx, q.y - cy); if (d < dm) { dm = d; mejor = { cell: null, pid: p.id }; } });
    return mejor;
  }
  function piezaCerca(cx, cy, e) {
    const pe = e && e.target.closest && e.target.closest('[data-pid]');
    if (pe) return pe.dataset.pid;
    if (!e || e.pointerType === 'mouse') return null;
    const sv = $('tablero'), q = puntoSvg(cx, cy); if (!q) return null;
    const upx = sv.viewBox.baseVal.width / sv.getBoundingClientRect().width;
    let mejor = null, dm = Math.max(3, 20 * upx);
    game.s.pieces.forEach((p) => { if (!p.alive || p.cell === null) return; const [x, y] = T.center(T.cells[p.cell]); const d = Math.hypot(x - q.x, y - q.y); if (d < dm) { dm = d; mejor = p.id; } });
    return mejor;
  }
  function empezarArrastre(pid, e) {
    if (!puedeArrastrar(pid)) return false;
    DR.pid = pid; DR.x0 = e.clientX; DR.y0 = e.clientY; DR.activo = false; DR.dest = null; DR.tipo = e.pointerType;
    cerrarPetalos();
    return true;
  }
  function moverArrastre(cx, cy, e) {
    if (!DR.pid) return;
    if (!DR.activo) {
      DR.activo = true; ZM.movido = true;
      if (sel !== DR.pid) { sel = DR.pid; snd('sel'); }
      pistaPieza(null); renderPartida();
    }
    const antes = DR.dest;
    DR.dest = nueva() ? imanDir(cx, cy) : iman(cx, cy);
    if (nueva() && DR.dest !== antes && (DR.dest || antes) && S.vibrar !== false && navigator.vibrate && DR.tipo !== 'mouse') { try { navigator.vibrate(10); } catch (er) { /* nada */ } }
    if (usa3d() && b3d) b3d.fantasma(DR.pid, DR.dest ? DR.dest.cell : null);
    else {
      const g = $('tablero').querySelector('[data-pid="' + DR.pid + '"]'), p = game.piece(DR.pid);
      if (g) {
        const [x0, y0] = T.center(T.cells[p.cell]);
        const q = DR.dest ? (() => { const [x, y] = T.center(T.cells[DR.dest.cell]); return { x, y }; })() : puntoSvg(cx, cy);
        g.setAttribute('transform', 'translate(' + (q.x - x0).toFixed(2) + ' ' + (q.y - y0).toFixed(2) + ')');
        g.classList.add('arrastrada');
      }
      if (DR.tipo !== 'mouse' && !nueva()) lupa(cx, cy);
      lineaArrastre(DR.dest ? DR.dest.cell : null);
    }
    if (DR.dest) notaTablero(etiquetaDestino(DR.dest), DR.dest.cell, 'previa' + (DR.dest.enemy ? ' combate' : ''));
    else notaTablero('Suelta aquí para no mover', null, 'cancelar');
    if (!DR.dest) { const el = $('arr-et'); el.style.left = Math.max(6, Math.min(innerWidth - el.offsetWidth - 6, cx - el.offsetWidth / 2)) + 'px'; el.style.top = Math.max(6, cy - el.offsetHeight - (DR.tipo === 'mouse' ? 24 : 170)) + 'px'; }
  }
  function soltarArrastre(ok) {
    if (!DR.pid) return;
    const pid = DR.pid, d = ok !== false && DR.activo ? DR.dest : null, activo = DR.activo;
    DR.pid = null; DR.activo = false; DR.dest = null;
    lupa(null); notaTablero(null); lineaArrastre(null);
    if (b3d && b3d.fantasma) b3d.fantasma(null, null);
    if (!activo) return;
    if (d && !turnoAjeno() && game.legalMoves(pid).some((m) => m.cell === d.cell)) mover(pid, d.cell);
    else renderPartida();
  }
  // línea de la pieza al destino elegido mientras se arrastra (2D)
  function lineaArrastre(cell) {
    const g = $('t-dinamico'); if (!g) return;
    let l = $('arr-linea');
    if (cell == null || !DR.pid || !nueva()) { if (l) l.remove(); return; }
    const p = game.piece(DR.pid); const [x0, y0] = T.center(T.cells[p.cell]), [x1, y1] = T.center(T.cells[cell]);
    if (!l) { l = document.createElementNS('http://www.w3.org/2000/svg', 'g'); l.id = 'arr-linea'; l.setAttribute('pointer-events', 'none'); g.insertBefore(l, g.firstChild); }
    l.innerHTML = '<line x1="' + x0 + '" y1="' + y0 + '" x2="' + x1 + '" y2="' + y1 + '" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".85"/><circle cx="' + x1 + '" cy="' + y1 + '" r="' + (radioFicha(cell) + 1.6) + '" fill="none" stroke="#fff" stroke-width="1"/>';
  }

  // pétalos: al tocar una pieza propia con el dedo, un botón grande por destino alrededor de la pieza
  const PET = { pid: null };
  document.body.appendChild($('petalos'));
  function iconoDestino(m) {
    if (m.enemy) return '⚔'; if (m.portal) return '◎'; if (m.carril) return '»';
    if (game.balizas && game.balizas().includes(m.cell)) return '★'; if (m.cell === T.CENTER) return '✦'; return '';
  }
  function cerrarPetalos() { PET.pid = null; $('petalos').hidden = true; $('petalos').innerHTML = ''; }
  function abrirPetalos(pid, gi) {
    const R = rosa(pid); if (!R || !R.grupos.length) { cerrarPetalos(); return; }
    PET.pid = pid;
    let h = '';
    const boton = (m, px, py, cont, extra) => {
      const base = etiquetaBase(m).replace(/<[^>]*>/g, '').replace(/^[^\wÁÉÍÓÚáéíóúñ»]+/, '').trim();
      const nombre = m.enemy ? 'Atacar a la pieza ' + game.piece(m.enemy).num : base === 'Mover aquí' ? base : 'Mover aquí: ' + base;
      return '<button class="petalo' + (m.enemy ? ' combate' : '') + '"' + (extra || ' data-cell="' + m.cell + '"') + ' style="left:' + (px - 24).toFixed(0) + 'px;top:' + (py - 24).toFixed(0) + 'px" aria-label="' + esc(nombre) + '">' + cont + '</button>';
    };
    if (gi != null && R.grupos[gi]) {
      // un pasillo: una fila de botones numerados por casillas recorridas, junto a la pieza
      const g = R.grupos[gi], porFila = Math.max(1, Math.floor((innerWidth - 16) / 54));
      const filas = Math.ceil(g.length / porFila), ancho = Math.min(g.length, porFila) * 54;
      const y0 = R.o.y + (R.o.y > innerHeight / 2 ? -60 - (filas - 1) * 54 : 60);
      const x0 = Math.max(8 + 27, Math.min(innerWidth - 8 - ancho + 27, R.o.x - ancho / 2 + 27));
      g.forEach((it, k) => { h += boton(it.m, x0 + (k % porFila) * 54, y0 + Math.floor(k / porFila) * 54, '<span class="pasos">' + (k + 1) + '</span>').replace(/aria-label="Mover aquí[^"]*"/, 'aria-label="Avanzar ' + (k + 1) + (k ? ' casillas' : ' casilla') + '"'); });
    } else {
      // un pétalo por dirección; los destinos de un mismo pasillo van juntos en uno
      const items = R.grupos.map((g, k) => ({ g: g, k: k, a: g[0].a }));
      const n = items.length, rad = Math.max(64, n * 54 / (2 * Math.PI)), sep = 2 * Math.asin(Math.min(1, 27 / rad));
      items.sort((a, b) => a.a - b.a);
      for (let v = 0; v < 80 && n > 1; v++) {
        let cambio = false;
        for (let k = 0; k < n; k++) {
          const A = items[k], B = items[(k + 1) % n];
          let gap = B.a - A.a; if (k === n - 1) gap += 2 * Math.PI;
          if (gap < sep - 1e-4) { const d = (sep - gap) / 2; A.a -= d; B.a += d; cambio = true; }
        }
        if (!cambio) break;
      }
      // si el anillo se sale de la pantalla, se mueve entero hacia dentro (así los pétalos no se montan)
      const xs = items.map((x) => R.o.x + Math.cos(x.a) * rad), ys = items.map((x) => R.o.y + Math.sin(x.a) * rad);
      const ddx = Math.max(0, 28 - Math.min(...xs)) - Math.max(0, Math.max(...xs) - (innerWidth - 28));
      const ddy = Math.max(0, 28 - Math.min(...ys)) - Math.max(0, Math.max(...ys) - (innerHeight - 28));
      items.forEach((x, k) => {
        const px = xs[k] + ddx, py = ys[k] + ddy;
        const m = x.g[0].m, ic = iconoDestino(m);
        if (x.g.length > 1) h += boton(m, px, py, '<span class="pasos">» ' + x.g.length + '</span>', ' data-grupo="' + x.k + '" title="Pasillo: elige hasta dónde"').replace(/aria-label="[^"]*"/, 'aria-label="Pasillo de ' + x.g.length + ' casillas: elige hasta dónde"');
        else h += boton(m, px, py, ic ? '<span>' + ic + '</span>' : '<span class="flecha" style="transform:rotate(' + (x.g[0].a * 180 / Math.PI).toFixed(0) + 'deg)">➜</span>');
      });
    }
    $('petalos').innerHTML = h; $('petalos').hidden = false;
  }
  // al pasar el dedo o el ratón por un pétalo, se señala su casilla
  $('petalos').addEventListener('pointerover', (e) => { const b = e.target.closest('[data-cell]'); if (b && PET.pid) notaTablero(etiquetaDestino(game.legalMoves(PET.pid).find((m) => m.cell === +b.dataset.cell) || {}), +b.dataset.cell, 'previa'); });
  $('petalos').addEventListener('click', (e) => {
    const gr = e.target.closest('[data-grupo]'); if (gr) { abrirPetalos(PET.pid, +gr.dataset.grupo); if (e.detail === 0) { const f = $('petalos').querySelector('button'); if (f) f.focus(); } return; }
    const b = e.target.closest('[data-cell]'); if (!b) return;
    const pid = PET.pid, cell = +b.dataset.cell; cerrarPetalos(); notaTablero(null);
    if (pid && !turnoAjeno() && game.legalMoves(pid).some((m) => m.cell === cell)) mover(pid, cell);
  });
  let ultimoPuntero = 'mouse';
  document.addEventListener('pointerdown', (e) => { ultimoPuntero = e.pointerType || 'mouse'; if (!$('petalos').hidden && !e.target.closest('#petalos')) cerrarPetalos(); }, true);
  addEventListener('resize', cerrarPetalos);
  function lupa(cx, cy) {
    let L = $('lupa');
    if (!L) { L = document.createElement('div'); L.id = 'lupa'; L.className = 'lupa'; L.hidden = true; L.innerHTML = '<svg viewBox="0 0 10 10"><use href="#t-raiz"/></svg>'; document.body.appendChild(L); }
    if (cx == null || usa3d()) { L.hidden = true; return; }
    const sv = $('tablero'), q = puntoSvg(cx, cy); if (!q) return;
    const upx = sv.viewBox.baseVal.width / sv.getBoundingClientRect().width;
    const TAM = 132, aum = 2.6, w = TAM * upx / aum;
    L.firstChild.setAttribute('viewBox', (q.x - w / 2).toFixed(2) + ' ' + (q.y - w / 2).toFixed(2) + ' ' + w.toFixed(2) + ' ' + w.toFixed(2));
    let top = cy - TAM - 56, left = cx - TAM / 2;
    if (top < 4) { top = Math.max(4, cy - TAM / 2); left = cx < innerWidth / 2 ? cx + 56 : cx - TAM - 56; }
    L.style.left = Math.max(4, Math.min(innerWidth - TAM - 4, left)) + 'px'; L.style.top = top + 'px';
    L.hidden = false;
  }

  // fichas de movimiento y «Terminar turno» junto al pulgar
  function renderPulgar() {
    const f = $('p-fichas'), t = $('p-terminar');
    const mio = game && !game.s.over && !CO.activo && !turnoAjeno() && !modo;
    const n = game && game.movsPorTurno ? game.movsPorTurno() : 1, tu = game && game.s.turno || { movs: [] };
    f.hidden = !game || game.s.over || CO.activo;
    if (!f.hidden) {
      const quedan = tu.fin || tu.combate ? 0 : Math.max(0, n - Math.min(n, tu.movs.length));
      let h = ''; for (let k = 0; k < n; k++) h += '<i class="' + (k < quedan ? 'lleno' : '') + '" style="--jc:' + colorJ(game.cur) + '"></i>';
      f.innerHTML = h; f.title = quedan === 0 ? 'Sin movimientos' : quedan === 1 ? 'Queda 1 movimiento' : 'Quedan ' + quedan + ' movimientos';
      f.classList.toggle('ajeno', !mio);
    }
    t.hidden = !(mio && game.puedeTerminar && game.puedeTerminar());
    $('p-deshacer').hidden = !(nueva() && mio && game.puedeDeshacer && game.puedeDeshacer() && controlador(game.cur) === 'local');
  }
  $('p-terminar').onclick = () => $('p-pasar').onclick();
  $('p-menu2').onclick = () => $('p-menu').onclick();
  $('p-deshacer').onclick = () => {
    if (!game || turnoAjeno() || !game.puedeDeshacer()) return;
    accion({ t: 'deshace' }); sel = null; cerrarPetalos();
    trasAccion(game.deshacer()); snd('sel');
  };

  // hoja deslizante del panel en móvil: cerrada, media o completa
  const HOJA = { estado: 'media', y0: null, h0: 0 };
  function ponerHoja(e) { HOJA.estado = e; $('partida').dataset.hoja = e; }
  ponerHoja('media');
  // interfaz nueva: en móviles altos el panel queda fijo; en los bajos solo dos alturas (cerrada y media)
  // Felix (25-dic noche): en el móvil en vertical el tablero ocupa toda la pantalla y el panel es una hoja que se sube (cerrada por defecto)
  const inmersivo = () => nueva() && innerWidth <= 980 && innerHeight > innerWidth;
  function ordenHoja() { return !nueva() ? ['cerrada', 'media', 'completa'] : inmersivo() ? ['cerrada', 'media'] : innerHeight >= 700 || innerWidth > innerHeight ? ['media'] : ['cerrada', 'media']; }
  function ajustarHoja() {
    const o = ordenHoja(), imm = inmersivo(), antes = $('partida').classList.contains('inmersivo');
    $('partida').classList.toggle('inmersivo', imm);
    if (imm && !antes) ponerHoja('cerrada'); else if (!o.includes(HOJA.estado)) ponerHoja('media');
    $('partida').classList.toggle('hoja-fija', o.length === 1);
  }
  // en modo inmersivo: tocar la línea del turno o el resumen de la pieza sube la hoja; tocar el tablero la baja
  $('p-estado').addEventListener('click', () => { if (inmersivo()) { cerrarPetalos(); } if (inmersivo()) ponerHoja(HOJA.estado === 'cerrada' ? 'media' : 'cerrada'); });
  $('p-selmini').addEventListener('click', () => { if (inmersivo()) { cerrarPetalos(); pestana('ficha'); ponerHoja('media'); } });
  document.querySelector('#partida .tablero-caja').addEventListener('pointerdown', (e) => { if (inmersivo() && HOJA.estado !== 'cerrada' && !e.target.closest('.pulgar')) ponerHoja('cerrada'); }, true);
  addEventListener('resize', ajustarHoja); ajustarHoja();
  $('p-asa').onclick = () => { if (HOJA.arrastrada) { HOJA.arrastrada = false; return; } const o = ordenHoja(); ponerHoja(o[(o.indexOf(HOJA.estado) + 1) % o.length]); };
  $('p-asa').addEventListener('pointerdown', (e) => { HOJA.y0 = e.clientY; HOJA.arrastrada = false; try { $('p-asa').setPointerCapture(e.pointerId); } catch (er) { /* nada */ } });
  $('p-asa').addEventListener('pointermove', (e) => { if (HOJA.y0 == null) return; if (Math.abs(e.clientY - HOJA.y0) > 30) HOJA.arrastrada = true; });
  $('p-asa').addEventListener('pointerup', (e) => {
    if (HOJA.y0 == null) return; const dy = e.clientY - HOJA.y0; HOJA.y0 = null;
    if (Math.abs(dy) < 30) return;
    const orden = ordenHoja(), i = Math.max(0, orden.indexOf(HOJA.estado));
    ponerHoja(orden[Math.max(0, Math.min(orden.length - 1, i + (dy < 0 ? 1 : -1) * (Math.abs(dy) > 160 ? 2 : 1)))]);
  });
  // pestañas del panel en móvil: Ficha, Ejércitos, Registro
  function pestana(t) {
    $('p-panel').dataset.tab = t;
    $('p-tabs').querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
  }
  $('p-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) pestana(b.dataset.tab); });
  // registro: icono según lo que pasó, y pulsar una línea señala la casilla
  function iconoLog(t) {
    if (/^Empieza/.test(t)) return ['⚑', 'inicio'];
    if (/abandona|empate|Ha caído el líder|líderes/.test(t)) return ['♛', 'fin'];
    if (/^Cae |cae debilitada|se debilita/.test(t)) return ['✕', 'cae'];
    if (/ataca/.test(t)) return ['⚔', 'ataque'];
    if (/Revelación|Epifanía|revela|descubre|al descubierto/.test(t)) return ['◉', 'info'];
    if (/huye|vuelve a su zona|nulo/.test(t)) return ['↩', 'huida'];
    if (/resucita/.test(t)) return ['✚', 'res'];
    if (/cambia/.test(t)) return ['⇄', 'cambio'];
    if (/mueve/.test(t)) return ['➜', 'mueve'];
    return ['•', 'otro'];
  }
  let foco = null;
  $('p-log').addEventListener('click', (e) => {
    const rb = e.target.closest('[data-res-cb]'); if (rb) { verResumen(+rb.dataset.resCb); return; }
    const li = e.target.closest('[data-foco]'); if (!li) return;
    foco = +li.dataset.foco; renderPartida();
    clearTimeout(foco.t); clearTimeout(window.__focoT); window.__focoT = setTimeout(() => { foco = null; if (game) renderPartida(); }, 2200);
  });

  // ficha flotante al pasar el ratón por una pieza: lo que sabes de ella
  function pistaPieza(pid, x, y) {
    let el = $('pista-pieza');
    if (!el) { el = document.createElement('div'); el.id = 'pista-pieza'; el.className = 'pista-pieza'; el.hidden = true; document.body.appendChild(el); }
    if (!game || pid == null || !$('combate').hidden || !$('pase').hidden || !$('dialogo').hidden) { el.hidden = true; el.dataset.pid = ''; return; }
    const p = game.piece(pid); if (!p) { el.hidden = true; return; }
    if (el.dataset.pid !== String(pid)) {
      const v = vista(pid), mio = p.owner === viewer() || v.own;
      const c = v.card ? D.BYID[v.card] : null;
      let lider = '';
      if (v.leader === true) lider = '<span class="pp-lider">♛ Es el líder</span>';
      else if (v.leader === false && !mio) lider = '<span class="pp-dim">No es el líder</span>';
      else if (!mio) lider = '<span class="pp-dim">¿Líder? No lo sabes</span>';
      const fuente = !mio && v.how ? '<span class="pp-dim">Lo sabes por ' + esc(v.how) + '</span>' : (!mio && v.card ? '<span class="pp-dim">Vista en combate</span>' : '');
      el.innerHTML = (c ? ARTE.cara(c.id, 0.8, 1.2) : '<div class="pp-dorso">?</div>') +
        '<div class="pp-txt"><small><span class="bola" style="background:' + colorJ(p.owner) + '"></span>Pieza ' + p.num + ' · ' + esc(game.name(p.owner)) + '</small>' +
        '<b>' + (c ? esc(c.name) + (v.fake ? ' <span class="pp-dim">(puede ser falsa)</span>' : '') : 'Carta desconocida') + '</b>' +
        (c ? '<span>' + esc(c.el) + ' · ' + esc(c.rol) + (c.hp != null ? ' · HP ' + c.hp + ' · SPD ' + c.spd : '') + '</span>' : '') +
        lider + fuente + (p.alive ? '' : '<span class="pp-dim">Caída</span>') + '</div>';
      el.dataset.pid = pid;
    }
    el.hidden = false;
    const W = el.offsetWidth, H = el.offsetHeight;
    let lx = x + 18, ly = y + 18;
    if (lx + W > window.innerWidth - 8) lx = x - W - 18;
    if (ly + H > window.innerHeight - 8) ly = y - H - 18;
    el.style.left = Math.max(8, lx) + 'px'; el.style.top = Math.max(8, ly) + 'px';
  }
  $('tablero').addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const pe = e.target.closest('[data-pid]'); pistaPieza(pe ? pe.dataset.pid : null, e.clientX, e.clientY);
  });
  $('tablero').addEventListener('pointerleave', () => pistaPieza(null));
  $('p-vista').onclick = () => { S.vista3d = !S.vista3d; guardarAjustes(); dibujarTablero(); };
  $('p-centrar').onclick = () => { if (usa3d()) { if (b3d) b3d.setVista(viewer()); } else resetZoom(); };

  // Felix (26-dic): el combate a medias también se guarda, para que recargar no sirva para repetirlo.
  // Se guarda la partida justo antes del ataque, la semilla de las tiradas y cada respuesta; al continuar se reproduce.
  let CBG = null;
  function prepararCombateGuardado(pid, cell) {
    CBG = null;
    if (!game || esOnline() || game.rng || CO.activo) return;
    const q = game.pieceAt(cell), p = game.piece(pid);
    if (!q || !p || q.owner === p.owner) return;
    const seed = (Math.random() * 4294967296) >>> 0;
    CBG = { s0: JSON.stringify(game.s), pid: pid, cell: cell, seed: seed, resp: [] };
    game.rng = J.rngSemilla(seed);
  }
  function guardarCombate() { if (CBG) store.set(KEY_CB, CBG); }
  function acabarCombateGuardado() {
    if (!CBG) return;
    CBG = null; store.del(KEY_CB);
    if (game && !esOnline()) delete game.rng;
  }
  // continúa un combate guardado: true si lo ha retomado
  function retomarCombate(sv) {
    const cb = store.get(KEY_CB);
    if (!cb || cb.s0 !== JSON.stringify(sv)) { if (cb) store.del(KEY_CB); return false; }
    try {
      game.rng = J.rngSemilla(cb.seed);
      const r = game.move(cb.pid, cb.cell);
      if (r.type !== 'combat') throw new Error('sin combate');
      cb.resp.forEach((v) => r.session.answer(v));
      if (r.session.result) throw new Error('combate ya acabado');
      CBG = cb;
      mostrar('partida'); dibujarTablero(); renderPartida(); abrirCombate(r.session);
      return true;
    } catch (e) {
      // si algo no cuadra, se vuelve a la partida de antes del ataque
      store.del(KEY_CB); CBG = null; game = J.Game.load(JSON.parse(cb.s0));
      return false;
    }
  }
  function mover(pid, cell) {
    const humano = !turnoAjeno();
    accion({ t: 'mueve', pid: pid, cell: cell });
    prepararCombateGuardado(pid, cell);
    const r = game.move(pid, cell);
    if (r.type === 'combat' && CBG) { store.set(KEY_PART, JSON.parse(CBG.s0)); guardarCombate(); } else if (CBG) acabarCombateGuardado();
    sel = null;
    snd(r.type === 'combat' ? 'combate' : 'mover');
    if (humano) tutoEvento('mueve');
    if (r.type === 'combat') { abrirCombate(r.session); return; }
    trasAccion(r);
  }

  function trasAccion(r) {
    if (game && game.duelo) { seguirDuelo(); return; }
    guardarPartida();
    if (r.type === 'over') { renderPartida(); fin(); return; }
    if (r.type === 'pending') { renderPartida(); pendiente(); return; }
    // segunda pieza del mismo turno: sigue el mismo jugador, sin pantalla de cambio
    if (r.type === 'again') { sel = null; modo = null; renderPartida(); if (turnoIA()) jugarIA(); return; }
    inicioTurno();
  }

  function pendiente() {
    const pd = game.s.pending[0];
    if (!pd) return;
    if (turnoIA()) { jugarIA(); return; }
    if (turnoAjeno()) { renderPartida(); return; }
    if (pd.type === 'flee') {
      const p = game.piece(pd.piece);
      modo = { tipo: 'huida', celdas: game.freeSpawns(p.owner), pid: p.id, texto: game.name(p.owner) + ': elige la casilla de aparición a la que vuelve tu pieza ' + p.num + '.' };
      renderPartida();
    } else if (pd.type === 'resurrect') {
      const caidas = game.fallen(pd.player).filter((p) => !p.leader);
      dialogo('Tu líder ha llegado al centro', '<p>Puedes resucitar una criatura caída (una sola vez por partida). Volverá a tu zona de aparición con toda su vida.</p><div class="rejilla" id="dl-res">' +
        caidas.map((p) => '<button class="carta-mini" data-res="' + p.id + '"><img src="' + img(p.card, true) + '" alt=""><div class="pie"><b>' + esc(D.BYID[p.card].name) + '</b>Pieza ' + p.num + '</div></button>').join('') + '</div>',
      [{ t: 'No resucitar ahora', fn: () => resolverPend(null) }], (el) => {
        el.querySelector('#dl-res').onclick = (e) => {
          const b = e.target.closest('[data-res]'); if (!b) return;
          $('dialogo').hidden = true;
          const p = game.piece(b.dataset.res);
          modo = { tipo: 'res-casilla', celdas: game.freeSpawns(pd.player), pid: p.id, texto: 'Elige la casilla de aparición donde vuelve ' + D.BYID[p.card].name + ' (pieza ' + p.num + ').' };
          renderPartida();
        };
      });
    }
  }

  function resolverPend(v) { accion({ t: 'pend', v: v }); trasAccion(game.resolvePending(v)); }
  function clickModo(cell, pid) {
    if (modo.tipo === 'huida' && modo.celdas.includes(cell)) { modo = null; resolverPend(cell); return; }
    if (modo.tipo === 'res-casilla' && modo.celdas.includes(cell)) { const p = modo.pid; modo = null; resolverPend({ piece: p, cell: cell }); return; }
    if (modo.combate) { if (pid && modo.candidatos.includes(pid)) modo.elige(pid); return; }
    if (modo.tipo === 'revelar' && pid && modo.candidatos.includes(pid)) {
      const who = modo.pid; modo = null;
      const r = game.doReveal(who, pid);
      const p = game.piece(pid);
      dialogo('Revelación', '<p>La pieza ' + p.num + ' del rival es:</p><img class="carta-grande" src="' + img(p.card) + '" alt="">', [{ t: 'Entendido', primario: true, fn: () => trasAccion(r) }]);
      return;
    }
  }

  // Felix (23-dic): desde el turno 30, el líder que está o entra en su zona de aparición queda al descubierto
  function zonaDesde() { const z = game.s.reglas && game.s.reglas.zona; return z ? z.desde : null; }
  function zonaAviso() {
    const d = zonaDesde(); if (!d || game.s.over) return '';
    const f = d - game.s.turnNo;
    if (f > 6) return '';
    return f > 0 ? ' · zonas al descubierto en ' + f : ' · zonas al descubierto';
  }
  function zonaTitulo() { const d = zonaDesde(); return d ? ' title="' + esc('Desde el turno ' + d + ', el líder que está o entra en su zona de aparición queda al descubierto.') + '"' : ''; }
  // reloj del turno (Felix, 24-dic): cuenta mientras se decide en el tablero; no corre en combate ni con la pantalla de pase
  const RELOJ = { clave: null, fin: 0 };
  function limiteTurno() { return game && game.s.reglas && game.s.reglas.tiempo ? game.s.reglas.tiempo : 0; }
  function relojTick() {
    const el = $('p-reloj');
    const lim = limiteTurno();
    const an = $('t-anillo'), bt = $('p-barra-tiempo');
    const anillo = (frac, urg) => {
      if (an) { if (frac == null) an.style.display = 'none'; else { an.style.display = ''; an.setAttribute('stroke', urg ? '#ff4a3d' : '#f0b93a'); an.setAttribute('stroke-dasharray', (frac * 100).toFixed(2) + ' 100'); an.setAttribute('opacity', urg ? '1' : '.8'); } }
      if (an && nueva()) an.style.display = 'none';
      const r2 = $('p-reloj2'); if (r2) { const vis = nueva() && frac != null && frac * lim <= 20; r2.hidden = !vis; if (vis) { const sg = Math.ceil(frac * lim); r2.textContent = '⏱ ' + sg + ' s'; r2.classList.toggle('urgente', sg <= 10); } }
      if (bt) { bt.hidden = frac == null || !usa3d() || nueva(); if (!bt.hidden) { bt.firstChild.style.width = (frac * 100).toFixed(1) + '%'; bt.firstChild.style.background = urg ? '#ff4a3d' : '#f0b93a'; } }
    };
    if (!game || CO.activo || game.s.over || !lim || (typeof tuto !== 'undefined' && tuto.activo)) { if (el) el.hidden = true; RELOJ.clave = null; if (game) anillo(null); return; }
    const pausa = !!sesion || !$('combate').hidden || game.s.pending.length > 0 || !$('pase').hidden;
    const clave = game.s.turnNo + ':' + game.cur;
    if (RELOJ.clave !== clave) { if (pausa) { if (el) el.hidden = true; anillo(null); return; } RELOJ.clave = clave; RELOJ.fin = Date.now() + lim * 1000; }
    const resta = Math.max(0, RELOJ.fin - Date.now());
    anillo(esIA() && game.cur === IAJ() ? null : resta / (lim * 1000), resta <= 15000);
    if (el) {
      const s = Math.ceil(resta / 1000);
      el.hidden = esIA() && game.cur === IAJ();
      el.textContent = '⏱ ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      el.classList.toggle('urgente', s <= 15);
    }
    if (resta <= 0 && !pausa && controlador(game.cur) === 'local' && !(esIA() && game.cur === IAJ())) {
      RELOJ.clave = null;
      sel = null; modo = null;
      $('dialogo').hidden = true;
      accion({ t: 'tiempo' });
      toast('Se ha acabado el tiempo de ' + game.name(game.cur) + '.');
      trasAccion(game.tiempoAgotado());
    }
  }
  setInterval(() => { if (game && !$('partida').hidden) relojTick(); }, 250);
  function textoEstado() {
    if (modo) return modo.texto + (modo.tipo === 'revelar' ? '' : '');
    if (esOnline() && turnoAjeno()) return 'Esperando a que juegue ' + game.name(1 - yoOn()) + '…';
    if (!turnoAjeno() && game.puedeTerminar && game.puedeTerminar() && !nueva()) return 'Puedes mover otra pieza distinta o terminar el turno.';
    return null;
  }

  // pastillas de movimientos del turno: llenas las que quedan; un combate termina el turno
  function movsHtml() {
    const n = game.movsPorTurno ? game.movsPorTurno() : 1, tu = game.s.turno || { movs: [] };
    const usados = Math.min(n, tu.movs.length), quedan = tu.fin || tu.combate ? 0 : n - usados;
    let h = '<span class="movs" title="Cada turno puedes mover ' + n + (n === 1 ? ' pieza' : ' piezas distintas') + '. Si una entra en combate, el turno acaba.">';
    for (let k = 0; k < n; k++) h += '<i class="' + (k < quedan ? 'lleno' : '') + '"></i>';
    return h + '<span>' + (quedan === 0 ? 'Sin movimientos' : quedan === 1 ? 'Queda 1 movimiento' : 'Quedan ' + quedan + ' movimientos') + '</span></span>';
  }
  // bloque único de objetivos: líder, balizas (si el modo las tiene), centro y zonas
  function renderObjetivos() {
    const fin = !!game.s.over;
    $('p-objetivos').hidden = fin;
    if (fin) return;
    // contador público de la casilla central (Felix, 23-dic: el líder que aguanta 10 turnos allí gana)
    const pcen = game.pieceAt(window.TABLERO.CENTER), ncen = game.turnosCentro(), max = (game.s.reglas && game.s.reglas.centro) || J.CENTRO_TURNOS || 10;
    $('p-centro').hidden = false;
    $('p-centro').classList.toggle('libre', !pcen);
    $('p-centro').innerHTML = pcen
      ? '<span class="bola" style="background:' + colorJ(pcen.owner) + '"></span><span>Centro: pieza ' + pcen.num + ' de ' + esc(game.name(pcen.owner)) + '</span><b>' + ncen + ' / ' + max + '</b>'
      : '<span class="bola vacia"></span><span>Centro libre</span><b>0 / ' + max + '</b>';
    $('p-centro').title = 'Si es el líder y empieza ' + max + ' turnos seguidos de su jugador en el centro, gana la partida.';
    // contador público de balizas (Felix, 24-dic)
    const nb = game.balizas ? game.balizas().length : 0;
    $('p-balizas').hidden = !nb;
    if (nb) {
      const b0 = game.balizasDe(0), b1 = game.balizasDe(1);
      $('p-balizas').innerHTML = '<span class="estrella">★</span><span>Balizas</span><span class="bola" style="background:' + colorJ(0) + '"></span><b>' + b0 + '</b><span class="bola" style="background:' + colorJ(1) + '"></span><b>' + b1 + '</b><span class="nota">/ ' + nb + '</span>';
      $('p-balizas').title = 'Gana quien empiece su turno con piezas en las ' + nb + ' balizas.';
    }
    const d = zonaDesde();
    $('p-zonas').hidden = !d;
    // cabina oscura (tercer estudio): solo se enseña lo que está en juego ahora mismo
    if (nueva()) {
      $('p-centro').hidden = !pcen;
      if (nb) $('p-balizas').hidden = game.balizasDe(0) + game.balizasDe(1) === 0;
      if (d) $('p-zonas').hidden = d - game.s.turnNo > 3;
      $('p-objetivos').hidden = $('p-centro').hidden && $('p-balizas').hidden && $('p-zonas').hidden;
      if (!d) return;
    }
    if (d) {
      const f = d - game.s.turnNo;
      $('p-zonas').textContent = f > 0 ? 'Zonas al descubierto desde el turno ' + d + ' (faltan ' + f + ')' : 'Zonas al descubierto: el líder en su zona de aparición se revela';
      $('p-zonas').classList.toggle('activa', f <= 0);
      $('p-zonas').title = 'Desde el turno ' + d + ', el líder que está o entra en su zona de aparición queda al descubierto.';
    }
  }

  // al volver a la app (Android), si el 3D se perdió mientras tanto, se rehace
  document.addEventListener('visibilitychange', () => { if (!document.hidden && b3d && b3d.perdido && b3d.perdido() && !$('partida').hidden && usa3d()) dibujarTablero(); });
  // lector de pantalla (25-dic): se anuncia lo nuevo del registro público
  function anunciar(t) { const r = $('anuncio'); if (!r) return; r.textContent = ''; setTimeout(() => { r.textContent = t; }, 30); }
  let logAnunciado = -1;
  function anunciarLog() {
    if (!game || !game.s.log) return;
    const L = game.s.log;
    if (logAnunciado < 0 || logAnunciado > L.length) { logAnunciado = L.length; return; }
    const nuevos = L.slice(logAnunciado).map((e) => e.t); logAnunciado = L.length;
    if (nuevos.length) anunciar(nuevos.slice(-3).join(' '));
  }
  function renderPartida(oculto) {
    if (!game || game.duelo) return;
    if (!(modo && modo.combate)) { document.body.classList.remove('eligiendo'); $('p-elige').hidden = true; }
    ajustarHoja();
    if (DOCK && DOCK.abierta) { if (oculto || CO.activo) cerrarDock(); else requestAnimationFrame(() => pintarDock()); }
    { const sp = sel && game ? game.piece(sel) : null; // resumen de la pieza elegida en la hoja cerrada
      const mini = $('p-selmini');
      if (sp && inmersivo() && !CO.activo) {
        const c = sp.owner === viewer() || S.todo || game.s.over ? D.BYID[sp.card] : null;
        mini.classList.toggle('con-carta', !!c);
        mini.innerHTML = c
          ? '<span class="sm-arte">' + ARTE.cara(c.id, 1, 1.25) + '<i class="sm-n">' + sp.num + '</i></span><span class="sm-txt"><b>' + esc(c.name) + '</b><span class="sm-rol">' + chipEl(c.el) + esc(c.rol) + '</span></span>' + hpspd(c).replace(/div/g, 'span') + '<span class="sm-ver" aria-hidden="true">▴</span>'
          : '<span class="bola" style="background:' + colorJ(sp.owner) + '"></span><span>Pieza ' + sp.num + '</span><span class="sm-ver">Ver ficha ▴</span>';
        mini.hidden = false;
      } else mini.hidden = true; }
    { const q = sel && game ? game.piece(sel) : null, cq = q && (q.owner === viewer() || S.todo) ? D.BYID[q.card] : null; if (window.PUNK && !CO.activo) PUNK.pieza(cq ? cq.el : null); }
    anunciarLog();
    if (!game) return;
    if (CO.activo) { renderColocar(); return; }
    const pl = game.s.players[game.cur];
    $('p-turno').innerHTML = '<span class="bola" style="background:' + colorJ(game.cur) + '"></span><span class="quien-turno">' + (game.s.over ? 'Partida terminada' : esIA() ? (game.cur === IAJ() ? 'Turno de ' + esc(nombreIA()) : 'Tu turno') : esOnline() && game.cur === yoOn() ? 'Tu turno' : 'Turno de ' + esc(pl.name)) + '</span>' +
      (esOnline() ? '<span class="conexion' + (ON && ON.rival ? ' si' : '') + '" title="' + (ON && ON.rival ? 'Tu rival está conectado' : 'Tu rival no tiene la partida abierta ahora') + '">' + (ON && ON.rival ? 'rival conectado' : 'rival ausente') + '</span>' : '') + '<span id="p-reloj" class="reloj" hidden></span>';
    // estado del turno (estudio de UX, 25-dic): movimientos que quedan y número de turno, siempre a la vista
    $('p-turno-sub').innerHTML = game.s.over ? '' : (nueva() ? '' : movsHtml()) + '<small>turno ' + game.s.turnNo + '</small>';
    if (PET.pid && PET.pid !== sel) cerrarPetalos();
    relojTick();
    renderObjetivos();
    // aviso si el rival online lleva un rato sin la partida abierta (estudio de UX, fase 3)
    const aus = esOnline() && ON && ON.ausente && !ON.esperar && !game.s.over && Date.now() - ON.ausente >= AUSENCIA;
    $('p-desconexion').hidden = !aus;
    if (aus) $('p-desconexion').innerHTML = '<b>' + esc(game.name(1 - yoOn())) + ' se ha desconectado.</b><div>La sala ' + esc(ON.code || '') + ' sigue abierta: si vuelve, la partida sigue donde estaba. Si sales, puedes volver desde la portada.</div><div class="botones"><button id="p-esperar">Esperar</button><button id="p-salir-sala">Salir</button></div>';
    const av = textoEstado();
    $('p-aviso').hidden = !av;
    if (av) $('p-aviso').innerHTML = esc(av) + (modo && modo.tipo === 'revelar' && !modo.combate ? '<div class="botones"><button id="p-cancelar">Cancelar</button></div>' : '');
    const cb = $('p-cancelar'); if (cb) cb.onclick = () => { modo = null; renderPartida(); };
    renderTablero(oculto);
    renderPulgar();
    if (oculto) { $('p-fichas').hidden = true; $('p-terminar').hidden = true; }
    if (oculto) { $('p-ficha').className = 'ficha vacia'; $('p-ficha').innerHTML = ''; $('p-propio').innerHTML = ''; $('p-rival').innerHTML = ''; $('p-eq-rival').innerHTML = ''; $('p-log').innerHTML = ''; return; }
    renderFicha();
    const yo = S.todo ? game.cur : viewer();
    $('p-t-propio').textContent = S.todo ? 'Ejército de ' + game.name(yo) : 'Tu ejército';
    $('p-t-rival').textContent = S.todo ? 'Ejército de ' + game.name(1 - yo) : (S.memoria === 'ayuda' ? 'Lo que sabes de ' : 'Piezas de ') + game.name(1 - yo);
    $('p-propio').innerHTML = mini(yo);
    $('p-rival').innerHTML = mini(1 - yo);
    $('p-eq-rival').innerHTML = game.rapido && !game.s.over ? htmlEquipoRival(1 - yo) : '';
    const ultimos = game.s.log.slice(-80);
    let turnoAnt = null;
    $('p-log').innerHTML = ultimos.map((l) => {
      const sep = l.n !== turnoAnt && l.n != null ? '<li class="log-turno">Turno ' + l.n + '</li>' : ''; turnoAnt = l.n;
      const ic = iconoLog(l.t);
      return sep + '<li class="log-' + ic[1] + (l.c != null ? ' con-casilla' : '') + '"' + (l.c != null ? ' data-foco="' + l.c + '" title="Ver dónde pasó"' : '') + '><span class="log-ic" style="--jc:' + (l.p >= 0 ? colorJ(l.p) : 'var(--linea)') + '">' + ic[0] + '</span><span>' + esc(l.t) + '</span>' + (l.r != null ? '<button class="log-res mini-btn" data-res-cb="' + l.r + '" title="Ver el resumen del combate">Resumen</button>' : '') + '</li>';
    }).join('');
    const lg = $('p-log'); lg.scrollTop = lg.scrollHeight;
    const terminar = game.puedeTerminar && game.puedeTerminar();
    $('p-pasar').hidden = game.s.over || turnoAjeno() || !!modo || game.s.pending.length > 0 || (!terminar && game.anyLegalMove(game.cur)) || (nueva() && !$('p-terminar').hidden);
    $('p-pasar').textContent = terminar ? 'Terminar turno' : 'Pasar turno';
    $('p-pasar').classList.toggle('primario', !!terminar);
  }
  // modo rápido: qué 8 criaturas lleva el rival (públicas); apagadas, las que ya han caído
  function htmlEquipoRival(o) {
    const pz = game.s.pieces.filter((p) => p.owner === o);
    return '<h4>Sus 8 criaturas</h4><div class="eq-cartas">' + D.CHARS.filter((c) => pz.some((p) => p.card === c.id)).map((c) => '<button data-ver="' + c.id + '" class="' + (pz.some((p) => p.card === c.id && !p.alive) ? 'caida' : '') + '" title="' + esc(c.name) + '" aria-label="' + esc(c.name) + '">' + ARTE.cara(c.id, 0.8, 1.2) + '</button>').join('') + '</div>';
  }
  $('p-eq-rival').onclick = (e) => { const v = e.target.closest('[data-ver]'); if (v) verCarta(v.dataset.ver); };
  function mini(owner) {
    return game.s.pieces.filter((p) => p.owner === owner).map((p) => {
      const v = vista(p.id), nt = !v.card && p.alive ? notaDe(p) : null, nc = nt && nt.card;
      return '<button class="fm' + (p.alive ? '' : ' muerta') + (v.leader ? ' lider' : '') + (nc ? ' con-nota' : '') + (sel === p.id ? ' sel' : '') + '" data-sel="' + p.id + '" title="' + esc('Pieza ' + p.num + (v.card ? ': ' + D.BYID[v.card].name : '')) + '">' +
        (v.card ? ARTE.cara(v.card, 0.8, 1.2) : nc ? ARTE.cara(nc, 0.8, 1.2) : '<span class="q">?</span>') + '<span class="num">' + p.num + '</span></button>';
    }).join('');
  }
  // ---------------------------------------------------------------- mano de cartas en abanico
  function verMano(titulo, cartas) {
    $('mano-tit').textContent = titulo;
    const n = cartas.length, mid = (n - 1) / 2;
    const ancho = Math.min(window.innerWidth - 40, 1300);
    const cw = Math.max(100, Math.min(190, window.innerHeight * 0.26, window.innerWidth * 0.34));
    const paso = Math.min(cw * 0.62, (ancho - cw * 2.1) / Math.max(1, n - 1));
    const ang = Math.min(5.5, 70 / Math.max(1, n));
    $('mano-cartas').style.setProperty('--cw', cw + 'px');
    $('mano-cartas').style.setProperty('--zoom', Math.min(2.2, (window.innerHeight * 0.62) / (cw * 1925.3 / 1378.2), (window.innerWidth * 0.92) / cw).toFixed(2));
    $('mano-cartas').innerHTML = cartas.map((c, k) => {
      const d = k - mid;
      return '<div class="naipe' + (c.muerta ? ' muerta' : '') + '" tabindex="0" style="--x:' + (d * paso).toFixed(1) + 'px;--r:' + (d * ang).toFixed(2) + 'deg;--y:' + (Math.abs(d) * Math.abs(d) * 1.1).toFixed(1) + 'px;--i:' + k + ';z-index:' + (k + 1) + '">' +
        '<img src="' + img(c.card) + '" alt="' + esc(D.BYID[c.card].name) + '" decoding="async" draggable="false">' +
        (c.num ? '<span class="n">' + c.num + '</span>' : '') + (c.lider ? '<span class="cor">♛</span>' : '') + '</div>';
    }).join('');
    manoGeo = { n: n, mid: mid, paso: paso }; manoSel = -1; $('mano-cartas').classList.remove('con-ver');
    $('mano').hidden = false;
    const cont = $('mano-cartas');
    cont.classList.remove('reparte'); void cont.offsetWidth; cont.classList.add('reparte');
    clearTimeout(verMano.t); verMano.t = setTimeout(() => cont.classList.remove('reparte'), 650 + n * 35);
  }
  // La carta que se amplía se decide por la posición horizontal del cursor sobre el abanico (posición de reposo de
  // cada carta), no por la carta que queda bajo el cursor: así no parpadea cuando la carta ampliada se aparta.
  let manoGeo = null, manoSel = -1, manoRaf = 0, manoX = 0;
  function manoElegir(k) {
    if (k === manoSel) return;
    const ns = $('mano-cartas').children;
    if (ns[manoSel]) ns[manoSel].classList.remove('ver');
    manoSel = k;
    if (ns[k]) {
      ns[k].classList.add('ver');
      const im = ns[k].querySelector('img'); // al ampliarla, la versión nítida
      if (im && !/_g\.webp$/.test(im.getAttribute('src'))) { const g = new Image(); const u = im.getAttribute('src').replace(/\.webp$/, '_g.webp'); g.onload = () => { im.src = u; }; g.src = u; }
    }
    $('mano-cartas').classList.toggle('con-ver', k >= 0);
  }
  function manoIndice(x) {
    const r = $('mano-cartas').getBoundingClientRect();
    const k = Math.round((x - (r.left + r.width / 2)) / manoGeo.paso + manoGeo.mid);
    return Math.max(0, Math.min(manoGeo.n - 1, k));
  }
  // ¿está el cursor sobre la carta ampliada? (aunque tape la baraja): ahí manda la lupa y no se cambia de carta
  function manoEnCarta(x, y) {
    if (!manoGeo || manoSel < 0) return false;
    const n = $('mano-cartas').children[manoSel]; if (!n) return false;
    const r = n.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }
  window.__manoEnCarta = manoEnCarta;
  $('mano-cartas').addEventListener('pointermove', (e) => {
    if (!manoGeo || e.pointerType !== 'mouse') return;
    if (manoEnCarta(e.clientX, e.clientY)) return;
    manoX = e.clientX;
    if (!manoRaf) manoRaf = requestAnimationFrame(() => { manoRaf = 0; manoElegir(manoIndice(manoX)); });
  });
  $('mano-cartas').addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') manoElegir(-1); });
  $('mano-cartas').onclick = (e) => {
    if (!manoGeo || !e.target.closest('.naipe')) { manoElegir(-1); return; }
    const k = manoIndice(e.clientX);
    manoElegir(k === manoSel && e.pointerType !== 'mouse' ? -1 : k);
  };
  document.addEventListener('keydown', (e) => {
    if (!manoGeo || $('mano').hidden) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); manoElegir(Math.max(0, Math.min(manoGeo.n - 1, (manoSel < 0 ? Math.round(manoGeo.mid) : manoSel) + (e.key === 'ArrowRight' ? 1 : -1)))); }
  });
  $('ej-mano').onclick = () => {
    const p = EJ.players[EJ.i];
    const cartas = p.army.map((id, k) => id ? { card: id, num: k + 1, lider: p.leaderNum === k + 1 } : null).filter(Boolean);
    if (!cartas.length) return;
    { const tm = EJ.ia || EJ.online ? 'Tu ejército' : 'Ejército de ' + p.name; if (nueva()) abrirManoEj(tm, cartas); else verMano(tm, cartas); }
  };
  $('mano-cerrar').onclick = () => { $('mano').hidden = true; cerrarDock(); };
  $('mano').addEventListener('click', (e) => { if (e.target.id === 'mano' && !DOCK.lista) $('mano').hidden = true; });
  // Felix (26-dic): en la partida (interfaz nueva), la mano se queda debajo del tablero y se sigue jugando.
  // Al deslizar el dedo (o pasar el ratón) se levanta la carta que hay debajo; tocar la carta levantada la amplía.
  var DOCK = { abierta: false, cartas: [], alza: -1, x0: 0, x0p: 0, y0: 0, abajo: false, previa: -1, movido: false, paso: 0, cw: 0, quien: null, lista: null };
  const usaDock = () => nueva() && game && !$('partida').hidden && !CO.activo;
  function cartasMano(yo) { return game.s.pieces.filter((p) => p.owner === yo).sort((a, b) => a.num - b.num).map((p) => ({ card: p.card, num: p.num, muerta: !p.alive, lider: p.leader })); }
  function abrirDock() {
    DOCK.quien = S.todo ? game.cur : viewer(); DOCK.abierta = true; DOCK.alza = -1;
    document.body.classList.add('con-mano');
    if (inmersivo()) ponerHoja('cerrada');
    $('mano-dock').hidden = false;
    requestAnimationFrame(() => pintarDock(true));
  }
  // Felix (1-ene): la mano de la pantalla de ejército funciona como la de la partida
  function abrirManoEj(titulo, cartas) {
    DOCK.lista = cartas; DOCK.abierta = true; DOCK.alza = -1;
    $('mano-tit').textContent = titulo; $('mano-cartas').innerHTML = ''; manoGeo = null;
    $('mano').appendChild($('mano-dock')); // su sitio normal es la pantalla de la partida, que ahora está oculta
    $('mano').hidden = false; document.body.classList.add('mano-ej'); $('mano-dock').hidden = false; snd('carta');
    requestAnimationFrame(() => { if (!DOCK.lista) return; pintarDock(true); dockAlzar(0); });
  }
  function cerrarDock() {
    if (!DOCK || !DOCK.abierta) return;
    if (DOCK.lista) { DOCK.lista = null; $('mano').hidden = true; $('partida').appendChild($('mano-dock')); document.body.classList.remove('mano-ej'); }
    $('md-grande').hidden = true;
    DOCK.abierta = false; $('mano-dock').hidden = true; document.body.classList.remove('con-mano');
  }
  function pintarDock(nuevo) {
    if (!DOCK.abierta || (!game && !DOCK.lista)) return;
    if (DOCK.lista) DOCK.cartas = DOCK.lista;
    else {
      const quien = S.todo ? game.cur : viewer();
      if (quien !== DOCK.quien) { DOCK.quien = quien; nuevo = true; }
      DOCK.cartas = cartasMano(DOCK.quien);
    }
    const cont = $('md-cartas');
    const n = DOCK.cartas.length, W = cont.clientWidth || innerWidth, H = cont.clientHeight || 150;
    const cw = Math.min((H / 1.397) * 0.9, W / 3.2); DOCK.cw = cw;
    DOCK.paso = n > 1 ? Math.min(cw * 0.72, (W - cw - 16) / (n - 1)) : 0;
    const x0 = (W - (DOCK.paso * (n - 1) + cw)) / 2;
    cont.style.setProperty('--cw', cw.toFixed(1) + 'px');
    if (nuevo || cont.children.length !== n) {
      cont.innerHTML = DOCK.cartas.map((c, k) => '<div class="md-naipe" style="left:' + (x0 + k * DOCK.paso).toFixed(1) + 'px;z-index:' + (k + 1) + ';--i:' + k + '">' +
        '<img src="' + img(c.card, true) + '" alt="' + esc(D.BYID[c.card].name) + '" draggable="false" decoding="async">' +
        '<span class="n">' + c.num + '</span>' + (c.lider ? '<span class="cor">♛</span>' : '') + '</div>').join('');
      DOCK.x0 = x0;
    }
    [...cont.children].forEach((el, k) => { el.classList.toggle('muerta', !!DOCK.cartas[k].muerta); el.classList.toggle('alza', k === DOCK.alza); });
  }
  function dockIndice(x) {
    const r = $('md-cartas').getBoundingClientRect(), n = DOCK.cartas.length;
    if (!n) return -1;
    // la carta cuyo borde izquierdo visible queda bajo el dedo (cada carta tapa a la anterior)
    const k = Math.floor((x - r.left - DOCK.x0) / (DOCK.paso || DOCK.cw));
    return Math.max(0, Math.min(n - 1, k));
  }
  function dockAlzar(k) {
    if (k === DOCK.alza) return;
    DOCK.alza = k;
    [...$('md-cartas').children].forEach((el, i) => el.classList.toggle('alza', i === k));
    if (k >= 0) dockGrande(k); else dockGrande(-1);
    if (k >= 0 && S.vibrar && navigator.vibrate) try { navigator.vibrate(4); } catch (e) { /* nada */ }
  }
  // Felix (26-dic): la carta bajo el dedo se ve en grande encima del tablero, para ir consultando las cartas rápido
  function dockGrande(k) {
    const g = $('md-grande');
    if (k < 0 || !DOCK.cartas[k]) { g.hidden = true; return; }
    const r = $('md-cartas').getBoundingClientRect(), c = DOCK.cartas[k];
    const techo = DOCK.lista && innerWidth <= innerHeight ? document.querySelector('#mano .mano-cab').getBoundingClientRect().bottom + 2 : 0; // sin tapar «Cerrar»
    const h = Math.max(160, Math.min(r.top - 14 - techo, (innerWidth * 0.94) / 0.716, 900)), w = h * 0.716;
    const cx = Math.max(w / 2 + 6, Math.min(innerWidth - w / 2 - 6, r.left + r.width / 2));
    Object.assign(g.style, { width: w.toFixed(0) + 'px', left: (cx - w / 2).toFixed(0) + 'px', top: Math.max(6, r.top - 8 - h).toFixed(0) + 'px' });
    const im = g.querySelector('img'), u = imgG(c.card);
    if (im.dataset.id !== c.card) { im.dataset.id = c.card; im.src = img(c.card, true); const gi = new Image(); gi.onload = () => { if (im.dataset.id === c.card) im.src = u; }; gi.src = u; }
    g.classList.toggle('muerta', !!c.muerta);
    g.querySelector('.n').textContent = c.num; g.querySelector('.cor').hidden = !c.lider;
    g.hidden = false;
  }
  $('md-cartas').addEventListener('pointerdown', (e) => {
    if (!DOCK.abierta) return;
    DOCK.abajo = true; DOCK.movido = false; DOCK.x0p = e.clientX; DOCK.y0 = e.clientY; DOCK.previa = DOCK.alza;
    try { $('md-cartas').setPointerCapture(e.pointerId); } catch (er) { /* nada */ }
    if (e.pointerType !== 'mouse') dockAlzar(dockIndice(e.clientX));
  });
  $('md-cartas').addEventListener('pointermove', (e) => {
    if (!DOCK.abierta) return;
    if (DOCK.abajo && Math.abs(e.clientX - DOCK.x0p) + Math.abs(e.clientY - DOCK.y0) > 8) DOCK.movido = true;
    if (DOCK.abajo || e.pointerType === 'mouse') dockAlzar(dockIndice(e.clientX));
  });
  $('md-cartas').addEventListener('pointerup', (e) => {
    if (!DOCK.abierta || !DOCK.abajo) return;
    DOCK.abajo = false;
    // tocar sin deslizar la carta que ya estaba levantada la baja
    if (!DOCK.movido && e.pointerType !== 'mouse' && dockIndice(e.clientX) === DOCK.previa) dockAlzar(-1);
    else if (!DOCK.movido && e.pointerType === 'mouse' && DOCK.alza >= 0) verCarta(DOCK.cartas[DOCK.alza].card); // en el PC, el clic abre la lupa
  });
  $('md-grande').addEventListener('click', () => dockAlzar(-1));
  document.querySelector('#partida .tablero-caja').addEventListener('pointerdown', () => { if (DOCK && DOCK.abierta && DOCK.alza >= 0) dockAlzar(-1); }, true);
  $('md-cartas').addEventListener('pointercancel', () => { DOCK.abajo = false; });
  $('md-cartas').addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !DOCK.abajo) dockAlzar(-1); });
  $('md-cerrar').onclick = () => { cerrarDock(); snd('clic'); };
  addEventListener('resize', () => { if (DOCK.abierta) requestAnimationFrame(() => pintarDock(true)); });
  $('p-mano').onclick = () => {
    if (usaDock()) { snd('carta'); if (DOCK.abierta) cerrarDock(); else abrirDock(); return; }
    snd('carta');
    const yo = S.todo ? game.cur : viewer();
    verMano(S.todo ? 'Ejército de ' + game.name(yo) : 'Tu ejército', game.s.pieces.filter((p) => p.owner === yo).sort((a, b) => a.num - b.num).map((p) => ({ card: p.card, num: p.num, muerta: !p.alive, lider: p.leader })));
  };
  $('p-propio').onclick = $('p-rival').onclick = (e) => { const b = e.target.closest('[data-sel]'); if (!b) return; sel = b.dataset.sel; renderPartida(); if (game.piece(sel).owner === viewer() && !turnoAjeno()) tutoEvento('sel'); };

  function htmlMovs(c) {
    return '<ul>' + c.moves.map((m) => {
      const tags = [];
      if (m.pw) tags.push((m.hits > 1 ? m.pw + '×' + m.hits : m.pw) + ' PT');
      if (m.el === 'T') tags.push('de tipo'); else if (m.el === 'C') tags.push('común');
      if (m.prio) tags.push('prioridad'); if (m.acc < 6) tags.push(m.acc + '/6');
      return '<li><b>' + esc(m.name) + '</b>' + (tags.length ? ' (' + esc(tags.join(', ')) + ')' : '') + (m.txt ? ': ' + esc(m.txt) : '') + '</li>';
    }).join('') + '</ul>';
  }

  function renderFicha() {
    const f = $('p-ficha');
    if (!sel) { f.className = 'ficha vacia'; f.innerHTML = game.s.over ? '' : nueva() ? 'Toca una pieza para ver su carta.' : 'Pulsa una de tus piezas para ver su carta y moverla. Los puntos verdes son casillas libres y los círculos rojos, combates.'; return; }
    const p = game.piece(sel); const v = vista(sel);
    const c = v.card ? D.BYID[v.card] : null;
    f.className = 'ficha';
    let h = c ? '<img src="' + img(c.id) + '" alt="Carta de ' + esc(c.name) + '" data-zoom="' + c.id + '">' : '<div class="dorso">' + p.num + '</div>';
    h += '<div><div class="rol">Pieza ' + p.num + ' de ' + esc(game.name(p.owner)) + (p.alive ? '' : ' · caída') + '</div>';
    if (c) {
      h += '<h3>' + esc(c.name) + (v.leader ? ' <span style="color:var(--oro)">♛</span>' : '') + '</h3><div class="rol">' + chipEl(c.el) + '' + esc(c.el + ' · ' + c.rol) + '</div>';
      h += hpspd(c);
      h += '<div class="hab"><b>Habilidad:</b> ' + esc(c.abTxt) + '</div>' + htmlMovs(c);
      if (!v.own && v.how) h += '<div class="nota">Lo sabes por: ' + esc(v.how) + (v.how === 'combate' ? '' : '') + '</div>';
    } else {
      h += '<h3>Carta oculta</h3><div class="nota">' + (v.leader === false ? 'Sabes que no es el líder.' : 'Todavía no sabes qué criatura es.') + '</div>';
      if (v.leader) h += '<div><b style="color:var(--oro)">♛ Es el líder rival</b></div>';
    }
    h += '</div>';
    if (p.alive && p.owner !== viewer() && notaPosible()) h += htmlNotas(p);
    const acc = p.owner === game.cur && !game.s.over ? game.boardActions(p.id) : [];
    if (acc.length) h += '<div class="acciones botones">' + acc.map((a) => '<button data-acc="' + a.sp + '">Usar ' + esc(a.name) + '</button>').join('') + '</div>';
    f.innerHTML = h;
  }
  $('p-ficha').onclick = (e) => {
    const z = e.target.closest('[data-zoom]'); if (z) { verCarta(z.dataset.zoom); return; }
    const nm = e.target.closest('[data-nota-marca]');
    if (nm && sel) { const n = notaDe(game.piece(sel)) || {}; guardarNota(sel, { marca: n.marca === nm.dataset.notaMarca ? null : nm.dataset.notaMarca }); renderPartida(); return; }
    if (e.target.closest('[data-nota-carta]') && sel) { elegirCartaNota(sel); return; }
    const a = e.target.closest('[data-acc]'); if (!a) return;
    const p = game.piece(sel);
    if (a.dataset.acc === 'revelacion') {
      modo = { tipo: 'revelar', pid: p.id, candidatos: game.revealCandidates(p.owner), texto: 'Revelación: pulsa la pieza enemiga cuya carta quieres ver.' };
      sel = null; renderPartida();
    } else if (a.dataset.acc === 'epifania') {
      dialogo('Epifanía', '<p>Khepri (pieza ' + p.num + ') se sacrificará y verás las cartas de todas las piezas enemigas que tiene al lado. Gasta tu turno.</p>', [
        { t: 'Cancelar' },
        { t: 'Sacrificar a Khepri', primario: true, fn: () => {
          const r = game.doEpifania(p.id); sel = null;
          const ids = r.revealed || [];
          dialogo('Epifanía', ids.length ? '<div class="rejilla">' + ids.map((id) => { const q = game.piece(id); return '<div class="carta-mini"><img src="' + img(q.card, true) + '" alt=""><div class="pie"><b>' + esc(D.BYID[q.card].name) + '</b>Pieza ' + q.num + '</div></div>'; }).join('') + '</div>' : '<p>No había piezas enemigas al lado.</p>', [{ t: 'Entendido', primario: true, fn: () => trasAccion(r) }]);
        } },
      ]);
    }
  };
  $('p-pasar').onclick = () => { if (turnoAjeno()) return; accion({ t: 'pasa' }); trasAccion(game.pass()); };
  // menú de la partida (estudio de UX, fase 3): Abandonar queda al final, en rojo y con confirmación
  const AUSENCIA = 20000;
  $('p-desconexion').addEventListener('click', (e) => {
    if (e.target.id === 'p-esperar') { if (ON) ON.esperar = true; renderPartida(); }
    if (e.target.id === 'p-salir-sala') salirAlInicio();
  });
  function salirAlInicio() { if (CO.activo) cerrarColocar(); guardarPartida(); if (esOnline()) { salirOnline(); game = null; sesion = null; } refrescarInicio(); mostrar('inicio'); }
  $('p-menu').onclick = () => {
    const opc = [
      { t: 'Seguir jugando', primario: true },
      { t: 'Cómo se juega', fn: () => abrirPagina('reglas') },
      { t: 'Ajustes', fn: () => abrirPagina('ajustes') },
    ];
    if (nueva() && HAY3D) opc.push({ t: usa3d() ? 'Ver en 2D' : 'Ver en 3D', fn: () => $('p-vista').onclick() });
    if (nueva()) opc.push({ t: SND.conf && SND.conf.mudo ? 'Activar el sonido' : 'Silenciar', fn: () => $('b-sonido').click() });
    opc.push({ t: esOnline() ? 'Salir de la sala' : 'Salir al inicio', fn: salirAlInicio });
    if (game && !game.s.over) opc.push({ t: 'Abandonar la partida', peligro: true, fn: () => $('p-abandonar').onclick() });
    dialogo('Menú', '<p class="nota">' + (esOnline() ? 'Si sales, puedes volver a la sala desde la portada.' : 'Si sales, la partida queda guardada y puedes continuarla desde la portada.') + '</p>', opc);
  };
  $('p-abandonar').onclick = () => {
    if (game.s.over) return;
    const quien = esOnline() ? yoOn() : esIA() ? 1 - IAJ() : game.cur;
    dialogo('Abandonar la partida', '<p>' + esc(game.name(quien)) + ' perderá la partida.</p>', [{ t: 'Seguir jugando' }, { t: 'Abandonar', primario: true, fn: () => { accion({ t: 'abandona', j: quien }); game.resign(quien); trasAccion({ type: 'over' }); } }]);
  };

  function fin() {
    const o = game.s.over; if (!o) return;
    if (game.duelo) { finDuelo(); return; }
    if (esOnline()) store.del(KEY_ON); else store.del(KEY_PART);
    const empate = o.winner === 'draw';
    const t = empate ? 'Empate' : esIA() ? (o.winner === IAJ() ? 'Gana la máquina' : '¡Has ganado!') : esOnline() ? (o.winner === yoOn() ? '¡Has ganado!' : 'Gana ' + game.name(o.winner)) : '¡Victoria de ' + game.name(o.winner) + '!';
    const vivos = (i) => game.s.pieces.filter((p) => p.owner === i && p.alive).length;
    const bajas = (i) => (game.s.kills || []).filter((k) => k.victimOwner === 1 - i).length;
    const lado = (i) => {
      const L = game.leaderOf(i), gana = !empate && o.winner === i;
      return '<div class="vic-lado' + (gana ? ' gana' : ' pierde') + '" style="--jc:' + colorJ(i) + '">' +
        '<div class="vic-nombre"><span class="bola" style="background:' + colorJ(i) + '"></span>' + esc(game.name(i)) + '</div>' +
        '<div class="vic-carta"><img src="' + img(L.card) + '" alt="Líder: ' + esc(D.BYID[L.card].name) + '">' + (L.alive ? '' : '<span class="vic-sello">Caído</span>') + '</div>' +
        '<div class="vic-lider">Líder: <b>' + esc(D.BYID[L.card].name) + '</b> · pieza ' + L.num + '</div>' +
        '<div class="vic-stats"><span><b>' + vivos(i) + '</b>/' + game.s.pieces.filter((p) => p.owner === i).length + ' en pie</span><span><b>' + bajas(i) + '</b> derrotas causadas</span></div></div>';
    };
    const cuerpo = '<div class="victoria' + (empate ? ' empate' : '') + '">' + (empate ? '' : '<div class="confeti">' + Array.from({ length: 28 }, (_, k) => '<i style="--x:' + Math.round(Math.random() * 100) + '%;--d:' + (Math.random() * 1.2).toFixed(2) + 's;--c:' + ['#f0b93a', '#e9e4d8', colorJ(o.winner), '#9fd36b'][k % 4] + '"></i>').join('') + '</div>') +
      '<p class="vic-razon">' + esc(o.reason) + ' · ' + game.s.turnNo + (game.s.turnNo === 1 ? ' turno' : ' turnos') + '</p><div class="vic-lados">' + lado(0) + '<span class="vic-vs">VS</span>' + lado(1) + '</div>' +
      (nueva() ? momentosClave() : '') +
      '<p class="nota">El tablero muestra ahora todas las cartas.</p></div>';
    SND.musica(null);
    snd(empate || (esIA() && o.winner === IAJ()) || (esOnline() && o.winner !== yoOn()) ? 'derrota' : 'victoria');
    setTimeout(() => { if (game && game.s.over) SND.musica('tablero'); }, 4500);
    const opFin = [{ t: 'Ver el tablero', fn: () => { sel = null; renderPartida(); } }];
    if (nueva() && !esOnline()) opFin.push({ t: 'Revancha', fn: revancha });
    dialogo(t, cuerpo, opFin.concat([
      { t: 'Nueva partida', primario: true, fn: () => { if (esOnline()) salirOnline(); game = null; refrescarInicio(); pasoCrear(null); mostrar('crear'); } },
    ]));
    renderPartida();
    $('dialogo').classList.add('es-victoria');
  }
  // momentos clave del final (tercera tanda, 25-dic): salen del registro público de la partida
  function momentosClave() {
    const L = game.s.log || [], m = [];
    const caidas = L.filter((e) => /^Cae la pieza/.test(e.t));
    if (caidas[0]) m.push(['Primera caída', caidas[0]]);
    L.forEach((e) => {
      if (/queda al descubierto|Alfred revela|resucita la pieza|seguía en su zona/.test(e.t) || /descubre .*líder|entre ellas el líder/.test(e.t)) m.push(['', e]);
    });
    const ult = caidas[caidas.length - 1];
    if (ult && ult !== caidas[0]) m.push(['Última caída', ult]);
    if (!m.length) return '';
    m.sort((x, y) => L.indexOf(x[1]) - L.indexOf(y[1]));
    const vistos = new Set(), lista = m.filter((x) => { const k = x[1].t; if (vistos.has(k)) return false; vistos.add(k); return true; });
    const corta = lista.length > 6 ? lista.slice(0, 5).concat([lista[lista.length - 1]]) : lista;
    return '<div class="vic-momentos"><h4>Momentos clave</h4><ol>' + corta.map((x) => '<li><span class="vm-t">Turno ' + x[1].n + '</span>' + '<span>' + (x[0] ? '<b>' + esc(x[0]) + '</b><br>' : '') + '<span>' + esc(x[1].t) + '</span></span></li>').join('') + '</ol></div>';
  }
  // revancha: mismos jugadores, mismos ejércitos y mismo líder; se vuelve a sortear quién empieza y a colocar
  function revancha() {
    const s = game.s;
    EJ.online = false; EJ.ia = s.ia ? s.ia.nivel : null; EJ.rapido = !!game.rapido; tuto.activo = false;
    EJ.players = [0, 1].map((i) => {
      const pz = s.pieces.filter((p) => p.owner === i).sort((a, b) => a.num - b.num), ocult = {};
      pz.forEach((p) => { if (p.ocult) ocult[p.num] = p.ocult; });
      return { name: s.players[i].name, army: pz.map((p) => p.card), leaderNum: (pz.find((p) => p.leader) || {}).num, ocult: ocult, sukraX: s.players[i].sukraX };
    });
    game = null; refrescarInicio(); irSorteo();
  }

  // ------------------------------------------------------------------ combate
  // Revelación (Nixie, pedido por Felix el 1-ene), Conmutación (Hesper) y Suplantación (Ekim): la pieza se elige en el tablero, no en una lista
  const EN_TABLERO = { revelacion: ['Revelación', 'Revelación: toca la pieza enemiga que quieres ver.'], conmutacion: ['Conmutación', 'Conmutación: toca la pieza enemiga que entra a combatir.'], suplantacion: ['Suplantación', 'Suplantación: toca la pieza enemiga que entra a combatir.'] };
  function elegirEnTablero(s, q, own) {
    if (modo && modo.combate && modo.q === q) { $('combate').hidden = true; return; }
    const empezar = () => {
      if (sesion !== s || s.prompt() !== q) return;
      const fuera = () => { modo = null; document.body.classList.remove('eligiendo'); $('p-elige').hidden = true; $('combate').hidden = false; renderPartida(); };
      sel = null;
      modo = { tipo: 'revelar', combate: true, q: q, dueno: own, candidatos: q.candidates.slice(), texto: EN_TABLERO[q.sp][1],
        elige: (pid) => {
          fuera(); if (sesion !== s || s.prompt() !== q) return;
          const p = game.piece(pid); responder(pid); if (q.sp !== 'revelacion') return;
          dialogo('Revelación', '<p>La pieza ' + p.num + ' del rival es:</p><img class="carta-grande" src="' + img(p.card) + '" alt="' + esc(D.BYID[p.card].name) + '">', [{ t: 'Entendido', primario: true }]);
        }, fuera: fuera };
      document.body.classList.add('eligiendo'); $('p-elige').textContent = modo.texto; $('p-elige').hidden = false;
      $('combate').hidden = true; renderPartida();
    };
    if (usaPase() && !q._visto) pase(EN_TABLERO[q.sp][0] + ' de ' + game.name(own), 'Pasa el dispositivo a ' + game.name(own) + '. El otro jugador no debe mirar.', 'Combate', () => { q._visto = true; empezar(); });
    else empezar();
  }
  function abrirCombate(s) {
    sesion = s;
    SND.musica('combate');
    $('combate').hidden = false;
    renderCombate();
    tutoEvento('combate');
  }
  const nombreLado = (i) => game.name(sesion.owner(i));

  // ---------------------------------------------------------------- carta de combate
  // filas de ataque impresas en la carta (en % de la carta): zona del nombre y la potencia de cada ataque
  // la carta del juego es la mockup: el diseño de 1500x2000 recortado a x 60,6-1438,8 e y 37-1962,3
  const MARCO = { x: 60.6, y: 37, w: 1378.2, h: 1925.3 };
  const pctX = (px) => (px - MARCO.x) / MARCO.w * 100, pctY = (px) => (px - MARCO.y) / MARCO.h * 100;
  const FILAS = [[81.5, 3.7], [85.3, 3.9]].map(([t, h]) => [pctY(t * 20), h * 20 / MARCO.h * 100]);
  const COL_ATQ = [pctX(22.0 * 15), 27.5 * 15 / MARCO.w * 100]; // left, width
  // cartas que imprimen sus ataques en orden inverso al de la ficha
  const ORDEN_FILAS = { nixie: [1, 0], inti: [1, 0], giru: [1, 0] };
  const NUM = window.NUMEROS;
  const imgV = (id) => (NUM.cartas[id] && NUM.cartas[id].hp ? CARTAS + id + '_v.webp' : imgG(id)); // carta sin los números de HP y SPD
  // Cambiaformas transformado: su propia carta con los ataques del rival copiados de la carta original (en grises, como las cartas de Oscuro)
  if (!NUM.cartas.cambiaformas || !NUM.cartas.cambiaformas.hp) NUM.cartas.cambiaformas = { hp: { x0: 0.737, ref: 0.777 }, spd: { x0: 0.736, ref: 0.8499, max: 0.8227 } };
  const CF_ZONA = [270, 1378, 612, 1548]; // bloque de ataques en la carta de 1200 px
  const CF_HUECOS = [[294, 1386, 430, 1446], [474, 1396, 586, 1452], [294, 1450, 430, 1508], [474, 1460, 586, 1522]];
  const cfCache = {};
  function cfImagen(rival) {
    if (cfCache[rival]) return cfCache[rival].url;
    const e = cfCache[rival] = { url: null };
    const carga = (u) => new Promise((ok, mal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = mal; im.src = u; });
    Promise.all([carga(CARTAS + 'cambiaformas_v.webp'), carga(imgV(rival))]).then(([base, riv]) => {
      const cv = document.createElement('canvas'); cv.width = base.naturalWidth; cv.height = base.naturalHeight;
      const k = base.naturalWidth / 1200, kr = riv.naturalWidth / 1200;
      const [x0, y0, x1, y1] = CF_ZONA, w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k);
      const ctx = cv.getContext('2d'); ctx.drawImage(base, 0, 0);
      ctx.fillStyle = '#fff'; CF_HUECOS.forEach(([a, b, c, d]) => ctx.fillRect(a * k, b * k, (c - a) * k, (d - b) * k)); // quita los «?»
      const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
      const t = tmp.getContext('2d'); t.drawImage(riv, x0 * kr, y0 * kr, (x1 - x0) * kr, (y1 - y0) * kr, 0, 0, w, h);
      const R = t.getImageData(0, 0, w, h).data, B = ctx.getImageData(x0 * k, y0 * k, w, h), px = B.data;
      for (let j = 0; j < px.length; j += 4) {
        const lum = R[j] * 0.3 + R[j + 1] * 0.59 + R[j + 2] * 0.11, sat = Math.max(R[j], R[j + 1], R[j + 2]) - Math.min(R[j], R[j + 1], R[j + 2]);
        // colores del elemento → grises de Oscuro: el fondo de la etiqueta claro y las letras casi negras
        const v = sat > 50 ? (lum > 95 ? 200 + (lum - 95) * 0.2 : lum * 0.5) : lum;
        const al = Math.min(1, Math.max(0, (235 - lum) / 90 + sat / 90));
        for (let c = 0; c < 3; c++) px[j + c] = Math.round(px[j + c] * (1 - al) + v * al);
      }
      ctx.putImageData(B, x0 * k, y0 * k);
      e.url = cv.toDataURL('image/webp', 0.9);
      document.querySelectorAll('img[data-cf="' + rival + '"]').forEach((im) => {
        im.src = e.url;
        im.parentNode.querySelectorAll('.pop').forEach((p) => { p.style.backgroundImage = 'url(' + e.url + ')'; });
      });
    }).catch(() => { delete cfCache[rival]; });
    return null;
  }
  const rivalCopiado = (i) => (sesion.c.ok && sesion.c.S[i].transformed ? sesion.pieces[1 - i].card : null);
  const reducido = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cbA = { c: null, n: 0, hp: null, t: null, visto: [null, null] }, filtroMov = null;

  // número dibujado con los glifos de la propia carta
  function numHtml(cardId, key, val) {
    const m = NUM.cartas[cardId] && NUM.cartas[cardId][key];
    if (!m || val == null) return '';
    let x = m.x0 * 1500 - 4;
    const txt = String(Math.max(0, Math.round(val))).split('');
    const ancho = txt.reduce((t, ch) => t + NUM.glifos[ch].w + NUM.hueco, -NUM.hueco);
    const k = m.max ? Math.min(1, (m.max * 1500 - x) / ancho) : 1; // si no cabe en el bocadillo, más pequeño
    return txt.map((ch) => {
      const g = NUM.glifos[ch], pie = m.ref * 2000 + g.rel + g.h;
      const h = '<img class="dig" alt="" src="img/digitos/' + ch + '.png" style="left:' + pctX(x).toFixed(3) + '%;top:' + pctY(pie - g.h * k).toFixed(3) + '%;width:' + (g.w * k / MARCO.w * 100).toFixed(3) + '%;height:' + (g.h * k / MARCO.h * 100).toFixed(3) + '%">';
      x += (g.w + NUM.hueco) * k;
      return h;
    }).join('');
  }
  // Ocultismo (Felix, 24-dic): quien lleva la carta puede alternar entre lo que ve el rival y su carta real
  // con los dos jugadores en el mismo dispositivo, solo mientras decide el dueño de esa carta (si no, el rival la vería)
  const puedeVerReal = (i) => {
    if (!sesion || !sesion.shown(i).fake || controlador(sesion.owner(i)) !== 'local') return false;
    if (esOnline() || esIA()) return true;
    const q = sesion.prompt();
    return !!q && q.type !== 'end' && q.who === i;
  };
  function vistaCb(i) {
    const s = sesion, sh = s.shown(i);
    if (sh.fake && cbA.real && cbA.real[i] && puedeVerReal(i)) return { card: s.pieces[i].card, fake: false, real: true };
    return sh;
  }
  // vida que enseña la carta (con Ocultismo, la de la carta falsa)
  function hpVisible(i, hp) {
    const s = sesion, c = s.c, sh = vistaCb(i), card = D.BYID[sh.card];
    const real = c.ok ? c.S[i] : null;
    const maxhp = real && real.maxhp ? real.maxhp : (card.hp || 0);
    if (hp == null) hp = maxhp;
    hp = Math.max(0, hp);
    return sh.fake ? Math.max(0, (card.hp || 0) - (maxhp - hp)) : hp;
  }
  function spdVisible(i) {
    const s = sesion, sh = vistaCb(i), card = D.BYID[sh.card];
    if (sh.fake || !s.st || !s.c.ok) return card.spd;
    return s.st[1 + i][IDX.SPD];
  }
  function pintarHp(i, hp) {
    const el = $('cb-hp' + i); if (!el || !sesion) return;
    const id = vistaCb(i).card;
    if (NUM.cartas[id] && NUM.cartas[id].hp) el.innerHTML = numHtml(id, 'hp', hpVisible(i, hp));
    else el.innerHTML = '<span class="hp-ficha">HP ' + hpVisible(i, hp) + '</span>';
  }

  // opciones de la pregunta actual que corresponden al ataque mi de la carta
  function opsDeMov(q, mi) {
    return q.options.map((o, k) => ({ o: o, k: k })).filter((x) => x.o.o && (x.o.o[0] === mi || (x.o.o[0] === 'fire' && mi === 0)));
  }
  function zonasActivas(i, q, animando) {
    const s = sesion, c = s.c;
    if (animando || !q || q.type !== 'choose' || q.who !== i || !c.ok) return false;
    if (controlador(s.owner(i)) !== 'local') return false;
    const sh = vistaCb(i);
    return !sh.fake && sh.card === s.pieces[i].card;
  }
  // por qué no se puede usar un ataque ahora
  function motivoNo(i, mi, q) {
    const c = sesion.c, st = sesion.st, me = st[1 + i], op = st[2 - i], X = c.S[i], Y = c.S[1 - i], m = X.moves[mi];
    if (q.options.some((o) => o.forced)) return 'Rebobinar obliga a ' + X.name + ' a repetir su último ataque.';
    if (me[IDX.CHG] && q.options.some((o) => o.o && o.o[0] === 'fire')) return X.name + ' está cargando un ataque y este turno tiene que lanzarlo.';
    if (q.mode === 'fprio' || q.mode === 'jump') {
      if (!m.prio) return 'En este momento solo puedes adelantarte con un ataque con prioridad, y ' + m.name + ' no la tiene. Si no quieres adelantarte, pulsa «' + (q.mode === 'fprio' ? 'No usar prioridad' : 'Esperar') + '».';
      if (Y.ab === 'ignore_prio') return Y.name + ' anula la prioridad de tus ataques.';
    }
    if (me[IDX.ECK] === mi && me[IDX.ECF] === 0 && me[IDX.ECT] > 0) return 'Eclipse ha bloqueado ' + m.name + ' durante este turno.';
    if (mi === 0 && (me[IDX.NM1] & 1)) return m.name + ' está bloqueado este turno.';
    if ((me[IDX.NOA] & 1) && m.kind === 'atk') return X.name + ' no puede atacar este turno.';
    if (m.uses !== null && !m.game && me[IDX.U0 + mi] >= m.uses) return 'Ya has gastado ' + (m.uses === 1 ? 'el único uso' : 'los ' + m.uses + ' usos') + ' de ' + m.name + '.';
    if (m.kind === 'heal' && Y.ab === 'heal_block' && me[IDX.HP] > op[IDX.HP]) return Y.name + ' no te deja curarte mientras tengas más vida que él.';
    if (sesion.duelo && m.kind === 'flee') return 'En este modo no se puede huir.';
    if (sesion.duelo && (m.kind === 'board' || m.kind === 'sacrifice')) return m.name + ' no se usa en este modo.';
    if (m.kind === 'flee') return Y.ab === 'no_escape' ? Y.name + ' no deja huir del combate.' : 'No tienes ninguna casilla de aparición libre a la que huir.';
    if ((m.sp === 'dilema' || m.sp === 'ppt') && Y.el0 !== X.el0 && Y.el0 !== D.BEATS[X.el0]) return m.name + ' solo funciona contra criaturas de tipo ' + X.el0 + ' o ' + D.BEATS[X.el0] + '.';
    if (m.sp === 'dilema' || m.sp === 'ppt') return m.name + ' no se puede usar contra el líder.';
    if (m.kind === 'board' || m.kind === 'sacrifice') return m.name + ' no se puede usar en esta situación.';
    return m.name + ' no se puede usar ahora.';
  }
  // aviso si el ataque no le hará nada al rival (sin revelar nada que no se vea)
  function sinEfecto(i, mi) {
    const s = sesion, c = s.c, st = s.st, X = c.S[i], Y = c.S[1 - i], m = X.moves[mi];
    if (s.shown(1 - i).fake) return null;
    const el = c.elemOf(i, m);
    if ((m.kind === 'atk' || m.kind === 'charge' || m.kind === 'status') && m.sp !== 'refraccion' && c.immune([st[1], st[2]], 1 - i, el) && !(m.kind !== 'status' && X.ab === 'break_imm'))
      return Y.name + ' es inmune a los ataques de tipo ' + el + ': ' + m.name + ' no le hará nada.';
    if (m.prio && Y.ab === 'prio_immune' && m.kind === 'atk') return Y.name + ' es inmune a los ataques con prioridad: ' + m.name + ' no le hará nada.';
    if (m.kind === 'status' && Y.ab === 'status_immune' && m.sp !== 'refraccion') return Y.name + ' es inmune a los movimientos de estado: ' + m.name + ' no le hará nada.';
    if (m.sp === 'simbiosis' && st[1 + i][IDX.HP] < X.maxhp) return 'Simbiosis falla si ' + X.name + ' no tiene toda la vida.';
    return null;
  }
  function zonasHtml(i, q, src) {
    const s = sesion, real = s.c.S[i];
    const orden = ORDEN_FILAS[rivalCopiado(i) || s.pieces[i].card] || [0, 1];
    const fx = COL_ATQ[0] / 100, fw = COL_ATQ[1] / 100;
    return orden.map((mi, fila) => {
      const m = real.moves[mi]; if (!m) return '';
      const ok = opsDeMov(q, mi).length > 0;
      const fy = FILAS[fila][0] / 100, fh = FILAS[fila][1] / 100;
      const bg = 'background-image:url(' + src + ');background-size:' + (100 / fw).toFixed(2) + '% ' + (100 / fh).toFixed(2) + '%;background-position:' + (fx / (1 - fw) * 100).toFixed(3) + '% ' + (fy / (1 - fh) * 100).toFixed(3) + '%';
      return '<button class="zona-mov' + (ok ? '' : ' no') + (filtroMov === mi ? ' activa' : '') + '" data-mi="' + mi + '" style="left:' + COL_ATQ[0].toFixed(3) + '%;width:' + COL_ATQ[1].toFixed(3) + '%;top:' + FILAS[fila][0].toFixed(3) + '%;height:' + FILAS[fila][1].toFixed(3) + '%" aria-label="' + esc(m.name + (ok ? '' : ' (no disponible)')) + '"><span class="pop" style="' + bg + '"></span></button>';
    }).join('');
  }

  function cartaHtml(i, zonas, q, grande) {
    const s = sesion, sh = vistaCb(i), card = D.BYID[sh.card];
    const cf = rivalCopiado(i);
    const src = (cf && cfImagen(cf)) || imgV(card.id);
    let h = '<div class="carta-cb' + (zonas ? ' elige' : '') + (grande ? ' grande' : '') + '"' + (grande ? '' : ' id="cb-carta' + i + '"') + '>';
    h += '<img class="arte" src="' + src + '" alt="Carta de ' + esc(card.name) + '"' + (cf ? ' data-cf="' + cf + '"' : '') + (grande ? '' : (zonas ? ' data-grande="' + i + '"' : ' data-zoom="' + card.id + '"')) + '>';
    if (s.c.ok) {
      h += '<span class="num num-hp"' + (grande ? '' : ' id="cb-hp' + i + '"') + '>' + (NUM.cartas[card.id] && NUM.cartas[card.id].hp ? numHtml(card.id, 'hp', hpVisible(i, cbA.hp ? cbA.hp[i] : null)) : '<span class="hp-ficha">HP ' + hpVisible(i, cbA.hp ? cbA.hp[i] : null) + '</span>') + '</span>';
      h += '<span class="num"' + (grande ? '' : ' id="cb-spd' + i + '"') + '>' + numHtml(card.id, 'spd', spdVisible(i)) + '</span>';
    }
    if (zonas) h += zonasHtml(i, q, src);
    return h + '</div>';
  }

  // habilidad y ataques en texto legible bajo la carta (estudio de UX, 25-dic); con Ocultismo, los de la carta que se ve
  let infoCbAbierta = null;
  function infoCb(i, real, sh) {
    const card = D.BYID[sh.card];
    const usaReal = real && !sh.fake && !sh.real;
    const moves = usaReal ? real.moves : card.moves;
    const elT = usaReal ? real.move_el : card.el;
    let ab = card.abTxt || '', nota = '';
    if (usaReal && real.transformed) { const src = D.CHARS.find((x) => x.name === real.copiedFrom); ab = src && src.abTxt ? src.abTxt : ''; nota = 'copiada de ' + real.copiedFrom; }
    else if (usaReal && !real.ab && card.ab) nota = 'anulada';
    else if (usaReal && real.ab && real.ab !== card.ab) { const src = D.CHARS.find((x) => x.ab === real.ab); if (src) { ab = src.abTxt; nota = 'copiada'; } }
    const tipo = (m) => m.el === 'T' ? elT : m.el === 'C' ? 'Común' : 'sin tipo';
    let h = '<details class="cb-info"' + ((infoCbAbierta === null ? window.innerWidth > 820 && window.innerHeight > 560 : infoCbAbierta) ? ' open' : '') + '><summary>Habilidad y ataques</summary>';
    if (ab) h += '<p class="cb-hab"><b>Habilidad' + (nota ? ' (' + esc(nota) + ')' : '') + ':</b> ' + esc(ab) + '</p>';
    if (moves && moves.length) {
      h += '<ul class="cb-movs">' + moves.map((m) => {
        const d = [];
        if (m.pw) d.push((m.hits > 1 ? m.hits + ' × ' : '') + m.pw + ' PT');
        if (m.heal) d.push('cura ' + m.heal);
        d.push(m.nm ? 'nunca falla' : 'precisión ' + m.acc + '/6');
        if (m.pw) d.push(tipo(m));
        if (m.prio) d.push('prioridad');
        if (m.uses) d.push(m.uses === 1 ? '1 uso' : m.uses + ' usos');
        return '<li><b>' + esc(m.name) + '</b> <span>' + esc(d.join(' · ')) + '</span>' + (m.txt ? '<small>' + esc(m.txt) + '</small>' : '') + '</li>';
      }).join('') + '</ul>';
    }
    return h + '</details>';
  }

  function ladoHtml(i, animando) {
    const s = sesion, p = s.pieces[i], c = s.c;
    const sh = vistaCb(i);
    { const pal = window.ARTE && ARTE.PAL[D.BYID[sh.card].el] || 'oscuro'; $('cb-l' + i).dataset.pal = pal; $('cb-f' + i).dataset.pal = pal; }
    const real = c.ok ? c.S[i] : null;
    const v = s.st ? s.st[1 + i] : null;
    const q = s.prompt();
    const cayo = !animando && s.lastCode && ((s.lastCode === 'A' && i === 1) || (s.lastCode === 'B' && i === 0) || s.lastCode === 'D');
    const zonas = zonasActivas(i, q, animando);
    let h = '<div class="quien"><span class="bola" style="background:' + colorJ(p.owner) + '"></span>' + esc(nombreLado(i)) + (game.duelo ? '<span class="papel">' + (game.vivas(p.owner).length === 1 ? 'última criatura' : 'quedan ' + game.vivas(p.owner).length) + '</span>' : ' · pieza ' + p.num + (p.leader ? ' <span style="color:var(--oro)">♛ líder</span>' : '') + '<span class="papel">' + (i === 0 ? 'ataca' : 'defiende') + '</span>') + '</div>';
    if (puedeVerReal(i)) h += '<button class="mini-btn ver-real" data-ver-real="' + i + '">' + (sh.real ? 'Ver lo que ve el rival (' + esc(D.BYID[s.shown(i).card].name) + ')' : 'Ver tu carta real (' + esc(D.BYID[p.card].name) + ')') + '</button>' +
      '<div class="nota ver-real-nota">' + (sh.real ? 'Esta es tu carta real. El rival no la ve.' : 'Ocultismo: el rival ve esta carta.') + '</div>';
    h += cartaHtml(i, zonas, q);
    const chips = [];
    if (v && real && !sh.fake) {
      const el = D.ELEMS[v[IDX.EL]];
      if (el !== real.el0) chips.push('<span class="chip">' + chipEl(el) + 'Ahora es ' + esc(el) + '</span>');
      if (v[IDX.IMM] > 0) chips.push('<span class="chip mal">Inmovilizado</span>');
      if (v[IDX.ACC] < 6) chips.push('<span class="chip mal">Precisión ' + v[IDX.ACC] + '/6</span>');
      if (v[IDX.CHG]) chips.push('<span class="chip bien">Cargando</span>');
      if ((v[IDX.NM1] & 3)) chips.push('<span class="chip mal">Ataque 1 bloqueado</span>');
      if ((v[IDX.NOA] & 3)) chips.push('<span class="chip mal">No puede atacar</span>');
      if (v[IDX.ECK] >= 0) chips.push('<span class="chip mal">Eclipse: ' + esc((real.moves[v[IDX.ECK]] || {}).name || '') + '</span>');
      if (v[IDX.SH]) chips.push('<span class="chip bien">Refracción</span>');
      if (v[IDX.FURY]) chips.push('<span class="chip bien">Furia +' + 40 * v[IDX.FURY] + '</span>');
      const unUso = s.duelo && game.cfg.gasta && !real.transformed && window.DUELO.UN_USO[p.card]; if (unUso && real.ab && v[unUso]) chips.push('<span class="chip mal">Habilidad gastada</span>');
      if (v[IDX.HN]) chips.push('<span class="chip mal">Próximo ataque a la mitad</span>');
      const base = D.BYID[p.card];
      if (real.transformed) chips.push('<span class="chip">Transformado en ' + esc(real.copiedFrom) + '</span>');
      else if (!real.ab && base.ab) chips.push('<span class="chip mal">Habilidad anulada</span>');
      else if (real.ab && real.ab !== base.ab) { const src = D.CHARS.find((x) => x.ab === real.ab); const q = src ? src.abTxt : ''; chips.push('<span class="chip" title="' + esc(q) + '">' + (/^[^:]{3,22}:/.test(q) ? 'Copia: ' + esc(q.split(':')[0]) : 'Habilidad copiada') + '</span>'); }
    }
    h += '<div class="chips">' + chips.join('') + '</div>';
    h += infoCb(i, real, sh);
    const el = $('cb-l' + i);
    const volteo = cbA.visto[i] !== null && cbA.visto[i] !== sh.card; // Ocultismo: se revela la carta real
    cbA.visto[i] = sh.card;
    el.className = 'cb-lado lado' + i + (cayo ? ' cayo' : '') + (zonas ? ' decide' : '') + (volteo ? ' volteo' : '');
    el.innerHTML = h;
  }

  const lineaLog = (l) => '<li class="' + esc(l.c) + '">' + esc(l.t) + '</li>';
  const cabecera = (s) => (s.duelo ? 'Combate ' + game.s.turnNo : s.history.length ? 'Combate · relevo ' + s.history.length : 'Combate') + (s.st ? ' · ronda ' + s.st[0] : '');

  function renderCombate() {
    const s = sesion;
    clearTimeout(cbA.t);
    if (cbA.c !== s.c) {
      const nuevo = !cbA.c || !s.history.length;
      cbA = { c: s.c, n: 0, hp: s.hp0 ? s.hp0.slice() : null, t: null, visto: [null, null] };
      filtroMov = null;
      if (!reducido()) entrada(nuevo);
    }
    if (cbA.n < s.c.log.length && !reducido()) { reproducir(); return; }
    cbA.n = s.c.log.length;
    cbA.hp = s.st ? [s.st[1][IDX.HP], s.st[2][IDX.HP]] : null;
    pintarCombate();
  }

  // entrada del combate: las cartas llegan volando y se dan la vuelta
  function entrada(completa) {
    const caja = $('combate').querySelector('.cb-caja');
    caja.classList.remove('entra'); void caja.offsetWidth; caja.classList.add('entra');
    clearTimeout(entrada.t); entrada.t = setTimeout(() => caja.classList.remove('entra'), 900);
    if (completa) {
      const vs = document.createElement('div'); vs.className = 'vs boc-pum'; vs.innerHTML = '<span>VS</span>';
      caja.appendChild(vs); setTimeout(() => vs.remove(), 1500);
    }
  }
  // texto grande sobre una carta (o en el centro)
  function sello(dest, txt, cls) {
    const n = document.createElement('span');
    n.className = 'sello boc-pum ' + (cls || '');
    n.innerHTML = '<span>' + esc(txt) + '</span>';
    (dest || $('combate').querySelector('.cb-caja')).appendChild(n);
    setTimeout(() => n.remove(), 1400);
  }
  function quienEs(texto) {
    const c = sesion.c; if (!c.ok) return -1;
    const a = texto.startsWith(c.S[0].name + ' '), b = texto.startsWith(c.S[1].name + ' ');
    return a && !b ? 0 : b && !a ? 1 : -1;
  }
  function contar(i, de, a) {
    const pasos = Math.min(14, Math.abs(a - de)); let k = 0;
    const ses = sesion; const id = setInterval(() => { k++; if (sesion !== ses) { clearInterval(id); return; } pintarHp(i, Math.round(de + (a - de) * (k / pasos))); if (k >= pasos) clearInterval(id); }, 38);
  }

  // reproduce, paso a paso, lo que ha pasado desde la última vez
  function reproducir() {
    const s = sesion, lg = s.c.log;
    ladoHtml(0, true); ladoHtml(1, true);
    $('cb-ronda').textContent = cabecera(s);
    $('cb-pregunta').innerHTML = '<button id="cb-saltar" class="saltar">Saltar animación ›</button>';
    $('cb-saltar').onclick = (e) => { e.stopPropagation(); cbA.anim = false; cbA.n = lg.length; renderCombate(); };
    $('cb-log').innerHTML = lg.slice(0, cbA.n).map(lineaLog).join('');
    let ultimo = -1;
    const paso = () => {
      if (sesion !== s || cbA.c !== s.c) return;
      if (cbA.n >= lg.length) { cbA.anim = false; renderCombate(); return; }
      const e = lg[cbA.n++];
      $('cb-log').insertAdjacentHTML('beforeend', lineaLog(e));
      $('cb-log').scrollTop = $('cb-log').scrollHeight;
      const R = nueva() ? { base: 200, ronda: 450, mv: 320, aviso: 500, hp: 650, ko: 800 } : { base: 260, ronda: 700, mv: 420, aviso: 650, hp: 900, ko: 1000 };
      let espera = R.base;
      const w = quienEs(e.t);
      if (e.c === 'round') { sello(null, e.t.toUpperCase(), 'ronda'); snd('ronda'); espera = R.ronda; }
      else if (e.c === 'mv' && w >= 0) {
        ultimo = w;
        const carta = $('cb-carta' + w);
        if (carta) { carta.classList.remove('embiste'); void carta.offsetWidth; carta.classList.add('embiste'); }
        snd('ataque');
        espera = R.mv;
      } else if (e.c === 'imm') { const d = w >= 0 ? w : 1 - ultimo; if (d >= 0 && d <= 1) { sello($('cb-carta' + d), 'INMUNE', 'inmune'); snd('inmune'); } espera = R.aviso; }
      else if (e.c === 'miss') { const d = ultimo; sello(d >= 0 ? $('cb-carta' + d) : null, '¡FALLA!', 'falla'); snd('falla'); espera = R.aviso; }
      if (e.hp && cbA.hp) {
        [0, 1].forEach((i) => {
          const d = e.hp[i] - cbA.hp[i];
          if (!d) return;
          const antes = cbA.hp[i]; cbA.hp[i] = e.hp[i];
          contar(i, antes, e.hp[i]);
          const carta = $('cb-carta' + i);
          if (carta) {
            sello(carta, (d > 0 ? '+' : '−') + Math.abs(d), d > 0 ? 'cura' : 'dano');
            snd(d > 0 ? 'cura' : 'golpe', { dano: -d });
            if (d < 0) { carta.classList.remove('golpeada'); void carta.offsetWidth; carta.classList.add('golpeada'); }
          }
          espera = R.hp;
        });
        if (espera === R.hp && [0, 1].some((i) => e.hp[i] <= 0 && cbA.hp[i] <= 0)) { /* el KO llega en su propia línea */ }
      }
      if (e.c === 'ko') {
        const d = w >= 0 ? w : -1;
        if (d >= 0) { const carta = $('cb-carta' + d); if (carta) { carta.classList.add('derribada'); sello(carta, 'K.O.', 'ko'); snd('ko'); } }
        espera = R.ko;
      }
      cbA.t = setTimeout(paso, espera);
    };
    cbA.anim = true; cbA.paso = paso;
    cbA.t = setTimeout(paso, cbA.n === 0 ? (nueva() ? 800 : 1150) : 150);
  }

  // ---------------------------------------------------------------- resumen del combate
  function resumenCombate(s, titulo, code) {
    const logs = s.history.map((h) => h.log).concat([s.c.log]);
    const st = [0, 1].map(() => ({ dano: 0, cura: 0, ataques: 0, fallos: 0, inmune: 0 }));
    let prev = null, ultimo = -1;
    const nombres = [0, 1].map((i) => (s.c.ok ? s.c.S[i].name : ''));
    logs.forEach((lg) => {
      prev = null;
      lg.forEach((e) => {
        if (e.c === 'mv') { const i = nombres.findIndex((n) => n && e.t.indexOf(n + ' ') === 0); if (i >= 0) { st[i].ataques++; ultimo = i; } }
        if (e.c === 'miss' && ultimo >= 0) st[ultimo].fallos++;
        if (e.c === 'imm' && ultimo >= 0) st[ultimo].inmune++;
        if (e.hp && prev) [0, 1].forEach((i) => { const d = prev[i] - e.hp[i]; if (d > 0) st[i].dano += d; else if (d < 0) st[i].cura -= d; });
        if (e.hp) prev = e.hp;
      });
    });
    const lados = [0, 1].map((i) => {
      const sh = s.shown(i), c = D.BYID[sh.card], o = s.owner(i);
      const hpFin = s.st ? Math.max(0, s.st[1 + i][IDX.HP]) : null;
      const cae = code === 'D' || (code === 'A' && i === 1) || (code === 'B' && i === 0);
      return { card: c.id, nombre: c.name, owner: o, jugador: game.name(o), recibido: st[i].dano, causado: st[1 - i].dano, curado: st[i].cura, ataques: st[i].ataques, fallos: st[i].fallos, inmune: st[i].inmune, hp: hpFin, cae: cae, huye: (code === 'EA' && i === 0) || (code === 'EB' && i === 1) };
    });
    return { titulo: titulo, rondas: s.st ? s.st[0] : 0, relevos: s.history.length, lados: lados, turno: game.s.turnNo };
  }
  function htmlResumen(r, conVivos) {
    const lado = (l) => '<div class="rs-lado' + (l.cae ? ' cae' : '') + '" data-pal="' + (ARTE.PAL[(D.BYID[l.card] || {}).el] || '') + '"><div class="rs-cab">' + ARTE.cara(l.card, 1, 1.2, 'g') + '<div><b>' + esc(l.nombre) + '</b><small><span class="bola" style="background:' + colorJ(l.owner) + '"></span>' + esc(l.jugador) + '</small>' +
      '<span class="rs-estado">' + (l.cae ? 'Cae' : l.huye ? 'Huye' : 'Sigue en pie' + (l.hp != null ? ' · ' + l.hp + ' HP' : '')) + '</span></div></div>' +
      '<dl><dt>Daño causado</dt><dd>' + l.causado + '</dd><dt>Daño recibido</dt><dd>' + l.recibido + '</dd>' + (l.curado ? '<dt>Curación</dt><dd>' + l.curado + '</dd>' : '') +
      '<dt>Ataques</dt><dd>' + l.ataques + (l.fallos || l.inmune ? ' <small>(' + [l.fallos ? l.fallos + (l.fallos === 1 ? ' fallado' : ' fallados') : '', l.inmune ? l.inmune + ' sin efecto' : ''].filter(Boolean).join(', ') + ')</small>' : '') + '</dd></dl></div>';
    return '<div class="resumen"><div class="rs-meta">' + r.rondas + (r.rondas === 1 ? ' ronda' : ' rondas') + (r.relevos ? ' · ' + r.relevos + ' relevo(s)' : '') + '</div><div class="rs-lados">' + lado(r.lados[0]) + lado(r.lados[1]) + '</div>' +
      (conVivos && r.vivos ? '<div class="rs-vivos">Tras el combate: ' + [0, 1].map((o) => '<span><span class="bola" style="background:' + colorJ(o) + '"></span>' + esc(game.name(o)) + ' <b>' + r.vivos[o] + '</b>/' + game.s.pieces.filter((p) => p.owner === o).length + '</span>').join('') + '</div>' : '') + '</div>';
  }
  function verResumen(k) {
    const r = game.s.combates && game.s.combates[k]; if (!r) return;
    dialogo('Combate del turno ' + r.turno + ': ' + r.titulo, htmlResumen(r, true), [{ t: 'Cerrar', primario: true }]);
  }

  // ------------------------------------------------ tercer estudio de UX: botones de ataque con su efecto previsto
  // Se simula con el mismo motor, recorriendo todas las tiradas posibles de esa acción, sin tocar el combate real.
  // No se calcula si el rival lleva una carta falsa (Ocultismo), para no delatarla.
  function prever(i, opt, ses) {
    const s = ses || sesion, c = s.c; if (!c.ok || !s.st) return null;
    if (s.hidden[1 - i] || s.shown(1 - i).fake) return null;
    const q = s.prompt();
    const base = q && q.mode === 'second' && s.mid ? s.mid : null;
    const st = base ? [base[0], base[1], base[2], base[3]] : [s.st[0], s.st[1], s.st[2]];
    const n = base ? 1 : 0;
    const logLen = c.log.length, sd = c._sides, onAct = c.onAct, pu = s.pendingUses;
    const copiaS = c.S.map((x) => Object.assign({}, x));
    const pila = [[]], res = []; let vueltas = 0, decision = false;
    c.onAct = null; s.pendingUses = [];
    try {
      while (pila.length && vueltas < 400) {
        vueltas++;
        const pref = pila.pop();
        const dado = { k: 0, rec: [], p: 1, ch(dist) {
          let idx;
          if (this.k < pref.length) idx = pref[this.k];
          else { idx = 0; for (let k = 1; k < dist.length; k++) pila.push(this.rec.concat([k])); }
          this.k++; this.rec.push(idx); this.p *= dist[idx][0]; return dist[idx][1];
        } };
        try {
          const out = c.step1(st, i, opt, n, dado);
          const sides = out[0] === 'T' ? out[3] : [out[1][1], out[1][2]];
          if (sides) res.push({ p: dado.p, yo: sides[i][IDX.HP], el: sides[1 - i][IDX.HP] });
        } catch (e) { if (e instanceof window.MOTOR.NeedInput) { decision = true; break; } throw e; }
        finally {
          c.log.length = logLen;
          c.S.forEach((x, k) => { Object.keys(x).forEach((kk) => { if (!(kk in copiaS[k])) delete x[kk]; }); Object.assign(x, copiaS[k]); });
        }
      }
    } catch (e) { console.warn('prever', e); return null; }
    finally { c.onAct = onAct; c._sides = sd; s.pendingUses = pu; }
    if (decision || !res.length || pila.length) return null;
    return { res: res, el0: st[2 - i][IDX.HP], yo0: st[1 + i][IDX.HP], max: c.S[1 - i].maxhp, maxYo: c.S[i].maxhp };
  }
  function textoPrevision(i, mi, opt) {
    const s = sesion, X = s.c.S[i], m = X.moves[mi];
    const se = sinEfecto(i, mi); if (se) return { t: se, mal: true };
    const pr = prever(i, opt); if (!pr) return null;
    const golpes = pr.res.filter((r) => r.el < pr.el0);
    if (golpes.length) {
      const hp = golpes.map((r) => Math.max(0, r.el));
      const lo = Math.min(...hp), hi = Math.max(...hp);
      const dlo = pr.el0 - hi, dhi = pr.el0 - lo;
      const dano = dlo === dhi ? dlo + ' de daño' : 'entre ' + dlo + ' y ' + dhi + ' de daño';
      const deja = hi <= 0 ? 'lo derriba' : lo <= 0 ? 'puede derribarlo' : lo === hi ? 'le dejaría ' + lo + ' de ' + pr.max : 'le dejaría entre ' + lo + ' y ' + hi;
      return { t: dano + ' · ' + deja };
    }
    const cura = pr.res.filter((r) => r.yo > pr.yo0);
    if (cura.length) { const hp = cura.map((r) => r.yo); return { t: 'te dejaría en ' + Math.min(...hp) + (Math.min(...hp) !== Math.max(...hp) ? '–' + Math.max(...hp) : '') + ' de ' + pr.maxYo }; }
    if (m.kind === 'atk' || m.kind === 'charge') return { t: m.kind === 'charge' ? 'carga el ataque para la próxima ronda' : 'no le hará daño ahora', mal: m.kind !== 'charge' };
    return null;
  }
  function textoPrecision(i, m) {
    if (!(m.kind === 'atk' || m.kind === 'charge' || m.kind === 'status')) return '';
    const s = sesion, c = s.c, st = s.st; if (!st) return '';
    if (m.nm) return '';
    const sides = [st[1], st[2]];
    const cap = c.immune(sides, 1 - i, c.elemOf(i, m)) && c.S[i].ab === 'break_imm' ? 4 : 6;
    const p = c.accOf(sides, i, m, cap), caras = p * 6;
    if (Math.abs(caras - Math.round(caras)) > 1e-6) return '<span class="prec">acierta un ' + Math.round(p * 100) + ' %</span>';
    const k = Math.round(caras);
    if (k >= 6) return '';
    return '<span class="prec">acierta ' + k + ' de 6</span>';
  }
  let PRE = null; // ataque sin prioridad elegido en la pregunta de la prioridad: se aplica en cuanto toque elegirlo
  function botonesAtaque(q, who) {
    const s = sesion, c = s.c, X = c.S[who], sides = [s.st[1], s.st[2]];
    const normales = q.mode === 'fprio' ? c.options(s.st, who) : null;
    let h = '<div class="atqs">';
    X.moves.forEach((m, mi) => {
      if (!m) return;
      const ops = opsDeMov(q, mi);
      // «¿usas prioridad?»: los ataques sin prioridad también se pueden elegir ya (equivale a «No usar prioridad» y después ese ataque)
      const pre = !ops.length && q.mode === 'fprio' && normales.some((o) => o[0] === mi);
      const ok = ops.length > 0 || pre;
      const prio = c.hasPrio(sides, who, [mi]);
      const opt = ops.length ? ops[0].o.o : [mi];
      // Felix (25-dic 13:03): sin daño previsto; solo nombre, PT, prioridad y, si hace falta, precisión o un aviso
      const aviso = ok ? sinEfecto(who, mi) : null;
      const tg = (s.optInfo(who, opt, s.st).tags || []).filter((t) => /PT|uso|dado|par |×2/.test(t));
      const pr = ok && !aviso ? textoPrecision(who, m) : '';
      h += '<button class="atq' + (ok ? '' : ' no') + (aviso ? ' sin' : '') + '" data-atq="' + mi + '"' + (pre ? ' data-pre="1"' : '') + '>' +
        '<span class="atq-nom"><span class="atq-t">' + esc(m.name) + '</span>' + (prio ? '<span class="tag-prio">prioridad</span>' : '') + (tg.length ? '<span class="atq-pt">' + tg.map((t) => '<span>' + esc(t) + '</span>').join(' · ') + '</span>' : '') + '</span>' +
        (!ok ? '<span class="atq-ef tenue">' + esc(motivoNo(who, mi, q.mode === 'fprio' ? Object.assign({}, q, { mode: 'free' }) : q)) + '</span>' : aviso ? '<span class="atq-ef">' + esc(aviso) + '</span>' : !tg.some((t) => /PT/.test(t)) && m.txt ? '<span class="atq-ef tenue">' + esc(m.txt) + '</span>' : '') + pr +
        '</button>';
    });
    return h + '</div>';
  }

  // Felix (28-dic): al cambiar de personaje se ve de cada pieza su dibujo, tipo y números; al tocarla, la carta entera
  function htmlCandidata(o, k) {
    const c = o.carta;
    return '<button class="cand" data-op="' + k + '">' + (c ? ARTE.cara(c.id, 0.8, 1.2, 'g') : '<span class="cand-q">?</span>') +
      '<span class="cand-info"><b>' + (c ? esc(c.name) : 'Sin descubrir') + (o.lider ? ' <span class="cand-lider" title="Líder">♛</span>' : '') + '</b><span class="cand-num">Pieza ' + o.num + '</span>' +
      (c ? '<span class="cand-tipo">' + chipEl(c.el) + '<span>' + esc(c.el) + '</span></span><span class="cand-stats">' + (c.hp == null ? 'copia al rival' : '<span>HP ' + c.hp + '</span><span>SPD ' + c.spd + '</span>') + '</span>' : '') + '</span></button>';
  }
  function verCandidata(o, elegir) {
    snd('carta');
    dialogo(o.carta.name, '<img class="carta-grande" src="' + imgG(o.carta.id) + '" alt="Carta de ' + esc(o.carta.name) + '">', [{ t: 'Volver' }, { t: 'Elegir esta carta', primario: true, fn: elegir }]);
  }
  function pintarCombate() {
    const s = sesion;
    ladoHtml(0); ladoHtml(1);
    $('cb-ronda').textContent = cabecera(s);
    const q = s.prompt();
    const pq = $('cb-pregunta');
    if (!q) { pq.innerHTML = ''; }
    else if (q.type === 'end') {
      const t = tituloFin(s, q);
      const res = q.swap ? null : resumenCombate(s, t, s.lastCode);
      // online, continúa quien tiene el turno (el atacante); el otro lo espera
      const espera = esOnline() && controlador(game.cur) !== 'local';
      pq.innerHTML = '<div class="resultado">' + esc(t) + '</div>' + (res ? (nueva() ? '<details class="cb-resumen"><summary>Ver resumen del combate</summary>' + htmlResumen(res) + '</details>' : htmlResumen(res)) : '') +
        (espera ? '<div class="texto piensa">Esperando a que ' + esc(game.name(game.cur)) + ' continúe<span class="puntos"><i></i><i></i><i></i></span></div>' : '<button class="primario" id="cb-seguir">Continuar</button>');
      if (!espera) $('cb-seguir').onclick = () => { accion({ t: 'fin' }); seguirCombate(s, res); };
    } else {
      const who = q.who, own = s.owner(who);
      const nombre = game.name(own), criatura = s.c.ok ? s.c.S[who].name : D.BYID[s.pieces[who].card].name;
      if (controlador(own) !== 'local') {
        // decide la máquina o el rival online: se muestra que piensa
        if (window.ARTE) pq.dataset.pal = ARTE.PAL[D.BYID[vistaCb(who).card].el] || '';
        pq.innerHTML = '<div class="quien"><span class="bola" style="background:' + colorJ(own) + '"></span>Decide ' + esc(esIA() ? nombreIA() : nombre) + '<small>' + esc(criatura) + '</small></div><div class="texto piensa">' + (q.secret && esOnline() ? 'Elige en secreto' : 'Pensando') + '<span class="puntos"><i></i><i></i><i></i></span></div>';
        if (esIA() && !q._ia) {
          q._ia = true;
          setTimeout(() => { if (sesion !== s || s.prompt() !== q) return; responder(!s.duelo && maestra(game.s.ia.nivel, game.rapido) ? window.IA2.responderCombate(s) : window.IA.responderCombate(s, nivelIA(game.s.ia.nivel))); }, q.secret ? 350 : 950);
        }
        $('cb-log').innerHTML = s.c.log.map(lineaLog).join('');
        $('cb-log').scrollTop = $('cb-log').scrollHeight;
        return;
      }
      if (q.secret && usaPase() && !q._visto) {
        pq.innerHTML = '';
        pase('Elección secreta de ' + nombre, 'Pasa el dispositivo a ' + nombre + ' (' + criatura + '). El otro jugador no debe mirar.', 'Combate', () => { q._visto = true; renderCombate(); });
        return;
      }
      if (q.type === 'target' && EN_TABLERO[q.sp]) { pq.innerHTML = ''; elegirEnTablero(s, q, own); return; }
      const zonas = zonasActivas(who, q, false);
      let notaPre = '';
      if (PRE && (PRE.s !== s || PRE.c !== s.c)) PRE = null;
      if (PRE && q.type === 'choose' && q.who === PRE.who) {
        const mi = PRE.mi; PRE = null;
        if (q.mode === 'free') {
          const o2 = opsDeMov(q, mi);
          if (o2.length === 1) { pq.innerHTML = ''; setTimeout(() => { if (sesion === s && s.prompt() === q) responder(o2[0].k); }, 0); return; }
          if (o2.length > 1) filtroMov = mi;
        } else notaPre = 'Tu rival se ha adelantado con un ataque con prioridad: vuelve a elegir.';
      }
      let ops;
      if (q.type === 'target') {
        ops = q.candidates.map((pid) => {
          const p = game.piece(pid); const vv = game.view(own, pid); const cc = vv.card ? D.BYID[vv.card] : null;
          return { label: 'Pieza ' + p.num + (cc ? ': ' + cc.name : ''), tags: vv.leader ? ['líder'] : [], k: pid, num: p.num, carta: cc, lider: !!vv.leader };
        });
      } else if (q.type === 'mini' || q.type === 'alux') ops = q.options.map((o) => (typeof o === 'string' ? { label: o, tags: [] } : o));
      else ops = q.options;
      let lista = ops.map((o, k) => ({ o: o, k: k }));
      let texto = q.text || '';
      if (zonas) {
        // los ataques se eligen en la carta; aquí solo quedan las otras opciones (esperar, no usar prioridad…)
        if (filtroMov !== null) { lista = opsDeMov(q, filtroMov); texto = 'Elige qué ataque del rival bloqueas.'; }
        else {
          lista = lista.filter((x) => !x.o.o || x.o.o[0] === 'pass');
          texto += (texto ? ' ' : '') + 'Pulsa el nombre del ataque en la carta.';
        }
      }
      const conBotones = nueva() && zonas && filtroMov === null && q.type === 'choose';
      if (conBotones) {
        // una sola decisión: el ataque se elige en su botón; «No usar prioridad» sobra porque los otros ataques también están
        if (q.mode === 'fprio') lista = lista.filter((x) => x.o.o);
        texto = q.mode === 'fprio' ? 'Eres más rápido. Elige tu ataque: los de prioridad golpean antes pase lo que pase.' : q.mode === 'jump' ? 'El rival no usa prioridad. ¿Te adelantas con un ataque con prioridad o esperas?' : q.mode === 'second' ? 'Te toca responder. Elige tu ataque.' : (q.text || 'Elige tu ataque.');
      }
      if (window.ARTE) pq.dataset.pal = ARTE.PAL[D.BYID[vistaCb(who).card].el] || '';
      pq.innerHTML = '<div class="quien"><span class="bola" style="background:' + colorJ(own) + '"></span>Decide ' + esc(nombre) + '<small>' + esc(criatura) + '</small></div><div class="texto">' + esc(texto) + '</div>' + (notaPre ? '<div class="aviso-mov salta">' + esc(notaPre) + '</div>' : '') + '<div class="aviso-mov" id="cb-aviso" hidden></div>' +
        (conBotones ? botonesAtaque(q, who) : '') +
        (q.type === 'target' ? '<div class="cands">' + lista.map(({ o, k }) => htmlCandidata(o, k)).join('') + '</div>' : lista.map(({ o, k }) => '<button class="op' + (o.o === null ? ' no' : '') + '" data-op="' + k + '"><span>' + esc(o.label) + (o.forced ? ' (obligado por Rebobinar)' : '') + '</span>' +
          ((o.tags && o.tags.length) ? '<span class="tags">' + o.tags.map((t) => '<span>' + esc(t) + '</span>').join('') + '</span>' : '') + (o.txt ? '<small>' + esc(o.txt) + '</small>' : '') + '</button>').join('')) +
        (zonas && filtroMov !== null ? '<button class="op no" id="cb-volver"><span>Volver</span></button>' : '');
      const vb = $('cb-volver'); if (vb) vb.onclick = (e) => { e.stopPropagation(); filtroMov = null; pintarCombate(); };
      pq.onclick = (e) => {
        const ba = e.target.closest('[data-atq]');
        if (ba) {
          const mi = +ba.dataset.atq;
          if (ba.dataset.pre) { const k = q.options.findIndex((o) => o.o === null); if (k >= 0) { pq.onclick = null; PRE = { s: s, c: s.c, who: who, mi: mi }; responder(k); } return; }
          elegirMov(mi, false, true);
          return;
        }
        const b = e.target.closest('[data-op]'); if (!b) return;
        const k = +b.dataset.op;
        if (q.type === 'target' && ops[k].carta) { // primero se ve la carta entera; se elige desde ahí
          verCandidata(ops[k], () => { if (sesion !== s || s.prompt() !== q) return; pq.onclick = null; responder(ops[k].k); });
          return;
        }
        pq.onclick = null;
        responder(q.type === 'target' ? ops[k].k : k);
      };
    }
    $('cb-log').innerHTML = s.c.log.map(lineaLog).join('');
    $('cb-log').scrollTop = $('cb-log').scrollHeight;
  }

  function tituloFin(s, q) {
    const code = s.lastCode;
    if (q.swap) return 'Entra un nuevo combatiente';
    if (code === 'A' || code === 'B') { const w = code === 'A' ? 0 : 1; return '¡Gana ' + (s.c.ok ? s.c.S[w].name : D.BYID[s.pieces[w].card].name) + '!'; }
    if (code === 'D') return 'Caen los dos';
    if (code === 'EA' || code === 'EB') return 'Huida';
    return 'Combate nulo';
  }
  // cierra el final de un combate (o da paso al siguiente combatiente). Devuelve el resultado de la partida si terminó.
  function cerrarCombate(s, res) {
    if (game.duelo) { game.apply({ t: 'fin' }); $('combate').hidden = true; sesion = null; SND.musica('tablero'); return { type: 'duelo' }; }
    if (CBG) { CBG.resp.push(0); guardarCombate(); }
    s.answer(0);
    if (!s.result) return null;
    acabarCombateGuardado();
    $('combate').hidden = true; const r = game.applyCombat(s); sesion = null;
    SND.musica('tablero');
    if (res) { // se guarda para volver a verlo desde el registro
      res.vivos = [0, 1].map((o) => game.s.pieces.filter((p) => p.owner === o && p.alive).length);
      game.s.combates = game.s.combates || []; game.s.combates.push(res);
      for (let k = game.s.log.length - 1; k >= 0; k--) if (/ataca/.test(game.s.log[k].t)) { game.s.log[k].r = game.s.combates.length - 1; break; }
    }
    return r;
  }
  function seguirCombate(s, res) {
    const r = cerrarCombate(s, res);
    if (r) { trasAccion(r); tutoEvento('fin-combate'); }
    else renderCombate();
    return r;
  }
  function responder(v) {
    accion({ t: 'resp', v: v }); filtroMov = null;
    if (game.duelo) { game.apply({ t: 'resp', v: v }); guardarDuelo(); renderCombate(); return; }
    if (CBG) { CBG.resp.push(v); guardarCombate(); } sesion.answer(v); renderCombate(); }

  function avisoMov(txt) {
    const a = $('cb-aviso');
    if (a) { a.textContent = txt; a.hidden = false; a.classList.remove('salta'); void a.offsetWidth; a.classList.add('salta'); }
  }
  // pulsar un ataque en la carta
  function elegirMov(mi, enDialogo, sinPreguntar) {
    const q = sesion && sesion.prompt(); if (!q || q.type !== 'choose') return;
    const who = q.who;
    const ops = opsDeMov(q, mi);
    const cerrar = () => { if (enDialogo) $('dialogo').hidden = true; };
    if (!ops.length) {
      const t = motivoNo(who, mi, q);
      if (enDialogo) { const a = document.querySelector('#dl-cuerpo .aviso-mov'); if (a) { a.textContent = t; a.hidden = false; a.classList.remove('salta'); void a.offsetWidth; a.classList.add('salta'); } }
      else avisoMov(t);
      return;
    }
    const seguir = () => { cerrar(); if (ops.length === 1) responder(ops[0].k); else { filtroMov = mi; pintarCombate(); } };
    const aviso = ops[0].o.forced || sinPreguntar ? null : sinEfecto(who, mi);
    if (aviso) {
      const otro = sesion.c.S[who].moves[1 - mi];
      const hayOtro = otro && opsDeMov(q, 1 - mi).length;
      dialogo('¿Seguro?', '<p>' + esc(aviso) + '</p>', [
        { t: 'Usarlo igualmente', fn: seguir },
        { t: hayOtro ? 'Elegir otro ataque' : 'Volver', primario: true },
      ]);
      return;
    }
    seguir();
  }
  // carta en grande para elegir con comodidad en pantallas pequeñas
  function elegirEnGrande(i) {
    const q = sesion.prompt(); const card = D.BYID[vistaCb(i).card];
    dialogo('Elige el ataque de ' + card.name, cartaHtml(i, true, q, true) + '<div class="aviso-mov" hidden></div>', [{ t: 'Cerrar' }], (el) => {
      el.querySelector('.carta-cb').onclick = (e) => { const z = e.target.closest('[data-mi]'); if (z) elegirMov(+z.dataset.mi, true); };
    });
  }
  // abrir o cerrar «Habilidad y ataques» vale para las dos cartas y para los combates siguientes
  $('combate').addEventListener('toggle', (e) => {
    if (!e.target.classList || !e.target.classList.contains('cb-info')) return;
    infoCbAbierta = e.target.open;
    document.querySelectorAll('#combate .cb-info').forEach((d) => { if (d.open !== infoCbAbierta) d.open = infoCbAbierta; });
  }, true);
  $('combate').addEventListener('click', (e) => {
    // tocar en cualquier sitio durante la animación pasa al paso siguiente
    if (nueva() && cbA.anim && cbA.paso && !e.target.closest('#cb-saltar')) { clearTimeout(cbA.t); cbA.paso(); return; }
    const vr = e.target.closest('[data-ver-real]');
    if (vr) { const i = +vr.dataset.verReal; cbA.real = cbA.real || [false, false]; cbA.real[i] = !cbA.real[i]; snd('carta'); ladoHtml(i); return; }
    const zm = e.target.closest('[data-mi]');
    if (zm) {
      // en pantallas estrechas la carta es pequeña: se abre en grande para elegir con el dedo
      const carta = zm.closest('.carta-cb');
      if (carta && carta.clientWidth < 260) { elegirEnGrande(+carta.id.slice(-1)); return; }
      elegirMov(+zm.dataset.mi);
      return;
    }
    const g = e.target.closest('[data-grande]'); if (g) { if (g.clientWidth < 260) elegirEnGrande(+g.dataset.grande); return; }
    const z = e.target.closest('[data-zoom]'); if (z) verCarta(z.dataset.zoom);
  });

  // ------------------------------------------------------------------ lupa para la letra pequeña de las cartas
  // con ratón: al pasar por encima de una carta; con el dedo: deslizando sobre la carta ampliada
  (function lupa() {
    const L = document.createElement('div'); L.className = 'lupa-carta'; L.hidden = true; document.body.appendChild(L);
    const SEL = '.carta-cb .arte, .carta-grande, .naipe.ver img, .ficha img';
    const fuente = (el) => /^(data|blob):/.test(el.getAttribute('src')) ? el.getAttribute('src') : el.getAttribute('src').replace(/(_v|_g|_m)?\.webp$/, '_g.webp');
    let actual = null;
    function mover(el, x, y, dedo) {
      const r = el.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) { ocultar(); return; }
      const Z = r.width < 200 ? 3.2 : r.width < 380 ? 2.6 : 2.1;
      const T = Math.round(Math.min(window.innerWidth * 0.46, dedo ? 190 : 240));
      if (actual !== el) { L.style.backgroundImage = 'url(' + fuente(el) + ')'; actual = el; }
      L.style.width = L.style.height = T + 'px';
      L.style.backgroundSize = (r.width * Z) + 'px ' + (r.height * Z) + 'px';
      L.style.backgroundPosition = (T / 2 - (x - r.left) * Z) + 'px ' + (T / 2 - (y - r.top) * Z) + 'px';
      // con el dedo, la lupa va por encima del dedo para que no lo tape
      let lx = x - T / 2, ly = dedo ? y - T - 40 : y - T / 2;
      if (ly < 4) ly = y + 40;
      L.style.left = Math.max(4, Math.min(window.innerWidth - T - 4, lx)) + 'px'; L.style.top = ly + 'px';
      L.hidden = false;
    }
    function ocultar() { L.hidden = true; actual = null; }
    const ratonFino = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        if (!ratonFino) return;
        let el = e.target.closest && e.target.closest(SEL);
        // en la mano, la lupa solo sobre la carta ampliada (también donde tapa la baraja)
        if (el && el.closest('.naipe')) el = window.__manoEnCarta(e.clientX, e.clientY) ? $('mano-cartas').querySelector('.naipe.ver img') : null;
        else if (!el && e.target.closest && e.target.closest('#mano-cartas') && window.__manoEnCarta(e.clientX, e.clientY)) el = $('mano-cartas').querySelector('.naipe.ver img');
        // encima de un ataque o de un número la lupa sigue funcionando: usa la carta de debajo
        if (!el && e.target.closest) { const cb = e.target.closest('.carta-cb'); if (cb) el = cb.querySelector('.arte'); }
        if (el) mover(el, e.clientX, e.clientY, false); else if (!L.hidden) ocultar();
      } else if (actual) mover(actual, e.clientX, e.clientY, true);
    }, { passive: true });
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      const el = e.target.closest && e.target.closest('.carta-grande');
      if (el) mover(el, e.clientX, e.clientY, true);
    });
    ['pointerup', 'pointercancel', 'scroll'].forEach((t) => document.addEventListener(t, (e) => { if (t === 'scroll' || e.pointerType !== 'mouse') ocultar(); }, true));
    document.addEventListener('pointerleave', ocultar);
  })();

  // acceso para pruebas automáticas
  window.__jdm = { get co() { return CO; }, get game() { return game; }, mover: (p, c) => mover(p, c), render: () => renderPartida(), click: (c, p) => clickTablero(c, p), pos: (c) => posPantalla(c), prever: (i, o) => prever(i, o), preverEn: (ses, i, o) => prever(i, o, ses), get sesion() { return sesion; }, ritmo: RITMO, get on() { return ON; } };


  // ------------------------------------------------------------------ partidas online (salas con código)
  // Las dos partes aplican la misma lista de acciones con la misma semilla. Cada uno solo escribe sus propias decisiones.
  let ON = null; // { code, asiento, meta, asientos, n (acciones aplicadas), recibidas {n: acción}, mias {n: texto}, ocupado, rival }
  const OL = window.ONLINE;
  function accion(a) {
    if (!esOnline() || ON.remoto) return;
    const n = ++ON.n;
    ON.mias[n] = JSON.stringify(a);
    OL.enviar(ON.code, n, a).catch(() => {
      // un reintento; si vuelve a fallar, se avisa
      OL.enviar(ON.code, n, a).catch(() => toast('No se pudo enviar tu jugada. Comprueba la conexión y vuelve a la sala desde el inicio.'));
    });
  }
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  // ¿puede el rival hacer ahora esta acción?
  function accionValida(a) {
    if (!game || game.s.over) return false;
    const rival = 1 - yoOn();
    if (a.t === 'abandona') return a.j === rival;
    if (a.t === 'par' || a.t === 'carta' || a.t === 'entra') return !!game.duelo && game.decide() === rival && game.vale(a);
    if (a.t === 'resp') { const q = sesion && sesion.prompt(); return !!q && q.type !== 'end' && sesion.owner(q.who) === rival; }
    if (a.t === 'fin') { const q = sesion && sesion.prompt(); return !!q && q.type === 'end' && game.cur === rival; }
    if (sesion) return false;
    if (a.t === 'pend') return game.s.pending.length > 0 && quienDecide() === rival;
    if (a.t === 'deshace') return game.cur === rival && game.puedeDeshacer();
    if (a.t === 'mueve' || a.t === 'pasa' || a.t === 'tiempo') return !game.s.pending.length && game.cur === rival;
    return false;
  }
  // aplica una acción sin pantalla (para ponerse al día al volver a la sala)
  function aplicarSil(a) {
    if (game.duelo) { game.apply(a); return; }
    if (a.t === 'mueve') { const r = game.move(a.pid, a.cell); if (r.type === 'combat') sesion = r.session; }
    else if (a.t === 'resp') sesion.answer(a.v);
    else if (a.t === 'fin') { const q = sesion.prompt(); const res = q.swap ? null : resumenCombate(sesion, tituloFin(sesion, q), sesion.lastCode); cerrarCombate(sesion, res); }
    else if (a.t === 'pend') game.resolvePending(a.v);
    else if (a.t === 'pasa') game.pass();
    else if (a.t === 'deshace') game.deshacer();
    else if (a.t === 'tiempo') game.tiempoAgotado();
    else if (a.t === 'abandona') game.resign(a.j);
  }
  // aplica una jugada del rival con su animación
  async function aplicarVivo(a) {
    const O = ON, g0 = game; // si se sale de la sala durante la espera, no se aplica nada
    O.remoto = true;
    try {
      if (a.t === 'mueve') {
        sel = a.pid; renderPartida(); O.remoto = false; await espera(450); O.remoto = true;
        if (ON !== O || game !== g0) return;
        mover(a.pid, a.cell);
      } else if (a.t === 'resp') responder(a.v);
      else if (a.t === 'par' || a.t === 'carta' || a.t === 'entra') jugarDuelo(a);
      else if (a.t === 'fin' && game.duelo) seguirCombate(sesion, null);
      else if (a.t === 'abandona' && game.duelo) { game.apply(a); trasAccion({ type: 'over' }); }
      else if (a.t === 'fin') {
        const s0 = sesion, q = s0.prompt();
        const res = q.swap ? null : resumenCombate(s0, tituloFin(s0, q), s0.lastCode);
        const r = seguirCombate(s0, res);
        if (r && res && !game.s.over) dialogo('Combate terminado: ' + res.titulo, htmlResumen(res, true), [{ t: 'Seguir', primario: true }]);
      } else if (a.t === 'pend') { modo = null; trasAccion(game.resolvePending(a.v)); }
      else if (a.t === 'pasa') trasAccion(game.pass());
      else if (a.t === 'deshace') { sel = null; trasAccion(game.deshacer()); toast(game.name(game.cur) + ' ha deshecho su movimiento.'); }
      else if (a.t === 'tiempo') { modo = null; trasAccion(game.tiempoAgotado()); }
      else if (a.t === 'abandona') { game.resign(a.j); trasAccion({ type: 'over' }); }
    } finally { O.remoto = false; }
  }
  async function procesar() {
    if (!ON || ON.ocupado || !game || !esOnline()) return;
    const O = ON, g0 = game;
    O.ocupado = true;
    try {
      for (;;) {
        if (ON !== O || game !== g0) break;
        const n = ON.n + 1, a = ON.recibidas[n];
        if (!a) break;
        if (ON.mias[n]) { if (ON.mias[n] !== JSON.stringify(limpiaAcc(a))) desincronizada(); ON.n = n; continue; }
        if (!accionValida(a)) { desincronizada(); break; }
        ON.n = n;
        try { await aplicarVivo(a); } catch (e) { if (ON !== O || game !== g0) break; console.error(e); desincronizada(); break; }
      }
    } finally { O.ocupado = false; }
  }
  const limpiaAcc = (a) => { const c = Object.assign({}, a); delete c.n; return c; };
  function desincronizada() {
    if (!ON || ON.avisada) return; ON.avisada = true;
    dialogo('La partida se ha desincronizado', '<p>Las dos pantallas no coinciden (puede pasar si los dos jugáis a la vez o se corta la conexión). Vuelve a cargar la sala para ponerte al día.</p>', [{ t: 'Volver a cargar', primario: true, fn: () => { const so = store.get(KEY_ON); salirOnline(true); if (so) volverSala(so); } }]);
  }
  function salirOnline(mantener) {
    OL.dejar(); if (!mantener && game && game.s.over) store.del(KEY_ON);
    ON = null;
  }

  // ---------------------------------------------------------------- vestíbulo
  // que: 'crear' una sala con el modo ya elegido o 'unir' a la de otro
  async function abrirOnline(que) {
    dialogo('Jugar online', '<p class="nota">Conectando…</p>', [{ t: 'Cancelar' }]);
    const ok = await OL.disponible();
    if ($('dialogo').hidden) return;
    if (!ok) {
      dialogo('Jugar online', window.FIREBASE_CONFIG ? '<p>No se ha podido conectar con el servidor de salas. Comprueba tu conexión a internet y vuelve a intentarlo.</p>' : '<p>El modo online todavía no está activado en esta versión del juego.</p>', [{ t: 'Entendido', primario: true }]);
      return;
    }
    const nom = (store.get('jdm-nombre') || '');
    dialogo('Jugar online', '<label class="campo">Tu nombre<input id="on-nombre" maxlength="20" value="' + esc(nom) + '" placeholder="Jugador"></label>' +
      (que === 'crear' ? '<p class="nota">Te doy un código para que se lo pases a tu rival.</p><button class="primario" id="on-crear">Crear sala</button>'
        : '<label class="campo">Código<input id="on-codigo" maxlength="8" placeholder="Código" autocomplete="off" spellcheck="false"></label><button class="primario" id="on-unir">Unirme</button>') + '<p class="aviso-mov" id="on-error" hidden></p>',
    [{ t: 'Cancelar' }], (el) => {
      let nomFijo = null; // si se cierra la ventana mientras se conecta, el nombre ya está leído
      const nombre = () => { if (nomFijo) return nomFijo; const i = $('on-nombre'); const v = ((i && i.value) || '').trim().slice(0, 20) || 'Jugador'; store.set('jdm-nombre', v); nomFijo = v; return v; };
      const fallo = (e) => { const x = $('on-error'); if (!x) { toast(e && e.message ? e.message : 'No se pudo conectar.'); return; } x.textContent = e && e.message ? e.message : 'No se pudo conectar.'; x.hidden = false; el.querySelectorAll('button').forEach((b) => { b.disabled = false; }); };
      if (que === 'crear') $('on-crear').onclick = async () => {
        el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        nombre(); try { const r = await OL.crear(nombre(), { balizas: !!S.balizas, duelo: S.duelo ? 13 : 0, rapido: !S.duelo && !!S.rapido }); $('dialogo').hidden = true; entrarSala(r.code, 0, nombre()); } catch (e) { fallo(e); }
      };
      const unir = async () => {
        el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        const cod = $('on-codigo').value; nombre(); try { const r = await OL.unirse(cod, nombre()); $('dialogo').hidden = true; entrarSala(r.code, r.asiento, nombre()); } catch (e) { fallo(e); }
      };
      if (que === 'crear') return;
      $('on-unir').onclick = unir;
      $('on-codigo').onkeydown = (e) => { if (e.key === 'Enter') unir(); };
    });
  }
  function entrarSala(code, asiento, nombre) {
    // caza de bugs (26-dic): si quedaba en memoria la partida online de antes (salir de la sala y volver), se descarta;
    // al entrar se rehace entera desde las jugadas guardadas en la sala
    if (game && game.s.online) { game = null; sesion = null; sel = null; modo = null; $('combate').hidden = true; }
    store.set(KEY_ON, { code: code, asiento: asiento, cid: OL.cid() });
    ON = { code: code, asiento: asiento, meta: null, asientos: [null, null], n: 0, recibidas: {}, mias: {}, ocupado: false, rival: false, cargado: false, nombre: nombre };
    OL.escuchar(code, {
      asiento: asiento,
      meta: (m) => { ON.meta = m; alCambiarSala(); },
      asientos: (l) => { ON.asientos = l; ON.asLoaded = true; alCambiarSala(); },
      acciones: (lista, confirmada) => {
        lista.forEach((a) => { if (a && typeof a.n === 'number' && !ON.recibidas[a.n]) ON.recibidas[a.n] = a; });
        if (confirmada) ON.cargado = true;
        alCambiarSala(); procesar();
      },
      aviso: (n, a) => { if (!ON.recibidas[n]) { ON.recibidas[n] = Object.assign({ n: n }, a); procesar(); } },
      rival: (si) => { ON.rival = si; if (si) { ON.ausente = null; ON.esperar = false; } else if (!ON.ausente) { ON.ausente = Date.now(); setTimeout(() => { if (game && esOnline() && !$('partida').hidden) renderPartida(); }, AUSENCIA + 300); } if (game && game.duelo) { if (esOnline() && !$('duelo').hidden) pintarDuelo(); } else if (game && esOnline() && !$('partida').hidden) renderPartida(); else if (!$('sorteo').hidden) renderSala(); },
      error: (t) => toast(t),
    });
    ON.fase = 'carga';
    clearInterval(entrarSala.t);
    entrarSala.t = setInterval(() => { if (!ON) { clearInterval(entrarSala.t); return; } if (game && esOnline() && !game.s.over) OL.refrescar(); }, 5000);
    mostrar('sorteo'); renderSala();
  }
  function volverSala(so) { OL.disponible().then((ok) => { if (!ok) { toast('No se puede conectar con la sala desde aquí.'); return; } OL.usarCid(so.cid); entrarSala(so.code, so.asiento, store.get('jdm-nombre') || 'Jugador'); }); }

  // la sala ha cambiado: decidir qué pantalla toca
  function alCambiarSala() {
    if (!ON || !ON.meta || !ON.asLoaded) return;
    const mio = ON.asientos[ON.asiento];
    if (game && esOnline()) return; // ya se juega: lo lleva procesar()
    if (ON.fase === 'carga' || ON.fase === 'sala') {
      // Duelo: no hay ejército que preparar; al entrar en la sala ya se está listo
      if (ON.meta.duelo && !(mio && mio.listo)) { if (mio && !ON.avisoListo) { ON.avisoListo = true; OL.guardarAsiento(ON.code, ON.asiento, { listo: true }).catch(() => { if (ON) ON.avisoListo = false; toast('No se pudo enviar. Inténtalo otra vez.'); }); } return; }
      if (!mio || !mio.listo) { if (ON.fase !== 'ejercito') { ON.fase = 'ejercito'; ejercitoOnline(mio); } return; }
      ON.fase = 'sala';
      // si la partida ya empezó (hay acciones), entrar directamente
      if (ON.meta.apuesta != null && listosAmbos() && ON.cargado && Object.keys(ON.recibidas).length) { empezarOnline(true); return; }
      renderSala();
    }
  }
  const listosAmbos = () => ON.asientos[0] && ON.asientos[0].listo && ON.asientos[1] && ON.asientos[1].listo;
  function ejercitoOnline(mio) {
    EJ.ia = null; EJ.online = true; EJ.rapido = !!(ON.meta && ON.meta.rapido); EJ.sel = null; EJ.filtro = 'Todos';
    EJ.players = [nuevoJugador('Jugador'), nuevoJugador('Jugador')];
    EJ.i = ON.asiento;
    const p = EJ.players[EJ.i]; p.name = (mio && mio.nombre) || ON.nombre || 'Jugador';
    mostrar('ejercito'); renderEj();
  }
  function renderSala() {
    if (!ON) return;
    mostrar_('sorteo');
    const m = ON.meta, A = ON.asientos;
    const estado = (k) => {
      const a = A[k];
      if (!a || !a.cid) return '<span class="pp-dim">Esperando a que entre…</span>';
      return '<b>' + esc(a.nombre || 'Jugador') + '</b>' + (k === ON.asiento ? ' <small>(tú)</small>' : '') + ' · ' + (a.listo ? '<span class="on-listo">' + (ON.meta && ON.meta.duelo ? 'listo' : 'ejército listo') + '</span>' : '<span class="pp-dim">' + (ON.meta && ON.meta.duelo ? 'entrando…' : 'formando su ejército…') + '</span>');
    };
    let h = '<div class="sala-cod"><small>Código de la sala</small><b>' + esc(ON.code) + '</b><button class="mini-btn" id="sala-copiar">Copiar</button></div>' +
      '<p class="nota">Pásale este código a tu rival: abre esta misma web, entra en «Jugar» › «Online» › «Unirme a una sala» y lo escribe.</p>' +
      (m ? '<p class="sala-modo">Modo: <b>' + (m.duelo ? (m.duelo === 3 ? 'Duelo con 3 criaturas' : 'Duelo con 6 criaturas') : m.rapido ? 'rápido' : m.balizas === false ? 'sin balizas' : 'con balizas') + '</b></p>' : '') +
      '<ul class="sala-jug"><li><span class="bola" style="background:' + colorJ(0) + '"></span>' + estado(0) + '</li><li><span class="bola" style="background:' + colorJ(1) + '"></span>' + estado(1) + '</li></ul>';
    let bot = '';
    if (!m) h = '<p>Conectando con la sala…</p>';
    else if (listosAmbos()) {
      if (m.apuesta == null) {
        if (ON.asiento === 0) { h += '<p><b>' + esc(A[0].nombre) + '</b>, ¿par o impar? Si aciertas, empiezas tú.</p>'; bot = '<button data-ap="0" class="primario grande">Par</button><button data-ap="1" class="primario grande">Impar</button>'; }
        else h += '<p>' + esc(A[0].nombre) + ' está eligiendo par o impar…</p>';
      } else {
        const v = dadoSala(), first = primeroSala();
        if (!ON.dadoVisto) { ON.dadoVisto = true; animarDado(v); }
        h += '<p>' + esc(A[0].nombre) + ' dijo <b>' + (m.apuesta === 0 ? 'par' : 'impar') + '</b>. Sale ' + v + '. Empieza <b>' + esc(A[first].nombre) + '</b>.</p>';
        bot = '<button class="primario" id="sala-ir">Empezar la partida</button>';
      }
    }
    $('so-titulo').textContent = m && listosAmbos() ? '¿Quién empieza?' : 'Sala online';
    document.querySelector('#sorteo .dado-escena').hidden = !(m && listosAmbos());
    $('so-texto').innerHTML = '<div class="sala-caja boc-cuadro">' + h + '</div>';
    if (window.BOC) BOC.todo();
    $('so-equipos').innerHTML = m && m.rapido && listosAmbos() && A.every((a) => ejercitoValido(a.ejercito, 8)) ? [0, 1].map((k) => htmlEquipo(A[k].nombre || 'Jugador', A[k].ejercito.army, k)).join('') : '';
    $('so-botones').innerHTML = bot + '<button id="sala-salir">Salir de la sala</button>';
    if (!ON.dadoVisto) { caraDado($('so-dado'), 0); }
    const cp = $('sala-copiar'); if (cp) cp.onclick = () => { try { navigator.clipboard.writeText(ON.code); toast('Código copiado'); } catch (e) { /* nada */ } };
    $('so-botones').onclick = (e) => {
      const ap = e.target.closest('[data-ap]');
      if (ap) { e.target.disabled = true; OL.apostar(ON.code, +ap.dataset.ap).catch(() => toast('No se pudo enviar. Inténtalo otra vez.')); return; }
      if (e.target.id === 'sala-ir') empezarOnline(false);
      if (e.target.id === 'sala-salir') { salirOnline(true); refrescarInicio(); mostrar('inicio'); }
    };
  }
  function mostrar_(id) { if ($(id).hidden) mostrar(id); }
  const tiradaSala = () => J.rngSemilla((ON.meta.semilla ^ 0x5bd1e995) >>> 0)();
  const dadoSala = () => 1 + Math.floor(tiradaSala() * 6);
  const primeroSala = () => ((dadoSala() % 2 === 0) === (ON.meta.apuesta === 0) ? 0 : 1);
  function animarDado(v) {
    const d = $('so-dado'); d.classList.remove('cae'); d.classList.add('rueda');
    snd('dado'); let n = 0; const tick = setInterval(() => { caraDado(d, 1 + Math.floor(Math.random() * 6)); if (++n > 11) { clearInterval(tick); d.classList.remove('rueda'); void d.offsetWidth; d.classList.add('cae'); snd('dadoCae'); caraDado(d, v); } }, 85);
  }
  // valida un ejército que llega de la sala (datos de otro jugador)
  function ejercitoValido(e, n) {
    if (!e || !Array.isArray(e.army) || e.army.length !== n) return false;
    if (new Set(e.army).size !== n || !e.army.every((id) => D.BYID[id])) return false;
    if (!(e.leaderNum >= 1 && e.leaderNum <= n)) return false;
    return true;
  }
  function empezarOnline(silencioso) {
    if (!ON || game && esOnline()) return;
    const A = ON.asientos;
    if (!listosAmbos() || ON.meta.apuesta == null) return;
    if (ON.meta.duelo) { empezarDueloOnline(); return; }
    const rap = !!ON.meta.rapido; EJ.rapido = rap;
    if (!ejercitoValido(A[0].ejercito, rap ? 8 : 16) || !ejercitoValido(A[1].ejercito, rap ? 8 : 16)) { toast('El ejército de un jugador no es válido.'); return; }
    const jug = [0, 1].map((k) => { const e = A[k].ejercito; return { name: String(A[k].nombre || ('Jugador ' + (k + 1))).slice(0, 20), army: e.army.slice(), leaderNum: e.leaderNum, ocult: Object.assign({}, e.ocult || {}), sukraX: D.BYID[e.sukraX] ? e.sukraX : null }; });
    jug.forEach((p) => Object.keys(p.ocult).forEach((n) => { if (!D.BYID[p.ocult[n]]) delete p.ocult[n]; }));
    if (jug[0].name === jug[1].name) jug[1].name += ' (2)';
    game = J.Game.create({ rapido: rap, players: jug, first: primeroSala(), theme: S.tema, semilla: ON.meta.semilla });
    game.s.online = { code: ON.code, asiento: ON.asiento };
    if (!rap) game.s.reglas.balizas = ON.meta.balizas !== false; // lo elige quien crea la sala
    sel = null; modo = null; sesion = null;
    // ponerse al día con lo que ya se jugó
    const hechas = [];
    for (let n = 1; ON.recibidas[n]; n++) hechas.push(ON.recibidas[n]);
    try { hechas.forEach((a) => { aplicarSil(a); ON.n++; }); } catch (e) { console.error(e); }
    if (!hechas.length && !silencioso) CAIDA = { owner: null, t0: null };
    mostrar('partida'); dibujarTablero();
    if (game.s.over) { renderPartida(); fin(); return; }
    if (sesion) { $('combate').hidden = false; cbA.c = null; renderCombate(); renderPartida(); }
    else if (game.s.pending.length) { renderPartida(); pendiente(); }
    else inicioTurno();
    if (!silencioso && !hechas.length) toast('¡Empieza la partida!');
    procesar();
  }

  // ------------------------------------------------------------------ modo solo con cartas («Duelo»)
  // Reglamento confirmado por Felix (31-dic). La lógica está en duelo.js; aquí, sus tres pantallas: elegir criaturas,
  // elegir quién entra y el final. El combate es el mismo de siempre.
  const DU = window.DUELO, cargadas = [];
  function guardarDuelo() { if (!game || !game.duelo || esOnline()) return; if (game.s.over) store.del(KEY_DU); else store.set(KEY_DU, game.guardado()); }
  function sorteoDuelo(nivel) {
    EJ.online = false; EJ.ia = nivel; EJ.rapido = false;
    EJ.players = nivel ? [{ name: 'Jugador' }, { name: 'Máquina' }] : [{ name: 'Jugador 1' }, { name: 'Jugador 2' }];
    const nombres = EJ.players.map((p) => p.name);
    irSorteo((first) => abrirDuelo(new DU.Duelo({ n: 6, sel: 'doce', gasta: true, semilla: Math.floor(Math.random() * 4294967296), nombres: nombres, first: first, ia: nivel })));
  }
  // las cartas de los equipos se van cargando desde el principio, para que ninguna salga en blanco
  function precargarDuelo(d) { cargadas.length = 0; const ids = d.mesa ? d.mesa.map((c) => c.id) : d.pares.flatMap((x) => x.cartas); [img, (id) => img(id, true), imgG, imgV].forEach((u) => ids.forEach((id) => { const im = new Image(); im.src = u(id); cargadas.push(im); })); }
  function abrirDuelo(d) { game = d; sel = null; modo = null; CBG = null; sesion = null; precargarDuelo(d); $('combate').hidden = true; seguirDuelo(true); }
  function continuarDuelo() {
    try { abrirDuelo(DU.Duelo.load(store.get(KEY_DU))); } catch (e) { console.error(e); store.del(KEY_DU); refrescarInicio(); toast('No se ha podido recuperar ese duelo.'); }
  }
  function empezarDueloOnline() {
    const nombres = [0, 1].map((k) => String(ON.asientos[k].nombre || ('Jugador ' + (k + 1))).slice(0, 20));
    if (nombres[0] === nombres[1]) nombres[1] += ' (2)';
    const d = new DU.Duelo({ n: ON.meta.duelo === 3 ? 3 : 6, sel: ON.meta.duelo >= 12 ? 'doce' : undefined, gasta: ON.meta.duelo >= 13,  semilla: ON.meta.semilla, nombres: nombres, first: primeroSala(), online: { code: ON.code, asiento: ON.asiento } });
    game = d;
    try { while (ON.recibidas[ON.n + 1]) { aplicarSil(limpiaAcc(ON.recibidas[ON.n + 1])); ON.n++; } } catch (e) { console.error(e); desincronizada(); }
    abrirDuelo(d); procesar();
  }
  // después de cada acción: guardar y enseñar la pantalla que toque
  function seguirDuelo(retomar) {
    guardarDuelo();
    clearTimeout(turnoDuelo.t);
    if ($('duelo').hidden) mostrar('duelo');
    pintarDuelo();
    if (game.s.over) { $('combate').hidden = true; sesion = null; finDuelo(); return; }
    if (game.fase === 'combate') {
      const s = game.ses;
      if (retomar && s.c.log.length) cbA = { c: s.c, n: s.c.log.length, hp: null, t: null, visto: [null, null] }; // sin repetir lo ya visto
      abrirCombate(s);
      return;
    }
    turnoDuelo();
  }
  function turnoDuelo() {
    const g = game, o = game.decide(), quien = controlador(o);
    if (quien === 'ia') {
      turnoDuelo.t = setTimeout(() => { if (game === g && g.decide() === o && !$('duelo').hidden) jugarDuelo(g.accionIA(window.IA)); }, g.fase === 'elige' ? 900 : 700);
    } else if (quien === 'local' && g.secreto && g.fase === 'entra' && usaPase()) {
      $('duelo').classList.add('tapado');
      pase('Elección secreta de ' + g.name(o), 'Pasa el dispositivo a ' + g.name(o) + '. El otro jugador no debe mirar.', 'Duelo', () => { $('duelo').classList.remove('tapado'); });
    }
  }
  // aplica una elección (de cualquiera de los dos) y, si es de una pareja, la enseña un momento antes de seguir
  function jugarDuelo(a) {
    if (!game.vale(a)) return;
    accion(a);
    const par = a.t === 'par' ? game.pares[game.k] : null;
    game.apply(a);
    if (a.t === 'carta') snd('sel');
    if (!par) { seguirDuelo(); return; }
    guardarDuelo(); snd('sel');
    const g = game; pintarDuelo(par);
    clearTimeout(turnoDuelo.t);
    turnoDuelo.t = setTimeout(() => { if (game === g && !$('duelo').hidden) seguirDuelo(); }, reducido() ? 600 : 850);
  }
  const duNombre = (o) => (esOnline() ? o === yoOn() : esIA() && o !== IAJ()) ? 'Tú' : game.name(o);
  const duBola = (o) => '<span class="bola" style="background:' + colorJ(o) + '"></span>';
  // los dos equipos en dos filas; mientras se elige, las parejas sin repartir se ven atenuadas
  function duEquipos(par, solo) {
    const g = game, arriba = esOnline() ? yoOn() : 0;
    if (g.mesa) {
      const f = (o) => '<div class="du-fila"><div class="du-nom">' + duBola(o) + '<b>' + esc(duNombre(o)) + '</b></div><div class="du-minis" style="--n:6">' + g.equipo(o).map((id) => {
        const p = g.s.pieces.find((y) => y.owner === o && y.card === id);
        return '<button class="du-mini' + (p && !p.alive ? ' caida' : '') + '" data-ver="' + id + '" aria-label="' + esc(D.BYID[id].name) + (p && !p.alive ? ' (caída)' : '') + '">' + ARTE.cara(id, 0.8, 1.2) + (p && p.alive && p.hp != null ? '<span>' + p.hp + '</span>' : '') + '</button>';
      }).join('') + '</div></div>';
      return '<div class="du-equipos">' + (solo != null ? f(solo) : f(arriba) + f(1 - arriba)) + '</div>';
    }
    const fila = (o) => '<div class="du-fila"><div class="du-nom">' + duBola(o) + '<b>' + esc(duNombre(o)) + '</b></div><div class="du-minis" style="--n:' + g.pares.length + '">' + g.pares.map((x) => {
      const dado = x.sel !== null, id = dado ? x.cartas[o === x.elige ? x.sel : 1 - x.sel] : x.cartas[o === arriba ? 0 : 1];
      const p = g.s.pieces.find((y) => y.owner === o && y.card === id);
      return '<button class="du-mini' + (dado ? '' : ' libre') + (p && !p.alive ? ' caida' : '') + (!par && g.fase === 'elige' && g.pares[g.k] === x ? ' ahora' : '') + '" data-ver="' + id + '" aria-label="' + esc(D.BYID[id].name) + (p && !p.alive ? ' (caída)' : '') + '">' + ARTE.cara(id, 0.8, 1.2) + (p && p.alive && p.hp != null ? '<span>' + p.hp + '</span>' : '') + '</button>';
    }).join('') + '</div></div>';
    return '<div class="du-equipos">' + (solo != null ? fila(solo) : fila(arriba) + fila(1 - arriba)) + '</div>';
  }
  const duEspera = (t) => '<p class="du-texto piensa">' + esc(t) + '<span class="puntos"><i></i><i></i><i></i></span></p>' + (esOnline() && !ON.rival && ON.ausente && Date.now() - ON.ausente > AUSENCIA ? '<p class="du-aus">Tu rival se ha desconectado.</p>' : '');
  function pintarDuelo(par) {
    const g = game; if (!g || !g.duelo) return;
    const caja = $('du-cuerpo'); let h = '';
    if (g.fase === 'elige' && g.mesa) {
      // las 12 cartas a la vista; las ya elegidas se quedan en su sitio con el nombre de quien las tiene
      const o = g.decide(), mio = controlador(o) === 'local', seguidas = g.turnos[g.k + 1] === o && g.turnos[g.k - 1] !== o;
      h += '<p class="du-paso"><small>Elección ' + (g.k + 1) + ' de ' + g.turnos.length + '</small></p>';
      h += mio ? '<p class="du-texto">' + duBola(o) + '<span>' + esc((duNombre(o) === 'Tú' ? 'E' : g.name(o) + ': e') + (seguidas ? 'lige dos criaturas.' : 'lige una criatura.')) + '</span></p>' : duEspera(esIA() ? 'Elige la máquina' : 'Elige ' + g.name(o));
      h += '<div class="du-mesa">' + g.mesa.map((x, k) => { const c = D.BYID[x.id];
        return '<button class="du-cand' + (x.de === null ? '' : ' cogida') + '" ' + (x.de === null ? 'data-m="' + k + '"' : 'data-ver="' + x.id + '"') + ' aria-label="' + esc(c.name) + (x.de === null ? '' : ', ' + esc(duNombre(x.de))) + '"><img src="' + img(x.id) + '" alt=""><span><b>' + esc(c.name) + '</b><small>' + (x.de === null ? (c.hp == null ? 'copia al rival' : 'HP ' + c.hp) : duBola(x.de) + esc(duNombre(x.de))) + '</small></span></button>'; }).join('') + '</div>';
    } else if (par || g.fase === 'elige') {
      const x = par || g.pares[g.k], o = x.elige, mio = controlador(o) === 'local';
      h += '<p class="du-paso">' + chipEl(x.el) + '<b>' + esc(x.el) + '</b><small>' + (g.pares.indexOf(x) + 1) + ' de ' + g.pares.length + '</small></p>';
      h += par ? '<p class="du-texto">&nbsp;</p>' : mio ? '<p class="du-texto">' + duBola(o) + '<span>' + esc(duNombre(o) === 'Tú' ? 'Elige una. La otra es para tu rival.' : g.name(o) + ', elige una. La otra es para tu rival.') + '</span></p>' : duEspera(esIA() ? 'Elige la máquina' : 'Elige ' + g.name(o));
      h += '<div class="du-par">' + x.cartas.map((id, k) => {
        const de = par ? (k === x.sel ? o : 1 - o) : null;
        return '<button class="du-carta' + (par ? ' dada' : '') + '" ' + (par ? 'disabled' : 'data-k="' + k + '"') + ' aria-label="' + esc(D.BYID[id].name) + '"><img src="' + imgG(id) + '" alt="Carta de ' + esc(D.BYID[id].name) + '">' + (par ? '<span class="du-de">' + duBola(de) + '<b>' + esc(duNombre(de)) + '</b></span>' : '') + '</button>';
      }).join('') + '</div>' + duEquipos(par);
    } else if (g.fase === 'entra') {
      const o = g.decide(), mio = controlador(o) === 'local', otro = 1 - o;
      const riv = g.secreto ? null : g.piece(g.en[otro]);
      if (riv) {
        const c = D.BYID[riv.card], v = g.vida(riv);
        h += '<button class="du-riv" data-ver="' + c.id + '">' + ARTE.cara(c.id, 0.8, 1.2, 'g') + '<span class="cand-info"><small>' + duBola(otro) + esc(mio ? 'Te espera' : 'En la mesa') + '</small><b>' + esc(c.name) + '</b><span class="cand-tipo">' + chipEl(c.el) + '<span>' + esc(c.el) + '</span></span><span class="cand-stats">' + (v == null ? 'copia al rival' : '<span>HP ' + v + (c.hp && v < c.hp ? ' de ' + c.hp : '') + '</span>' + (c.hp == null ? '' : '<span>SPD ' + c.spd + '</span>')) + '</span></span></button>';
      }
      if (mio) {
        h += '<p class="du-texto">' + duBola(o) + '<span>' + esc((duNombre(o) === 'Tú' ? 'E' : g.name(o) + ': e') + (g.secreto ? 'lige en secreto quién empieza.' : 'lige quién entra.')) + '</span></p>';
        h += '<div class="du-elige">' + g.vivas(o).map((p) => { const c = D.BYID[p.card], v = g.vida(p); return '<button class="du-cand" data-pid="' + p.id + '" aria-label="' + esc(c.name) + '"><img src="' + img(c.id) + '" alt=""><span><b>' + esc(c.name) + '</b><small>' + (v == null ? 'copia al rival' : 'HP ' + v) + '</small></span></button>'; }).join('') + '</div>';
      } else h += duEspera((esIA() ? 'La máquina' : g.name(o)) + (g.secreto ? ' elige en secreto' : ' elige quién entra'));
      h += duEquipos(null, mio ? otro : null); // al elegir, tus criaturas ya están arriba en grande
    } else h += duEquipos(null);
    caja.innerHTML = h;
  }
  $('du-cuerpo').onclick = (e) => {
    const g = game; if (!g || !g.duelo || g.s.over) return;
    const elegir = (id, a) => { snd('carta'); dialogo(D.BYID[id].name, '<img class="carta-grande" src="' + imgG(id) + '" alt="Carta de ' + esc(D.BYID[id].name) + '">', [{ t: 'Volver' }, { t: 'Elegir esta carta', primario: true, fn: () => { if (game === g && controlador(g.decide()) === 'local') jugarDuelo(a); } }]); };
    const m = e.target.closest('[data-m]'); if (m) { const id = g.mesa[+m.dataset.m].id; if (controlador(g.decide()) === 'local') elegir(id, { t: 'carta', k: +m.dataset.m }); else verCarta(id); return; }
    const k = e.target.closest('[data-k]'), p = e.target.closest('[data-pid]'), v = e.target.closest('[data-ver]');
    if (k) { const x = g.pares[g.k], id = x.cartas[+k.dataset.k]; if (controlador(x.elige) === 'local') elegir(id, { t: 'par', k: +k.dataset.k }); else verCarta(id); }
    else if (p) elegir(g.piece(+p.dataset.pid).card, { t: 'entra', pid: +p.dataset.pid });
    else if (v) verCarta(v.dataset.ver);
  };
  function salirDuelo() {
    clearTimeout(turnoDuelo.t); clearTimeout(cbA.t); $('combate').hidden = true; $('pase').hidden = true; guardarDuelo();
    if (esOnline()) salirOnline(); game = null; sesion = null; refrescarInicio(); mostrar('inicio');
  }
  function menuDuelo() {
    const quien = esOnline() ? yoOn() : esIA() ? 1 - IAJ() : null, g = game;
    const abandona = (j) => { if (game !== g || g.s.over) return; accion({ t: 'abandona', j: j }); clearTimeout(cbA.t); g.apply({ t: 'abandona', j: j }); trasAccion({ type: 'over' }); };
    const opc = [{ t: 'Seguir jugando', primario: true }, { t: 'Cómo se juega', fn: () => abrirPagina('reglas') }, { t: 'Ajustes', fn: () => abrirPagina('ajustes') },
      { t: SND.conf && SND.conf.mudo ? 'Activar el sonido' : 'Silenciar', fn: () => $('b-sonido').click() }, { t: esOnline() ? 'Salir de la sala' : 'Salir al inicio', fn: salirDuelo }];
    if (!g.s.over) opc.push({ t: 'Abandonar la partida', peligro: true, fn: () => dialogo('Abandonar la partida', quien === null ? '<p>¿Quién abandona?</p>' : '<p>' + esc(g.name(quien)) + ' perderá la partida.</p>',
      quien === null ? [{ t: 'Seguir jugando', primario: true }, { t: g.name(0), fn: () => abandona(0) }, { t: g.name(1), fn: () => abandona(1) }] : [{ t: 'Seguir jugando' }, { t: 'Abandonar', primario: true, fn: () => abandona(quien) }]) });
    dialogo('Menú', '<p class="nota">' + (esOnline() ? 'Si sales, puedes volver a la sala desde la portada.' : 'Si sales, la partida queda guardada y puedes continuarla desde la portada.') + '</p>', opc);
  }
  $('du-menu').onclick = $('cb-menu').onclick = menuDuelo;
  function finDuelo() {
    const g = game, o = g.s.over, empate = o.winner === 'draw';
    if (esOnline()) store.del(KEY_ON); else store.del(KEY_DU);
    const t = empate ? 'Empate' : esIA() ? (o.winner === IAJ() ? 'Gana la máquina' : '¡Has ganado!') : esOnline() ? (o.winner === yoOn() ? '¡Has ganado!' : 'Gana ' + g.name(o.winner)) : '¡Victoria de ' + g.name(o.winner) + '!';
    SND.musica(null);
    snd(empate || (esIA() && o.winner === IAJ()) || (esOnline() && o.winner !== yoOn()) ? 'derrota' : 'victoria');
    setTimeout(() => { if (game === g) SND.musica('tablero'); }, 4500);
    const mejor = g.s.pieces.slice().sort((a, b) => b.kos - a.kos)[0];
    const n = g.s.turnNo, op = [];
    if (!esOnline()) op.push({ t: 'Revancha', fn: () => sorteoDuelo(g.cfg.ia) });
    op.push({ t: 'Nueva partida', primario: true, fn: () => { if (esOnline()) salirOnline(); game = null; refrescarInicio(); pasoCrear(null); mostrar('crear'); } });
    dialogo(t, '<div class="victoria du-fin"><p class="vic-razon">' + esc(o.reason) + (n ? ' · ' + n + (n === 1 ? ' combate' : ' combates') : '') + '</p>' + duEquipos(null) +
      (mejor && mejor.kos > 1 ? '<p class="du-mejor">La mejor: <b>' + esc(D.BYID[mejor.card].name) + '</b> · ' + mejor.kos + ' victorias</p>' : '') + '</div>', op, (el) => { el.onclick = null; });
    $('dialogo').classList.add('es-victoria');
  }

  // ------------------------------------------------------------------ tutorial guiado (opcional)
  // Partida real contra la máquina (fácil) con ejércitos al azar; unas tarjetas señalan cada parte y esperan a que
  // el jugador haga lo que se le pide. Se puede saltar en cualquier momento.
  const TUTO_PASOS = [
    { titulo: 'Bienvenido', texto: 'Cada jugador tiene 16 criaturas y esconde a su líder entre ellas. Encuentra al líder rival y derrótalo antes de que caiga el tuyo. Vamos a aprenderlo jugando contra la máquina en nivel fácil.' },
    { el: '.tablero-caja', pos: 'esquina', titulo: 'El tablero', texto: 'Seis anillos de casillas. Las piezas se mueven como la torre: a una casilla que toque la suya, nunca en diagonal. El hueco negro de los lados no se puede cruzar. Tus piezas salen de tu zona de aparición.' },
    { el: '#p-propio', hoja: 'ejercitos', titulo: 'Tu ejército', texto: 'Tus 16 piezas, numeradas. Cada número esconde una carta. La corona ♛ marca a tu líder: el rival no sabe cuál es.' },
    { el: '#p-rival', hoja: 'ejercitos', titulo: 'Lo que sabes del rival', texto: 'Al principio, nada. Descubrirás sus cartas al combatir contra ellas (o con habilidades como Revelación).' },
    { el: '.tablero-caja', pos: 'esquina', titulo: 'Elige una pieza', texto: 'Pulsa una de tus piezas en el tablero (o en la lista de tu ejército).', espera: 'sel' },
    { el: '#p-ficha', hoja: 'ficha', titulo: 'Su carta', texto: 'Aquí ves la carta de la pieza elegida: vida (HP), velocidad (SPD), habilidad y sus dos ataques. Púlsala para verla en grande.' },
    { el: '.tablero-caja', pos: 'esquina', titulo: 'Muévete', texto: 'Los puntos verdes son las casillas a las que puedes ir. Un círculo rojo es una pieza enemiga: entrar en su casilla empieza un combate. Mueve tu pieza.', espera: 'mueve' },
    { titulo: 'Turnos', texto: 'En cada turno mueves dos piezas distintas: mueve otra ahora (o pulsa «Terminar turno»). Si la primera ataca, el turno acaba con el combate. Luego juega la máquina. Ve acercándote al rival: cuando una pieza entre en la casilla de otra enemiga (o al revés), empezará un combate y seguiré contigo.' },
    { espera: 'combate', oculto: true },
    { el: '#combate .cb-caja', pos: 'bajo:#cb-pregunta', titulo: 'El combate', texto: 'Se enfrentan las dos cartas. Actúa primero la más rápida (SPD), salvo ataques con prioridad. Cuando te toque, elige uno de tus dos ataques.' },
    { espera: 'fin-combate', oculto: true },
    { el: '#p-log', hoja: 'registro', titulo: 'El registro', texto: 'Todo lo que pasa queda aquí. Pulsa una línea para ver en el tablero dónde ocurrió, y «Resumen» para volver a ver las estadísticas de un combate.' },
    { titulo: 'Otras dos formas de ganar', texto: 'Si tu líder aguanta 10 turnos seguidos en la casilla central, ganas. También ganas si empiezas tu turno con piezas en las cuatro balizas doradas.' },
    { titulo: 'Atajos del tablero', texto: 'Las dos casillas del mismo color son portales: pasas de una a otra en un movimiento. Por los pasillos exteriores, junto al hueco, las piezas avanzan de golpe hasta la siguiente entrada.' },
    { titulo: 'Cuida a tu líder', texto: 'Si llega a la casilla central, puedes resucitar una criatura caída, una vez por partida. Desde el turno 30, si está o entra en tu zona de aparición, el rival sabe cuál es. Tienes todas las reglas en «Cómo se juega», dentro del menú. ¡Suerte!', fin: true },
  ];
  const tuto = { activo: false, k: 0 };
  function tutoCapa() {
    let c = $('tuto');
    if (!c) {
      c = document.createElement('div'); c.id = 'tuto'; c.className = 'tuto'; c.hidden = true;
      c.innerHTML = '<div class="tuto-foco"></div><div class="tuto-carta boc-cuadro" role="dialog" aria-live="polite"><div class="tuto-paso"></div><h3></h3><p></p><div class="botones peq"><button class="tuto-saltar">Saltar tutorial</button><button class="primario tuto-sig">Siguiente</button></div></div>';
      document.body.appendChild(c);
      c.querySelector('.tuto-saltar').onclick = () => tutoFin(true);
      c.querySelector('.tuto-sig').onclick = () => tutoSiguiente();
      window.addEventListener('resize', () => { if (tuto.activo) tutoColocar(); });
      window.addEventListener('scroll', () => { if (tuto.activo) tutoColocar(); }, { passive: true });
    }
    return c;
  }
  function tutoEmpezar() {
    EJ.ia = 'facil'; EJ.rapido = false;
    EJ.players = [ejercitoAzar('Jugador'), ejercitoAzar('Máquina')];
    EJ.players[1].leaderNum = window.IA.liderSugerido(EJ.players[1].army);
    game = J.Game.create({ players: EJ.players.map((p) => ({ name: p.name, army: p.army, leaderNum: p.leaderNum, ocult: p.ocult, sukraX: p.sukraX })), first: 0, theme: S.tema });
    CBG = null; store.del(KEY_CB);
    game.s.ia = { jugador: 1, nivel: 'facil' };
    sel = null; modo = null; guardarPartida();
    mostrar('partida'); dibujarTablero(); inicioTurno();
    tuto.activo = true; tuto.k = 0;
    setTimeout(tutoPintar, 500);
  }
  function tutoPintar() {
    const c = tutoCapa(), p = TUTO_PASOS[tuto.k];
    if (!tuto.activo || !p) { c.hidden = true; return; }
    c.hidden = !!p.oculto;
    c.classList.toggle('esperando', !!p.espera);
    c.classList.toggle('sin-foco', !p.el);
    if (p.oculto) return;
    const vis = TUTO_PASOS.filter((x) => !x.oculto);
    c.querySelector('.tuto-paso').textContent = 'Tutorial · ' + (vis.indexOf(p) + 1) + ' de ' + vis.length;
    c.querySelector('h3').textContent = p.titulo;
    c.querySelector('p').textContent = p.texto;
    const sig = c.querySelector('.tuto-sig');
    sig.hidden = !!p.espera; sig.textContent = p.fin ? 'Terminar' : 'Siguiente';
    c.querySelector('.tuto-saltar').hidden = !!p.fin;
    // en el móvil el panel es una hoja cerrada: se abre por la pestaña que toca explicar y se cierra para ver el tablero
    if (p.hoja) { pestana(p.hoja); if (ordenHoja().includes('cerrada')) ponerHoja('media'); }
    else if (p.el === '.tablero-caja' && inmersivo()) ponerHoja('cerrada');
    const el = p.el && document.querySelector(p.el);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: r.height > window.innerHeight * 0.7 || p.pos === 'esquina' ? 'start' : 'center', behavior: reducido() ? 'auto' : 'smooth' });
    }
    c.classList.remove('entra'); void c.offsetWidth; c.classList.add('entra');
    tutoColocar();
    setTimeout(tutoColocar, 400);
    if (!p.espera) sig.focus({ preventScroll: true });
  }
  function tutoColocar() {
    const c = $('tuto'); if (!c || c.hidden) return;
    const p = TUTO_PASOS[tuto.k], foco = c.querySelector('.tuto-foco'), carta = c.querySelector('.tuto-carta');
    const el = p && p.el && document.querySelector(p.el);
    const W = window.innerWidth, H = window.innerHeight;
    if (!el) { foco.style.cssText = 'left:50%;top:50%;width:0;height:0'; carta.style.left = Math.max(10, (W - carta.offsetWidth) / 2) + 'px'; carta.style.top = Math.max(10, (H - carta.offsetHeight) / 2) + 'px'; return; }
    const r = el.getBoundingClientRect(), m = 6;
    foco.style.cssText = 'left:' + (r.left - m) + 'px;top:' + (r.top - m) + 'px;width:' + (r.width + 2 * m) + 'px;height:' + (r.height + 2 * m) + 'px';
    const cw = carta.offsetWidth, ch = carta.offsetHeight;
    // la tarjeta va al lado con más sitio
    let x, y;
    if (p.pos === 'esquina') {
      // sobre el tablero: en la esquina superior izquierda (en pantallas estrechas, arriba del todo)
      if (W >= 900) { x = r.left + 16; y = Math.max(r.top, 0) + 74; } else { x = (W - cw) / 2; y = Math.min(r.bottom + 10, H - ch - 10); }
    } else if (p.pos && p.pos.indexOf('bajo:') === 0 && document.querySelector(p.pos.slice(5)) && W >= 900) {
      const r2 = document.querySelector(p.pos.slice(5)).getBoundingClientRect();
      x = r2.left + (r2.width - cw) / 2; y = r2.bottom + 12;
    } else if (W - r.right > cw + 24) { x = r.right + 16; y = r.top; }
    else if (r.left > cw) { x = r.left - cw - 16; y = r.top; }
    else if (H - r.bottom > ch + 24) { x = r.left + (r.width - cw) / 2; y = r.bottom + 14; }
    else if (r.top > ch + 24) { x = r.left + (r.width - cw) / 2; y = r.top - ch - 14; }
    else { x = (W - cw) / 2; y = H - ch - 14; }
    carta.style.left = Math.max(10, Math.min(W - cw - 10, x)) + 'px';
    carta.style.top = Math.max(10, Math.min(H - ch - 10, y)) + 'px';
  }
  function tutoSiguiente() {
    if (!tuto.activo) return;
    if (TUTO_PASOS[tuto.k].fin) { tutoFin(); return; }
    tuto.k++; tutoPintar();
  }
  function tutoEvento(ev) {
    if (!tuto.activo) return;
    // el evento puede adelantarse a la explicación (por ejemplo, atacar en el primer movimiento)
    for (let k = tuto.k; k < Math.min(TUTO_PASOS.length, tuto.k + 3); k++) {
      if (TUTO_PASOS[k].espera === ev) { tuto.k = k + 1; clearTimeout(tutoEvento.t); tutoEvento.t = setTimeout(tutoPintar, ev === 'combate' ? 1700 : ev === 'fin-combate' ? 900 : 250); $('tuto').hidden = true; return; }
      if (k > tuto.k && !TUTO_PASOS[k].oculto && TUTO_PASOS[k].espera) break;
    }
  }
  function tutoFin(saltado) {
    tuto.activo = false;
    const c = $('tuto'); if (c) c.hidden = true;
    if (saltado) toast('Tutorial cerrado. La partida sigue: ¡a por su líder!');
  }

  // ------------------------------------------------------------------ arranque
  aplicarTema(); refrescarInicio(); mostrar('inicio');
  // ------------------------------------------------------------------ atajos de teclado
  const visible = (el) => el && !el.hidden && el.offsetParent !== null;
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) { if (e.key === 'Escape') t.blur(); return; }
    const dlg = !$('dialogo').hidden, cb = !$('combate').hidden, pase = !$('pase').hidden, mano = !$('mano').hidden;
    const k = e.key;
    if (k === 'Escape') {
      if (dlg) { $('dialogo').hidden = true; return; }
      if (!$('reglas').hidden || !$('ajustes').hidden) { cerrarPaginas(); return; }
      if (mano) { $('mano').hidden = true; cerrarDock(); return; }
      if (DOCK.abierta && !cb && !dlg) { cerrarDock(); return; }
      if (!cb && !sesion && game && sel !== null && !$('partida').hidden) { sel = null; modo = null; cerrarPetalos(); renderPartida(); }
      return;
    }
    if (k === ' ' || k === 'Enter') {
      if (t && t.tagName === 'BUTTON' && k === 'Enter') return; // el botón con foco ya responde
      const b = pase ? $('pa-ok') : dlg ? $('dl-botones').querySelector('button.primario') || $('dl-botones').lastElementChild
        : cb ? ($('cb-saltar') || $('cb-seguir')) : null;
      if (visible(b)) { e.preventDefault(); b.click(); }
      return;
    }
    if (k === '1' || k === '2' || k === '3' || k === '4') {
      const n = +k - 1;
      const raiz = dlg ? $('dl-cuerpo') : cb ? $('combate') : null; if (!raiz) return;
      const zonas = raiz.querySelectorAll('.zona-mov');
      const ops = dlg ? [] : raiz.querySelectorAll('#cb-pregunta [data-op]');
      const b = zonas.length ? zonas[n] : ops[n];
      if (b) { e.preventDefault(); b.click(); }
      return;
    }
    if ((k === 'm' || k === 'M') && game && !cb && !dlg && !pase && !$('partida').hidden) { if (mano) $('mano').hidden = true; else $('p-mano').click(); }
    // accesibilidad (25-dic): jugar con el teclado. N elige tu pieza siguiente y abre sus destinos (Tab para recorrerlos, Intro para mover)
    const enTablero = game && !cb && !dlg && !pase && !mano && !$('partida').hidden && !CO.activo;
    if ((k === 'n' || k === 'N') && enTablero && nueva() && !turnoAjeno()) {
      const mias = game.alivePieces(game.cur).filter((p) => puedeArrastrar(p.id)).sort((a, b) => a.num - b.num);
      if (!mias.length) return;
      e.preventDefault();
      const i = mias.findIndex((p) => p.id === sel), q = mias[((i < 0 ? (e.shiftKey ? 0 : -1) : i) + (e.shiftKey ? -1 : 1) + mias.length) % mias.length];
      clickTablero(null, q.id);
      if (sel === q.id) { abrirPetalos(q.id); const b = $('petalos').querySelector('button'); if (b) b.focus(); }
      anunciar('Pieza ' + q.num + ': ' + D.BYID[q.card].name + '. ' + ($('petalos').querySelectorAll('button').length || 0) + ' destinos.');
      return;
    }
    if ((k === 'z' || k === 'Z') && enTablero && visible($('p-deshacer'))) { e.preventDefault(); $('p-deshacer').click(); return; }
    if ((k === 't' || k === 'T') && enTablero && visible($('p-terminar'))) { e.preventDefault(); $('p-terminar').click(); return; }
  
});
  // ------------------------------------------------------------------ sonido: ajustes y botón de silencio
  (function controlesSonido() {
    const C = SND.conf, bm = $('a-musica'), be = $('a-efectos'), bs = $('b-sonido');
    if (!bm || !bs) return;
    const ICO = { on: '\ue001', off: '\ue002' };
    const pintar = () => { bm.value = Math.round(C.musica * 100); be.value = Math.round(C.efectos * 100); bs.innerHTML = C.mudo ? ICO.off : ICO.on; bs.title = C.mudo ? 'Activar el sonido (S)' : 'Silenciar (S)'; bs.setAttribute('aria-label', bs.title); };
    bm.oninput = () => { SND.ajustar({ musica: bm.value / 100, mudo: false }); pintar(); };
    be.oninput = () => { SND.ajustar({ efectos: be.value / 100, mudo: false }); pintar(); };
    be.onchange = () => snd('golpe', { dano: 40 });
    bs.onclick = () => { SND.ajustar({ mudo: !C.mudo }); pintar(); };
    document.addEventListener('keydown', (e) => { if ((e.key === 's' || e.key === 'S') && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.ctrlKey && !e.metaKey) bs.click(); });
    document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b !== bs && !b.closest('.zona-mov')) snd('clic'); }, true);
    pintar();
  })();
  (function modo() {
    const raiz = document.documentElement, b = $('b-modo'), c = $('a-modo');
    const SOL = '\ue003';
    const LUNA = '\ue004';
    function pinta() {
      const m = raiz.dataset.modo;
      if (b) { b.innerHTML = m === 'claro' ? LUNA : SOL; b.setAttribute('aria-label', m === 'claro' ? 'Pasar al modo oscuro' : 'Pasar al modo claro'); }
      if (c) c.querySelectorAll('[data-modo]').forEach((x) => x.classList.toggle('activo', x.dataset.modo === m));
    }
    function pon(m) { raiz.dataset.modo = m; try { localStorage.setItem('jdm-modo', m); } catch (e) {} pinta(); snd('clic'); }
    if (b) b.onclick = () => pon(raiz.dataset.modo === 'claro' ? 'oscuro' : 'claro');
    if (c) c.onclick = (e) => { const x = e.target.closest('[data-modo]'); if (x) pon(x.dataset.modo); };
    pinta();
  })();
  (function idioma() {
    const c = $('a-idioma'); if (!c || !window.I18N) return;
    c.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('activo', b.dataset.lang === window.I18N.lang));
    c.onclick = (e) => { const b = e.target.closest('[data-lang]'); if (b && b.dataset.lang !== window.I18N.lang) window.I18N.cambiar(b.dataset.lang); };
  })();
}
