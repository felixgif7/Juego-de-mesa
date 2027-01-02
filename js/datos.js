// Datos de las 48 criaturas: fichas versión 8 (Definitiva.pdf) con los nombres de ataque de las cartas.
// kind: atk | heal | status | charge | copy | flee | board | sacrifice
// pw: potencia (PT); hits: golpes; acc: precisión sobre 6; el: 'T' (de tipo) | 'C' (común) | null (sin tipo)
// prio: prioridad; uses: usos máximos; eff: solo cuentan los usos con éxito; nm: nunca falla; sp: efecto especial
(function (G) {
  function M(name, kind, o) {
    o = o || {};
    return {
      name: name, kind: kind, pw: o.pw || 0, hits: o.hits || 1, acc: o.acc || 6, el: o.el === undefined ? null : o.el,
      prio: !!o.prio, gris: !!o.gris || o.el === 'C', uses: o.uses === undefined ? null : o.uses, eff: !!o.eff, nm: !!o.nm, sp: o.sp || null,
      heal: o.heal || 0, txt: o.txt || '', game: !!o.game, combate: !!o.combate
    };
  }
  const OSC = 'Oscuro', LUZ = 'Luz', AST = 'Astral', TER = 'Térmico', NAT = 'Naturaleza', ACU = 'Acuático';
  const ELEMS = [OSC, LUZ, AST, TER, NAT, ACU];
  // X > Y  =>  X es inmune a los ataques de tipo Y
  const BEATS = {}; BEATS[AST] = OSC; BEATS[OSC] = LUZ; BEATS[LUZ] = AST; BEATS[TER] = NAT; BEATS[NAT] = ACU; BEATS[ACU] = TER;

  function C(id, name, el, rol, hp, spd, ab, abTxt, moves, explorer) {
    return { id: id, name: name, el: el, rol: rol, hp: hp, spd: spd, ab: ab, abTxt: abTxt, moves: moves, explorer: !!explorer };
  }

  const CHARS = [
    // ---------------- OSCURO
    C('cambiaformas', 'Cambiaformas', OSC, 'Especial 1', null, null, 'transform',
      'Se transforma en el personaje al que se enfrenta copiando habilidad, ataques y estadísticas. No copia el grupo elemental.', []),
    C('alfred', 'Alfred', OSC, 'Explorador 5', 70, 50, 'board_reveal_leader', 'Al morir, revela la posición del líder enemigo.',
      [M('Dilema Sombrío', 'status', { sp: 'dilema', txt: 'Dos cartas, una gana y otra pierde. Alfred se queda una (mirando) y da la otra al rival, que decide si cambiar. Quien tenga la perdedora cae. Solo contra Oscuro y Luz, y nunca contra el líder.' }),
       M('Condena', 'atk', { pw: 30, el: 'C' })], true),
    C('ekim', 'Ekim', OSC, 'Explorador 7', 75, 105, 'acc_down5', 'Baja la precisión del rival a 5/6.',
      [M('Suplantación', 'board', { sp: 'suplantacion', combate: true, txt: 'Cambia la carta enemiga por otra. Un uso por combate.' }),
       M('Acecho', 'atk', { pw: 50, el: 'C' })], true),
    C('orbak', 'Orbak', OSC, 'Atacante 1', 30, 130, 'immob_immune', 'Inmune a inmovilizarse.',
      [M('Devorasombras', 'atk', { pw: 140, acc: 4, el: 'T' }), M('Exánime', 'atk', { pw: 30, el: 'C' })]),
    C('erebion', 'Erebion', OSC, 'Atacante 2', 45, 110, 'immob_immune', 'Inmune a inmovilizarse.',
      [M('Tinieblas', 'atk', { pw: 90, el: 'T' }), M('Apócrifo', 'atk', { pw: 40, hits: 2, acc: 5, el: 'C', txt: 'Golpea 2 veces, 5/6 cada golpe.' })]),
    C('ghular', 'Ghular', OSC, 'Tanque 1', 130, 30, 'regen20', 'Si se queda con 20 HP o menos, recupera toda la vida (un uso).',
      [M('Umbrocañón', 'atk', { pw: 35, el: 'T' }), M('Sepulcro', 'atk', { pw: 20, el: 'C', prio: true })]),
    C('vetal', 'Vetal', OSC, 'Mixto 2', 90, 80, 'immol_immune', 'Inmune a la inmolación.',
      [M('Penumbra', 'atk', { pw: 60, el: 'T' }), M('Opresión', 'atk', { pw: 25, hits: 2, el: 'C', txt: 'Dos golpes.' })]),
    C('lilith', 'Lilith', OSC, 'Mixto 1', 120, 5, 'copy', 'Imita la habilidad del rival.',
      [M('Maldición', 'atk', { pw: 25, hits: 2, el: 'T', txt: 'Dos golpes.' }), M('Sombra', 'copy', { gris: true, txt: 'Imita el movimiento que acaba de usar el rival.' })]),
    // ---------------- LUZ
    C('inti', 'Inti', LUZ, 'Tanque 2', 190, 10, 'invert', 'Los efectos de estado que usa el rival se invierten.',
      [M('Fulgor', 'atk', { pw: 25, el: 'C' }), M('Solsticio', 'heal', { acc: 3, uses: 2, eff: true, sp: 'half_max', txt: 'Cura la mitad de la vida máxima. 3/6 de precisión, 2 usos efectivos.' })]),
    C('khepri', 'Khepri', LUZ, 'Explorador 10', 40, 150, 'board_see_true_card', 'Nunca puede ser sorprendido por Ocultismo (ve la carta real).',
      [M('Epifanía', 'sacrifice', { sp: 'epifania', txt: 'Sacrifica esta pieza para revelar las cartas de todas las piezas enemigas adyacentes.' }),
       M('Pulso', 'atk', { pw: 30, el: 'C' })], true),
    C('danica', 'Danica', LUZ, 'Atacante 7', 50, 120, 'first_shot', 'Primer Disparo: su primer ataque del combate inflige 30 PT extra.',
      [M('Ascensión', 'atk', { pw: 60, el: 'T', nm: true, txt: 'Nunca falla.' }), M('Carnicería', 'atk', { pw: 50, el: 'C' })]),
    C('sunna', 'Sunna', LUZ, 'Atacante 3', 60, 110, 'status_immune', 'Inmune a movimientos de estado.',
      [M('Divinidad', 'atk', { pw: 75, el: 'T' }), M('Infinito', 'atk', { pw: 60, el: 'C' })]),
    C('zuyin', 'Zuyin', LUZ, 'Tanque 4', 120, 50, 'mirror', 'Espejo abstracto: los movimientos de estado rebotan al rival.',
      [M('Juicio Solar', 'atk', { pw: 35, el: 'T', sp: 'halfnext', txt: 'El siguiente ataque del rival hace la mitad de daño.' }),
       M('Alba', 'heal', { gris: true, acc: 4, uses: 2, eff: true, heal: 50, txt: 'Cura 50 HP. 4/6 de precisión, 2 usos efectivos.' })]),
    C('lampades', 'Lampades', LUZ, 'Mixto 3', 70, 100, 'acc_immune', 'Inmune a bajadas de precisión.',
      [M('Luminiscencia', 'atk', { pw: 80, acc: 5, el: 'T' }), M('Pulverización', 'atk', { pw: 55, el: 'C' })]),
    C('sango', 'Sango', LUZ, 'Especial 3', 70, 120, 'board_ocultismo', 'Ocultismo: al inicio del combate muestra otra carta escogida previamente.',
      [M('Eclipse', 'status', { uses: 1, sp: 'eclipse', txt: 'El rival no puede usar el movimiento elegido durante 2 turnos. Un uso.' }),
       M('Purga', 'atk', { pw: 50, el: 'C' })]),
    C('vayrion', 'Vayrion', LUZ, 'Especial 10', 80, 80, 'force_announce', 'Obliga al rival a escoger su movimiento por adelantado.',
      [M('Refracción', 'status', { el: 'T', uses: 1, sp: 'refraccion', txt: 'Bloquea el siguiente ataque recibido y baja la precisión del rival a 5/6. Un uso.' }),
       M('Golpe Aurora', 'atk', { pw: 60, el: 'C' })]),
    // ---------------- ASTRAL
    C('rahu', 'Rahu', AST, 'Mixto 8', 105, 40, 'reduce_first50', 'Reduce el primer ataque del rival en 50 PT.',
      [M('Cataclismo', 'atk', { el: 'T', sp: 'cataclismo', txt: 'Su potencia es su vida actual.' }),
       M('Génesis', 'heal', { gris: true, uses: 2, heal: 20, txt: 'Cura 20 HP. 2 usos.' })]),
    C('hyades', 'Hyades', AST, 'Mixto 7', 100, 75, 'nullify', 'Anula la habilidad del rival.',
      [M('Interferencia', 'atk', { pw: 40, el: 'T', sp: 'interf', txt: 'El rival no puede usar su movimiento 1 en su próximo turno.' }),
       M('Supresión', 'atk', { pw: 50, el: 'C' })]),
    C('nummo', 'Nummo', AST, 'Atacante 8', 60, 100, 'pierce', 'Ignora cualquier aumento de defensa o reducción de daño del rival.',
      [M('Supernova', 'atk', { pw: 60, el: 'T', sp: 'supernova', txt: 'Si el rival tiene más de 100 HP, hace 120 PT.' }),
       M('Devastación', 'atk', { pw: 50, el: 'C' })]),
    C('exaeld', 'Exaeld', AST, 'Tanque 8', 120, 55, 'last_breath', 'Último Aliento: si es derrotado, inflige 25 PT al rival.',
      [M('Contraquásar', 'atk', { pw: 30, el: 'T', sp: 'contraq', txt: 'Si ataca segundo, 60 PT.' }), M('Gravedad', 'atk', { pw: 40, el: 'C' })]),
    C('astrion', 'Astrion', AST, 'Especial 6', 60, 90, 'copy_regen', 'Si el rival regenera vida, este también.',
      [M('Díada', 'status', { el: 'T', prio: true, sp: 'diada', txt: 'Suma la vida de ambos y la reparte a partes iguales.' }),
       M('Descompresión', 'atk', { pw: 65, el: 'C' })]),
    C('hesper', 'Hesper', AST, 'Explorador 4', 90, 40, 'minus10', 'Baja 10 PT los ataques del rival.',
      [M('Conmutación', 'board', { sp: 'conmutacion', combate: true, txt: 'Cambia al rival por otra pieza enemiga a elección de Hesper. Un uso por combate.' }),
       M('Vórtice', 'atk', { gris: true, pw: 60, el: 'T' })], true),
    C('sukra', 'Sukra', AST, 'Explorador 8', 45, 135, 'board_card_x', 'Si gana el combate y el rival tiene la carta elegida antes de empezar, esa pieza cae (salvo que sea el líder).',
      [M('Centella', 'atk', { pw: 40, el: 'T', prio: true }), M('Huida', 'flee', { gris: true, txt: 'Abandona el combate y vuelve a una casilla de aparición libre.' })], true),
    C('chaak', 'Chaak', AST, 'Tanque 9', 160, 5, 'no_escape', 'El rival no puede huir ni ser intercambiado.',
      [M('Astrotaladro', 'atk', { pw: 45, el: 'T' }), M('Excavación', 'atk', { pw: 30, el: 'C' })]),
    // ---------------- TÉRMICO
    C('ifrit', 'Ifrit', TER, 'Atacante 4', 40, 140, 'half_common', 'Reduce a la mitad la PT de los movimientos comunes recibidos.',
      [M('Combustión', 'atk', { pw: 75, el: 'T', sp: 'acc5', txt: 'Baja la precisión del rival a 5/6.' }), M('Distorsión', 'atk', { pw: 60, el: 'C' })]),
    C('nusku', 'Nusku', TER, 'Atacante 6', 80, 85, 'growth', 'Su ataque aumenta 10 PT cada turno que pasa.',
      [M('Abrasión', 'atk', { pw: 75, el: 'T', sp: 'recoil20', txt: 'Recibe 20 de daño de retroceso.' }), M('Perforación', 'atk', { pw: 40, el: 'C' })]),
    C('giru', 'Giru', TER, 'Explorador 3', 30, 160, 'endure', 'Resiste el primer golpe y se queda a 1 HP.',
      [M('Entalpía de cenizas', 'board', { gris: true, sp: 'relevo', txt: 'Se debilita y entra en combate un aliado a elección.' }),
       M('Ascuas', 'atk', { pw: 20, el: 'T' })], true),
    C('volcuga', 'Volcuga', TER, 'Tanque 3', 130, 60, 'copy', 'Copia la habilidad del rival.',
      [M('Erupción', 'charge', { pw: 100, el: 'T', txt: 'Tarda un turno en cargar.' }), M('Colisión', 'atk', { pw: 40, el: 'C' })]),
    C('mahuika', 'Mahuika', TER, 'Especial 9', 60, 80, 'ruleta', 'Ruleta: elige un número; al inicio de cada turno tira el dado y, si sale, el rival se debilita.',
      [M('Dado candente', 'atk', { el: 'T', sp: 'dice20', txt: 'Daño = resultado del dado × 20.' }), M('Resonancia', 'atk', { pw: 30, el: 'C' })]),
    C('onibi', 'Onibi', TER, 'Mixto 6', 110, 70, 'double3', 'Si el combate dura más de dos turnos, su ataque se duplica.',
      [M('Abrasión', 'atk', { pw: 45, el: 'T' }), M('Resonancia', 'atk', { pw: 35, el: 'C' })]),
    C('agni', 'Agni', TER, 'Explorador 2', 50, 110, 'ignore_prio', 'Omite el efecto de prioridad de los movimientos del rival.',
      [M('Chaleco bomba', 'atk', { pw: 150, el: 'T', sp: 'suicide', txt: 'Se suicida al usar este movimiento.' }), M('Finta', 'atk', { pw: 20, el: 'C' })], true),
    C('atar', 'Atar', TER, 'Especial 5', 80, 70, 'board_ocultismo', 'Ocultismo: muestra otra carta preelegida al iniciar el combate.',
      [M('Humareda', 'status', { el: 'T', prio: true, sp: 'acc3', txt: 'Baja la precisión del rival a 1/2.' }), M('Sobrecarga', 'atk', { pw: 60, el: 'C' })]),
    // ---------------- NATURALEZA
    C('polevic', 'Polevic', NAT, 'Mixto 10', 90, 50, 'break_imm', 'Rompe la inmunidad, pero su ataque de tipo baja a 4/6 de precisión ante un tipo inmune.',
      [M('Maleza', 'atk', { pw: 60, el: 'T' }), M('Zarpazo', 'atk', { pw: 25, el: 'C', prio: true })]),
    C('yaksha', 'Yaksha', NAT, 'Atacante 9', 10, 150, 'evasion', 'Evasión: el rival debe sacar 4/6 para darle. Si le dan, muere.',
      [M('Saeta', 'atk', { pw: 105, el: 'T' }), M('Desgarro', 'atk', { pw: 20, el: 'C', prio: true })]),
    C('seki', 'Seki', NAT, 'Tanque 5', 150, 30, 'ignore', 'Ignora la habilidad del rival.',
      [M('Cañón floral', 'atk', { pw: 55, acc: 4, el: 'T' }), M('Placaje', 'atk', { pw: 20, el: 'C', prio: true })]),
    C('ovda', 'Ovda', NAT, 'Tanque 6', 160, 20, 'thorns', 'Cada vez que recibe un ataque común, el rival recibe 15 de daño.',
      [M('Espinazo', 'atk', { pw: 40, el: 'T' }), M('Punzada', 'atk', { pw: 30, el: 'C' })]),
    C('mavka', 'Mavka', NAT, 'Especial 4', 40, 90, 'prio_immune', 'Inmune a ataques de prioridad.',
      [M('Esporas', 'status', { el: 'T', prio: true, sp: 'esporas', txt: 'Inmoviliza 2 turnos; 1/6 de despertar en cada turno.' }), M('Danza floral', 'atk', { pw: 60, el: 'C' })]),
    C('naga', 'Naga', NAT, 'Explorador 6', 30, 100, 'first_hit_null', 'El primer golpe del rival no le afecta.',
      [M('Piedra, papel, tijera', 'status', { prio: true, sp: 'ppt', txt: 'Prioridad. Quien pierda cae. Solo contra Naturaleza y Acuático, y nunca contra el líder. Empate: se repite.' }),
       M('Huida', 'flee', { gris: true, txt: 'Abandona el combate y vuelve a una casilla de aparición libre.' })], true),
    C('pitsen', 'Pitsen', NAT, 'Mixto 9', 80, 60, 'heal_block', 'Si el rival tiene más HP que Pitsen, no puede usar movimientos de curación.',
      [M('Represalia', 'atk', { pw: 50, el: 'T', sp: 'represalia', txt: 'Si el rival derrotó a una pieza aliada en el turno anterior (tuyo o del rival), hace 100 PT.' }),
       M('Filo Nenúfar', 'atk', { pw: 40, el: 'C' })]),
    C('alux', 'Alux', NAT, 'Especial 2', 50, 60, 'type_shift', 'Si quiere, cambia de tipo al azar en cada ronda (tira el dado).',
      [M('Simbiosis', 'status', { prio: true, sp: 'simbiosis', txt: 'Intercambia la vida con el rival. Falla si Alux no está al 100 %.' }), M('Latigazos', 'atk', { pw: 50, el: 'C' })]),
    // ---------------- ACUÁTICO
    C('wagyla', 'Wagyla', ACU, 'Mixto 4', 40, 30, 'endure', 'Aguanta siempre el primer golpe.',
      [M('Vorágine', 'atk', { el: 'T', sp: 'voragine', txt: 'Devuelve ×2 la PT del ataque recibido en la ronda.' }), M('Embestida', 'atk', { pw: 50, el: 'C' })]),
    C('orochi', 'Orochi', ACU, 'Mixto 5', 90, 100, 'lucky', 'Afortunado: si el rival usa un ataque con dado de precisión, tira dos veces y se queda con el peor.',
      [M('Ruleta Fluvial', 'atk', { el: 'T', sp: 'evenodd80', txt: 'Tira un dado: par 80 PT, impar 0 PT.' }), M('Mordisco', 'atk', { pw: 50, el: 'C' })]),
    C('keto', 'Keto', ACU, 'Tanque 7', 130, 60, 'cap60', 'Recibe como máximo 60 de daño por turno.',
      [M('Marea Abisal', 'atk', { pw: 35, el: 'T' }), M('Espina Tóxica', 'atk', { pw: 20, el: 'C', sp: 'spd-50', txt: 'El rival pierde 50 SPD en este combate.' })]),
    C('luis', 'Luís', ACU, 'Explorador 1', 40, 70, 'endure', 'Aguante: resiste el primer golpe.',
      [M('Huida', 'flee', { txt: 'Abandona el combate y vuelve a una casilla de aparición libre.' }), M('Azote Tentáculo', 'atk', { pw: 40, el: 'C' })], true),
    C('kuragis', 'Kuragis', ACU, 'Especial 7', 90, 80, 'fury', 'Si el rival falla un ataque o usa un movimiento de carga, su ataque aumenta 40 PT.',
      [M('Rebobinar', 'status', { el: 'T', prio: true, sp: 'rebobinar', txt: 'El rival debe repetir el último movimiento que usó.' }), M('Laceración', 'atk', { pw: 60, el: 'C' })]),
    C('yara', 'Yara', ACU, 'Especial 8', 120, 70, 'drain', 'El rival pierde 10 HP al final de cada turno.',
      [M('Veneno paralizante', 'atk', { pw: 30, el: 'T', sp: 'skip_even', txt: 'Tira un dado: si sale par, el rival no ataca en su siguiente turno.' }), M('Latigazo', 'atk', { pw: 30, el: 'C' })]),
    C('tydrion', 'Tydrion', ACU, 'Atacante 5', 70, 95, 'lifesteal', 'Recupera el 50 % del daño infligido con ataques de tipo.',
      [M('Hidro Tajo', 'atk', { pw: 50, el: 'T' }), M('Guillotina', 'atk', { pw: 60, el: 'C' })]),
    C('nixie', 'Nixie', ACU, 'Explorador 9', 55, 120, 'board_mark', 'Marcaje: el rival no puede ocultarse ni cambiar de posición con aliados.',
      [M('Revelación', 'board', { gris: true, sp: 'revelacion', uses: 1, game: true, txt: 'Revela una carta del rival a tu elección. Un uso.' }), M('Corte Aleta', 'atk', { pw: 40, el: 'T' })], true),
  ];

  const BYID = {}; const BYNAME = {};
  CHARS.forEach(function (c) { BYID[c.id] = c; BYNAME[c.name] = c; });

  const ELEM_INFO = {
    'Oscuro': { slug: 'oscuro', color: '#5b3a8c', claro: '#cdb8ef' },
    'Luz': { slug: 'luz', color: '#d9a400', claro: '#ffe7a0' },
    'Astral': { slug: 'astral', color: '#2f62c9', claro: '#b8cdfa' },
    'Térmico': { slug: 'termico', color: '#d2481f', claro: '#ffc2a8' },
    'Naturaleza': { slug: 'naturaleza', color: '#2f8a3b', claro: '#b9e6bd' },
    'Acuático': { slug: 'acuatico', color: '#0f8fa8', claro: '#a9e4ef' },
  };

  const API = { CHARS: CHARS, BYID: BYID, BYNAME: BYNAME, ELEMS: ELEMS, BEATS: BEATS, ELEM_INFO: ELEM_INFO };
  G.DATOS = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
