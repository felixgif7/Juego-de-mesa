// Sonido y música de SUBVEX, generados en el navegador con Web Audio (sin archivos de audio).
// SONIDO.fx(nombre, opciones) para efectos; SONIDO.musica('tablero' | 'combate' | null) para la música.
(function (G) {
  'use strict';
  const KEY = 'jdm-sonido';
  const conf = Object.assign({ musica: 0.55, efectos: 0.8, mudo: false }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
  const guardar = () => { try { localStorage.setItem(KEY, JSON.stringify(conf)); } catch (e) { /* sin almacenamiento */ } };

  let ctx = null, master, busM, busF, reverb, eco, ruido = null;
  const AC = G.AudioContext || G.webkitAudioContext;

  function iniciar() {
    if (ctx || !AC) return !!ctx;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
    master = ctx.createGain(); master.connect(comp);
    busM = ctx.createGain(); busF = ctx.createGain(); busM.connect(master); busF.connect(master);
    // reverberación sintética
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    reverb.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.32; reverb.connect(rg); rg.connect(master);
    // eco suave para la música
    eco = ctx.createDelay(1); eco.delayTime.value = 0.36; const fb = ctx.createGain(); fb.gain.value = 0.28; const ef = ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 2200;
    eco.connect(ef); ef.connect(fb); fb.connect(eco); const eg = ctx.createGain(); eg.gain.value = 0.35; ef.connect(eg); eg.connect(busM);
    ruido = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const nd = ruido.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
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

  // ------------------------------------------------------------------ piezas básicas
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function tono(o) {
    // o: {f, f2, tipo, t, dur, vol, ataque, destino, filtro, q, rev, det}
    const t = o.t != null ? o.t : ctx.currentTime, dur = o.dur || 0.2;
    const osc = ctx.createOscillator(); osc.type = o.tipo || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + dur);
    if (o.det) osc.detune.value = o.det;
    const g = ctx.createGain(); const at = o.ataque || 0.005;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.3, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let n = osc;
    if (o.filtro) { const fl = ctx.createBiquadFilter(); fl.type = o.filtroTipo || 'lowpass'; fl.frequency.setValueAtTime(o.filtro, t); if (o.filtro2) fl.frequency.exponentialRampToValueAtTime(o.filtro2, t + dur); fl.Q.value = o.q || 0.8; n.connect(fl); n = fl; }
    n.connect(g); g.connect(o.destino || busF);
    if (o.rev) { const r = ctx.createGain(); r.gain.value = o.rev; g.connect(r); r.connect(reverb); }
    if (o.eco) { const r = ctx.createGain(); r.gain.value = o.eco; g.connect(r); r.connect(eco); }
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  function soplo(o) {
    // ruido filtrado: golpes, roces, platos
    const t = o.t != null ? o.t : ctx.currentTime, dur = o.dur || 0.2;
    const src = ctx.createBufferSource(); src.buffer = ruido; src.playbackRate.value = o.vel || 1;
    const fl = ctx.createBiquadFilter(); fl.type = o.tipo || 'bandpass'; fl.frequency.setValueAtTime(o.f || 1200, t); if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + dur); fl.Q.value = o.q || 1;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.3, t + (o.ataque || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(o.destino || busF);
    if (o.rev) { const r = ctx.createGain(); r.gain.value = o.rev; g.connect(r); r.connect(reverb); }
    src.start(t, Math.random() * 0.8); src.stop(t + dur + 0.05);
  }

  // ------------------------------------------------------------------ efectos
  const FX = {
    clic() { tono({ f: 1500, f2: 900, tipo: 'triangle', dur: 0.05, vol: 0.08 }); },
    carta() { soplo({ f: 2600, f2: 5200, dur: 0.13, vol: 0.04, q: 0.7, tipo: 'highpass' }); tono({ f: 520, f2: 760, tipo: 'sine', dur: 0.09, vol: 0.04 }); },
    sel() { tono({ f: 660, tipo: 'triangle', dur: 0.09, vol: 0.12 }); tono({ f: 990, tipo: 'sine', dur: 0.12, vol: 0.05, t: ctx.currentTime + 0.03 }); },
    mover() {
      const t = ctx.currentTime;
      soplo({ f: 900, f2: 400, dur: 0.16, vol: 0.09, q: 0.6, t: t });
      tono({ f: 150, f2: 70, tipo: 'sine', dur: 0.16, vol: 0.32, t: t + 0.12 });
      soplo({ f: 2400, dur: 0.05, vol: 0.08, q: 2, t: t + 0.12 });
    },
    nopuede() { tono({ f: 180, f2: 150, tipo: 'square', dur: 0.14, vol: 0.05, filtro: 900 }); },
    turno() { const t = ctx.currentTime; [74, 81].forEach((m, k) => tono({ f: hz(m), tipo: 'sine', dur: 0.7, vol: 0.09, t: t + k * 0.11, rev: 0.5 })); },
    dado() { const t = ctx.currentTime; for (let k = 0; k < 7; k++) soplo({ f: 1800 + Math.random() * 1600, dur: 0.035, vol: 0.35, q: 3, t: t + k * 0.075 + Math.random() * 0.02 }); },
    dadoCae() { tono({ f: 140, f2: 80, dur: 0.18, vol: 0.3 }); soplo({ f: 2200, dur: 0.06, vol: 0.14, q: 2 }); },
    combate() {
      const t = ctx.currentTime;
      soplo({ f: 300, f2: 3000, dur: 0.5, vol: 0.12, q: 0.8, tipo: 'bandpass', ataque: 0.4, t: t });
      tono({ f: 55, f2: 38, tipo: 'sine', dur: 1.2, vol: 0.55, t: t + 0.45 });
      tono({ f: hz(50), tipo: 'sawtooth', dur: 1.4, vol: 0.12, filtro: 1400, filtro2: 200, t: t + 0.45, rev: 0.6 });
      tono({ f: hz(57), tipo: 'sawtooth', dur: 1.4, vol: 0.09, filtro: 1400, filtro2: 200, t: t + 0.45, det: 8 });
      soplo({ f: 5000, f2: 2000, dur: 1.4, vol: 0.12, q: 0.4, tipo: 'highpass', t: t + 0.45, rev: 0.6 });
    },
    ronda() { soplo({ f: 3200, dur: 0.04, vol: 0.07, q: 4 }); },
    ataque() { soplo({ f: 600, f2: 2600, dur: 0.18, vol: 0.13, q: 0.9 }); },
    golpe(o) {
      const k = Math.min(1, ((o && o.dano) || 30) / 80), t = ctx.currentTime;
      tono({ f: 120 + 40 * (1 - k), f2: 45, tipo: 'sine', dur: 0.25 + 0.2 * k, vol: 0.35 + 0.3 * k, t: t });
      soplo({ f: 1800, f2: 500, dur: 0.12 + 0.12 * k, vol: 0.22 + 0.15 * k, q: 0.7, t: t });
      tono({ f: 260, f2: 90, tipo: 'square', dur: 0.1, vol: 0.06 * (1 + k), filtro: 1600, t: t });
    },
    cura() { const t = ctx.currentTime; [76, 79, 84, 88].forEach((m, i) => tono({ f: hz(m), tipo: 'sine', dur: 0.5, vol: 0.08, t: t + i * 0.07, rev: 0.6 })); },
    inmune() { const t = ctx.currentTime; [1, 2.76, 5.4].forEach((r, i) => tono({ f: 420 * r, tipo: 'sine', dur: 0.8 / (i + 1), vol: 0.12 / (i + 1), t: t, rev: 0.5 })); soplo({ f: 4000, dur: 0.05, vol: 0.12, q: 2 }); },
    falla() { soplo({ f: 3000, f2: 500, dur: 0.3, vol: 0.3, q: 1.2 }); },
    ko() {
      const t = ctx.currentTime;
      tono({ f: 90, f2: 30, tipo: 'sine', dur: 1.1, vol: 0.6, t: t });
      tono({ f: hz(57), f2: hz(45), tipo: 'sawtooth', dur: 0.9, vol: 0.1, filtro: 1200, filtro2: 150, t: t, rev: 0.5 });
      soplo({ f: 900, f2: 120, dur: 0.9, vol: 0.25, q: 0.5, tipo: 'lowpass', t: t });
    },
    revela() { const t = ctx.currentTime; [69, 76, 81].forEach((m, i) => tono({ f: hz(m), tipo: 'triangle', dur: 0.6, vol: 0.07, t: t + i * 0.05, rev: 0.7 })); },
    huida() { soplo({ f: 400, f2: 4000, dur: 0.45, vol: 0.14, q: 0.8 }); },
    victoria() {
      const t = ctx.currentTime, notas = [[60, 0], [64, 0.14], [67, 0.28], [72, 0.42], [67, 0.62], [72, 0.76]];
      notas.forEach(([m, d]) => { tono({ f: hz(m), tipo: 'sawtooth', dur: 0.35, vol: 0.09, filtro: 2600, t: t + d, rev: 0.3 }); tono({ f: hz(m + 12), tipo: 'triangle', dur: 0.3, vol: 0.05, t: t + d }); });
      [60, 64, 67, 72, 76].forEach((m) => tono({ f: hz(m), tipo: 'sawtooth', dur: 2.2, vol: 0.06, filtro: 2400, filtro2: 600, ataque: 0.02, t: t + 0.95, rev: 0.6, det: (Math.random() - 0.5) * 12 }));
      tono({ f: hz(36), tipo: 'sine', dur: 2, vol: 0.4, t: t + 0.95 });
      soplo({ f: 6000, dur: 1.6, vol: 0.1, q: 0.3, tipo: 'highpass', t: t + 0.95, rev: 0.5 });
    },
    derrota() {
      const t = ctx.currentTime;
      [[64, 0], [63, 0.35], [62, 0.7], [57, 1.05]].forEach(([m, d], i) => tono({ f: hz(m), tipo: 'triangle', dur: i === 3 ? 1.8 : 0.45, vol: 0.12, t: t + d, rev: 0.6 }));
      tono({ f: hz(33), tipo: 'sine', dur: 2.2, vol: 0.35, t: t + 1.05 });
    },
  };
  function fx(nombre, o) {
    if (conf.mudo || !conf.efectos || !listo() || !FX[nombre]) return;
    try { FX[nombre](o); } catch (e) { /* un efecto que falla no debe parar el juego */ }
  }

  // ------------------------------------------------------------------ música generativa
  // cada tema: tempo, acordes (un compás cada uno, en midi) y cómo suena cada semicorchea
  const TEMAS = {
    tablero: {
      bpm: 76,
      acordes: [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59], [57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]],
      paso(t, s, ac, dur, bus) {
        const b = s % 16;
        if (b === 0) {
          ac.forEach((m, i) => tono({ f: hz(m), tipo: 'sawtooth', dur: dur * 16, vol: 0.05, ataque: dur * 5, filtro: 700, filtro2: 420, t: t, destino: bus, det: i * 5 - 5, rev: 0.4 }));
          tono({ f: hz(ac[0] - 24), tipo: 'triangle', dur: dur * 7, vol: 0.22, ataque: 0.02, t: t, destino: bus });
          tono({ f: 60, f2: 40, tipo: 'sine', dur: 0.35, vol: 0.18, t: t, destino: bus });
        }
        if (b === 8) tono({ f: hz(ac[0] - 24 + (Math.random() < 0.5 ? 7 : 0)), tipo: 'triangle', dur: dur * 7, vol: 0.18, ataque: 0.02, t: t, destino: bus });
        if (b % 2 === 0 && Math.random() < (b % 4 === 0 ? 0.55 : 0.3)) {
          const m = ac[Math.floor(Math.random() * 3)] + (Math.random() < 0.4 ? 12 : 0) + 12;
          tono({ f: hz(m), tipo: 'triangle', dur: 0.6, vol: 0.05, t: t, destino: bus, eco: 0.6, rev: 0.3 });
        }
        if (b === 12 && Math.random() < 0.5) soplo({ f: 5000, dur: 0.05, vol: 0.025, q: 3, t: t, destino: bus });
      },
    },
    combate: {
      bpm: 128,
      acordes: [[50, 53, 57], [50, 53, 57], [46, 50, 53], [48, 52, 55], [50, 53, 57], [50, 53, 57], [46, 50, 53], [45, 49, 52]],
      paso(t, s, ac, dur, bus) {
        const b = s % 16;
        // bombo, caja y charles
        if (b === 0 || b === 6 || b === 8 || (b === 14 && Math.random() < 0.5)) tono({ f: 110, f2: 42, tipo: 'sine', dur: 0.22, vol: 0.4, t: t, destino: bus });
        if (b === 4 || b === 12) { soplo({ f: 1800, dur: 0.16, vol: 0.14, q: 0.6, t: t, destino: bus, rev: 0.2 }); tono({ f: 200, f2: 150, tipo: 'triangle', dur: 0.08, vol: 0.08, t: t, destino: bus }); }
        if (b % 2 === 0) soplo({ f: 8000, dur: b % 4 === 2 ? 0.06 : 0.03, vol: 0.035, q: 1, tipo: 'highpass', t: t, destino: bus });
        // bajo ostinato
        if (b % 2 === 0) { const m = ac[0] - 24 + ([0, 0, 12, 0, 7, 0, 12, 10][b / 2] || 0); tono({ f: hz(m), tipo: 'sawtooth', dur: dur * 1.8, vol: 0.1, filtro: 520, q: 3, t: t, destino: bus }); }
        // golpes de acorde
        if (b === 0 || b === 3 || b === 10) ac.forEach((m, i) => tono({ f: hz(m + 12), tipo: 'sawtooth', dur: dur * 1.6, vol: 0.035, filtro: 2200, filtro2: 700, t: t, destino: bus, det: i * 6 - 6, rev: 0.25 }));
        // melodía tensa a ratos
        if ((b === 8 || b === 14) && Math.random() < 0.45) tono({ f: hz(ac[Math.floor(Math.random() * 3)] + 24), tipo: 'square', dur: dur * 3, vol: 0.025, filtro: 1800, t: t, destino: bus, eco: 0.5 });
      },
    },
  };
  let actual = null, pendiente, bus = null, paso = 0, prox = 0, reloj = null;
  function musica(nombre) {
    if (!listo()) { pendiente = nombre; return; }
    if (nombre === (actual && actual.nombre)) return;
    const t = ctx.currentTime;
    if (bus) { const viejo = bus; viejo.gain.setTargetAtTime(0.0001, t, 0.4); setTimeout(() => viejo.disconnect(), 2500); }
    bus = null; actual = null;
    if (!nombre || !TEMAS[nombre]) { clearInterval(reloj); reloj = null; return; }
    bus = ctx.createGain(); bus.gain.setValueAtTime(0.0001, t); bus.gain.exponentialRampToValueAtTime(1, t + 1.5); bus.connect(busM);
    actual = Object.assign({ nombre: nombre }, TEMAS[nombre]); paso = 0; prox = t + 0.1;
    if (!reloj) reloj = setInterval(programar, 50);
  }
  function programar() {
    if (!actual || !ctx || ctx.state !== 'running') return;
    const dur = 60 / actual.bpm / 4;
    if (prox < ctx.currentTime - 0.5) prox = ctx.currentTime + 0.05; // volvemos de una pausa
    while (prox < ctx.currentTime + 0.25) {
      const ac = actual.acordes[Math.floor(paso / 16) % actual.acordes.length];
      try { actual.paso(prox, paso, ac, dur, bus); } catch (e) { /* nada */ }
      paso++; prox += dur;
    }
  }

  function ajustar(o) { Object.assign(conf, o); guardar(); aplicar(); if (ctx && !conf.mudo && ctx.state === 'suspended' && !document.hidden) ctx.resume(); }

  G.SONIDO = { fx: fx, musica: musica, ajustar: ajustar, conf: conf, tema: () => (actual ? actual.nombre : pendiente || null) };
})(window);
