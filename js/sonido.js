// Sonido y música de SUBVEX, generados en el navegador con Web Audio (sin archivos de audio).
// Estética techno: tablero = techno hipnótico/dub (pensar), combate = techno industrial con línea ácida.
// SONIDO.fx(nombre, opciones) para efectos; SONIDO.musica('tablero' | 'combate' | null) para la música.
(function (G) {
  'use strict';
  const KEY = 'jdm-sonido';
  const conf = Object.assign({ musica: 0.55, efectos: 0.8, mudo: false }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  const guardar = () => { try { localStorage.setItem(KEY, JSON.stringify(conf)); } catch (e) { /* sin almacenamiento */ } };

  let ctx = null, master, busM, busF, reverb, eco, retumbe, ruido = null, curvaSat = null, curvaDura = null;
  const AC = G.AudioContext || G.webkitAudioContext;

  function curva(k) {
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    return c;
  }
  function sala(seg, caida) {
    const len = Math.floor(ctx.sampleRate * seg), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, caida); }
    return ir;
  }

  function iniciar() {
    if (ctx || !AC) return !!ctx;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 6; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.12; comp.connect(ctx.destination);
    master = ctx.createGain(); master.connect(comp);
    busM = ctx.createGain(); busF = ctx.createGain(); busM.connect(master); busF.connect(master);
    // sala oscura (naves, hormigón)
    reverb = ctx.createConvolver(); reverb.buffer = sala(2.2, 3.6);
    const rf = ctx.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 4200;
    const rg = ctx.createGain(); rg.gain.value = 0.3; reverb.connect(rf); rf.connect(rg); rg.connect(master);
    // retumbe: el bombo pasado por una sala larga y filtrada (el «rumble» del techno de club)
    retumbe = ctx.createConvolver(); retumbe.buffer = sala(1.6, 2.2);
    const lp1 = ctx.createBiquadFilter(); lp1.type = 'lowpass'; lp1.frequency.value = 150; lp1.Q.value = 0.9;
    const hp1 = ctx.createBiquadFilter(); hp1.type = 'highpass'; hp1.frequency.value = 38;
    const rmg = ctx.createGain(); rmg.gain.value = 0.9; retumbe.connect(lp1); lp1.connect(hp1); hp1.connect(rmg); rmg.connect(busM);
    // eco de dub (el tiempo lo pone cada tema)
    eco = ctx.createDelay(2); eco.delayTime.value = 0.36; const fb = ctx.createGain(); fb.gain.value = 0.42;
    const ef = ctx.createBiquadFilter(); ef.type = 'bandpass'; ef.frequency.value = 1100; ef.Q.value = 0.7;
    eco.connect(ef); ef.connect(fb); fb.connect(eco); const eg = ctx.createGain(); eg.gain.value = 0.5; ef.connect(eg); eg.connect(busM);
    ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = ruido.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    curvaSat = curva(3); curvaDura = curva(14);
    aplicar();
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (!conf.mudo) ctx.resume(); });
    return true;
  }
  function aplicar() {
    if (!ctx) return;
    const t = ctx.currentTime;
    busM.gain.setTargetAtTime(conf.mudo ? 0 : conf.musica * 1.3, t, 0.08);
    busF.gain.setTargetAtTime(conf.mudo ? 0 : conf.efectos, t, 0.03);
  }
  // el navegador solo deja sonar tras un gesto del jugador
  function desbloquear() {
    if (!iniciar()) return;
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    if (pendiente !== undefined) { const p = pendiente; pendiente = undefined; musica(p); }
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => G.addEventListener(ev, desbloquear, { capture: true, passive: true }));
  const listo = () => ctx && ctx.state === 'running';

  // ------------------------------------------------------------------ voces
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const ahora = () => ctx.currentTime;
  function envolvente(g, t, vol, at, dur) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function envios(g, o) {
    if (o.rev) { const r = ctx.createGain(); r.gain.value = o.rev; g.connect(r); r.connect(reverb); }
    if (o.eco) { const r = ctx.createGain(); r.gain.value = o.eco; g.connect(r); r.connect(eco); }
    if (o.ret) { const r = ctx.createGain(); r.gain.value = o.ret; g.connect(r); r.connect(retumbe); }
  }
  function sat(n, curvaX) { const w = ctx.createWaveShaper(); w.curve = curvaX || curvaSat; w.oversample = '2x'; n.connect(w); return w; }
  function tono(o) {
    // o: {f, f2, bajada, tipo, t, dur, vol, ataque, destino, filtro, filtro2, barrido, q, rev, eco, ret, det, dist}
    const t = o.t != null ? o.t : ahora(), dur = o.dur || 0.2;
    const osc = ctx.createOscillator(); osc.type = o.tipo || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.bajada || dur));
    if (o.det) osc.detune.value = o.det;
    const g = ctx.createGain(); envolvente(g, t, o.vol || 0.3, o.ataque || 0.004, dur);
    let n = osc;
    if (o.filtro) { const fl = ctx.createBiquadFilter(); fl.type = o.filtroTipo || 'lowpass'; fl.frequency.setValueAtTime(o.filtro, t); if (o.filtro2) fl.frequency.exponentialRampToValueAtTime(o.filtro2, t + (o.barrido || dur)); fl.Q.value = o.q || 0.8; n.connect(fl); n = fl; }
    if (o.dist) n = sat(n, o.dist === 2 ? curvaDura : curvaSat);
    n.connect(g); g.connect(o.destino || busF); envios(g, o);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  function soplo(o) {
    // ruido filtrado: charles, palmas, barridos, roces
    const t = o.t != null ? o.t : ahora(), dur = o.dur || 0.2;
    const src = ctx.createBufferSource(); src.buffer = ruido; src.playbackRate.value = o.vel || 1;
    const fl = ctx.createBiquadFilter(); fl.type = o.tipo || 'bandpass'; fl.frequency.setValueAtTime(o.f || 1200, t); if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + dur); fl.Q.value = o.q || 1;
    const g = ctx.createGain(); envolvente(g, t, o.vol || 0.3, o.ataque || 0.002, dur);
    let n = fl; src.connect(fl);
    if (o.dist) n = sat(n, o.dist === 2 ? curvaDura : curvaSat);
    n.connect(g); g.connect(o.destino || busF); envios(g, o);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  function fm(o) {
    // FM de dos operadores: pings metálicos, campanas frías, glitches
    const t = o.t != null ? o.t : ahora(), dur = o.dur || 0.15;
    const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain();
    car.frequency.setValueAtTime(o.f, t); mod.frequency.setValueAtTime(o.f * (o.r || 1.41), t);
    if (o.f2) { car.frequency.exponentialRampToValueAtTime(o.f2, t + dur); mod.frequency.exponentialRampToValueAtTime(o.f2 * (o.r || 1.41), t + dur); }
    mg.gain.setValueAtTime(o.f * (o.i || 3), t); mg.gain.exponentialRampToValueAtTime(Math.max(1, o.f * (o.i || 3) * 0.05), t + dur);
    mod.connect(mg); mg.connect(car.frequency);
    const g = ctx.createGain(); envolvente(g, t, o.vol || 0.1, o.ataque || 0.002, dur);
    car.connect(g); g.connect(o.destino || busF); envios(g, o);
    car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
  }
  // bombo: seno con caída de tono + chasquido; dist = industrial
  function bombo(t, o) {
    o = o || {};
    tono({ f: o.f || 160, f2: o.f2 || 46, bajada: 0.09, tipo: 'sine', dur: o.dur || 0.42, vol: o.vol || 0.5, t: t, destino: o.destino, dist: o.dist, ret: o.ret });
    soplo({ f: 3500, dur: 0.012, vol: (o.vol || 0.5) * 0.35, q: 0.7, tipo: 'highpass', t: t, destino: o.destino });
  }
  function charles(t, o) { soplo({ f: o.f || 9000, dur: o.abierto ? 0.16 : 0.035, vol: o.vol || 0.05, q: 0.9, tipo: 'highpass', t: t, destino: o.destino, rev: o.rev }); }
  function palmas(t, o) {
    [0, 0.009, 0.019].forEach((d) => soplo({ f: 1400, dur: 0.025, vol: (o.vol || 0.12) * 0.8, q: 1.4, t: t + d, destino: o.destino }));
    soplo({ f: 1200, dur: 0.18, vol: o.vol || 0.12, q: 1.1, t: t + 0.028, destino: o.destino, rev: o.rev || 0.35 });
  }

  // ------------------------------------------------------------------ efectos (mismo lenguaje: golpes secos, ruido, metal, FM)
  const FX = {
    clic() { fm({ f: 2400, r: 3.5, i: 1.2, dur: 0.035, vol: 0.05 }); },
    carta() { soplo({ f: 1800, f2: 7000, dur: 0.1, vol: 0.05, q: 0.8, tipo: 'highpass' }); fm({ f: 900, r: 2, i: 1, dur: 0.05, vol: 0.03 }); },
    sel() { fm({ f: 880, r: 2.01, i: 1.6, dur: 0.09, vol: 0.09 }); fm({ f: 1320, r: 3.5, i: 0.8, dur: 0.07, vol: 0.04, t: ahora() + 0.045 }); },
    mover() {
      const t = ahora();
      soplo({ f: 600, f2: 2800, dur: 0.12, vol: 0.06, q: 1, t: t });
      bombo(t + 0.1, { f: 130, f2: 55, dur: 0.18, vol: 0.32 });
      fm({ f: 3200, r: 1.5, i: 0.6, dur: 0.03, vol: 0.04, t: t + 0.1 });
    },
    nopuede() { tono({ f: 110, tipo: 'square', dur: 0.12, vol: 0.06, filtro: 700, dist: 1 }); tono({ f: 116, tipo: 'square', dur: 0.12, vol: 0.05, filtro: 700, t: ahora() + 0.06 }); },
    turno() { const t = ahora(); fm({ f: hz(69), r: 1.5, i: 2, dur: 0.35, vol: 0.07, t: t, eco: 0.5, rev: 0.2 }); fm({ f: hz(76), r: 1.5, i: 2, dur: 0.4, vol: 0.06, t: t + 0.14, eco: 0.5, rev: 0.2 }); },
    dado() { const t = ahora(); for (let k = 0; k < 8; k++) fm({ f: 1800 + Math.random() * 2400, r: 2.7, i: 0.9, dur: 0.025, vol: 0.09, t: t + k * 0.065 + Math.random() * 0.015 }); },
    dadoCae() { bombo(ahora(), { f: 150, f2: 60, dur: 0.16, vol: 0.32 }); soplo({ f: 4200, dur: 0.04, vol: 0.12, q: 2 }); },
    combate() {
      // subida de ruido + impacto industrial
      const t = ahora();
      soplo({ f: 300, f2: 6000, dur: 0.55, vol: 0.14, q: 1.6, ataque: 0.5, t: t });
      tono({ f: hz(38), f2: hz(50), tipo: 'sawtooth', dur: 0.55, vol: 0.06, filtro: 300, filtro2: 3000, q: 8, ataque: 0.45, t: t });
      bombo(t + 0.55, { f: 180, f2: 38, dur: 1.1, vol: 0.7, dist: 2, ret: 0.8 });
      soplo({ f: 6000, f2: 1500, dur: 1.2, vol: 0.12, q: 0.4, tipo: 'highpass', t: t + 0.55, rev: 0.7 });
      tono({ f: hz(38), tipo: 'sawtooth', dur: 1.2, vol: 0.08, filtro: 900, filtro2: 90, t: t + 0.55, dist: 1, rev: 0.4 });
    },
    ronda() { fm({ f: 4200, r: 1.41, i: 0.7, dur: 0.03, vol: 0.05 }); },
    ataque() { soplo({ f: 500, f2: 4800, dur: 0.16, vol: 0.12, q: 2.5 }); tono({ f: hz(45), f2: hz(69), tipo: 'sawtooth', dur: 0.16, vol: 0.05, filtro: 600, filtro2: 4000, q: 6 }); },
    golpe(o) {
      const k = Math.min(1, ((o && o.dano) || 30) / 80), t = ahora();
      bombo(t, { f: 200, f2: 42, dur: 0.25 + 0.25 * k, vol: 0.45 + 0.25 * k, dist: k > 0.55 ? 2 : 1, ret: 0.3 + 0.4 * k });
      soplo({ f: 2600, f2: 400, dur: 0.1 + 0.12 * k, vol: 0.2 + 0.15 * k, q: 0.8, t: t, dist: 1 });
      fm({ f: 180 + 120 * k, r: 3.3, i: 6, dur: 0.12, vol: 0.05 + 0.05 * k, t: t });
    },
    cura() { const t = ahora(); [69, 72, 76, 81].forEach((m, i) => tono({ f: hz(m), tipo: 'sawtooth', dur: 0.22, vol: 0.05, filtro: 900, filtro2: 4000, q: 5, t: t + i * 0.06, eco: 0.5 })); },
    inmune() { const t = ahora(); fm({ f: 520, r: 3.73, i: 4, dur: 0.9, vol: 0.11, t: t, rev: 0.5 }); fm({ f: 1560, r: 1.41, i: 1, dur: 0.5, vol: 0.04, t: t, rev: 0.4 }); soplo({ f: 6000, dur: 0.04, vol: 0.12, q: 2 }); },
    falla() { soplo({ f: 4000, f2: 300, dur: 0.28, vol: 0.2, q: 2 }); tono({ f: 900, f2: 120, tipo: 'square', dur: 0.25, vol: 0.03, filtro: 2000 }); },
    ko() {
      const t = ahora();
      bombo(t, { f: 220, f2: 30, dur: 1.2, vol: 0.8, dist: 2, ret: 1 });
      tono({ f: hz(50), f2: hz(26), tipo: 'sawtooth', dur: 1.1, vol: 0.12, filtro: 1500, filtro2: 80, t: t, dist: 2, rev: 0.4 });
      soplo({ f: 3000, f2: 120, dur: 1.0, vol: 0.25, q: 0.6, tipo: 'lowpass', t: t, dist: 1 });
    },
    revela() { const t = ahora(); [0, 0.07, 0.14].forEach((d, i) => fm({ f: hz(64 + i * 7), r: 2.01, i: 2.5, dur: 0.5, vol: 0.06, t: t + d, eco: 0.6, rev: 0.3 })); },
    huida() { soplo({ f: 300, f2: 6000, dur: 0.4, vol: 0.13, q: 2.5 }); tono({ f: hz(45), f2: hz(81), tipo: 'sawtooth', dur: 0.4, vol: 0.04, filtro: 500, filtro2: 5000, q: 8 }); },
    victoria() {
      // riff ácido ascendente y golpe de acorde con eco
      const t = ahora(), paso = 60 / 132 / 4;
      [45, 45, 57, 45, 52, 45, 55, 57, 60, 57, 64, 60, 69].forEach((m, i) => tono({ f: hz(m), tipo: 'sawtooth', dur: paso * 0.95, vol: 0.07, filtro: 400 + i * 260, filtro2: 300, q: 12, t: t + i * paso }));
      const t2 = t + 13 * paso;
      bombo(t2, { f: 170, f2: 40, dur: 0.9, vol: 0.65, dist: 1, ret: 0.8 });
      [57, 60, 64, 67].forEach((m, i) => tono({ f: hz(m), tipo: 'sawtooth', dur: 1.6, vol: 0.05, filtro: 3000, filtro2: 400, t: t2, det: i * 7 - 10, eco: 0.6, rev: 0.5 }));
      soplo({ f: 7000, dur: 1.8, vol: 0.12, q: 0.3, tipo: 'highpass', t: t2, rev: 0.6 });
    },
    derrota() {
      // parada de cinta: todo cae de tono
      const t = ahora();
      tono({ f: hz(57), f2: hz(33), tipo: 'sawtooth', dur: 1.6, vol: 0.1, filtro: 2500, filtro2: 120, t: t, dist: 1, rev: 0.4 });
      tono({ f: hz(60), f2: hz(36), tipo: 'sawtooth', dur: 1.6, vol: 0.07, filtro: 2500, filtro2: 120, t: t, det: 9 });
      bombo(t + 1.1, { f: 120, f2: 30, dur: 1.4, vol: 0.5, ret: 0.9 });
    },
  };
  function fx(nombre, o) {
    if (conf.mudo || !conf.efectos || !listo() || !FX[nombre]) return;
    try { FX[nombre](o); } catch (e) { /* un efecto que falla no debe parar el juego */ }
  }

  // ------------------------------------------------------------------ música generativa
  // Techno con melodía acid: frases compuestas (16 semicorcheas) que se repiten y se alternan,
  // un bajo que toca la raíz del acorde sobre el que va la frase y percusión constante.
  // Notación de las frases: semitonos desde la tónica del tema; «.» silencio; sufijo a = acento, s = ligado.
  const rnd = (p) => Math.random() < p;
  const frase = (txt) => txt.trim().split(/\s+/).map((x) => {
    if (x === '.') return null;
    const m = x.match(/^(-?\d+)([as]*)$/);
    return { d: +m[1], acento: m[2].includes('a'), liga: m[2].includes('s') };
  });
  function acid(t, nota, n, dur, v, o) {
    // voz 303: sierra (o cuadrada), filtro resonante que se cierra rápido, acento = más filtro y volumen
    const base = o.filtro * (0.55 + 0.9 * v.lfo);
    tono({ f: hz(nota), tipo: o.tipo || 'sawtooth', dur: dur * (n.liga ? 2.05 : 0.8), vol: (n.acento ? 1.45 : 1) * o.vol,
      filtro: base * (n.acento ? 3.4 : 2.1), filtro2: Math.max(220, base * 0.8), barrido: dur * (n.acento ? 1.3 : 0.9), q: o.q || 15,
      t: t, destino: v.pump, dist: n.acento ? 1 : 0, eco: o.eco || 0, rev: o.rev || 0 });
  }
  function bajo(t, nota, dur, v, o) {
    // bajo redondo: cuadrada + sierra suave, filtrado; afinado a la raíz que suena con la melodía
    tono({ f: hz(nota), tipo: 'square', dur: dur, vol: o.vol * 0.6, filtro: o.filtro || 330, filtro2: (o.filtro || 330) * 0.6, q: 3, t: t, destino: v.pump });
    tono({ f: hz(nota), tipo: 'sawtooth', dur: dur, vol: o.vol * 0.5, filtro: (o.filtro || 330) * 0.8, q: 1, t: t, destino: v.pump, det: 6 });
  }
  const TEMAS = {
    // Tablero: techno melódico/hipnótico, 124 bpm, la menor. Más contenido, para pensar.
    tablero: {
      bpm: 124, ecoT: 3, vol: 0.42, tonica: 57,
      // raíz del acorde de cada compás (semitonos desde la tónica): la · la · fa · sol
      acordes: [0, 0, -4, -2],
      frases: [
        frase('0a . 12 0 . 7 . 10s 12 . 0 . 3a . 7 .'),
        frase('0a 0 . 12s 15 . 12 . 7a . 10 . 12s 10 7 .'),
        frase('0a . 3 . 7 . 12a 10 . 7 . 3 5s 7 . 3'),
        frase('12a . 0 . 7 0 . 3a . 12 . 7 10s 12 . 0'),
      ],
      paso(t, s, dur, v) {
        const b = s % 16, c = Math.floor(s / 16) % 32, raiz = this.tonica + this.acordes[Math.floor(s / 16) % 4];
        const corte = c >= 28 && c < 30, intro = Math.floor(s / 16) < 2;
        const conBombo = !corte && !intro;
        if (conBombo && b % 4 === 0) { bombo(t, { f: 150, f2: 48, vol: 0.38, dur: 0.32, ret: 0.25, destino: v.bus }); v.bombea(t); }
        // charles: semicorcheas constantes con dinámica, abierto a contratiempo
        if (b % 4 === 2) charles(t, { abierto: true, vol: 0.05, destino: v.bus });
        else charles(t, { vol: [0.026, 0.012, 0, 0.018][b % 4], f: 9500, destino: v.bus });
        // aro metálico en 2 y 4, palma suave doblándolo
        if (conBombo && (b === 4 || b === 12)) { fm({ f: 1750, r: 1.48, i: 1.4, dur: 0.05, vol: 0.04, t: t, destino: v.bus, rev: 0.2 }); palmas(t, { vol: 0.05, destino: v.bus, rev: 0.3 }); }
        // percusión afinada con patrón fijo (groove)
        if (!intro && [3, 7, 10, 14].includes(b)) fm({ f: [hz(69), hz(64), hz(72), hz(67)][[3, 7, 10, 14].indexOf(b)], r: 2.01, i: 1.3, dur: 0.07, vol: 0.03, t: t, destino: v.bus });
        // bajo: contratiempo rodante sobre la raíz del compás (dos octavas bajo la melodía)
        if (conBombo && (b % 4 === 2 || b % 4 === 3)) bajo(t, raiz - 24 + (b === 14 ? 12 : 0), dur * 0.9, v, { vol: 0.07, filtro: 300 + 150 * v.lfo });
        // melodía acid: frase transportada a la raíz del compás
        const fr = this.frases[v.frase], n = fr[b];
        if (n && !(intro && Math.floor(s / 16) === 0 && b < 8)) acid(t, raiz + n.d, n, dur, v, { vol: 0.1, filtro: 900, q: 13, eco: corte ? 0.55 : 0.22 });
        // acordes dub con eco cada dos compases
        if ((b === 3 || b === 11) && c % 2 === 1 && !intro) [0, 3, 7, 10].forEach((d, i) => tono({ f: hz(raiz + d), tipo: 'sawtooth', dur: 0.14, vol: 0.022, filtro: 900 + 1200 * v.lfo, filtro2: 400, q: 3, t: t, det: i * 4 - 6, destino: v.pump, eco: 0.7 }));
        // subida antes de volver del corte
        if (c === 29 && b === 0) soplo({ f: 400, f2: 7000, dur: dur * 16, vol: 0.06, q: 1.5, ataque: dur * 15, t: t, destino: v.bus });
        if (c === 30 && b === 0) soplo({ f: 7000, f2: 2500, dur: 1.4, vol: 0.06, q: 0.4, tipo: 'highpass', t: t, destino: v.bus, rev: 0.5 });
      },
      cambio(compas) { return compas % 8 === 0 ? 'siguiente' : null; },
    },
    // Combate: techno industrial/acid, 134 bpm, re menor. Más duro y con la 303 al frente.
    combate: {
      bpm: 134, ecoT: 3, vol: 0.46, tonica: 50,
      acordes: [0, 0, -4, -2, 0, 0, -4, -5], // re · re · si bemol · do · re · re · si bemol · la
      frases: [
        frase('0a 0 12 0 . 0 10s 12 0a . 3 0 . 7s 5 3'),
        frase('0a . 0 12a . 0 13s 12 0 . 7a . 0 10 . 12'),
        frase('12a 0 0 10 0 0 7a 0 3s 5 0 . 12a . 0 7'),
        frase('0a 12 . 0 3a . 0 5 . 7a 0 . 10s 12 0 15a'),
      ],
      paso(t, s, dur, v) {
        const compas = Math.floor(s / 16), b = s % 16, c = compas % 32, raiz = this.tonica + this.acordes[compas % 8];
        const corte = c >= 30;
        if (!corte && b % 4 === 0) { bombo(t, { f: 185, f2: 45, vol: 0.44, dur: 0.28, dist: 1, ret: 0.3, destino: v.bus }); v.bombea(t); }
        // charles: 16 constantes, abierto a contratiempo; ride en negras desde el compás 8
        if (b % 4 === 2) charles(t, { abierto: true, vol: 0.055, destino: v.bus });
        else charles(t, { vol: [0.032, 0.014, 0, 0.022][b % 4], f: 10500, destino: v.bus });
        if (c >= 8 && !corte && b % 4 === 0) fm({ f: 5200, r: 1.41, i: 0.8, dur: 0.2, vol: 0.012, t: t, destino: v.bus });
        // palmas en 2 y 4, con un golpe de adorno al final de cada 4 compases
        if (!corte && (b === 4 || b === 12)) palmas(t, { vol: 0.1, destino: v.bus, rev: 0.35 });
        if (!corte && c % 4 === 3 && (b === 13 || b === 15)) palmas(t, { vol: 0.05, destino: v.bus });
        // percusión metálica con patrón fijo
        if (!corte && [1, 6, 9, 11].includes(b)) fm({ f: [330, 440, 330, 495][[1, 6, 9, 11].indexOf(b)], r: 2.76, i: 6, dur: 0.05, vol: 0.03, t: t, destino: v.bus, rev: 0.15 });
        // bajo: tres semicorcheas tras cada bombo, raíz del compás (que es la misma de la frase)
        if (!corte && b % 4 !== 0) bajo(t, raiz - 24 + (b % 4 === 3 && b === 15 ? 12 : 0), dur * 0.85, v, { vol: 0.085, filtro: 360 + 200 * v.lfo });
        // melodía acid al frente durante todo el tema (también en el corte, con más eco)
        const n = this.frases[v.frase][b];
        if (n) acid(t, raiz + n.d, n, dur, v, { vol: 0.12, filtro: 1100, q: 16, eco: corte ? 0.6 : 0.18 });
        // segunda voz acid una octava arriba en las partes altas (compases 16-29)
        if (c >= 16 && !corte && n && n.acento) acid(t, raiz + 12 + n.d, n, dur, v, { vol: 0.03, filtro: 1600, q: 10, tipo: 'square', eco: 0.4 });
        // golpe de acorde disonante cada 8 compases
        if (b === 0 && c % 8 === 0) [0, 3, 7].forEach((d, i) => tono({ f: hz(raiz + d), tipo: 'sawtooth', dur: 0.45, vol: 0.03, filtro: 2400, filtro2: 300, t: t, det: i * 5, destino: v.bus, eco: 0.5, rev: 0.4 }));
        if (c === 30 && b === 0) soplo({ f: 300, f2: 8000, dur: dur * 32, vol: 0.07, q: 2, ataque: dur * 30, t: t, destino: v.bus });
        if (c === 0 && b === 0 && s > 0) soplo({ f: 7000, f2: 2500, dur: 1.6, vol: 0.07, q: 0.4, tipo: 'highpass', t: t, destino: v.bus, rev: 0.5 });
      },
    },
  };

  let actual = null, pendiente, voz = null, paso = 0, prox = 0, reloj = null;
  function musica(nombre) {
    if (!listo()) { pendiente = nombre; return; }
    if (nombre === (actual && actual.nombre)) return;
    const t = ctx.currentTime;
    if (voz) { const viejo = voz.bus; viejo.gain.setTargetAtTime(0.0001, t, 0.35); setTimeout(() => viejo.disconnect(), 2500); }
    voz = null; actual = null;
    if (!nombre || !TEMAS[nombre]) { clearInterval(reloj); reloj = null; return; }
    const bus = ctx.createGain(); bus.gain.setValueAtTime(0.0001, t); bus.gain.exponentialRampToValueAtTime(TEMAS[nombre].vol || 1, t + 1.2); bus.connect(busM);
    // «bombeo»: bajo, acid y acordes se agachan en cada bombo
    const pump = ctx.createGain(); pump.connect(bus);
    actual = Object.assign({ nombre: nombre }, TEMAS[nombre]);
    eco.delayTime.setValueAtTime(60 / actual.bpm / 4 * actual.ecoT, t);
    voz = {
      bus: bus, pump: pump, lfo: 0, frase: 0,
      bombea(tt) { pump.gain.cancelScheduledValues(tt); pump.gain.setValueAtTime(0.35, tt); pump.gain.setTargetAtTime(1, tt + 0.02, 0.06); },
    };
    paso = 0; prox = t + 0.1;
    if (!reloj) reloj = setInterval(programar, 40);
  }
  function programar() {
    if (!actual || !voz || !ctx || ctx.state !== 'running') return;
    const dur = 60 / actual.bpm / 4;
    if (prox < ctx.currentTime - 0.5) prox = ctx.currentTime + 0.05; // volvemos de una pausa
    while (prox < ctx.currentTime + 0.2) {
      const compas = Math.floor(paso / 16);
      if (paso % 16 === 0) {
        voz.lfo = 0.5 - 0.5 * Math.cos(2 * Math.PI * (compas % 16) / 16); // el filtro de la 303 abre y cierra cada 16 compases
        // cada 8 compases, otra frase (orden 0-1-0-2-0-3… para que la principal vuelva)
        if (compas % 8 === 0 && compas > 0) { const k = compas / 8; voz.frase = k % 2 ? 1 + ((k - 1) / 2) % (actual.frases.length - 1) : 0; }
      }
      try { actual.paso(prox, paso, dur, voz); } catch (e) { /* nada */ }
      paso++; prox += dur;
    }
  }

  function ajustar(o) { Object.assign(conf, o); guardar(); aplicar(); if (ctx && !conf.mudo && ctx.state === 'suspended' && !document.hidden) ctx.resume(); }

  G.SONIDO = { fx: fx, musica: musica, ajustar: ajustar, conf: conf, tema: () => (actual ? actual.nombre : pendiente || null) };
})(window);
