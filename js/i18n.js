// Idiomas de SUBVEX. El juego se escribe en español; en inglés se traduce lo que aparece en pantalla
// (textos y atributos title/aria-label/alt/placeholder) con frases exactas y patrones.
// Así la lógica, los registros y las partidas online no cambian con el idioma.
(function (G) {
  'use strict';
  const KEY = 'jdm-idioma';
  let lang = null;
  try { lang = new URLSearchParams(location.search).get('lang') || localStorage.getItem(KEY); } catch (e) { /* nada */ }
  const F = G.__I18N_FORZAR || null; if (F && F.lang) lang = F.lang;
  if (lang !== 'es' && lang !== 'en') lang = /^es\b/i.test(navigator.language || 'es') || /^(ca|gl|eu)\b/i.test(navigator.language || '') ? 'es' : 'en';
  const debug = (F && F.debug) || /[?&]recoger=1/.test(location.search) || (() => { try { return localStorage.getItem('jdm-i18n-debug') === '1'; } catch (e) { return false; } })();
  document.documentElement.lang = lang;

  let NOM = null, RN = null; // nombres propios que se cambian dentro de cualquier frase ya traducida
  const nom = (s) => RN ? s.replace(RN, (m) => NOM[m]) : s;
  const I = G.I18N = {
    lang: lang,
    exact: {}, // 'texto exacto' -> 'text'
    patrones: [], // [RegExp, reemplazo (string con $1 o función)]
    cambiar(l) { try { localStorage.setItem(KEY, l); } catch (e) { /* nada */ } location.reload(); },
    t: (s) => traducir(s),
    nombres(o) { NOM = o; RN = new RegExp('(?<![\\p{L}])(' + Object.keys(o).sort((a, b) => b.length - a.length).join('|') + ')(?![\\p{L}])', 'gu'); },
  };
  if (lang === 'es') return;

  const vistos = new Set();
  function traducir(s) {
    if (s == null) return s;
    const str = String(s);
    const m = str.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const core = m[2];
    if (!core || !/[A-Za-zÁÉÍÓÚáéíóúÑñ¿¡]/.test(core)) return str;
    let r = I.exact[core];
    if (r == null) {
      for (const [re, rep] of I.patrones) {
        re.lastIndex = 0;
        if (re.test(core)) { re.lastIndex = 0; r = core.replace(re, typeof rep === 'function' ? (...a) => rep(...a) : rep); break; }
      }
    }
    if (r == null) {
      if (debug && !/^(HP|SPD|\d)/.test(core) && !vistos.has(core)) { vistos.add(core); console.log('FALTA:' + core); }
      return nom(str);
    }
    return m[1] + nom(String(r)) + m[3];
  }
  // dentro de un patrón: traduce también un trozo capturado (nombres de ataques, elementos…)
  I.sub = (s) => { const r = traducir(s); return r; };

  const ATR = ['title', 'aria-label', 'alt', 'placeholder'];
  const hecho = new WeakMap(); // nodo de texto -> último texto que pusimos
  function nodoTexto(n) {
    const v = n.nodeValue;
    if (hecho.get(n) === v) return;
    const p = n.parentNode; if (p && (p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE')) return;
    const t = traducir(v);
    hecho.set(n, t);
    if (t !== v) n.nodeValue = t;
  }
  function elemento(el) {
    for (const a of ATR) {
      if (!el.hasAttribute(a)) continue;
      const v = el.getAttribute(a), k = '__tr_' + a;
      if (el[k] === v) continue;
      const t = traducir(v); el[k] = t; if (t !== v) el.setAttribute(a, t);
    }
  }
  function recorrer(raiz) {
    if (raiz.nodeType === 3) { nodoTexto(raiz); return; }
    if (raiz.nodeType !== 1 && raiz.nodeType !== 11) return;
    if (raiz.nodeType === 1) elemento(raiz);
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) nodoTexto(n); else elemento(n); }
  }
  const obs = new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'characterData') nodoTexto(m.target);
      else if (m.type === 'attributes') elemento(m.target);
      else m.addedNodes.forEach(recorrer);
    }
  });
  function arrancar() {
    document.title = traducir(document.title);
    recorrer(document.body);
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATR });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
})(window);
