// Tablero en 3D con Three.js (r128): casillas en relieve, muros, piezas torneadas y cámara detrás del jugador que mueve.
// Coordenadas: las del tablero 2D (x a la derecha, y hacia abajo, radio 100) pasan a (x, altura, z=y).
(function (G) {
  const T = G.TABLERO;
  const ALTO = 1.6, BISEL = 0.06, HUECO = 0.75; // relieve de las casillas
  const SUP = ALTO + BISEL; // altura de la cara superior

  function disponible() {
    try { const c = document.createElement('canvas'); return !!(G.THREE && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch (e) { return false; }
  }

  function crear(host, opts) {
    const THREE = G.THREE;
    const col = (hex) => new THREE.Color(hex).convertSRGBToLinear();
    let PAL = opts.colores; // { cuerpo: [..], tinta: [..], metal }
    let COLORES = PAL.cuerpo;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(G.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const lienzo = renderer.domElement;
    lienzo.className = 'lienzo3d';
    host.appendChild(lienzo);
    // en Android el navegador puede quitar el contexto WebGL (app en segundo plano, poca memoria): se avisa para rehacer el tablero
    let perdido = false;
    lienzo.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdido = true; if (opts.onPerdido) opts.onPerdido(); });
    lienzo.addEventListener('webglcontextrestored', () => { perdido = false; if (temaActual) construirTablero(temaActual); pedir(); });

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, 1, 5, 1200);
    // entorno sencillo (estudio con paneles de luz) para que el metal tenga reflejos
    {
      const env = new THREE.Scene();
      const caja = new THREE.Mesh(new THREE.BoxGeometry(100, 100, 100), new THREE.MeshBasicMaterial({ color: 0x2b2c30, side: THREE.BackSide }));
      env.add(caja);
      [[0, 49, 0, 60, 60, 2.2], [-49, 18, 0, 30, 40, 1.2], [49, 22, 10, 26, 34, 1.0], [0, 20, -49, 50, 20, 0.8], [0, 10, 49, 50, 14, 0.6]].forEach(([x, y, z, w, h, k]) => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
        p.position.set(x, y, z); p.lookAt(0, 0, 0); env.add(p);
      });
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(env, 0.04).texture;
    }
    scene.add(new THREE.HemisphereLight(0xffffff, 0x2a2a30, 0.35));
    const sol = new THREE.DirectionalLight(0xffffff, 0.8);
    sol.position.set(70, 170, 90);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -125, right: 125, top: 125, bottom: -125, near: 20, far: 450 });
    sol.shadow.bias = -0.0006;
    scene.add(sol);
    const relleno = new THREE.DirectionalLight(0xbfd4ff, 0.25);
    relleno.position.set(-90, 60, -120);
    scene.add(relleno);

    // ------------------------------------------------------------ tablero
    let grupoTablero = null; const mallaCasilla = [];
    const rad = (deg) => ((deg - 90) * Math.PI) / 180;
    // punto (radio, grados) en coordenadas de forma: (x, -y) para que al girar quede z = y
    const pf = (r, deg) => new THREE.Vector2(r * Math.cos(rad(deg)), -r * Math.sin(rad(deg)));

    // casilla con los lados radiales paralelos a la línea, a distancia h: así todas las líneas tienen el mismo grosor
    function formaCasilla(r0, r1, a0, a1, h) {
      const off = (r) => (Math.asin(Math.min(1, h / r)) * 180) / Math.PI;
      const s = new THREE.Shape();
      const arco = (r, de, a, primero) => {
        const pasos = Math.max(2, Math.ceil(Math.abs(a - de) / 3));
        for (let i = 0; i <= pasos; i++) { const p = pf(r, de + ((a - de) * i) / pasos); (primero && i === 0) ? s.moveTo(p.x, p.y) : s.lineTo(p.x, p.y); }
      };
      arco(r1, a0 + off(r1), a1 - off(r1), true);
      arco(r0, a1 - off(r0), a0 + off(r0), false);
      return s;
    }
    function formaSector(r0, r1, a0, a1) {
      const s = new THREE.Shape();
      const pasos = Math.max(2, Math.ceil((a1 - a0) / 3));
      for (let i = 0; i <= pasos; i++) { const p = pf(r1, a0 + ((a1 - a0) * i) / pasos); i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y); }
      for (let i = pasos; i >= 0; i--) { const p = pf(r0, a0 + ((a1 - a0) * i) / pasos); s.lineTo(p.x, p.y); }
      return s;
    }
    function extruir(forma, prof, bisel) {
      const g = new THREE.ExtrudeGeometry(forma, { depth: prof, bevelEnabled: !!bisel, bevelThickness: bisel || 0, bevelSize: bisel || 0, bevelSegments: 2, curveSegments: 24 });
      g.rotateX(-Math.PI / 2);
      return g;
    }

    const radioExt = () => (T.mini ? T.R[5] : 100);
    function construirTablero(tema) {
      if (grupoTablero) { scene.remove(grupoTablero); grupoTablero.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
      mallaCasilla.length = 0;
      const mini = !!T.mini, RE = radioExt(); // modo rápido: sin anillo exterior
      const g = new THREE.Group();
      const mat = (hex, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: col(hex), roughness: 0.62, metalness: 0.05, envMapIntensity: 0.35 }, extra || {}));
      // base y canto
      // (Felix, 26-dic): el hueco de los lados atraviesa el tablero y deja ver el fondo de la pantalla
      const formaHueco = ([k0, k1]) => formaCasilla(T.R[5] + HUECO / 2, T.R_HUECO - HUECO / 2, k0 * 5.625, k1 * 5.625, HUECO / 2);
      const circulo = (r) => { const sh = new THREE.Shape(); for (let i = 0; i <= 192; i++) { const p = pf(r, (360 * i) / 192); i ? sh.lineTo(p.x, p.y) : sh.moveTo(p.x, p.y); } return sh; };
      const conHuecos = (sh) => { if (!mini) T.HUECOS.forEach((h) => sh.holes.push(new THREE.Path(formaHueco(h).getPoints()))); return sh; };
      const base = new THREE.Mesh(extruir(conHuecos(circulo(RE + 6)), 7, 0), mat(tema.borde, { roughness: 0.45, metalness: 0.25 }));
      base.position.y = -7; base.receiveShadow = true; base.castShadow = true; g.add(base);
      // relleno blanco entre casillas: las líneas de separación quedan macizas, casi a ras
      const fondo = new THREE.Mesh(extruir(conHuecos(circulo(RE + HUECO / 2)), SUP - 0.08, 0), mat('#f7f6f2', { roughness: 0.7 }));
      fondo.receiveShadow = true; g.add(fondo);
      const mats = {};
      T.cells.forEach((c) => {
        if (mini && c.r === 5) return;
        const hex = c.spawn !== null ? tema.spawn : c.r < 5 ? tema.anillos[c.r] : tema.lateral;
        mats[hex] = mats[hex] || mat(hex);
        let forma;
        if (c.r === 0) { forma = new THREE.Shape(); forma.absarc(0, 0, T.R[1] - HUECO / 2, 0, Math.PI * 2, false); }
        else {
          const r0 = T.rIn(c) + HUECO / 2, r1 = T.R[c.r + 1] - HUECO / 2;
          forma = formaCasilla(r0, r1, c.a0, c.a1, HUECO / 2);
        }
        const m = new THREE.Mesh(extruir(forma, ALTO, BISEL), mats[hex]);
        m.position.y = BISEL; m.receiveShadow = true; m.castShadow = false;
        m.userData.cell = c.idx;
        g.add(m); mallaCasilla[c.idx] = m;
      });
      // portales (Felix, 24-dic): anillo luminoso en el borde de las dos casillas de cada pareja
      grupoPortales = new THREE.Group();
      ['#2fb8c9', '#a76ee0'].forEach((hex, i) => {
        const mp = new THREE.MeshStandardMaterial({ color: col(hex), emissive: col(hex), emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.2, transparent: true, opacity: 0.9 });
        T.PORTALES[i].forEach((cell) => {
          const c = T.cells[cell], r0 = T.R[c.r] + HUECO / 2 + 0.5, r1 = T.R[c.r + 1] - HUECO / 2 - 0.5;
          const marco = new THREE.Shape(); const sh = formaCasilla(r0, r1, c.a0 + 0.6, c.a1 - 0.6, 0.3);
          const hueco = formaCasilla(r0 + 1.1, r1 - 1.1, c.a0 + 2.2, c.a1 - 2.2, 0.3);
          sh.holes.push(new THREE.Path(hueco.getPoints()));
          const m = new THREE.Mesh(extruir(sh, 0.35, 0.08), mp); m.position.y = BISEL + ALTO + 0.02; grupoPortales.add(m);
          const esp = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.32, 8, 32), mp); esp.rotation.x = Math.PI / 2;
          const [x, y] = T.center(c); esp.position.set(x, SUP + 0.2, y); grupoPortales.add(esp);
        });
      });
      grupoPortales.visible = !!datos.portales; g.add(grupoPortales);
      // balizas (Felix, 24-dic): marco dorado y una estrella sobre la casilla
      grupoBalizas = new THREE.Group();
      const mb = new THREE.MeshStandardMaterial({ color: col('#e8b730'), emissive: col('#a87a10'), emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.6 });
      const est = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 1.0 : 2.3; const x = q * Math.cos(a), y = q * Math.sin(a); i ? est.lineTo(x, y) : est.moveTo(x, y); } est.closePath();
      T.BALIZAS.forEach((cell) => {
        const c = T.cells[cell], r0 = T.R[c.r] + HUECO / 2 + 0.5, r1 = T.R[c.r + 1] - HUECO / 2 - 0.5;
        const sh = formaCasilla(r0, r1, c.a0 + 0.4, c.a1 - 0.4, 0.3);
        sh.holes.push(new THREE.Path(formaCasilla(r0 + 1.1, r1 - 1.1, c.a0 + 1.6, c.a1 - 1.6, 0.3).getPoints()));
        const m = new THREE.Mesh(extruir(sh, 0.35, 0.08), mb.clone()); m.userData.marco = true; m.position.y = BISEL + ALTO + 0.02; m.userData.cell = cell; grupoBalizas.add(m);
        const e = new THREE.Mesh(extruir(est, 0.3, 0.05), mb); const [x, y] = T.center(c); e.position.set(x, SUP + 0.05, y); grupoBalizas.add(e);
      });
      grupoBalizas.visible = !!(datos.balizas && datos.balizas.length); g.add(grupoBalizas);
      // franja de color de cada zona de aparición en el canto
      [[0, 135, 225], [1, 315, 405]].forEach(([p, a0, a1]) => {
        const m = new THREE.Mesh(extruir(formaSector(RE + 2.2, RE + 4.6, a0 + 0.5, a1 - 0.5), 0.6, 0.2), mat(COLORES[p], { roughness: 0.3, metalness: PAL.metal, envMapIntensity: 1 }));
        m.position.y = 0.2; g.add(m);
      });
      scene.add(g); grupoTablero = g;
      pedir();
    }

    // ------------------------------------------------------------ piezas
    // perfil torneado: base ancha, cuello, collarín y cabeza plana donde va el número
    const PERFIL = [[0, 0], [3.7, 0], [3.85, 0.35], [3.75, 1.0], [3.25, 1.35], [2.35, 2.0], [2.0, 3.1], [2.15, 4.1], [2.95, 4.85], [3.2, 5.35], [3.15, 5.85], [2.9, 6.15], [0, 6.15]]
      .map(([r, y]) => new THREE.Vector2(r, y));
    const geoCuerpo = new THREE.LatheGeometry(PERFIL, 40);
    geoCuerpo.computeVertexNormals();
    const geoCara = new THREE.CircleGeometry(2.6, 40); geoCara.rotateX(-Math.PI / 2);
    const geoBanda = new THREE.TorusGeometry(3.02, 0.36, 10, 40); geoBanda.rotateX(Math.PI / 2);
    const geoAro = new THREE.TorusGeometry(2.98, 0.34, 8, 40); geoAro.rotateX(Math.PI / 2);
    const geoPunta = new THREE.ConeGeometry(0.55, 2.1, 10);
    const geoPerla = new THREE.SphereGeometry(0.38, 10, 8);
    const matOro = new THREE.MeshStandardMaterial({ color: col('#f0b93a'), roughness: 0.25, metalness: 0.85, emissive: col('#5a3a00'), emissiveIntensity: 0.35 });
    const matCuerpo = [0, 1].map(() => new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1 }));
    function pintarMateriales() { matCuerpo.forEach((m, i) => { m.color.copy(col(COLORES[i])); m.metalness = PAL.metal; m.roughness = PAL.metal > 0.3 ? 0.28 : 0.38; m.envMapIntensity = PAL.metal > 0.3 ? 1.1 : 0.6; m.needsUpdate = true; }); }
    pintarMateriales();
    const texNum = {};
    function texturaNumero(owner, num) {
      const k = owner + ':' + num + ':' + COLORES[owner]; if (texNum[k]) return texNum[k];
      const cv = document.createElement('canvas'); cv.width = cv.height = 128;
      const x = cv.getContext('2d');
      x.fillStyle = COLORES[owner]; x.beginPath(); x.arc(64, 64, 64, 0, Math.PI * 2); x.fill();
      const gr = x.createRadialGradient(52, 44, 8, 64, 64, 66); gr.addColorStop(0, 'rgba(255,255,255,.28)'); gr.addColorStop(1, 'rgba(0,0,0,.18)');
      x.fillStyle = gr; x.fill();
      const tinta = PAL.tinta[owner];
      x.strokeStyle = tinta; x.globalAlpha = 0.7; x.lineWidth = 4; x.beginPath(); x.arc(64, 64, 57, 0, Math.PI * 2); x.stroke(); x.globalAlpha = 1;
      x.font = '400 ' + (num > 9 ? 64 : 78) + 'px Rol, "Arial Black", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = tinta; x.fillText(String(num), 64, 68);
      const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
      texNum[k] = t; return t;
    }
    function crearPieza(d) {
      const g = new THREE.Group();
      const cuerpo = new THREE.Mesh(geoCuerpo, matCuerpo[d.owner]); cuerpo.castShadow = true; cuerpo.receiveShadow = true; g.add(cuerpo);
      const cara = new THREE.Mesh(geoCara, new THREE.MeshBasicMaterial({ map: texturaNumero(d.owner, d.num), toneMapped: false }));
      cara.position.y = 6.17; g.add(cara);
      const banda = new THREE.Mesh(geoBanda, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.3, emissiveIntensity: 0.45 }));
      banda.position.y = 4.95; banda.visible = false; g.add(banda);
      const corona = new THREE.Group();
      const aro = new THREE.Mesh(geoAro, matOro); aro.position.y = 6.2; corona.add(aro);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const p = new THREE.Mesh(geoPunta, matOro); p.position.set(Math.cos(a) * 2.95, 7.25, Math.sin(a) * 2.95); p.castShadow = true; corona.add(p);
        const q = new THREE.Mesh(geoPerla, matOro); q.position.set(Math.cos(a) * 2.95, 8.35, Math.sin(a) * 2.95); corona.add(q);
      }
      corona.visible = false; g.add(corona);
      g.traverse((o) => { o.userData.pid = d.id; });
      g.userData = { pid: d.id, cara, banda, corona, pos: null, anim: null, el: null };
      scene.add(g);
      return g;
    }

    function puntoCasilla(cell) {
      const [x, y] = T.center(T.cells[cell]);
      return new THREE.Vector3(x, SUP, y);
    }
    const escalaCasilla = (cell) => (T.cells[cell].r === 5 ? 0.98 : 1.1);
    // punto intermedio de un movimiento: por el mismo anillo sigue la curva (los avances largos por los pasillos)
    function puntoEntre(a, b, t, out) {
      const ra = Math.hypot(a.x, a.z), rb = Math.hypot(b.x, b.z);
      if (ra > 1 && Math.abs(ra - rb) < 0.5) {
        const fa = Math.atan2(a.z, a.x); let df = Math.atan2(b.z, b.x) - fa;
        if (df > Math.PI) df -= 2 * Math.PI; if (df < -Math.PI) df += 2 * Math.PI;
        const f = fa + df * t, r = ra + (rb - ra) * t;
        return out.set(r * Math.cos(f), a.y + (b.y - a.y) * t, r * Math.sin(f));
      }
      return out.lerpVectors(a, b, t);
    }

    // ------------------------------------------------------------ marcas
    const grupoMarcas = new THREE.Group(); scene.add(grupoMarcas);
    const geoDisco = new THREE.CylinderGeometry(3.0, 3.0, 0.5, 32);
    const geoAnillo = new THREE.TorusGeometry(4.9, 0.42, 8, 48); geoAnillo.rotateX(Math.PI / 2);
    const geoHalo = new THREE.TorusGeometry(4.6, 0.55, 8, 48); geoHalo.rotateX(Math.PI / 2);
    const geoPaso = new THREE.CylinderGeometry(0.75, 0.75, 0.25, 16);
    const matVerde = new THREE.MeshStandardMaterial({ color: col('#36c26b'), emissive: col('#1d8a45'), emissiveIntensity: 0.7, roughness: 0.4 });
    const matRojo = new THREE.MeshStandardMaterial({ color: col('#ff4a3d'), emissive: col('#b31a10'), emissiveIntensity: 0.8, roughness: 0.4 });
    const matOroMarca = new THREE.MeshStandardMaterial({ color: col('#f0b93a'), emissive: col('#a06a00'), emissiveIntensity: 0.8, roughness: 0.3 });
    const matPaso = COLORES.map((h) => new THREE.MeshBasicMaterial({ color: col(h), transparent: true, opacity: 0.8 }));
    let pulsantes = [];

    // ------------------------------------------------------------ estado
    const piezas = new Map();
    let datos = { pieces: [], dest: [], marks: [], last: null };
    let grupoPortales = null, grupoBalizas = null;

    function update(d) {
      datos = d;
      if (grupoPortales) grupoPortales.visible = !!d.portales;
      if (grupoBalizas) grupoBalizas.visible = !!(d.balizas && d.balizas.length);
      // un color, un significado: la baliza ocupada toma el color de su dueño
      if (grupoBalizas) grupoBalizas.children.forEach((m) => {
        if (!m.userData.marco) return;
        const o = d.balizasDe ? d.balizasDe[m.userData.cell] : null;
        m.material.color.copy(col(o == null ? '#e8b730' : COLORES[o])); m.material.emissive.copy(col(o == null ? '#a87a10' : '#000000'));
      });
      const vivas = new Set();
      d.pieces.forEach((p) => {
        vivas.add(p.id);
        let g = piezas.get(p.id);
        if (!g) { g = crearPieza(p); piezas.set(p.id, g); }
        const u = g.userData;
        const destino = puntoCasilla(p.cell);
        if (!u.pos) { g.position.copy(destino); u.pos = destino.clone(); }
        else if (u.pos.distanceTo(destino) > 0.01) { const portal = u.cell != null && T.portalDe(u.cell) === p.cell; u.anim = { de: g.position.clone(), a: destino.clone(), t0: performance.now(), dur: portal ? 900 : Math.min(1100, 520 + g.position.distanceTo(destino) * 12), portal: portal }; u.pos = destino.clone(); }
        u.cell = p.cell;
        // caída al empezar la partida (Felix, 24-dic): las piezas del rival bajan desde lo alto
        if (p.cae != null && d.caida && u.caida !== d.caida) { u.caida = d.caida; u.anim = { caida: true, t0: performance.now() + p.cae, dur: 700 }; g.visible = false; }
        const e = escalaCasilla(p.cell); g.scale.set(e, e, e);
        if (p.el) { u.banda.visible = true; u.banda.material.color.copy(col(p.el)); u.banda.material.emissive.copy(col(p.el)); } else u.banda.visible = false;
        u.corona.visible = !!p.leader;
        u.sel = !!p.sel;
      });
      for (const [id, g] of piezas) if (!vivas.has(id)) { scene.remove(g); piezas.delete(id); }
      // marcas
      while (grupoMarcas.children.length) grupoMarcas.remove(grupoMarcas.children[0]);
      pulsantes = [];
      (d.dest || []).forEach((m) => {
        const v = puntoCasilla(m.cell);
        const o = new THREE.Mesh(m.enemy ? geoAnillo : geoDisco, m.enemy ? matRojo : matVerde);
        o.position.copy(v); o.position.y += m.enemy ? 0.5 : 0.25;
        o.userData.cell = m.cell; if (m.enemy) o.scale.setScalar(escalaCasilla(m.cell));
        grupoMarcas.add(o); pulsantes.push(o);
      });
      (d.marks || []).forEach((cell) => {
        const o = new THREE.Mesh(geoDisco, matOroMarca); o.position.copy(puntoCasilla(cell)); o.position.y += 0.25; o.userData.cell = cell;
        grupoMarcas.add(o); pulsantes.push(o);
      });
      if (d.foco != null) { // casilla señalada desde el registro
        const o = new THREE.Mesh(geoAnillo, matOroMarca); o.position.copy(puntoCasilla(d.foco)); o.position.y += 0.6;
        o.scale.setScalar(escalaCasilla(d.foco) * 1.25); grupoMarcas.add(o); pulsantes.push(o);
      }
      d.pieces.forEach((p) => {
        if (!p.sel && !p.mark) return;
        const o = new THREE.Mesh(geoHalo, p.sel ? matOroMarca : matOroMarca); o.position.copy(puntoCasilla(p.cell)); o.position.y += 0.4;
        o.scale.setScalar(escalaCasilla(p.cell)); o.userData.pid = p.id; grupoMarcas.add(o); pulsantes.push(o);
      });
      if (d.last && d.last.from !== null && d.last.to !== null && d.last.from !== undefined && T.portalDe(d.last.from) !== d.last.to) {
        const a = puntoCasilla(d.last.from), b = puntoCasilla(d.last.to);
        const n = Math.max(3, Math.round(a.distanceTo(b) / 3.2 * (Math.abs(Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)) < 0.5 ? 1.15 : 1)));
        for (let i = 0; i <= n; i++) {
          if (i === n) continue;
          const o = new THREE.Mesh(geoPaso, matPaso[d.last.owner]); puntoEntre(a, b, i / n, o.position); o.position.y += 0.15;
          if (i === 0) o.scale.setScalar(1.8);
          grupoMarcas.add(o);
        }
      }
      pedir();
    }

    // ------------------------------------------------------------ cámara
    const cam = { yaw: 0, elev: 0.74, zoom: 1, objYaw: 0, anim: null };
    // Felix (26-dic): cámara más baja, con más perspectiva; ángulo a gusto (opts.elev) y cámara cercana a tu lado (opts.cerca)
    const PREF = { elev: opts.elev == null ? null : opts.elev, cerca: opts.cerca !== false };
    const ELEV_MIN = 0.34, ELEV_MAX = 1.35;
    const elevBase = () => (PREF.elev != null ? PREF.elev : camera.aspect < 0.7 ? 0.62 : 0.56);
    const zoomBase = () => (PREF.cerca ? (camera.aspect < 0.7 ? 0.8 : 0.86) : 1);
    const OBJETIVO = new THREE.Vector3(0, 0, 6);
    const objZ = () => (PREF.cerca ? (camera.aspect < 0.7 ? 34 : 26) : 6) * radioExt() / 100;
    let ancho = 1, alto = 1, distBase = 230, miniCam = !!T.mini;
    function colocarCamara() {
      const d = distBase * cam.zoom;
      const z = new THREE.Vector3(Math.sin(cam.yaw) * Math.cos(cam.elev), Math.sin(cam.elev), Math.cos(cam.yaw) * Math.cos(cam.elev));
      OBJETIVO.z = objZ();
      const t = OBJETIVO.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), cam.yaw);
      camera.position.copy(t).addScaledVector(z, d);
      camera.lookAt(t);
    }
    function ajustarDistancia() {
      // la menor distancia con la que todo el canto del tablero cabe en pantalla
      const zoom = cam.zoom; cam.zoom = 1; const cercaAntes = PREF.cerca; PREF.cerca = false;
      const borde = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; borde.push(new THREE.Vector3(Math.cos(a) * (radioExt() + 7), 0, Math.sin(a) * (radioExt() + 7))); }
      const limX = camera.aspect < 1 ? 1.06 : 0.97; // en vertical se recortan un poco los lados para ganar tamaño
      for (distBase = 90; distBase < 900; distBase += 4) {
        colocarCamara(); camera.updateMatrixWorld();
        if (borde.every((p) => { const q = p.clone().project(camera); return Math.abs(q.x) < limX && q.y < 0.95 && q.y > -0.97; })) break;
      }
      PREF.cerca = cercaAntes; cam.zoom = zoom; colocarCamara();
    }
    function redimensionar() {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      if (w === ancho && h === alto) return;
      ancho = w; alto = h;
      renderer.setSize(w, h, false);
      const eraBase = Math.abs(cam.elev - elevBase()) < 1e-3;
      camera.aspect = w / h;
      // pantallas verticales: campo de visión más abierto para que la perspectiva aproveche el alto (más inmersivo)
      camera.fov = camera.aspect < 0.7 ? 64 : camera.aspect < 1 ? 54 : 44;
      camera.updateProjectionMatrix();
      if (eraBase && !cam.anim) cam.elev = elevBase();
      ajustarDistancia(); pedir();
    }
    const ro = G.ResizeObserver ? new ResizeObserver(redimensionar) : null;
    if (ro) ro.observe(host); else G.addEventListener('resize', redimensionar);

    // «Centrar vista» solo aparece cuando el jugador ha movido la cámara
    const tocada = (v) => { if (cam.tocada !== v) { cam.tocada = v; if (opts.onCamara) opts.onCamara(v); } };
    function setVista(jugador, inmediato) {
      tocada(false);
      let objetivo = jugador === 1 ? Math.PI : 0;
      // giro por el camino más corto
      while (objetivo - cam.yaw > Math.PI) objetivo -= 2 * Math.PI;
      while (cam.yaw - objetivo > Math.PI) objetivo += 2 * Math.PI;
      const reduce = G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (inmediato || reduce) { cam.yaw = objetivo; cam.elev = elevBase(); cam.zoom = zoomBase(); cam.anim = null; colocarCamara(); pedir(); return; }
      cam.anim = { y0: cam.yaw, y1: objetivo, e0: cam.elev, e1: elevBase(), z0: cam.zoom, z1: zoomBase(), t0: performance.now(), dur: 1100 };
      pedir();
    }

    // ------------------------------------------------------------ interacción
    const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
    function tocar(ev) {
      const r = lienzo.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const obj = [...piezas.values(), grupoMarcas, ...mallaCasilla];
      const hits = ray.intersectObjects(obj, true);
      for (const h of hits) {
        let o = h.object;
        while (o && o.userData.pid === undefined && o.userData.cell === undefined) o = o.parent;
        if (!o) continue;
        if (o.userData.pid !== undefined) return { pid: o.userData.pid };
        if (o.userData.cell !== undefined) return { cell: o.userData.cell };
      }
      return null;
    }
    const punteros = new Map(); let arrastre = null, pellizco = null;
    lienzo.addEventListener('pointerdown', (e) => {
      punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (punteros.size === 2) { const [a, b] = [...punteros.values()]; pellizco = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.zoom, my: (a.y + b.y) / 2, e: cam.elev }; arrastre = null; return; }
      arrastre = { x: e.clientX, y: e.clientY, yaw: cam.yaw, elev: cam.elev, movido: false };
      // arrastrar una pieza propia para moverla (segundo estudio de UX, fase A): el arrastre ya no gira la cámara
      const t0 = opts.onDragStart ? tocar(e) : null;
      if (t0 && t0.pid !== undefined && opts.onDragStart(t0.pid, e)) arrastre.pieza = t0.pid;
      else if (opts.piezaCerca && opts.onDragStart) { const pc = opts.piezaCerca(e.clientX, e.clientY, e); if (pc && opts.onDragStart(pc, e)) arrastre.pieza = pc; }
      cam.anim = null;
    });
    lienzo.addEventListener('pointermove', (e) => {
      if (punteros.has(e.pointerId)) punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pellizco && punteros.size === 2) {
        const [a, b] = [...punteros.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        cam.zoom = Math.min(1.5, Math.max(0.45, pellizco.z * (pellizco.d / Math.max(d, 1))));
        const my = (a.y + b.y) / 2; cam.elev = Math.min(ELEV_MAX, Math.max(ELEV_MIN, pellizco.e + (my - pellizco.my) * 0.005)); pellizco.cambioElev = true;
        tocada(true); colocarCamara(); pedir(); return;
      }
      if (arrastre && arrastre.pieza !== undefined) {
        if (opts.onHover) opts.onHover(null);
        if (!arrastre.movido && Math.hypot(e.clientX - arrastre.x, e.clientY - arrastre.y) > 7) { arrastre.movido = true; try { lienzo.setPointerCapture(e.pointerId); } catch (er) { /* nada */ } }
        if (arrastre.movido && opts.onDrag) opts.onDrag(e.clientX, e.clientY, e);
        return;
      }
      if (arrastre) {
        if (opts.onHover) opts.onHover(null);
        const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
        if (!arrastre.movido && Math.hypot(dx, dy) > 7) { arrastre.movido = true; try { lienzo.setPointerCapture(e.pointerId); } catch (er) { /* nada */ } }
        if (arrastre.movido) {
          cam.yaw = arrastre.yaw - dx * 0.006;
          if (e.pointerType === 'mouse') { cam.elev = Math.min(ELEV_MAX, Math.max(ELEV_MIN, arrastre.elev + dy * 0.004)); arrastre.cambioElev = true; }
          tocada(true); colocarCamara(); pedir();
        }
        return;
      }
      if (e.pointerType === 'mouse') { const t = tocar(e); lienzo.style.cursor = t ? 'pointer' : 'grab'; if (opts.onHover) opts.onHover(t && t.pid !== undefined ? t.pid : null, e.clientX, e.clientY); }
    });
    function soltar(e) {
      punteros.delete(e.pointerId);
      if (punteros.size < 2) { if (pellizco && pellizco.cambioElev && opts.onElev) opts.onElev(cam.elev); pellizco = null; }
      if (arrastre && arrastre.pieza !== undefined && arrastre.movido) { if (opts.onDrop) opts.onDrop(e.clientX, e.clientY, e.type === 'pointerup'); arrastre = null; return; }
      if (arrastre && arrastre.cambioElev && opts.onElev) opts.onElev(cam.elev);
      if (arrastre && !arrastre.movido && e.type === 'pointerup') { const t = tocar(e); opts.onClick(t ? t.cell : null, t ? t.pid : null, e); }
      arrastre = null;
    }
    lienzo.addEventListener('pointerleave', () => { if (opts.onHover) opts.onHover(null); });
    lienzo.addEventListener('pointerup', soltar);
    lienzo.addEventListener('pointercancel', soltar);
    lienzo.addEventListener('wheel', (e) => { e.preventDefault(); cam.zoom = Math.min(1.5, Math.max(0.45, cam.zoom * (e.deltaY > 0 ? 1.08 : 1 / 1.08))); tocada(true); colocarCamara(); pedir(); }, { passive: false });

    // ------------------------------------------------------------ bucle
    let pedido = false, vivo = true;
    function pedir() { if (!pedido && vivo) { pedido = true; G.requestAnimationFrame(cuadro); } }
    const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    function cuadro(ahora) {
      pedido = false;
      if (!vivo) return;
      redimensionar();
      let seguir = false;
      if (cam.anim) {
        const a = cam.anim; const t = Math.min(1, (ahora - a.t0) / a.dur); const s = suave(t);
        cam.yaw = a.y0 + (a.y1 - a.y0) * s; cam.elev = a.e0 + (a.e1 - a.e0) * s; cam.zoom = a.z0 + (a.z1 - a.z0) * s;
        colocarCamara(); if (t < 1) seguir = true; else cam.anim = null;
      }
      for (const g of piezas.values()) {
        const u = g.userData;
        let elev = u.sel ? 1.6 : 0;
        if (u.anim && u.anim.caida) {
          const t = (ahora - u.anim.t0) / u.anim.dur;
          g.visible = t >= 0;
          const q = Math.max(0, Math.min(1, t));
          // cae acelerando y da un pequeño rebote al tocar el tablero
          const alto = q < 0.75 ? 26 * (1 - Math.pow(q / 0.75, 2)) : 1.6 * Math.sin(Math.PI * (q - 0.75) / 0.25);
          g.position.copy(u.pos); g.position.y += alto;
          if (t < 1) seguir = true; else { u.anim = null; g.visible = true; g.position.copy(u.pos); }
        } else if (u.anim) {
          const t = Math.min(1, (ahora - u.anim.t0) / u.anim.dur); const s = suave(t);
          if (u.anim.portal) { // portal: se hunde en una casilla y sale por la otra
            const e = escalaCasilla(u.cell);
            if (t < 0.5) { g.position.copy(u.anim.de); g.scale.set(e, e * Math.max(0.02, 1 - t * 2), e); g.rotation.y = t * 8; }
            else { g.position.copy(u.anim.a); g.scale.set(e, e * Math.max(0.02, (t - 0.5) * 2), e); g.rotation.y = t * 8; }
            if (t >= 1) { g.scale.set(e, e, e); g.rotation.y = 0; }
          } else {
            puntoEntre(u.anim.de, u.anim.a, s, g.position);
            g.position.y += Math.sin(Math.PI * t) * Math.min(14, 4 + u.anim.de.distanceTo(u.anim.a) * 0.25);
          }
          if (t < 1) seguir = true; else { u.anim = null; g.position.copy(u.pos); }
        } else if (u.fantasma != null) { g.position.copy(puntoCasilla(u.fantasma)); g.position.y += 3; seguir = true; }
        else { g.position.copy(u.pos); g.position.y = u.pos.y + elev; }
        if (u.sel && u.fantasma == null && !u.anim) { g.position.y = u.pos.y + elev + Math.sin(ahora / 320) * 0.35; seguir = true; }
        u.cara.rotation.y = cam.yaw; // el número siempre derecho para quien mira
      }
      if (pulsantes.length) {
        const k = 1 + Math.sin(ahora / 260) * 0.08;
        pulsantes.forEach((o) => { const b = o.userData.base || (o.userData.base = o.scale.x); o.scale.set(b * k, 1, b * k); });
        seguir = true;
      }
      renderer.render(scene, camera);
      if (seguir) pedir();
    }

    let temaActual = null;
    function setColores(pal) {
      PAL = pal; COLORES = pal.cuerpo; pintarMateriales();
      for (const g of piezas.values()) scene.remove(g);
      piezas.clear();
      matPaso.forEach((m, i) => m.color.copy(col(COLORES[i])));
      if (temaActual) construirTablero(temaActual);
      update(datos);
    }
    colocarCamara();
    return {
      setColores,
      lienzo,
      setTema(t) { temaActual = t; construirTablero(t); if (miniCam !== !!T.mini) { miniCam = !!T.mini; if (ancho > 1) ajustarDistancia(); } },
      setVista, tocada: () => !!cam.tocada,
      update,
      pedir,
      // posición en pantalla del centro de una casilla (para el imán al arrastrar)
      proyectar(cell) { const v = puntoCasilla(cell).project(camera), r = lienzo.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; },
      fantasma(pid, cell) { for (const [id, g] of piezas) g.userData.fantasma = id === pid ? cell : null; pedir(); },
      parar() { vivo = false; },
      // preferencias de cámara: elev (radianes, null = la de serie) y cerca (acercarse a tu lado)
      setCamara(p) { if ('elev' in p) PREF.elev = p.elev == null ? null : Math.min(ELEV_MAX, Math.max(ELEV_MIN, p.elev)); if ('cerca' in p) PREF.cerca = !!p.cerca; cam.anim = { y0: cam.yaw, y1: cam.yaw, e0: cam.elev, e1: elevBase(), z0: cam.zoom, z1: zoomBase(), t0: performance.now(), dur: 500 }; pedir(); },
      ELEV: { min: ELEV_MIN, max: ELEV_MAX },
      perdido: () => perdido || (renderer.getContext() && renderer.getContext().isContextLost && renderer.getContext().isContextLost()),
      destruir() { vivo = false; try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) { /* nada */ } if (lienzo.parentNode) lienzo.parentNode.removeChild(lienzo); },
      seguir() { if (!vivo) { vivo = true; pedir(); } },
    };
  }

  G.TABLERO3D = { disponible, crear };
})(window);
