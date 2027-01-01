// El ambiente de cada pantalla: los colores de un elemento de las cartas, los trazos y rayos del fondo y el personaje de la portada.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), D = window.DATOS || window.D || null;
  const fondo = document.createElement('div'); fondo.id = 'fondo'; fondo.setAttribute('aria-hidden', 'true'); fondo.innerHTML = '<i class="ft"></i><i class="fl"></i>';
  document.body.prepend(fondo);
  const PANT = { inicio: 'oscuro', crear: 'termico', ejercito: 'oscuro', sorteo: 'acuatico', partida: 'oscuro', duelo: 'termico' };
  let heroe = 'oscuro', filtro = null, pieza = null;
  const abierto = (id) => { const e = $(id); return e && !e.hidden; };
  function toca() {
    if (abierto('reglas')) return 'acuatico';
    if (abierto('ajustes')) return 'astral';
    if (abierto('combate')) return null; // cada lado lleva el color de su carta
    if (abierto('inicio')) return heroe;
    if (abierto('ejercito')) return filtro || PANT.ejercito;
    if (abierto('partida')) return pieza || PANT.partida;
    for (const k in PANT) if (abierto(k)) return PANT[k];
    return 'oscuro';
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
    heroe(pal) { heroe = pal; pinta(); },
    filtro(el) { filtro = el && window.ARTE ? ARTE.PAL[el] || null : null; pinta(); },
    pieza(el) { const v = el && window.ARTE ? ARTE.PAL[el] || null : null; if (v !== pieza) { pieza = v; pinta(); } },
  };
  // los números de las piezas se dibujan en un lienzo: su letra tiene que estar cargada antes
  if (document.fonts && document.fonts.load) { document.fonts.load('78px Rol'); document.fonts.load('40px Graf'); }
  pinta();
})();
