// Sonido y música de SUBVEX, sintetizados con Web Audio. Los efectos se generan en directo; la música se graba
// con la misma síntesis en audio/*.mp3 (pruebas/grabar_musica.js) y se reproduce en bucle.
// Estética techno de Berlín, oscura y underground (frigio, sin terceras mayores), con sintes, acid 303 y arpegios. Tablero hipnótico (pensar), combate industrial.
// SONIDO.fx(nombre, opciones) para efectos; SONIDO.musica('tablero' | 'combate' | null) para la música.
(function (G) {
  'use strict';
  const KEY = 'jdm-sonido';
  const conf = Object.assign({ musica: 0.55, efectos: 0.8, mudo: false }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  const guardar = () => { try { localStorage.setItem(KEY, JSON.stringify(conf)); } catch (e) { /* sin almacenamiento */ } };

  let ctx = null, busMus = null, master, busM, busF, reverb, eco, retumbe, ruido = null, curvaSat = null, curvaDura = null;
  const AC = G.AudioContext || G.webkitAudioContext;

  function curva(k) {
    // número impar de puntos y simétrica: la entrada 0 da exactamente 0 (antes salía un poco negativa y,
    // sumada en cada nota saturada, dejaba una desviación de continua que distorsionaba el tema de combate)
    const n = 2049, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i * 2 / (n - 1) - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    return c;
  }
  function sala(seg, caida) {
    const len = Math.floor(ctx.sampleRate * seg), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, caida); }
    return ir;
  }

  // red de audio común (compresor, salas, eco); la usan el juego y la grabación de la música
  function construir() {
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
  }
  function iniciar() {
    if (ctx || !AC) return !!ctx;
    ctx = new AC({ latencyHint: 'interactive' });
    construir();
    // la música grabada va aparte, directa a la salida (ya lleva su compresión)
    busMus = ctx.createGain(); busMus.connect(ctx.destination);
    aplicar();
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (!conf.mudo) ctx.resume(); });
    // resume() tarda un poco: el tema que se pidió mientras el audio estaba parado suena en cuanto vuelve
    ctx.onstatechange = () => { if (ctx.state === 'running' && pendiente !== undefined) { const p = pendiente; pendiente = undefined; musica(p); } };
    decodificar();
    return true;
  }
  function aplicar() {
    if (!ctx) return;
    const t = ctx.currentTime;
    busM.gain.setTargetAtTime(conf.mudo ? 0 : conf.musica * 1.3, t, 0.08);
    if (busMus) busMus.gain.setTargetAtTime(conf.mudo ? 0 : conf.musica, t, 0.08);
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
  // Berlín dark underground: bombo con retumbe que bombea, ride y charles constantes,
  // dron oscuro, golpes dub con eco largo y secuencias cortas que se repiten (hipnosis).
  function rumbleBombo(t, v, o) {
    // bombo redondo (sin saturar) + envío al retumbe del tema
    tono({ f: o.f || 140, f2: 44, bajada: 0.08, tipo: 'sine', dur: o.dur || 0.34, vol: o.vol || 0.42, t: t, destino: v.bus });
    soplo({ f: 2500, dur: 0.01, vol: (o.vol || 0.42) * 0.25, q: 0.7, tipo: 'highpass', t: t, destino: v.bus });
    const g = ctx.createGain(); g.gain.value = o.ret || 0.9;
    const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.setValueAtTime(o.f || 140, t); osc.frequency.exponentialRampToValueAtTime(44, t + 0.08);
    const e = ctx.createGain(); envolvente(e, t, 0.6, 0.003, 0.25); osc.connect(e); e.connect(g); g.connect(v.rumble);
    osc.start(t); osc.stop(t + 0.3);
    v.bombea(t);
  }
  function ride(t, v, vol) { fm({ f: 3150, r: 1.414, i: 1.1, dur: 0.32, vol: vol, t: t, destino: v.bus }); soplo({ f: 9000, dur: 0.22, vol: vol * 0.8, q: 1.5, t: t, destino: v.bus }); }
  function dubStab(t, v, notas, o) {
    // acorde corto, filtrado, con eco largo: el «golpe» de dub techno
    notas.forEach((m, k) => tono({ f: hz(m), tipo: 'sawtooth', dur: o.dur || 0.12, vol: o.vol, filtro: o.filtro, filtro2: o.filtro * 0.5, q: 2.5, t: t, det: k * 5 - 7, destino: v.pump, eco: o.eco || 0.8, rev: 0.25 }));
  }
  function dron(t, v, notas, dur, vol) {
    notas.forEach((m, k) => tono({ f: hz(m), tipo: 'sawtooth', dur: dur, vol: vol, ataque: dur * 0.4, filtro: 380, filtro2: 220, q: 1.5, t: t, det: k * 7 - 7, destino: v.bus, rev: 0.7 }));
  }
  // --- sintes, acid y arpegios
  function arp(t, v, nota, dur, o) {
    // pulso corto de sinte (cuadrada + sierra), filtro que barre con el lfo, eco a 3/16
    const f = o.filtro * (0.4 + 1.2 * v.lfo);
    tono({ f: hz(nota), tipo: 'square', dur: dur * 0.7, vol: o.vol * 0.6, filtro: f * 1.8, filtro2: f * 0.6, barrido: dur * 0.6, q: 5, t: t, destino: v.pump, eco: o.eco, rev: 0.15 });
    tono({ f: hz(nota), tipo: 'sawtooth', dur: dur * 0.7, vol: o.vol * 0.4, filtro: f * 1.8, filtro2: f * 0.6, barrido: dur * 0.6, q: 5, t: t, det: 9, destino: v.pump });
  }
  function acid303(t, v, nota, n, dur, o) {
    const base = o.filtro * (0.45 + 1.1 * v.lfo);
    tono({ f: hz(nota), tipo: 'sawtooth', dur: dur * (n.liga ? 2.05 : 0.8), vol: (n.acento ? 1.4 : 1) * o.vol,
      filtro: base * (n.acento ? 3.4 : 2.1), filtro2: Math.max(200, base * 0.7), barrido: dur * (n.acento ? 1.2 : 0.8), q: 16,
      t: t, destino: v.pump, dist: n.acento ? 1 : 0, eco: o.eco || 0 });
  }
  function pad(t, v, notas, dur, vol, filtro) {
    notas.forEach((m, k) => [-8, 8].forEach((d) => tono({ f: hz(m), tipo: 'sawtooth', dur: dur, vol: vol, ataque: dur * 0.35, filtro: filtro, filtro2: filtro * 0.6, q: 1, t: t, det: d + k * 3, destino: v.pump, rev: 0.6 })));
  }
  function stab(t, v, notas, o) {
    notas.forEach((m, k) => tono({ f: hz(m), tipo: 'sawtooth', dur: o.dur || 0.14, vol: o.vol, filtro: o.filtro, filtro2: o.filtro * 0.35, q: 4, t: t, det: k * 6 - 8, destino: v.pump, eco: o.eco || 0.6, rev: 0.3 }));
  }
  const frase = (txt) => txt.trim().split(/\s+/).map((x) => {
    if (x === '.') return null;
    const m = x.match(/^(-?\d+)([as]*)$/);
    return { d: +m[1], acento: m[2].includes('a'), liga: m[2].includes('s') };
  });
  const MENOR = [0, 3, 7], QUINTA = [0, 7, 12], MENOR9 = [0, 3, 7, 13]; // sin terceras mayores: nada «alegre»
  // ajusta una nota a la escala frigia de la tónica (para que el acid concuerde con cada acorde)
  const ESCALA = [0, 1, 3, 5, 7, 8, 10]; // frigio: la segunda menor es lo que lo hace oscuro
  const enEscala = (nota, T) => { const pc = (((nota - T) % 12) + 12) % 12; return ESCALA.includes(pc) ? nota : nota - 1; };
  const TEMAS = {
    // Tablero: techno ambiental. Oscuro, hipnótico, con una línea ácida limpia. 118 bpm, la menor.
    // Un bucle constante (no progresivo): solo respiran los filtros. Sin saturación ni ruido sucio.
    tablero: {
      bpm: 118, ecoT: 3, vol: 0.55, tonica: 45,
      acid: frase('0a . 12 . 0 3 . 0 7a . 0 . 12 10 . 3'),
      paso(t, s, dur, v) {
        const compas = Math.floor(s / 16), b = s % 16, T = this.tonica;
        const resp = 0.5 - 0.5 * Math.cos(2 * Math.PI * ((compas % 16) + b / 16) / 16); // respiración lenta (16 compases)
        // bombo suave y profundo, a cuatro tiempos
        if (b % 4 === 0) {
          tono({ f: 95, f2: 42, bajada: 0.1, tipo: 'sine', dur: 0.42, vol: 0.4, t: t, destino: v.bus });
          v.bombea(t);
        }
        // charles muy suaves: abierto a contratiempo, shaker en semicorcheas
        if (b % 4 === 2) soplo({ f: 9000, dur: 0.1, vol: 0.024, q: 0.8, tipo: 'highpass', t: t, destino: v.bus, rev: 0.2 });
        else soplo({ f: 7500, dur: 0.025, vol: b % 4 === 0 ? 0.011 : 0.008, q: 2, t: t, destino: v.bus });
        // sub grave limpio a contratiempo
        if (b % 4 === 2) tono({ f: hz(T - 24), tipo: 'sine', dur: dur * 1.7, vol: 0.13, ataque: 0.01, t: t, destino: v.pump });
        // línea ácida limpia: sierra, filtro resonante que respira, eco y algo de sala
        const n = this.acid[b];
        if (n) {
          const corte = 450 + 1400 * resp;
          tono({ f: hz(T + n.d), tipo: 'sawtooth', dur: dur * (n.liga ? 2 : 0.85), vol: n.acento ? 0.07 : 0.052,
            filtro: corte * (n.acento ? 2.2 : 1.5), filtro2: corte * 0.7, barrido: dur, q: 9,
            t: t, destino: v.pump, eco: 0.35, rev: 0.25 });
        }
        // pad oscuro y cálido (la menor con novena menor), se renueva cada 8 compases y se solapa
        if (b === 0 && compas % 8 === 0) [0, 3, 7, 13].forEach((d, k) => [-7, 7].forEach((det) =>
          tono({ f: hz(T - 12 + d + (d === 13 ? 0 : 12)), tipo: 'sawtooth', dur: dur * 16 * 9, vol: 0.007, ataque: dur * 48, filtro: 650, filtro2: 450, q: 0.7, t: t, det: det + k * 2, destino: v.bus, rev: 0.6 })));
        // campana lejana con eco largo, siempre en el mismo sitio (cada 4 compases)
        if (compas % 4 === 3 && b === 10) fm({ f: hz(T + 24 + 7), r: 3.5, i: 1.4, dur: 0.7, vol: 0.022, t: t, destino: v.bus, eco: 0.7, rev: 0.5 });
      },
    },
    // Combate: 134 bpm, re frigio. Dm · Dm · Eb5 · Cm. Industrial, con la 303 y el arpegio al frente.
    combate: {
      bpm: 134, ecoT: 3, vol: 0.5, tonica: 38,
      acordes: [[0, MENOR], [0, MENOR], [1, QUINTA], [-2, MENOR]],
      arps: [[0, 3, 1, 4, 2, 5, 1, 3, 0, 3, 2, 4, 1, 5, 2, 3], [5, 4, 2, 1, 3, 2, 0, 1, 5, 3, 4, 2, 3, 1, 2, 0]],
      acid: [frase('0a 0 12 0 . 0 1s 0 0a . 3 0 . 1s 0 3'), frase('0a . 0 12a . 0 13s 12 0 . 7a . 0 8 . 1'), frase('12a 0 0 13 0 0 7a 0 8s 7 0 . 1a . 0 3')],
      paso(t, s, dur, v) {
        const compas = Math.floor(s / 16), b = s % 16, c = compas % 32, T = this.tonica;
        const [rd, tri] = this.acordes[compas % 4], raiz = T + rd;
        const tonosAc = tri === QUINTA ? [0, 7, 12, 13, 19, 24] : [0, tri[1], tri[2], 12, 12 + tri[1], 12 + tri[2]];
        const corte = c >= 29;
        if (!corte && b % 4 === 0) rumbleBombo(t, v, { f: 160, vol: 0.46, ret: 1.1, dur: 0.3 });
        if (b % 4 === 2) charles(t, { abierto: true, vol: 0.05, f: 8000, destino: v.bus });
        else charles(t, { vol: [0.026, 0.012, 0, 0.018][b % 4], f: 11000, destino: v.bus });
        if (c >= 4 && !corte && b % 2 === 0) ride(t, v, b % 4 === 2 ? 0.02 : 0.011);
        if (!corte && c >= 2 && (b === 4 || b === 12)) palmas(t, { vol: 0.09, destino: v.bus, rev: 0.75 });
        if (c >= 8 && !corte && (b === 3 || b === 11)) soplo({ f: 1200, dur: 0.06, vol: 0.045, q: 6, t: t, destino: v.bus, dist: 2, rev: 0.4 });
        // bajo de tres semicorcheas tras el bombo, en la raíz
        if (!corte && b % 4 !== 0) tono({ f: hz(raiz + 12), tipo: 'square', dur: dur * 0.8, vol: 0.05, filtro: 300 + 150 * v.lfo, q: 2, t: t, destino: v.pump });
        // ACID al frente todo el tema (en el corte, con eco)
        const n = this.acid[Math.floor(compas / 8) % 3][b];
        if (n) acid303(t, v, enEscala(raiz + 12 + n.d, T), n, dur, { vol: 0.095, filtro: 560, eco: corte ? 0.6 : 0.15 });
        // ARPEGIO agudo desde el compás 8, con eco
        if (c >= 8) { const pa = this.arps[Math.floor(compas / 16) % 2]; arp(t, v, raiz + 24 + tonosAc[pa[b]], dur, { vol: 0.05, filtro: 1000, eco: 0.4 }); }
        // GOLPES de sinte sincopados en la parte alta (16-28)
        if (c >= 16 && !corte && (b === 3 || b === 10)) stab(t, v, MENOR9.map((x) => raiz + 24 + x), { vol: 0.026, filtro: 900 + 1000 * v.lfo, eco: 0.5 });
        // PAD tenso en el corte
        if (corte && b === 0) pad(t, v, [raiz + 24, raiz + 25, raiz + 31], dur * 16, 0.016, 1200);
        if (b === 0 && compas % 8 === 0) dron(t, v, [T + 12, T + 19], dur * 16 * 8, 0.012);
        if (c === 29 && b === 0) soplo({ f: 250, f2: 8000, dur: dur * 48, vol: 0.07, q: 2.5, ataque: dur * 46, t: t, destino: v.bus });
        if (c === 0 && b === 0 && s > 0) soplo({ f: 7000, f2: 2000, dur: 2, vol: 0.06, q: 0.4, tipo: 'highpass', t: t, destino: v.bus, rev: 0.6 });
      },
    },
  };

  // ------------------------------------------------------------------ música grabada
  // Felix (24-dic): generar la música en directo cargaba mucho el navegador (cortes, distorsión, el tema de combate
  // que no sonaba). Ahora cada tema se graba una vez con la misma síntesis (SONIDO._grabar, ver pruebas/grabar_musica.js)
  // en un bucle de 32 compases y el juego solo reproduce ese bucle.
  // cada archivo lleva 1 s de margen a cada lado; el bucle va de 1 s a 1 s + dur
  const ARCHIVOS = { tablero: 'audio/tablero.mp3?v=1', combate: 'audio/combate.mp3?v=1' };
  const BUCLE = { tablero: 60 / 118 * 4 * 32, combate: 60 / 134 * 4 * 32 };
  const crudos = {}, buffers = {};
  Object.keys(ARCHIVOS).forEach((n) => {
    crudos[n] = (G.fetch ? fetch(ARCHIVOS[n]).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null) : Promise.resolve(null));
  });
  function decodificar() {
    Object.keys(ARCHIVOS).forEach((n) => {
      if (buffers[n]) return;
      buffers[n] = crudos[n].then((ab) => (ab ? new Promise((ok) => ctx.decodeAudioData(ab.slice(0), ok, () => ok(null))) : null));
    });
  }
  let actual = null, pendiente, fuente = null, pedido = null;
  function musica(nombre) {
    if (!listo()) { pendiente = nombre; if (ctx && ctx.state !== 'running' && !document.hidden && !conf.mudo) ctx.resume().catch(() => {}); return; }
    pendiente = undefined;
    if (nombre === pedido) return;
    pedido = nombre;
    const t = ctx.currentTime;
    if (fuente) { const f = fuente; f.g.gain.cancelScheduledValues(t); f.g.gain.setTargetAtTime(0.0001, t, 0.25); setTimeout(() => { try { f.src.stop(); } catch (e) { /* nada */ } f.g.disconnect(); }, 1600); }
    fuente = null; actual = null;
    if (!nombre || !ARCHIVOS[nombre]) return;
    buffers[nombre].then((buf) => {
      if (!buf || pedido !== nombre || !listo()) return;
      const t0 = ctx.currentTime;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(1, t0 + 0.5); g.connect(busMus);
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = 1; src.loopEnd = 1 + BUCLE[nombre]; src.connect(g); src.start(t0 + 0.02, 1);
      fuente = { src: src, g: g }; actual = { nombre: nombre };
    });
  }

  // graba un tema con la síntesis original en un OfflineAudioContext: 'compases' compases en bucle (la cola de
  // ecos y salas del final se suma al principio para que el bucle no tenga costura). Devuelve un AudioBuffer.
  async function grabar(nombre, compases, sr) {
    const OAC = G.OfflineAudioContext || G.webkitOfflineAudioContext;
    const tema = Object.assign({ nombre: nombre }, TEMAS[nombre]);
    const dur = 60 / tema.bpm / 4, pasos = compases * 16, colaPasos = 16 * 10;
    sr = sr || 44100;
    const guardado = [ctx, master, busM, busF, reverb, eco, retumbe, ruido, curvaSat, curvaDura];
    ctx = new OAC(2, Math.ceil(sr * dur * (pasos + colaPasos)), sr);
    try {
      construir();
      busM.gain.value = 1.3;
      const bus = ctx.createGain(); bus.gain.value = tema.vol || 1; bus.connect(busM);
      const pump = ctx.createGain(); pump.connect(bus);
      const rumble = ctx.createConvolver(); rumble.buffer = sala(2.4, 2.4);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 115; lp.Q.value = 1.2;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 36;
      const rg = ctx.createGain(); rg.gain.value = 0.55; rumble.connect(lp); lp.connect(hp); hp.connect(rg); rg.connect(pump);
      eco.delayTime.value = dur * tema.ecoT;
      const v = { bus: bus, pump: pump, rumble: rumble, lfo: 0,
        bombea(tt) { pump.gain.setValueAtTime(0.12, tt); pump.gain.setTargetAtTime(1, tt + 0.03, 0.09); } };
      for (let paso = 0; paso < pasos; paso++) {
        const compas = Math.floor(paso / 16);
        if (paso % 16 === 0) v.lfo = 0.5 - 0.5 * Math.cos(2 * Math.PI * (compas % 32) / 32);
        tema.paso(0.0 + paso * dur, paso, dur, v);
      }
      const buf = await ctx.startRendering();
      const n = Math.round(sr * dur * pasos), out = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: sr });
      for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c), o = out.getChannelData(c);
        o.set(d.subarray(0, n));
        for (let i = n; i < d.length; i++) o[(i - n) % n] += d[i];
      }
      return out;
    } finally {
      [ctx, master, busM, busF, reverb, eco, retumbe, ruido, curvaSat, curvaDura] = guardado;
    }
  }

  function ajustar(o) { Object.assign(conf, o); guardar(); aplicar(); if (ctx && !conf.mudo && ctx.state === 'suspended' && !document.hidden) ctx.resume(); }

  // si el navegador ya deja sonar sin un clic (por ejemplo, porque se ha jugado antes en esta web), la música del
  // menú empieza al cargar; si no, en el primer clic o tecla
  try { if (iniciar() && ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {}); } catch (e) { /* nada */ }
  G.SONIDO = { fx: fx, musica: musica, ajustar: ajustar, conf: conf, tema: () => (actual ? actual.nombre : pendiente || null), _grabar: grabar, _sonando: () => (fuente && actual ? actual.nombre : null) };
})(window);
