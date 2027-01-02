// El ambiente de cada pantalla: los colores de un elemento de las cartas, los trazos y rayos del fondo y el personaje de la portada.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), D = window.DATOS || window.D || null;
  const fondo = document.createElement('div'); fondo.id = 'fondo'; fondo.setAttribute('aria-hidden', 'true'); fondo.innerHTML = '<i class="ft"></i><i class="fl"></i>';
  document.body.prepend(fondo);
  const PANT = { inicio: 1, crear: 1, ejercito: 1, sorteo: 1, partida: 1, duelo: 1, campana: 1 };
  // cada modo de juego tiene su color y lo mantiene en todas sus pantallas; en la partida manda el elemento de la pieza elegida
  const MODO = { 'm-balizas': 'acuatico', 'm-clasico': 'astral', 'm-rapido': 'termico', 'm-duelo': 'naturaleza' };
  let modo = 'acuatico';
  const delModo = () => { const g = window.__jdm && __jdm.game, s = g && g.s; if (s && (abierto('partida') || abierto('duelo'))) return s.duelo ? 'naturaleza' : s.rapido || (g.cfg && g.cfg.rapido) ? 'termico' : modo; return modo; };
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && MODO[b.id]) { modo = MODO[b.id]; pinta(); } }, true);
  let filtro = null, pieza = null;
  const abierto = (id) => { const e = $(id); return e && !e.hidden; };
  function toca() {
    if (abierto('combate')) return null; // cada lado lleva el color de su carta
    if (abierto('reglas') || abierto('ajustes') || abierto('inicio') || abierto('crear') || abierto('campana')) return 'marca';
    if (abierto('ejercito')) return filtro || delModo();
    if (abierto('partida')) return pieza || delModo();
    return delModo();
  }
  function pinta() {
    const p = toca(), b = document.body, s = Object.keys(PANT).find(abierto) || '';
    if (p && b.dataset.pal !== p) { b.dataset.pal = p; if (window.BOC) BOC.todo(); }
    if (b.dataset.pant !== s) b.dataset.pant = s;
  }
  const obs = new MutationObserver(pinta);
  Object.keys(PANT).concat(['reglas', 'ajustes', 'combate', 'pase', 'dialogo']).forEach((id) => { if ($(id)) obs.observe($(id), { attributes: true, attributeFilter: ['hidden'] }); });
  new MutationObserver(() => { if (window.BOC) BOC.todo(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-modo'] });
  window.PUNK = {
    filtro(el) { filtro = el && window.ARTE ? ARTE.PAL[el] || null : null; pinta(); },
    pieza(el) { const v = el && window.ARTE ? ARTE.PAL[el] || null : null; if (v !== pieza) { pieza = v; pinta(); } },
  };
  // los números de las piezas se dibujan en un lienzo: su letra tiene que estar cargada antes
  if (document.fonts && document.fonts.load) { document.fonts.load('78px Rol'); document.fonts.load('40px Graf'); }
  pinta();
})();
