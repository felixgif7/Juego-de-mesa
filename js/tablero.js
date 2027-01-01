// Geometría del tablero: 6 anillos (1, 4, 8, 16, 32, 64 casillas), conexiones como la torre y hueco en los lados del anillo exterior.
(function (G) {
  const N = [1, 4, 8, 16, 32, 64];
  const R = [0, 8.5, 27, 45, 63, 81, 100]; // radios de los bordes de cada anillo (sobre 100)
  const cells = [];
  const index = {};
  N.forEach((n, r) => {
    for (let k = 0; k < n; k++) {
      const c = { idx: cells.length, r: r, k: k, n: n };
      // ángulos en grados, sentido horario desde las 12
      c.a0 = (k * 360) / n; c.a1 = ((k + 1) * 360) / n; c.am = (c.a0 + c.a1) / 2;
      c.spawn = null; c.lateral = false; c.wall = false;
      if (r === 5) {
        if (k >= 24 && k <= 39) c.spawn = 0;            // abajo: jugador 1
        else if (k >= 56 || k <= 7) c.spawn = 1;        // arriba: jugador 2
        else {
          c.lateral = true;
          // muro entre el quinto y el sexto anillo, con hueco a la altura de las 3 (k 15-16) y de las 9 (k 47-48)
          c.wall = !(k === 15 || k === 16 || k === 47 || k === 48);
        }
      }
      index[r + ':' + k] = c.idx;
      cells.push(c);
    }
  });
  const at = (r, k) => index[r + ':' + (((k % N[r]) + N[r]) % N[r])];

  function neighbors(idx) {
    const c = cells[idx]; const out = [];
    if (c.r === 0) { for (let k = 0; k < 4; k++) out.push(at(1, k)); return out; }
    out.push(at(c.r, c.k - 1)); out.push(at(c.r, c.k + 1));
    // hacia dentro
    if (c.r === 1) out.push(0);
    else if (!(c.r === 5 && c.wall)) out.push(at(c.r - 1, Math.floor(c.k / 2)));
    // hacia fuera
    if (c.r < 5) {
      for (const kk of [2 * c.k, 2 * c.k + 1]) {
        const o = cells[at(c.r + 1, kk)];
        if (!(o.r === 5 && o.wall)) out.push(o.idx);
      }
    }
    return out;
  }
  const ADJ = cells.map((c) => neighbors(c.idx));

  // Felix (23-dic): por los pasillos (casillas del anillo exterior con barrera al lado) una pieza avanza de golpe
  // todas las casillas con barrera hasta la primera desde la que ya se puede entrar al medio (incluida).
  // Devuelve, para una casilla y un sentido (+1 / -1), la lista de casillas del recorrido en orden.
  function carril(idx, d) {
    const c = cells[idx]; const out = [];
    if (c.r !== 5) return out;
    for (let j = 1; j < 64; j++) {
      const o = cells[at(5, c.k + d * j)];
      out.push(o.idx);
      if (!o.wall) break;
    }
    return out.length > 1 ? out : []; // un solo paso ya es un movimiento normal
  }
  const CARRIL = cells.map((c) => [carril(c.idx, 1), carril(c.idx, -1)].filter((l) => l.length));
  // todas las casillas a las que se puede llegar en un movimiento si no hubiera piezas en medio (para calcular distancias)
  // Felix (24-dic): portales en el anillo 5 que unen las 2 con las 8 y las 4 con las 10; las dos casillas de cada pareja cuentan como contiguas
  const PORTALES = [[at(4, 5), at(4, 21)], [at(4, 10), at(4, 26)]];
  // Felix (24-dic): balizas en el anillo 4, a las 2, las 4, las 8 y las 10 (junto a los portales); gana quien empiece su turno con las 4
  const BALIZAS = [at(3, 2), at(3, 5), at(3, 10), at(3, 13)];
  const portalDe = (idx) => { for (const [a, b] of PORTALES) { if (a === idx) return b; if (b === idx) return a; } return null; };
  const MOVES = cells.map((c) => { const s = new Set(ADJ[c.idx]); CARRIL[c.idx].forEach((l) => l.forEach((x) => s.add(x))); const q = portalDe(c.idx); if (q !== null) s.add(q); return Array.from(s); });

  // casilla de aparición de la pieza número n (1-16) de cada jugador, de izquierda a derecha según su punto de vista
  function spawnCell(player, n) {
    if (player === 0) return at(5, 40 - n);
    return at(5, 8 - n);
  }
  const SPAWNS = [[], []];
  for (let n = 1; n <= 16; n++) { SPAWNS[0].push(spawnCell(0, n)); SPAWNS[1].push(spawnCell(1, n)); }

  // dibujo
  function polar(rad, deg) { const a = ((deg - 90) * Math.PI) / 180; return [rad * Math.cos(a), rad * Math.sin(a)]; }
  // Felix (26-dic): como en el tablero físico, en los lados la mitad interior del anillo exterior es un hueco;
  // las casillas con hueco ocupan solo la mitad exterior
  const R_HUECO = (R[5] + R[6]) / 2;
  const rIn = (c) => (c.r === 5 && c.wall ? R_HUECO : R[c.r]);
  // tramos del hueco, en casillas del anillo exterior [k0, k1)
  const HUECOS = [[8, 15], [17, 24], [40, 47], [49, 56]];
  function sectorPath(c) {
    if (c.r === 0) return null;
    return anilloPath(rIn(c), R[c.r + 1], c.a0, c.a1);
  }
  function anilloPath(r0, r1, a0, a1) {
    const c = { a0, a1 };
    const [x0, y0] = polar(r1, c.a0), [x1, y1] = polar(r1, c.a1), [x2, y2] = polar(r0, c.a1), [x3, y3] = polar(r0, c.a0);
    const f = (v) => v.toFixed(3);
    return 'M' + f(x0) + ' ' + f(y0) + 'A' + r1 + ' ' + r1 + ' 0 0 1 ' + f(x1) + ' ' + f(y1) + 'L' + f(x2) + ' ' + f(y2) + 'A' + r0 + ' ' + r0 + ' 0 0 0 ' + f(x3) + ' ' + f(y3) + 'Z';
  }
  function center(c) {
    if (c.r === 0) return [0, 0];
    return polar((rIn(c) + R[c.r + 1]) / 2, c.am);
  }

  // Modo rápido (Felix, 1-ene-2027): el mismo tablero sin el anillo exterior. Cada jugador sale de 8 casillas del quinto
  // anillo (las marcadas en la corona del tablero físico). Solo hay una partida de tablero a la vez: la partida elige
  // su tablero al crearse o cargarse, con usar(true) o usar(false).
  const SIN_EXT = ADJ.map((l, i) => (cells[i].r === 5 ? [] : l.filter((x) => cells[x].r < 5)));
  const SPAWNS_R = [[], []];
  for (let n = 0; n < 8; n++) { SPAWNS_R[0].push(at(4, 19 - n)); SPAWNS_R[1].push(at(4, 3 - n)); }
  const SPAWN_DE = [cells.map((c) => c.spawn), cells.map((c) => (SPAWNS_R[0].includes(c.idx) ? 0 : SPAWNS_R[1].includes(c.idx) ? 1 : null))];
  function usar(mini) {
    mini = !!mini; if (API.mini === mini) return;
    API.mini = mini; API.ADJ = mini ? SIN_EXT : ADJ; API.MOVES = mini ? SIN_EXT : MOVES; API.CARRIL = mini ? cells.map(() => []) : CARRIL; API.SPAWNS = mini ? SPAWNS_R : SPAWNS;
    cells.forEach((c, i) => { c.spawn = SPAWN_DE[mini ? 1 : 0][i]; });
  }

  const API = { mini: false, usar, N, R, cells, ADJ, CARRIL, MOVES, PORTALES, portalDe, BALIZAS, at, SPAWNS, spawnCell, sectorPath, anilloPath, center, polar, rIn, R_HUECO, HUECOS, CENTER: 0 };
  G.TABLERO = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
