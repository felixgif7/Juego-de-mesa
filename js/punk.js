// Títulos con letras recortadas, como los nombres de las cartas (Felix, 1-ene-2027).
// El texto de verdad sigue en la página (lectores de pantalla, traducción); los recortes se dibujan con CSS (data-c).
(function () {
  'use strict';
  const IDS = ['cr-titulo', 'ej-titulo', 'so-titulo', 'aj-tit', 'rg-tit', 'mano-tit', 'pa-titulo'];
  const MAX = 20; // más largo no se recorta: se lee mejor seguido
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  function recortes(t) {
    let h = 7; const azar = (n) => { h = (h * 1103515245 + 12345) >>> 0; return (h >>> 8) % n; };
    for (const c of t) h = (h * 31 + c.codePointAt(0)) >>> 0;
    return t.toUpperCase().split(/\s+/).map((p) => '<span class="rec-p">' + [...p].map((c) => '<i class="l f' + azar(3) + ' c' + azar(4) + (azar(10) < 3 ? ' neg' : '') + '" data-c="' + esc(c) + '"></i>').join('') + '</span>').join('');
  }
  function texto(el) {
    if (el.classList.contains('con-corto') && el.dataset.corto) return el.dataset.corto;
    const v = el.querySelector(':scope > .rec-t'); return (v || el).textContent.trim();
  }
  function pinta(el) {
    const t = texto(el), r = el.querySelector(':scope > .rec');
    if (r && r.dataset.t === t) return;
    if (!t || t.length > MAX) { if (r) { const v = el.querySelector(':scope > .rec-t'); el.textContent = v ? v.textContent : t; } if (el.classList.contains('recortado')) el.classList.remove('recortado'); return; } // sin la comprobación, quitar la clase vuelve a avisar al observador y no acaba nunca
    const v = el.querySelector(':scope > .rec-t'), real = v ? v.textContent : el.textContent;
    el.textContent = '';
    const s = document.createElement('span'); s.className = 'rec-t solo-lector'; s.textContent = real;
    const d = document.createElement('span'); d.className = 'rec'; d.setAttribute('aria-hidden', 'true'); d.dataset.t = t; d.innerHTML = recortes(t);
    el.append(s, d); el.classList.add('recortado');
  }
  function vigila(el) { if (!el) return; pinta(el); new MutationObserver(() => pinta(el)).observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class', 'data-corto'] }); }
  IDS.forEach((id) => vigila(document.getElementById(id)));
  vigila(document.querySelector('.du-cab h2'));
  const turno = document.getElementById('p-turno');
  if (turno) new MutationObserver(() => { const q = turno.querySelector('.quien-turno'); if (q) pinta(q); }).observe(turno, { childList: true, subtree: true, characterData: true });
})();
