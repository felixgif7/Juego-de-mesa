// Traducción al inglés de SUBVEX. Los nombres de criaturas no se traducen; los de los ataques, igual que en las cartas en inglés (img/cartas/en).
(function (I) {
  'use strict';
  if (!I || I.lang !== 'en') return;
  const X = I.exact, P = I.patrones;
  const sub = (s) => I.t(s);
  const ex = (o) => Object.assign(X, o);
  const pat = (re, rep) => P.push([re, rep]);

  // ---------------------------------------------------------------- nombres de ataques (se cambian al final, en cualquier frase)
  I.nombres({"Abrasión": "Abrasion", "Acecho": "Stalk", "Alba": "Dawn", "Apócrifo": "Apocrypha", "Ascensión": "Ascension", "Ascuas": "Embers", "Astrotaladro": "Astro-Drill", "Azote Tentáculo": "Tentacle Lash", "Carnicería": "Carnage", "Cataclismo": "Cataclysm", "Cañón floral": "Floral Cannon", "Centella": "Spark", "Chaleco bomba": "Bomb Vest", "Colisión": "Collision", "Combustión": "Combustion", "Condena": "Doom", "Conmutación": "Commutation", "Contraquásar": "Counterquasar", "Corte Aleta": "Fin Slash", "Dado candente": "Blazing Die", "Danza floral": "Floral Dance", "Descompresión": "Decompression", "Desgarro": "Rend", "Devastación": "Devastation", "Devorasombras": "Shadow Eater", "Dilema Sombrío": "Grim Dilemma", "Distorsión": "Distortion", "Divinidad": "Divinity", "Díada": "Dyad", "Embestida": "Ram", "Entalpía de cenizas": "Enthalpy of ashes", "Epifanía": "Epiphany", "Erupción": "Eruption", "Espina Tóxica": "Toxic Spine", "Espinazo": "Backbone", "Esporas": "Spores", "Excavación": "Excavation", "Exánime": "Lifeless", "Filo Nenúfar": "Lily Blade", "Finta": "Feint", "Fulgor": "Radiance", "Golpe Aurora": "Aurora Strike", "Gravedad": "Gravity", "Guillotina": "Guillotine", "Génesis": "Genesis", "Hidro Tajo": "Hydro-Slash", "Huida": "Escape", "Humareda": "Smokescreen", "Infinito": "Infinity", "Interferencia": "Interference", "Juicio Solar": "Solar Judgment", "Laceración": "Laceration", "Latigazo": "Whiplash", "Latigazos": "Lashes", "Luminiscencia": "Luminescence", "Maldición": "Curse", "Maleza": "Brambles", "Marea Abisal": "Abyssal Tide", "Mordisco": "Bite", "Opresión": "Oppression", "Perforación": "Piercing", "Piedra, papel, tijera": "Rock, paper, scissors", "Placaje": "Tackle", "Pulso": "Pulse", "Pulverización": "Pulverise", "Punzada": "Stab", "Purga": "Purge", "Rebobinar": "Rewind", "Refracción": "Refraction", "Represalia": "Retaliation", "Resonancia": "Resonance", "Revelación": "Revelation", "Ruleta Fluvial": "River Roulette", "Saeta": "Bolt", "Sepulcro": "Sepulchre", "Simbiosis": "Symbiosis", "Sobrecarga": "Overload", "Solsticio": "Solstice", "Sombra": "Shadow", "Suplantación": "Impersonation", "Supresión": "Suppression", "Tinieblas": "Darkness", "Umbrocañón": "Umbracannon", "Veneno paralizante": "Paralysing Venom", "Vorágine": "Maelstrom", "Vórtice": "Vortex", "Zarpazo": "Claw Swipe", "Ocultismo": "Occultism"});

  // ---------------------------------------------------------------- vocabulario
  const EL = { Oscuro: 'Dark', Luz: 'Light', Astral: 'Astral', 'Térmico': 'Thermal', Naturaleza: 'Nature', 'Acuático': 'Aquatic' };
  const ROL = { Especial: 'Special', Explorador: 'Scout', Atacante: 'Attacker', Tanque: 'Tank', Mixto: 'Hybrid' };
  ex(EL);
  const el = (s) => EL[s] || s;
  // nombres de jugador por defecto
  ex({ 'Jugador 1': 'Player 1', 'Jugador 2': 'Player 2', 'Jugador': 'Player', 'Máquina': 'Computer', 'la máquina': 'the computer' });
  const J = (s) => X[s] || s;

  // ---------------------------------------------------------------- habilidades y descripciones de ataques (datos.js)
  ex({
    'Se transforma en el personaje al que se enfrenta copiando habilidad, ataques y estadísticas. No copia el grupo elemental.': 'Transforms into the creature it faces, copying its ability, attacks and stats. It does not copy the element.',
    'Al morir, revela la posición del líder enemigo.': 'When it falls, it reveals where the enemy leader is.',
    'Dos cartas, una gana y otra pierde. Alfred se queda una (mirando) y da la otra al rival, que decide si cambiar. Quien tenga la perdedora cae. Solo contra Oscuro y Luz, y nunca contra el líder.': 'Two cards: one wins and one loses. Alfred keeps one (after looking) and hands the other to the rival, who decides whether to swap. Whoever holds the losing card falls. Only against Dark and Light, and never against the leader.',
    'Baja la precisión del rival a 5/6.': "Lowers the rival's accuracy to 5/6.",
    'Cambia la carta enemiga por otra. Un uso por combate.': 'Swaps the enemy card for another one. Once per combat.',
    'Inmune a bajadas de precisión.': 'Immune to accuracy drops.',
    'Inmune a inmovilizarse.': 'Cannot be immobilised.',
    'Golpea 2 veces, 5/6 cada golpe.': 'Hits twice, 5/6 each hit.',
    'Si se queda con 20 HP o menos, recupera toda la vida (un uso).': 'If it drops to 20 HP or less, it recovers all its HP (once).',
    'Inmune a la inmolación.': 'Immune to self-destruct attacks.',
    'Dos golpes.': 'Two hits.',
    'Imita la habilidad del rival.': "Copies the rival's ability.",
    'Imita el movimiento que acaba de usar el rival.': 'Copies the move the rival just used.',
    'Los efectos de estado que usa el rival se invierten.': "The rival's status effects are turned back on it.",
    'Cura la mitad de la vida máxima. 3/6 de precisión, 2 usos efectivos.': 'Heals half of max HP. 3/6 accuracy, 2 successful uses.',
    'Nunca puede ser sorprendido por Ocultismo (ve la carta real).': 'Never fooled by Ocultismo (sees the real card).',
    'Sacrifica esta pieza para revelar las cartas de todas las piezas enemigas adyacentes.': 'Sacrifices this piece to reveal the cards of every adjacent enemy piece.',
    'Primer Disparo: su primer ataque del combate inflige 30 PT extra.': 'First Shot: its first attack in a combat deals 30 extra PT.',
    'Nunca falla.': 'Never misses.',
    'Inmune a movimientos de estado.': 'Immune to status moves.',
    'Espejo abstracto: los movimientos de estado rebotan al rival.': 'Abstract mirror: status moves bounce back to the rival.',
    'El siguiente ataque del rival hace la mitad de daño.': "The rival's next attack deals half damage.",
    'Cura 50 HP. 4/6 de precisión, 2 usos efectivos.': 'Heals 50 HP. 4/6 accuracy, 2 successful uses.',
    'Ocultismo: al inicio del combate muestra otra carta escogida previamente.': 'Ocultismo: at the start of combat it shows another card chosen beforehand.',
    'El rival no puede usar el movimiento elegido durante 2 turnos. Un uso.': 'The rival cannot use the chosen move for 2 turns. One use.',
    'Obliga al rival a escoger su movimiento por adelantado.': 'Forces the rival to pick its move in advance.',
    'Bloquea el siguiente ataque recibido y baja la precisión del rival a 5/6. Un uso.': "Blocks the next attack received and lowers the rival's accuracy to 5/6. One use.",
    'Reduce el primer ataque del rival en 50 PT.': "Reduces the rival's first attack by 50 PT.",
    'Su potencia es su vida actual.': 'Its power equals its current HP.',
    'Cura 20 HP. 2 usos.': 'Heals 20 HP. 2 uses.',
    'Anula la habilidad del rival.': "Cancels the rival's ability.",
    'El rival no puede usar su movimiento 1 en su próximo turno.': 'The rival cannot use its move 1 on its next turn.',
    'Ignora cualquier aumento de defensa o reducción de daño del rival.': "Ignores any defence boost or damage reduction of the rival.",
    'Si el rival tiene más de 100 HP, hace 120 PT.': 'If the rival has more than 100 HP, it deals 120 PT.',
    'Último Aliento: si es derrotado, inflige 25 PT al rival.': 'Last Breath: if defeated, it deals 25 PT to the rival.',
    'Si ataca segundo, 60 PT.': 'If it attacks second, 60 PT.',
    'Si el rival regenera vida, este también.': 'If the rival regenerates HP, so does this one.',
    'Suma la vida de ambos y la reparte a partes iguales.': 'Adds up both HP totals and splits them evenly.',
    'Baja 10 PT los ataques del rival.': "Lowers the rival's attacks by 10 PT.",
    'Cambia al rival por otra pieza enemiga a elección de Hesper. Un uso por combate.': 'Swaps the rival for another enemy piece of Hesper\'s choice. Once per combat.',
    'Si gana el combate y el rival tiene la carta elegida antes de empezar, esa pieza cae (salvo que sea el líder).': 'If it wins the combat and the rival has the card chosen before the game, that piece falls (unless it is the leader).',
    'Abandona el combate y vuelve a una casilla de aparición libre.': 'Leaves the combat and returns to a free spawn square.',
    'El rival no puede huir ni ser intercambiado.': 'The rival cannot flee or be swapped.',
    'Reduce a la mitad la PT de los movimientos comunes recibidos.': 'Halves the PT of common moves received.',
    'Su ataque aumenta 10 PT cada turno que pasa.': 'Its attack grows by 10 PT every turn.',
    'Recibe 20 de daño de retroceso.': 'Takes 20 recoil damage.',
    'Resiste el primer golpe y se queda a 1 HP.': 'Survives the first hit with 1 HP.',
    'Se debilita y entra en combate un aliado a elección.': 'Faints and an ally of your choice enters the combat.',
    'Copia la habilidad del rival.': "Copies the rival's ability.",
    'Tarda un turno en cargar.': 'Takes one turn to charge.',
    'Ruleta: elige un número; al inicio de cada turno tira el dado y, si sale, el rival se debilita.': 'Roulette: pick a number; at the start of every turn roll the die and, if it comes up, the rival faints.',
    'Daño = resultado del dado × 20.': 'Damage = die roll × 20.',
    'Si el combate dura más de dos turnos, su ataque se duplica.': 'If the combat lasts more than two turns, its attack doubles.',
    'Omite el efecto de prioridad de los movimientos del rival.': "Ignores the priority of the rival's moves.",
    'Se suicida al usar este movimiento.': 'Destroys itself when using this move.',
    'Ocultismo: muestra otra carta preelegida al iniciar el combate.': 'Ocultismo: shows another card chosen beforehand at the start of combat.',
    'Baja la precisión del rival a 1/2.': "Lowers the rival's accuracy to 1/2.",
    'Rompe la inmunidad, pero su ataque de tipo baja a 4/6 de precisión ante un tipo inmune.': 'Breaks immunity, but its type attack drops to 4/6 accuracy against an immune type.',
    'Evasión: el rival debe sacar 4/6 para darle. Si le dan, muere.': 'Evasion: the rival needs a 4/6 roll to hit it. If hit, it dies.',
    'Ignora la habilidad del rival.': "Ignores the rival's ability.",
    'Cada vez que recibe un ataque común, el rival recibe 15 de daño.': 'Every time it takes a common attack, the rival takes 15 damage.',
    'Inmune a ataques de prioridad.': 'Immune to priority attacks.',
    'Inmoviliza 2 turnos; 1/6 de despertar en cada turno.': 'Immobilises for 2 turns; 1/6 chance to wake up each turn.',
    'El primer golpe del rival no le afecta.': "The rival's first hit does not affect it.",
    'Prioridad. Quien pierda cae. Solo contra Naturaleza y Acuático, y nunca contra el líder. Empate: se repite.': 'Priority. The loser falls. Only against Nature and Aquatic, and never against the leader. Draw: play again.',
    'Si el rival tiene más HP que Pitsen, no puede usar movimientos de curación.': 'If the rival has more HP than Pitsen, it cannot use healing moves.',
    'Si el rival derrotó a una pieza aliada en el turno anterior (tuyo o del rival), hace 100 PT.': 'If the rival defeated an allied piece last turn (yours or theirs), it deals 100 PT.',
    'Represalia: una pieza aliada cayó hace poco y pega el doble.': 'Represalia: an allied piece fell recently, so it hits twice as hard.',
    'Si quiere, cambia de tipo al azar en cada ronda (tira el dado).': 'If it wants, it changes type at random each round (rolls the die).',
    'Intercambia la vida con el rival. Falla si Alux no está al 100 %.': 'Swaps HP with the rival. Fails if Alux is not at 100 %.',
    'Aguanta siempre el primer golpe.': 'Always survives the first hit.',
    'Devuelve ×2 la PT del ataque recibido en la ronda.': 'Returns ×2 the PT of the attack received this round.',
    'Afortunado: si el rival usa un ataque con dado de precisión, tira dos veces y se queda con el peor.': 'Lucky: if the rival uses an attack with an accuracy roll, it rolls twice and keeps the worse result.',
    'Tira un dado: par 80 PT, impar 0 PT.': 'Rolls a die: even 80 PT, odd 0 PT.',
    'Recibe como máximo 60 de daño por turno.': 'Takes at most 60 damage per turn.',
    'El rival pierde 50 SPD en este combate.': 'The rival loses 50 SPD for this combat.',
    'Aguante: resiste el primer golpe.': 'Endurance: survives the first hit.',
    'Si el rival falla un ataque o usa un movimiento de carga, su ataque aumenta 40 PT.': 'If the rival misses an attack or uses a charging move, its attack grows by 40 PT.',
    'El rival debe repetir el último movimiento que usó.': 'The rival must repeat the last move it used.',
    'El rival pierde 10 HP al final de cada turno.': 'The rival loses 10 HP at the end of each turn.',
    'Tira un dado: si sale par, el rival no ataca en su siguiente turno.': 'Rolls a die: on an even roll, the rival cannot attack on its next turn.',
    'Recupera el 50 % del daño infligido con ataques de tipo.': 'Recovers 50 % of the damage dealt with type attacks.',
    'Marcaje: el rival no puede ocultarse ni cambiar de posición con aliados.': 'Marking: the rival cannot hide or swap places with allies.',
    'Revela una carta del rival a tu elección. Un uso.': 'Reveals one rival card of your choice. One use.',
  });

  // etiquetas de ataque: «(75 PT, de tipo, prioridad): texto»
  const TAG = { 'de tipo': 'type', 'común': 'common', 'prioridad': 'priority', 'hasta aquí': 'up to here', 'uso único': 'single use', 'dado × 20': 'die × 20', 'par 80 / impar 0': 'even 80 / odd 0', '×2 lo recibido': '×2 damage taken' };
  const tag = (t) => TAG[t] || t.replace(/^(\d+) uso(?:\(s\)|s)?$/, (m, n) => n + (n === '1' ? ' use' : ' uses'));
  pat(/^\(([^()]*)\)(?::\s*([\s\S]*))?$/, (m, tags, txt) => '(' + tags.split(', ').map(tag).join(', ') + ')' + (txt ? ': ' + sub(txt) : ''));
  pat(/^:\s*([\s\S]+)$/, (m, txt) => ': ' + sub(txt));
  // «Acuático · Atacante 5 · HP 70 · SPD 95»
  pat(/^(Oscuro|Luz|Astral|Térmico|Naturaleza|Acuático) · (Especial|Explorador|Atacante|Tanque|Mixto)( \d+)?([\s\S]*)$/, (m, e, r, n, rest) => el(e) + ' · ' + ROL[r] + (n || '') + rest.replace(/ · caída/, ' · fallen'));
  pat(/^(Especial|Explorador|Atacante|Tanque|Mixto)( \d+)?$/, (m, r, n) => ROL[r] + (n || ''));
  pat(/^Copia: ([\s\S]+)$/, (m, t) => 'Copied: ' + sub(t));
  pat(/^Ahora es ([\s\S]+)$/, (m, t) => 'Now ' + el(t));

  // ---------------------------------------------------------------- portada, ajustes y pantallas fijas (index.html)
  ex({
    'SUBVEX: versión digital jugable de un juego de mesa de estrategia para dos jugadores en el mismo dispositivo. Cada jugador forma un ejército de 16 criaturas de 48, esconde a su líder y mueve piezas por un tablero circular de seis anillos; al chocar dos piezas hay un combate por turnos con vida, velocidad, ataques y habilidades. Recuerda a un ajedrez con combates estilo Pokémon.': 'SUBVEX: a playable digital strategy board game for two players.',
    '48 criaturas,': '48 creatures,',
    'un líder secreto': 'one secret leader',
    'Versión digital del juego de mesa SUBVEX. Forma tu ejército, esconde a tu líder y derrota al del rival. Juega contra la máquina, contra otra persona en el mismo dispositivo o online.': 'The digital version of the SUBVEX board game. Build your army, hide your leader and defeat your rival\'s. Play against the computer, against someone on the same device, or online.',
    'Partida a dos jugadores': 'Two-player game',
    'Jugar contra la máquina': 'Play against the computer',
    'Jugar online': 'Play online',
    'Partida rápida (ejércitos al azar)': 'Quick game (random armies)',
    'Tutorial guiado': 'Guided tutorial',
    'Volver a la sala online': 'Back to the online room',
    'Continuar la partida guardada': 'Continue saved game',
    'Ajustes': 'Settings',
    'Tablero': 'Board',
    'Piezas': 'Pieces',
    'Grafito y plata': 'Graphite and silver',
    'Taupe y gris': 'Taupe and grey',
    'Metal claro y oscuro': 'Light and dark metal',
    'Marfil y ébano': 'Ivory and ebony',
    'Información oculta': 'Hidden information',
    'Pantalla de cambio de turno, para no ver las cartas del rival': "Turn-change screen, so you don't see your rival's cards",
    'Modo prueba: ver todas las cartas (para jugar solo)': 'Test mode: show every card (for playing alone)',
    'Sonido': 'Sound',
    'Música': 'Music',
    'Efectos': 'Effects',
    'También puedes silenciarlo todo con el botón del altavoz, abajo a la izquierda.': 'You can also mute everything with the speaker button at the bottom left.',
    'Atajos de teclado': 'Keyboard shortcuts',
    'Elegir tu pieza siguiente y ver sus destinos (': 'Choose your next piece and see its destinations (',
    ', la anterior) ·': ', the previous one) ·',
    'recorrerlos e': 'go through them and',
    'mover': 'move',
    'Deshacer el primer movimiento del turno ·': 'Undo the first move of the turn ·',
    'Terminar el turno': 'End the turn',
    'Mayús': 'Shift',
    'Modo zurdo: los botones de la partida, a la izquierda': 'Left-handed mode: game buttons on the left',
    'Elegir el primer o segundo ataque de la carta': "Pick the card's first or second attack",
    'Saltar la animación, continuar o aceptar': 'Skip the animation, continue or accept',
    'Cerrar o cancelar la selección': 'Close or cancel the selection',
    'Ver tu ejército como mano ·': 'See your army as a hand ·',
    'recorrerla': 'browse it',
    'Silenciar o activar el sonido': 'Mute or unmute the sound',
    'Espacio': 'Space',
    'Idioma': 'Language', 'Idioma · Language': 'Language · Idioma',
    'Ejército': 'Army',
    'Al azar': 'Random', 'Todos': 'All', 'Pensando': 'Thinking', 'Terminar': 'Finish', 'de tipo': 'type', 'listo': 'ready', 'par': 'even', 'impar': 'odd', 'prioridad': 'priority', 'uso único': 'single use', 'Bienvenido': 'Welcome', 'Turnos': 'Turns',
    'Vaciar': 'Clear',
    'Listo': 'Done',
    'Nombre': 'Name',
    'Mis ejércitos': 'My armies',
    'elige 16 criaturas': 'pick 16 creatures',
    'El número de cada hueco es el de la pieza. Pulsa dos huecos para cambiarlos de sitio y la corona para elegir al líder. La pieza 1 empieza a tu izquierda.': "Each slot's number is the piece's number. Tap two slots to swap them, and the crown to choose your leader. Piece 1 starts on your left.",
    'Pasa el cursor por encima de una carta (o tócala) para verla entera.': 'Hover over a card (or tap it) to see it whole.',
    '¿Quién empieza?': 'Who goes first?',
    'Cambio de turno': 'Turn change',
    'Ya lo tengo': 'Got it',
    'Tu ejército': 'Your army',
    'Ver como mano': 'See as hand',
    'Ver mi ejército como mano': 'See my army as a hand',
    'Lo que sabes del rival': 'What you know about your rival',
    'Registro': 'Log',
    'Pasar turno': 'Pass turn', 'Terminar turno': 'End turn',
    'Puedes mover otra pieza distinta o terminar el turno.': 'You can move another, different piece or end your turn.',
    'Vista 2D': '2D view',
    'Vista 3D': '3D view',
    'Menú': 'Menu',
    'Abandonar': 'Resign',
    'Centrar vista': 'Recenter view',
    'Volver a la vista desde tu lado': 'Back to the view from your side',
    'Tablero': 'Board',
    'Tablero en 3D. Arrastra para girarlo y usa la rueda o pellizca para acercarte.': 'Board in 3D. Drag to rotate it and use the wheel or pinch to zoom.',
    'Combate': 'Combat',
    'Cerrar': 'Close',
    'Silenciar (S)': 'Mute (S)',
    'Activar el sonido (S)': 'Unmute (S)',
    'Silenciar el sonido': 'Mute the sound',
    'Aspecto de la web': 'Appearance',
    'Claro': 'Light',
    'Oscuro': 'Dark',
    'Modo claro / oscuro': 'Light / dark mode',
    'Cambiar entre modo claro y oscuro': 'Switch between light and dark mode',
    'Pasar al modo oscuro': 'Switch to dark mode',
    'Pasar al modo claro': 'Switch to light mode',
  });

  // ---------------------------------------------------------------- interfaz (ui.js)
  ex({
    'Pasa el ratón o desliza el dedo por la carta para leer la letra pequeña.': 'Hover or slide your finger over the card to read the small print.',
    'Elige la dificultad. Después formarás tu ejército (o lo cargas de «Mis ejércitos»); la máquina forma el suyo (al azar en fácil y normal; con sus mejores cartas en difícil) y esconde a su líder.': 'Choose the difficulty. Then you build your army (or load one from «My armies»); the computer builds its own (random on easy and normal, with its best cards on hard) and hides its leader.',
    'Fácil': 'Easy', 'Normal': 'Normal', 'Difícil': 'Hard', 'Maestra': 'Master', 'Ha aprendido sola, jugando miles de partidas.': 'Taught itself by playing thousands of games.', 'Cargando…': 'Loading…', 'No se ha podido cargar. Vuelve a intentarlo.': 'Could not load. Try again.',
    'Simula cada combate antes de decidir y forma un ejército fuerte.': 'Simulates every fight before deciding and builds a strong army.',
    'Se despista a menudo. Para aprender.': 'Often gets distracted. Good for learning.',
    'Calcula sus ataques y protege a su líder.': 'Plans its attacks and protects its leader.',
    'Mi ejército también al azar (empezar ya)': 'Random army for me too (start now)',
    'vacío': 'empty',
    'Elegir líder': 'Choose leader', 'Líder': 'Leader', 'Quitar': 'Remove', 'Ver la carta': 'See the card',
    'elige a tu líder con la corona': 'choose your leader with the crown',
    'ejército listo': 'army ready',
    'No se pudo guardar tu ejército. Inténtalo otra vez.': "Your army couldn't be saved. Try again.",
    'Pasa el dispositivo al segundo jugador para que forme su ejército sin que el primero lo vea.': 'Hand the device to the second player so they can build their army without the first one seeing it.',
    'Preparación': 'Setup',
    'Espacio libre': 'Empty slot',
    'Usar este ejército': 'Use this army',
    'Completa los 16 y elige líder para guardarlo': 'Fill all 16 and choose a leader to save it',
    'Sobrescribir con el actual': 'Overwrite with the current one',
    'Guardar el actual aquí': 'Save the current one here',
    'Borrar': 'Delete',
    'Para guardar el ejército actual, completa los 16 huecos y elige a tu líder.': 'To save the current army, fill the 16 slots and choose your leader.',
    'Nombre del ejército': 'Army name',
    'Se borrará este ejército guardado.': 'This saved army will be deleted.',
    'Cancelar': 'Cancel', 'Entendido': 'Got it', 'Guardar': 'Save', 'Seguir': 'Continue',
    'Par': 'Even', 'Impar': 'Odd',
    '¡Acierta!': 'Correct!', 'Falla.': 'Wrong.',
    'Empezar la partida': 'Start the game',
    'Tu turno': 'Your turn',
    'Turno de la máquina': "Computer's turn",
    '♛ Es el líder': '♛ It is the leader',
    'No es el líder': 'Not the leader',
    '¿Líder? No lo sabes': "Leader? You don't know",
    'Vista en combate': 'Seen in combat',
    '(puede ser falsa)': '(may be fake)',
    'Carta desconocida': 'Unknown card',
    'Caída': 'Fallen', 'Caído': 'Fallen',
    'Tu líder ha llegado al centro': 'Your leader has reached the centre',
    'Puedes resucitar una criatura caída (una sola vez por partida). Volverá a tu zona de aparición con toda su vida.': 'You can revive a fallen creature (only once per game). It returns to your spawn zone with full HP.',
    'No resucitar ahora': 'Not now',
    'Revelación': 'Revelación',
    'Partida terminada': 'Game over',
    'Tu rival está conectado': 'Your rival is connected',
    'Tu rival no tiene la partida abierta ahora': "Your rival doesn't have the game open right now",
    'común': 'common',
    'Pulsa una de tus piezas para ver su carta y moverla. Los puntos verdes son casillas libres y los círculos rojos, combates.': 'Tap one of your pieces to see its card and move it. Green dots are free squares and red circles are combats.',
    'Copia al rival': 'Copies the rival', 'copia al rival': 'copies the rival',
    'Habilidad:': 'Ability:',
    'Carta oculta': 'Hidden card', 'Reverso de la carta': 'Card back', 'Cerrar la mano': 'Close the hand',
    'Sabes que no es el líder.': 'You know it is not the leader.',
    'Todavía no sabes qué criatura es.': "You don't know which creature it is yet.",
    '♛ Es el líder rival': "♛ It is the rival's leader",
    'Revelación: pulsa la pieza enemiga cuya carta quieres ver.': 'Revelación: tap the enemy piece whose card you want to see.',
    'Sacrificar a Khepri': 'Sacrifice Khepri',
    'No había piezas enemigas al lado.': 'There were no enemy pieces next to it.',
    'Abandonar la partida': 'Resign the game',
    'Seguir jugando': 'Keep playing',
    'Gana la máquina': 'The computer wins',
    '¡Has ganado!': 'You win!',
    'Empate': 'Draw',
    'derrotas causadas': 'defeats dealt',
    'El tablero muestra ahora todas las cartas.': 'The board now shows every card.',
    'Ver el tablero': 'See the board',
    'Nueva partida': 'New game',
    'No usar prioridad': "Don't use priority",
    'Esperar': 'Wait',
    'No tienes ninguna casilla de aparición libre a la que huir.': 'You have no free spawn square to flee to.',
    'Inmovilizado': 'Immobilised',
    'Cargando': 'Charging',
    'Ataque 1 bloqueado': 'Attack 1 blocked',
    'No puede atacar': 'Cannot attack',
    'Refracción': 'Refracción',
    'Próximo ataque a la mitad': 'Next attack halved',
    'Habilidad anulada': 'Ability cancelled',
    'Saltar animación ›': 'Skip animation ›',
    '¡FALLA!': 'MISS!', 'INMUNE': 'IMMUNE', 'K.O.': 'K.O.',
    'Sigue en pie': 'Still standing',
    'Daño causado': 'Damage dealt', 'Daño recibido': 'Damage taken', 'Curación': 'Healing', 'Ataques': 'Attacks',
    'Continuar': 'Continue',
    'Elige en secreto': 'Choose in secret',
    'Elige qué ataque del rival bloqueas.': "Choose which of the rival's attacks you block.",
    'Pulsa el nombre del ataque en la carta.': 'Tap the attack name on the card.',
    '(obligado por Rebobinar)': '(forced by Rebobinar)',
    'Volver': 'Back',
    'Entra un nuevo combatiente': 'A new fighter enters',
    'Caen los dos': 'Both fall',
    'Combate nulo': 'Void combat',
    '¿Seguro?': 'Are you sure?',
    'Usarlo igualmente': 'Use it anyway',
    'Elegir otro ataque': 'Pick another attack', 'Elegir esta carta': 'Choose this card', 'Sin descubrir': 'Unknown',
    'No se pudo enviar tu jugada. Comprueba la conexión y vuelve a la sala desde el inicio.': "Your move couldn't be sent. Check your connection and go back to the room from the home screen.",
    'La partida se ha desincronizado': 'The game is out of sync',
    'Las dos pantallas no coinciden (puede pasar si los dos jugáis a la vez o se corta la conexión). Vuelve a cargar la sala para ponerte al día.': "The two screens don't match (this can happen if you both play at once or the connection drops). Reload the room to catch up.",
    'Volver a cargar': 'Reload',
    'Conectando…': 'Connecting…',
    'No se ha podido conectar con el servidor de salas. Comprueba tu conexión a internet y vuelve a intentarlo.': "Couldn't connect to the room server. Check your internet connection and try again.",
    'El modo online todavía no está activado en esta versión del juego.': 'Online mode is not enabled in this version of the game yet.',
    'Tu nombre': 'Your name',
    'Crear una sala': 'Create a room',
    'Te doy un código para que se lo pases a tu rival.': "You'll get a code to give to your rival.",
    'Crear sala': 'Create room',
    'Unirme a una sala': 'Join a room',
    'Código': 'Code',
    'Unirme': 'Join',
    'No se pudo conectar.': "Couldn't connect.",
    'No se puede conectar con la sala desde aquí.': "Can't connect to the room from here.",
    'Esperando a que entre…': 'Waiting for them to join…',
    '(tú)': '(you)',
    'formando su ejército…': 'building their army…',
    'Código de la sala': 'Room code',
    'Copiar': 'Copy',
    'Pásale este código a tu rival: abre esta misma web, entra en «Jugar» › «Online» › «Unirme a una sala» y lo escribe.': 'Give this code to your rival: they open this same website, go to «Play» › «Online» › «Join a room» and type it.',
    'Conectando con la sala…': 'Connecting to the room…',
    'Sala online': 'Online room',
    'Salir de la sala': 'Leave the room',
    'Código copiado': 'Code copied',
    'No se pudo enviar. Inténtalo otra vez.': "Couldn't send it. Try again.",
    'El ejército de un jugador no es válido.': "One player's army is not valid.",
    '¡Empieza la partida!': 'The game begins!',
    'Saltar tutorial': 'Skip tutorial', 'Siguiente': 'Next',
    'Tutorial cerrado. La partida sigue: ¡a por su líder!': 'Tutorial closed. The game goes on: go get their leader!',
    'Cada jugador tiene 16 criaturas y un líder secreto. En cada turno mueves dos piezas distintas (si la primera ataca, el turno acaba ahí). Gana quien derrote al líder del rival, quien mantenga a su líder 10 turnos seguidos en la casilla central o quien empiece su turno con piezas en las cuatro balizas doradas. Te enseño lo básico jugando una partida de verdad contra la máquina en nivel fácil.': "Each player has 16 creatures and a secret leader. Each turn you move two different pieces (if the first one attacks, the turn ends there). You win by defeating the rival's leader, by keeping your own leader on the centre square for 10 turns in a row, or by starting your turn with pieces on all four golden beacons. I'll teach you the basics by playing a real game against the computer on easy.",
    'Cada jugador tiene 16 criaturas y esconde a su líder entre ellas. Encuentra al líder rival y derrótalo antes de que caiga el tuyo. Vamos a aprenderlo jugando contra la máquina en nivel fácil.': "Each player has 16 creatures and hides a leader among them. Find the rival's leader and defeat it before yours falls. Let's learn by playing against the computer on easy.",
    'Se enfrentan las dos cartas. Actúa primero la más rápida (SPD), salvo ataques con prioridad. Cuando te toque, elige uno de tus dos ataques.': 'The two cards face off. The faster one (SPD) acts first, except for priority attacks. When it is your turn, choose one of your two attacks.',
    'Otras dos formas de ganar': 'Two more ways to win',
    'Si tu líder aguanta 10 turnos seguidos en la casilla central, ganas. También ganas si empiezas tu turno con piezas en las cuatro balizas doradas.': 'If your leader holds the centre square for 10 turns in a row, you win. You also win if you start your turn with pieces on all four golden beacons.',
    'Atajos del tablero': 'Board shortcuts',
    'Las dos casillas del mismo color son portales: pasas de una a otra en un movimiento. Por los pasillos exteriores, junto al hueco, las piezas avanzan de golpe hasta la siguiente entrada.': 'The two squares of the same colour are portals: you cross from one to the other in a single move. Along the outer corridors, beside the gap, pieces dash straight to the next way in.',
    'Cuida a tu líder': 'Look after your leader',
    'Si llega a la casilla central, puedes resucitar una criatura caída, una vez por partida. Desde el turno 30, si está o entra en tu zona de aparición, el rival sabe cuál es. Tienes todas las reglas en «Cómo se juega», dentro del menú. ¡Suerte!': 'If it reaches the centre square, you can revive a fallen creature, once per game. From turn 30, if it is on or enters your spawn zone, your rival learns which piece it is. All the rules are under “How to play”, in the menu. Good luck!',
    'Opciones': 'Options',
    '16 criaturas. Ganas por el líder, por el centro o con las 4 balizas.': '16 creatures. Win by the leader, the centre or the 4 beacons.',
    '16 criaturas. Ganas por el líder o por el centro.': '16 creatures. Win by the leader or the centre.',
    '8 criaturas y un tablero más pequeño. Partidas cortas.': '8 creatures and a smaller board. Short games.',
    'Solo cartas, sin tablero ni líder. Gana quien deja al rival sin criaturas.': 'Cards only, no board or leader. Win by leaving the rival with no creatures.',
    'Controles': 'Controls',
    'Cámara 3D': '3D camera',
    'Información y ayudas': 'Information and aids',
    'De media': 'On average',
    'Bienvenido a SUBVEX': 'Welcome to SUBVEX',
    'El tablero': 'The board',
    'Seis anillos de casillas. Las piezas se mueven como la torre: a una casilla que toque la suya, nunca en diagonal. El hueco negro de los lados no se puede cruzar. Tus piezas salen de tu zona de aparición.': 'Six rings of squares. Pieces move like a rook: to a square touching theirs, never diagonally. The black gap on the sides cannot be crossed. Your pieces start in your spawn zone.',
    'Tus 16 piezas, numeradas. Cada número esconde una carta. La corona ♛ marca a tu líder: el rival no sabe cuál es.': "Your 16 numbered pieces. Each number hides a card. The crown ♛ marks your leader: your rival doesn't know which one it is.",
    'Al principio, nada. Descubrirás sus cartas al combatir contra ellas (o con habilidades como Revelación).': "At first, nothing. You'll discover their cards by fighting them (or with abilities like Revelación).",
    'Elige una pieza': 'Pick a piece',
    'Pulsa una de tus piezas en el tablero (o en la lista de tu ejército).': 'Tap one of your pieces on the board (or in your army list).',
    'Su carta': 'Its card',
    'Aquí ves la carta de la pieza elegida: vida (HP), velocidad (SPD), habilidad y sus dos ataques. Púlsala para verla en grande.': "Here you see the chosen piece's card: health (HP), speed (SPD), ability and its two attacks. Tap it to see it bigger.",
    'Muévete': 'Move',
    'Los puntos verdes son las casillas a las que puedes ir. Un círculo rojo es una pieza enemiga: entrar en su casilla empieza un combate. Mueve tu pieza.': 'Green dots are the squares you can go to. A red circle is an enemy piece: entering its square starts a combat. Move your piece.',
    'Un movimiento por turno': 'One move per turn',
    'En cada turno mueves dos piezas distintas: mueve otra ahora (o pulsa «Terminar turno»). Si la primera ataca, el turno acaba con el combate. Luego juega la máquina. Ve acercándote al rival: cuando una pieza entre en la casilla de otra enemiga (o al revés), empezará un combate y seguiré contigo.': "Each turn you move two different pieces: move another one now (or press «End turn»). If the first one attacks, the turn ends with the combat. Then the computer plays. Move closer to the rival: when a piece enters an enemy piece's square (or the other way round), a combat starts and I'll be back.",
    'El combate': 'Combat',
    'Se enfrentan las dos cartas. Actúa primero la más rápida (SPD), salvo ataques con prioridad. Cuando te toque, pulsa el nombre del ataque en tu carta. Pasa el ratón por encima para leer la letra pequeña con la lupa.': 'The two cards face off. The faster one (SPD) acts first, except for priority attacks. When it is your turn, tap the attack name on your card. Hover over it to read the small print with the magnifier.',
    'El registro': 'The log',
    'Todo lo que pasa queda aquí. Pulsa una línea para ver en el tablero dónde ocurrió, y «Resumen» para volver a ver las estadísticas de un combate.': 'Everything that happens is recorded here. Tap a line to see where it happened on the board, and «Summary» to review a combat\'s stats.',
    'Últimos consejos': 'Final tips',
    'Si tu líder llega a la casilla central, puedes resucitar una criatura caída (una vez por partida), y si aguanta allí 10 turnos seguidos, ganas. Por los pasillos exteriores junto al hueco las piezas avanzan de golpe hasta la siguiente entrada al medio. Desde el turno 30, si tu líder está o entra en tu zona de aparición, el rival sabe cuál es. Las dos casillas de un mismo color del anillo 5 son portales: cuentan como contiguas, así que pasas de una a otra en un movimiento. Pasa el ratón por una pieza para ver lo que sabes de ella. Atajos: Espacio para continuar, 1-4 para atacar, M para ver tu mano, Esc para cancelar. ¡Suerte!': 'If your leader reaches the centre square, you can revive a fallen creature (once per game), and if it holds there for 10 turns in a row, you win. Along the outer corridors beside the gap, pieces dash straight to the next way into the middle. From turn 30, if your leader is on or enters your spawn zone, your rival learns which piece it is. The two squares of the same colour on ring 5 are portals: they count as touching, so you cross from one to the other in a single move. The four golden squares are beacons: if you start your turn with pieces on all four, you win. Hover over a piece to see what you know about it. Shortcuts: Space to continue, 1-4 to attack, M to see your hand, Esc to cancel. Good luck!',
    'Portal: se pasa a la otra casilla del mismo color en un movimiento': 'Portal: you cross to the other square of the same colour in one move',
    'Tiempo por turno': 'Time per turn',
    'Máximo': 'Maximum',
    'Sin límite': 'No limit',
    '1 minuto': '1 minute',
    '2 minutos': '2 minutes',
    '3 minutos': '3 minutes',
    '5 minutos': '5 minutes',
    'Si se acaba, el turno pasa al rival. No corre durante los combates. En las partidas online siempre son 2 minutos.': 'When it runs out, the turn passes to the rival. It does not run during combat. Online games always use 2 minutes.',
    'Coloca tu ejército': 'Place your army',
    'Volver al ejército': 'Back to the army',
    'En orden': 'In order',
    'Quitar todas': 'Remove all',
    'Confirmar': 'Confirm',
    'Modo de juego': 'Game mode', 'Con balizas': 'With beacons', 'Sin balizas': 'Without beacons', 'sin balizas': 'without beacons', 'con balizas': 'with beacons', 'Modo:': 'Mode:',
    'También gana quien empiece su turno con piezas en las 4 balizas doradas.': 'You can also win by starting your turn with pieces on all 4 golden beacons.',
    'Solo se gana derrotando al líder rival o aguantando 10 turnos en el centro.': "You only win by defeating the rival leader or holding the centre for 10 turns.",
    'Esta es tu carta real. El rival no la ve.': "This is your real card. Your rival can't see it.",
    'Ocultismo: el rival ve esta carta.': 'Ocultismo: your rival sees this card.',
    'Todas colocadas': 'All placed',
    'Tus piezas en el tablero': 'Your pieces on the board',
    'Pulsa una carta y después la pieza del tablero a la que quieras asociarla. Pulsa dos piezas para intercambiar sus cartas, o pulsa dos veces una pieza para devolver su carta a la mano. Puedes cambiarlo todo hasta que confirmes. Las piezas del rival aparecerán cuando empiece la partida.': 'Tap a card and then the piece on the board you want to link it to. Tap two pieces to swap their cards, or tap a piece twice to return its card to your hand. You can change everything until you confirm. Your opponent\'s pieces will appear when the game starts.',
    'Toca una carta para añadirla y mantenla pulsada para verla en grande. Elige 16 criaturas y pulsa la corona para elegir a tu líder. Después las colocarás sobre tus piezas viendo el tablero.': 'Tap a card to add it and hold it to see it large. Choose 16 creatures and tap the crown to pick your leader. Then you will place them on your pieces while looking at the board.',
    'Ordenar por': 'Sort by', 'Rol': 'Role', 'Elemento': 'Element',
    'Mantén pulsada una carta para verla en grande.': 'Hold a card to see it large.',
    'Elige 16 criaturas y pulsa la corona para elegir a tu líder. Después las colocarás sobre tus piezas viendo el tablero.': 'Choose 16 creatures and tap the crown to pick your leader. Then you will place them on your pieces while looking at the board.',
    'Balizas': 'Beacons',
    'Baliza: gana quien empiece su turno con piezas en las 4 balizas': 'Beacon: whoever starts their turn with pieces on all 4 beacons wins',
    'Resumen': 'Summary',
    'Ver el resumen del combate': 'See the combat summary',
    'Ver dónde pasó': 'See where it happened',
    'Ver en grande': 'See it bigger',
    'Dado': 'Die',
  });
  pat(/^Tutorial · (\d+) de (\d+)$/, 'Tutorial · $1 of $2');

  // frases con nombres o números (ui.js)
  const N = '([\\s\\S]+?)';
  const R = (s) => new RegExp('^' + s + '$');
  pat(R('Turno de ' + N), (m, a) => J(a) + "'s turn");
  pat(R('Pasa el dispositivo a ' + N + '\\. Su ejército quedará a la vista\\.'), (m, a) => 'Hand the device to ' + J(a) + '. Their army will be visible.');
  ex({ '¿Contra quién quieres jugar?': 'Who do you want to play against?', 'Después eliges el modo y la dificultad.': 'You choose the mode and the difficulty next.',
    'Elige el modo': 'Choose the mode', 'Crear una sala: elige el modo': 'Create a room: choose the mode', 'Tu rival ya ha elegido el modo y te ha dado un código.': 'Your rival has already chosen the mode and given you a code.',
    'Si se acaba, el turno pasa al rival. No corre durante los combates ni en el Duelo.': "If it runs out, the turn goes to the rival. It doesn't run during fights or in Duel mode.",
    'Revelación: toca la pieza enemiga que quieres ver.': 'Revelación: tap the enemy piece you want to see.',
    'Conmutación: toca la pieza enemiga que entra a combatir.': 'Conmutación: tap the enemy piece that joins the combat.',
    'Suplantación: toca la pieza enemiga que entra a combatir.': 'Suplantación: tap the enemy piece that joins the combat.' });
  pat(R('Conmutación de ' + N), (m, a) => J(a) + "'s Conmutación");
  pat(R('Suplantación de ' + N), (m, a) => J(a) + "'s Suplantación");
  pat(R('Pasa el dispositivo a ' + N + '\\. El otro jugador no debe mirar\\.'), (m, a) => 'Hand the device to ' + J(a) + '. The other player must not look.');
  pat(R('Revelación de ' + N), (m, a) => J(a) + "'s Revelación");
  pat(R('Pasa el dispositivo a ' + N), (m, a) => 'Hand the device to ' + J(a));
  pat(R('\\. Su ejército quedará a la vista\\.'), '. Their army will be visible.');
  pat(R('Le toca a ' + N + '\\. Espera un momento\\.'), (m, a) => 'It is ' + J(a) + "'s turn. Wait a moment.");
  pat(R('Esperando a que juegue ' + N), (m, a) => 'Waiting for ' + J(a) + ' to play');
  pat(R('Esperando a que ' + N + ' continúe'), (m, a) => 'Waiting for ' + J(a) + ' to continue');
  pat(R('Decide ' + N), (m, a) => J(a) + ' decides');
  pat(R('Decide la máquina'), 'The computer decides');
  pat(R('Ejército de ' + N), (m, a) => J(a) + "'s army");
  pat(R('Ejército «' + N + '» cargado'), 'Army «$1» loaded');
  pat(R('Ejército «' + N + '»'), 'Army «$1»');
  pat(R('Ejército (\\d+)'), 'Army $1');
  pat(R('Guardar en el espacio (\\d+)'), 'Save in slot $1');
  pat(R('Guardado en el espacio (\\d+)'), 'Saved in slot $1');
  pat(R('Borrar «' + N + '»'), 'Delete «$1»');
  pat(R('Tu ejército · sala ' + N), 'Your army · room $1');
  pat(R('Tu ejército contra la máquina \\((fácil|normal|difícil|maestra)\\)'), (m, n) => 'Your army against the computer (' + (n === 'maestra' ? 'master' : n === 'fácil' ? 'easy' : n === 'difícil' ? 'hard' : 'normal') + ')');
  pat(R('elige (\\d+) más'), 'pick $1 more');
  pat(R('Completa los (\\d+) y elige líder para guardarlo'), 'Fill all $1 and choose a leader to save it');
  pat(R('Ocultismo de la pieza (\\d+) \\(' + N + '\\): carta que mostrará'), 'Ocultismo of piece $1 ($2): card it will show');
  pat(R('Carta «x» de Sukra: si Sukra gana un combate y el rival tiene esta carta, esa pieza cae \\(salvo el líder\\)'), 'Sukra\'s «x» card: if Sukra wins a combat and the rival has this card, that piece falls (unless it is the leader)');
  pat(R(N + ', ¿par o impar\\? Si aciertas, empiezas tú\\.'), (m, a) => J(a) + ', even or odd? If you guess right, you go first.');
  pat(R(', ¿par o impar\\? Si aciertas, empiezas tú\\.'), ', even or odd? If you guess right, you go first.');
  pat(R(N + ' dice'), (m, a) => J(a) + ' says');
  pat(R('dice'), 'says');
  pat(R('par…'), 'even…'); pat(R('impar…'), 'odd…');
  pat(R('Sale (\\d) \\((par|impar)\\)\\. (¡Acierta!|Falla\\.) Empieza'), (m, v, p, a) => 'It\'s a ' + v + ' (' + (p === 'par' ? 'even' : 'odd') + '). ' + (a === 'Falla.' ? 'Wrong.' : 'Correct!') + ' First to play:');
  pat(R(N + ' está eligiendo par o impar…'), (m, a) => J(a) + ' is choosing even or odd…');
  pat(R(N + ' dijo'), (m, a) => J(a) + ' said');
  pat(R('\\. Sale (\\d) \\((par|impar)\\)\\. Empieza'), (m, v, p) => '. It\'s a ' + v + ' (' + (p === 'par' ? 'even' : 'odd') + '). First to play:');
  pat(R('\\. Sale (\\d)\\. Empieza'), (m, v) => '. It\'s a ' + v + '. First to play:');
  pat(R('\\. Sale (\\d) \\((par|impar)\\)\\.'), (m, v, p) => '. It\'s a ' + v + ' (' + (p === 'par' ? 'even' : 'odd') + ').');
  pat(R('Dado: (\\d)'), 'Die: $1');
  pat(R('Turno (\\d+)'), 'Turn $1');
  pat(/^Pasillo de (\d+) casillas: elige hasta dónde$/, 'Corridor of $1 cells: choose how far');
  pat(/^Atacar a la pieza (\d+)$/, 'Attack piece $1');
  pat(/^Pieza (\d+) ·$/, 'Piece $1 ·');
  pat(/^Pieza (\d+)$/, 'Piece $1');
  pat(/^(\d+) errores apuntados\. Cópialo y envíamelo\.$/, '$1 errors recorded. Copy it and send it.');
  pat(/^1 error apuntado\. Cópialo y envíamelo\.$/, '1 error recorded. Copy it and send it.');
  pat(/^Avanzar (\d+) casillas?$/, (m, n) => 'Advance ' + n + (n === '1' ? ' cell' : ' cells'));
  pat(/^Mover aquí: ([\s\S]*)$/, (m, r) => 'Move here: ' + I18N.sub(r));
  pat(R('turno (\\d+) · zonas al descubierto en (\\d+)'), 'turn $1 · spawn zones exposed in $2');
  pat(R('turno (\\d+) · zonas al descubierto'), 'turn $1 · spawn zones exposed');
  pat(R('Desde el turno (\\d+), el líder que está o entra en su zona de aparición queda al descubierto\\.'), 'From turn $1, a leader that is on or enters its own spawn zone is exposed.');
  pat(R('El líder de ' + N + ' está en su zona de aparición: queda al descubierto \\(pieza (\\d+)\\)\\.'), (m, a, n) => J(a) + "'s leader is in its spawn zone and is exposed (piece " + n + ').');
  pat(R('turno (\\d+)'), 'turn $1');
  pat(R('Pieza (\\d+) de ' + N + ': ' + N + ' \\(líder\\)'), (m, n, a, c) => 'Piece ' + n + ' of ' + J(a) + ': ' + c + ' (leader)');
  pat(R('Pieza (\\d+) de ' + N + ': ' + N), (m, n, a, c) => 'Piece ' + n + ' of ' + J(a) + ': ' + c);
  pat(R('Pieza (\\d+) de ' + N + ' \\(líder\\)'), (m, n, a) => 'Piece ' + n + ' of ' + J(a) + ' (leader)');
  pat(R('Pieza (\\d+) de ' + N), (m, n, a) => 'Piece ' + n + ' of ' + J(a));
  pat(R('Pieza (\\d+) · ' + N), (m, n, a) => 'Piece ' + n + ' · ' + J(a));
  pat(R('Pieza (\\d+): ' + N), 'Piece $1: $2');
  pat(R('Pieza (\\d+)'), 'Piece $1');
  pat(R('pieza (\\d+)'), 'piece $1');
  pat(R(N + ' · pieza (\\d+)'), (m, a, n) => J(a) + ' · piece ' + n);
  pat(R('· pieza (\\d+)'), '· piece $1');
  pat(R('(\\d+)\\. ' + N + ' \\(líder\\)'), '$1. $2 (leader)');
  pat(R(N + ' \\(líder\\)'), '$1 (leader)');
  pat(R(N + ' \\(no disponible\\)'), '$1 (not available)');
  pat(R('Usar ' + N), 'Use $1');
  pat(R('Lo sabes por ' + N), (m, a) => 'You know it from ' + (a === 'combate' ? 'combat' : a === 'zona de aparición' ? 'the spawn zone' : a));
  pat(R('Lo sabes por: ' + N), (m, a) => 'You know it from: ' + (a === 'combate' ? 'combat' : a === 'zona de aparición' ? 'the spawn zone' : a));
  pat(R('Lo que sabes de ' + N), (m, a) => 'What you know about ' + J(a));
  pat(R(N + ': elige la casilla de aparición a la que vuelve tu pieza (\\d+)\\.'), (m, a, n) => J(a) + ': choose the spawn square your piece ' + n + ' returns to.');
  pat(R('Elige la casilla de aparición donde vuelve ' + N + ' \\(pieza (\\d+)\\)\\.'), 'Choose the spawn square where $1 (piece $2) returns.');
  pat(R('La pieza (\\d+) del rival es:'), "The rival's piece $1 is:");
  pat(R('Khepri \\(pieza (\\d+)\\) se sacrificará y verás las cartas de todas las piezas enemigas que tiene al lado\\. Gasta tu turno\\.'), 'Khepri (piece $1) will sacrifice itself and you will see the cards of every enemy piece next to it. It uses your turn.');
  pat(R(N + ' perderá la partida\\.'), (m, a) => J(a) + ' will lose the game.');
  pat(R('Gana ' + N), (m, a) => J(a) + ' wins');
  pat(R('¡Victoria de ' + N + '!'), (m, a) => J(a) + ' wins!');
  pat(R('¡Gana ' + N + '!'), (m, a) => a + ' wins!');
  pat(R('Líder: ' + N), 'Leader: $1');
  pat(R('Líder:'), 'Leader:');
  pat(R('/(\\d+) en pie'), '/$1 standing');
  pat(R('Rebobinar obliga a ' + N + ' a repetir su último ataque\\.'), 'Rebobinar forces $1 to repeat its last attack.');
  pat(R(N + ' está cargando un ataque y este turno tiene que lanzarlo\\.'), '$1 is charging an attack and has to unleash it this turn.');
  pat(R('En este momento solo puedes adelantarte con un ataque con prioridad, y ' + N + ' no la tiene\\. Si no quieres adelantarte, pulsa «(No usar prioridad|Esperar)»\\.'), (m, a, b) => 'Right now you can only strike first with a priority attack, and ' + a + ' has none. If you don\'t want to strike first, tap «' + sub(b) + '».');
  pat(R(N + ' anula la prioridad de tus ataques\\.'), '$1 cancels the priority of your attacks.');
  pat(R('Eclipse ha bloqueado ' + N + ' durante este turno\\.'), 'Eclipse has blocked $1 this turn.');
  pat(R(N + ' está bloqueado este turno\\.'), '$1 is blocked this turn.');
  pat(R(N + ' no puede atacar este turno\\.'), '$1 cannot attack this turn.');
  pat(R('Ya has gastado el único uso de ' + N + '\\.'), "You've already spent the only use of $1.");
  pat(R('Ya has gastado los (\\d+) usos de ' + N + '\\.'), "You've already spent the $1 uses of $2.");
  pat(R(N + ' no te deja curarte mientras tengas más vida que él\\.'), "$1 won't let you heal while you have more HP than it.");
  pat(R(N + ' no deja huir del combate\\.'), "$1 doesn't let anyone flee the combat.");
  pat(R(N + ' solo funciona contra criaturas de tipo ' + N + ' o ' + N + '\\.'), (m, a, b, c) => a + ' only works against ' + el(b) + ' or ' + el(c) + ' creatures.');
  pat(R(N + ' no se puede usar contra el líder\\.'), '$1 cannot be used against the leader.');
  pat(R(N + ' no se puede usar en esta situación\\.'), '$1 cannot be used in this situation.');
  pat(R(N + ' no se puede usar ahora\\.'), '$1 cannot be used now.');
  pat(R(N + ' es inmune a los ataques de tipo ' + N + ': ' + N + ' no le hará nada\\.'), (m, a, b, c) => a + ' is immune to ' + el(b) + ' attacks: ' + c + ' will do nothing to it.');
  pat(R(N + ' es inmune a los ataques con prioridad: ' + N + ' no le hará nada\\.'), '$1 is immune to priority attacks: $2 will do nothing to it.');
  pat(R(N + ' es inmune a los movimientos de estado: ' + N + ' no le hará nada\\.'), '$1 is immune to status moves: $2 will do nothing to it.');
  pat(R('Simbiosis falla si ' + N + ' no tiene toda la vida\\.'), 'Simbiosis fails if $1 is not at full HP.');
  pat(R('Precisión (\\d)/6'), 'Accuracy $1/6');
  pat(R('Eclipse: ' + N), 'Eclipse: $1');
  pat(R('Furia \\+(\\d+)'), 'Fury +$1');
  pat(R('Transformado en ' + N), 'Transformed into $1');
  pat(R('Combate · relevo (\\d+)'), 'Combat · switch $1');
  pat(R('Combate · relevo (\\d+) · ronda (\\d+)'), 'Combat · switch $1 · round $2');
  pat(R('Combate · ronda (\\d+)'), 'Combat · round $1');
  pat(R('Sigue en pie · (\\d+) HP'), 'Still standing · $1 HP');
  pat(R('\\((\\d+) sin efecto\\)'), '($1 no effect)');
  pat(R('(\\d+) sin efecto'), '$1 no effect');
  pat(R('(\\d+) relevo\\(s\\)'), (m, n) => n + (n === '1' ? ' switch' : ' switches'));
  ex({ 'Cae': 'Falls', 'Huye': 'Fled' });
  pat(R('(\\d+) rondas?( · (\\d+) relevo\\(s\\))?'), (m, n, x, k) => n + (n === '1' ? ' round' : ' rounds') + (x ? ' · ' + k + (k === '1' ? ' switch' : ' switches') : ''));
  ex({ 'Tras el combate:': 'After the combat:' });
  pat(R('Tras el combate: ' + N), (m, a) => 'After the combat: ' + a.replace(/en pie/g, 'standing'));
  pat(R('Combate del turno (\\d+)'), 'Combat on turn $1');
  pat(R('Elección secreta de ' + N + ' \\(' + N + '\\)\\. El otro jugador no debe mirar\\.'), (m, a, b) => 'Secret choice for ' + J(a) + ' (' + b + '). The other player must not look.');
  pat(R('Elección secreta de ' + N), (m, a) => 'Secret choice for ' + J(a));
  pat(R('\\)\\. El otro jugador no debe mirar\\.'), '). The other player must not look.');
  pat(R('Combate terminado: ' + N), (m, a) => 'Combat over: ' + sub(a));
  pat(R('Elige el ataque de ' + N), 'Choose $1\'s attack');
  pat(R(N + ' \\(lanzar\\)'), '$1 (unleash)');
  pat(R(N + ' → bloquear ' + N), '$1 → block $2');
  pat(R('movimiento (\\d)'), 'move $1');
  pat(R('No existe ninguna sala con el código ' + N + '\\.'), 'There is no room with the code $1.');
  pat(R('La sala ' + N + ' ya está completa\\.'), 'Room $1 is already full.');
  pat(R('Problema de conexión \\(' + N + '\\)\\.?'), 'Connection problem ($1).');
  ex({ 'No se pudo crear la sala. Prueba otra vez.': "Couldn't create the room. Try again.", 'Escribe el código de la sala.': 'Type the room code.', 'Se ha perdido la conexión con la sala.': 'The connection to the room was lost.' });
  pat(R('Volver a la sala online ' + N), 'Back to the online room $1');

  // ---------------------------------------------------------------- partida (juego.js)
  ex({
    'Los dos líderes han caído: empate.': 'Both leaders have fallen: draw.',
    'Combate nulo: la pieza atacante se queda en su casilla.': 'Void combat: the attacking piece stays on its square.',
    'Elige el aliado que entra en combate.': 'Choose the ally that enters the combat.',
    'Elige la pieza enemiga que pasa a combatir.': 'Choose the enemy piece that will fight.',
    'Elige la carta enemiga que quieres ver.': 'Choose the enemy card you want to see.',
    'Piedra': 'Rock', 'Papel': 'Paper', 'Tijera': 'Scissors',
    'Elige en secreto.': 'Choose in secret.',
    'Empate: se repite.': 'Draw: play again.',
    'Me quedo la carta ganadora': 'I keep the winning card',
    'Me quedo la carta perdedora': 'I keep the losing card',
    'Mira las dos cartas y elige cuál te quedas. La otra se la das al rival boca abajo.': 'Look at both cards and choose which to keep. The other goes to the rival face down.',
    'Me quedo mi carta': 'I keep my card',
    'Cambio de carta': 'I swap cards',
    'El rival te da una carta boca abajo. ¿La cambias por la suya?': 'The rival hands you a face-down card. Do you swap it for theirs?',
    'No puede hacer nada': 'It cannot do anything',
    'Cambiaformas contra Cambiaformas: elige par o impar. Si aciertas, ganas; si no, tu pieza cae.': 'Cambiaformas against Cambiaformas: choose even or odd. Guess right and you win; otherwise your piece falls.',
    'El combate no termina (bucle de 100 rondas): se declara nulo y cada pieza se queda donde estaba.': 'The combat never ends (100-round loop): it is declared void and each piece stays where it was.',
    'Tirar el dado de tipo': 'Roll the type die', 'Mantener el tipo': 'Keep the type',
    '¿Quieres cambiar de tipo esta ronda?': 'Do you want to change type this round?',
    'Vayrion te obliga a anunciar tu movimiento antes de que él elija.': 'Vayrion forces you to announce your move before it chooses.',
    'Eres más rápido. ¿Usas un movimiento con prioridad?': 'You are faster. Do you use a priority move?',
    'El rival no usa prioridad. ¿Te adelantas con un movimiento con prioridad?': "The rival isn't using priority. Do you strike first with a priority move?",
    'Actúas primero. Elige tu movimiento.': 'You act first. Choose your move.',
    'Te toca responder.': 'Your turn to respond.',
    'Entra un nuevo combatiente; el combate sigue.': 'A new fighter enters; the combat goes on.',
    'ENTRA UN NUEVO COMBATIENTE; EL COMBATE SIGUE.': 'A NEW FIGHTER ENTERS; THE COMBAT GOES ON.',
    'Movimiento no permitido': 'Move not allowed',
  });
  // indicaciones de combate con «Pulsa el nombre del ataque en la carta.» al final
  pat(/^([\s\S]+?) Pulsa el nombre del ataque en la carta\.$/, (m, a) => sub(a) + ' Tap the attack name on the card.');
  pat(R('Empieza ' + N + '\\.'), (m, a) => J(a) + ' goes first.');
  pat(R('Empieza'), 'First to play:');
  pat(R(N + ': la pieza (\\d+) ataca a la pieza (\\d+) del rival\\.'), (m, a, x, y) => J(a) + ': piece ' + x + " attacks the rival's piece " + y + '.');
  pat(R(N + ': la pieza (\\d+) ataca a la pieza (\\d+) del rival\\. (.+)'), (m, a, x, y, r) => J(a) + ': piece ' + x + " attacks the rival's piece " + y + '. ' + r.split(/ (?=Cae la pieza|Ha caído)/).map(I.sub).join(' '));
  pat(R(N + ' mueve la pieza (\\d+) por un portal\\.'), (m, a, n) => J(a) + ' moves piece ' + n + ' through a portal.');
  pat(R(N + ' mueve la pieza (\\d+)\\.'), (m, a, n) => J(a) + ' moves piece ' + n + '.');
  pat(R(N + ' termina su turno sin mover otra pieza\\.'), (m, a) => J(a) + ' ends the turn without moving another piece.');
  pat(R(N + ' no puede mover y pasa\\.'), (m, a) => J(a) + " can't move and passes.");
  pat(R(N + ' abandona la partida\\.'), (m, a) => J(a) + ' resigns.');
  pat(R(N + ' usa Revelación con la pieza (\\d+) y descubre la pieza (\\d+) del rival\\.'), (m, a, x, y) => J(a) + ' uses Revelación with piece ' + x + " and uncovers the rival's piece " + y + '.');
  pat(R(N + ' sacrifica la pieza (\\d+) con Epifanía y descubre ' + N), (m, a, x, r) => J(a) + ' sacrifices piece ' + x + ' with Epifanía and uncovers ' + r.replace(/(\d+) pieza\(s\) enemiga\(s\)\.?/, (q, k) => k + (k === '1' ? ' enemy piece.' : ' enemy pieces.')).replace('que no hay piezas enemigas al lado.', 'that there are no enemy pieces next to it.'));
  pat(R('El líder de ' + N + ' ha resistido (\\d+) turnos en el centro\\.'), (m, a, n) => J(a) + "'s leader held the centre for " + n + ' turns.');
  pat(R('El líder de ' + N + ' ha resistido (\\d+) turnos en el centro\\. · (\\d+) turnos?'), (m, a, n, t) => J(a) + "'s leader held the centre for " + n + ' turns. · ' + t + (t === '1' ? ' turn' : ' turns'));
  pat(R('Coloca el ejército de ' + N), (m, a) => 'Place ' + J(a) + "'s army");
  pat(R('Coloca tu ejército · sala ' + N), (m, a) => 'Place your army · room ' + a);
  pat(R('Colocadas (\\d+) de (\\d+)'), 'Placed $1 of $2');
  pat(R('Ver lo que ve el rival \\(' + N + '\\)'), (m, a) => 'See what your rival sees (' + J(a) + ')');
  pat(R('Ver tu carta real \\(' + N + '\\)'), (m, a) => 'See your real card (' + J(a) + ')');
  pat(R('Pieza (\\d+) \\(sin carta\\)'), 'Piece $1 (no card)');
  pat(R('Se acaba el tiempo de ' + N + '\\.'), (m, a) => J(a) + ' runs out of time.');
  pat(R('Se ha acabado el tiempo de ' + N + '\\.'), (m, a) => J(a) + ' has run out of time.');
  pat(R('Centro: pieza (\\d+) de ' + N), (m, n, a) => 'Centre: piece ' + n + ' of ' + J(a));
  pat(R(N + ' controla las (\\d+) balizas\\.'), (m, a, n) => J(a) + ' holds all ' + n + ' beacons.');
  pat(R(N + ' controla las (\\d+) balizas\\. · (\\d+) turnos?'), (m, a, n, t) => J(a) + ' holds all ' + n + ' beacons. · ' + t + (t === '1' ? ' turn' : ' turns'));
  pat(R('Gana quien empiece su turno con piezas en las (\\d+) balizas\\.'), 'Whoever starts their turn with pieces on all $1 beacons wins.');
  pat(R('Si es el líder y empieza (\\d+) turnos seguidos de su jugador en el centro, gana la partida\\.'), (m, n) => 'If it is the leader and starts ' + n + ' of its player\'s turns in a row on the centre, it wins the game.');
  pat(R('Ha caído el líder de ' + N + '\\.'), (m, a) => J(a) + "'s leader has fallen.");
  pat(R('Ha caído el líder de ' + N + '\\. · (\\d+) turnos?'), (m, a, n) => J(a) + "'s leader has fallen. · " + n + (n === '1' ? ' turn' : ' turns'));
  pat(R(N + ' · (\\d+) turnos?'), (m, a, n) => sub(a) + ' · ' + n + (n === '1' ? ' turn' : ' turns'));
  pat(R('La pieza (\\d+) de ' + N + ' vuelve a su zona de aparición\\.'), (m, n, a) => 'Piece ' + n + ' of ' + J(a) + ' returns to its spawn zone.');
  pat(R('La pieza (\\d+) de ' + N + ' huye del combate\\.'), (m, n, a) => 'Piece ' + n + ' of ' + J(a) + ' flees the combat.');
  pat(R('La pieza (\\d+) de ' + N + ' se debilita y entra la pieza (\\d+) en su lugar\\.'), (m, n, a, k) => 'Piece ' + n + ' of ' + J(a) + ' faints and piece ' + k + ' takes its place.');
  pat(R(N + ' resucita la pieza (\\d+)\\.'), (m, a, n) => J(a) + ' revives piece ' + n + '.');
  pat(R(N + ' decide no resucitar por ahora\\.'), (m, a) => J(a) + ' decides not to revive for now.');
  pat(R('Cae la pieza (\\d+) de ' + N + ' \\(' + N + '\\)\\.'), (m, n, a, c) => 'Piece ' + n + ' of ' + J(a) + ' (' + c + ') falls.');
  pat(R('Alfred revela a ' + N + ' dónde está el líder rival\\.'), (m, a) => 'Alfred reveals to ' + J(a) + " where the rival's leader is.");
  pat(R('Epifanía descubre (\\d+) pieza\\(s\\) enemiga\\(s\\)(, entre ellas el líder)?\\.?'), (m, n, l) => 'Epifanía uncovers ' + n + (n === '1' ? ' enemy piece' : ' enemy pieces') + (l ? ', including the leader' : '') + '.');
  pat(R('Sukra gana: la pieza (\\d+) del rival \\(' + N + '\\) cae debilitada\\.'), "Sukra wins: the rival's piece $1 ($2) faints.");
  pat(R(N + ' descubre la pieza (\\d+) del rival: ¡es su líder!'), (m, a, n) => J(a) + " uncovers the rival's piece " + n + ': it is their leader!');
  pat(R(N + ' descubre la pieza (\\d+) del rival\\.?'), (m, a, n) => J(a) + " uncovers the rival's piece " + n + '.');
  pat(R(N + ' cambia a la pieza (\\d+) del rival por la pieza (\\d+)\\.'), (m, a, x, y) => J(a) + " swaps the rival's piece " + x + ' for piece ' + y + '.');
  pat(R(N + ' saca ' + N + ' y ' + N + ' saca ' + N + '\\.'), (m, a, b, c, d) => a + ' plays ' + sub(b) + ' and ' + c + ' plays ' + sub(d) + '.');
  pat(R(N + ' saca ' + N + '; ' + N + ' saca ' + N + '\\.'), (m, a, b, c, d) => a + ' plays ' + sub(b) + '; ' + c + ' plays ' + sub(d) + '.');
  pat(R(N + ' cambia de carta\\.'), '$1 swaps cards.');
  pat(R(N + ' se queda su carta\\.'), '$1 keeps its card.');
  pat(R('Sale (\\d): acierta el atacante\\.'), "It's a $1: the attacker guessed right.");
  pat(R('Sale (\\d): falla el atacante\\.'), "It's a $1: the attacker guessed wrong.");
  pat(R('Ronda (\\d+)'), 'Round $1');
  pat(R('RONDA (\\d+)'), 'ROUND $1');
  pat(R('Empate de velocidad: se sortea y empieza ' + N + '\\.'), 'Speed tie: a draw decides that $1 goes first.');
  pat(R(N + ' anuncia ' + N + '\\.'), '$1 announces $2.');
  pat(R('El rival ha anunciado ' + N + '\\. Elige tu movimiento\\.'), 'The rival has announced $1. Choose your move.');
  pat(R('(\\d+) uso\\(s\\)'), (m, n) => n + (n === '1' ? ' use' : ' uses'));

  // ---------------------------------------------------------------- registro del combate (motor.js)
  ex({
    'Sombra no tiene nada que imitar.': 'Sombra has nothing to copy.',
    'Sombra no tiene efecto contra Rebobinar.': 'Sombra has no effect against Rebobinar.',
    'Pitsen impide la curación.': 'Pitsen prevents the healing.',
    'El efecto rebota, pero no tiene efecto.': 'The effect bounces back, but does nothing.',
    'Simbiosis: intercambian la vida.': 'Simbiosis: they swap HP.',
    'Keto solo recibe 60 de daño por turno.': 'Keto only takes 60 damage per turn.',
    'Vorágine no tiene nada que devolver.': 'Vorágine has nothing to return.',
    'Dado: par → 80 PT.': 'Die: even → 80 PT.', 'Dado: impar → 0 PT.': 'Die: odd → 0 PT.',
    'Dado: par.': 'Die: even.', 'Dado: impar, sin efecto.': 'Die: odd, no effect.',
    'falla.': 'misses.',
    'Cambiaformas contra Cambiaformas: ninguno tiene estadísticas propias.': 'Cambiaformas against Cambiaformas: neither has stats of its own.',
    'Hyades anula la transformación: Cambiaformas no puede hacer nada y pierde el combate.': 'Hyades cancels the transformation: Cambiaformas can do nothing and loses the combat.',
  });
  pat(R('Ruleta de ' + N + ': ¡sale su número! El rival se debilita\\.'), "$1's Roulette: its number comes up! The rival faints.");
  pat(R('Ruleta de ' + N + ': no sale su número\\.'), "$1's Roulette: its number doesn't come up.");
  pat(R(N + ' tira el dado de tipo: ahora es ' + N + '\\.'), (m, a, b) => a + ' rolls the type die: now it is ' + el(b) + '.');
  pat(R('Drenaje de ' + N + ': ' + N + ' pierde (\\d+) HP\\.'), "$1's Drain: $2 loses $3 HP.");
  pat(R('Rebobinar: ' + N + ' tiene que repetir ' + N + '\\.'), 'Rebobinar: $1 has to repeat $2.');
  pat(R(N + ' se despierta\\.'), '$1 wakes up.');
  pat(R(N + ' está inmovilizado y no actúa\\.'), '$1 is immobilised and does not act.');
  pat(R(N + ' no puede hacer nada este turno\\.'), '$1 cannot do anything this turn.');
  pat(R(N + ' lanza ' + N + ' cargado\\.'), '$1 unleashes the charged $2.');
  pat(R(N + ' usa ' + N + '\\.'), '$1 uses $2.');
  pat(R(N + ' carga ' + N + ': lo lanzará el turno que viene\\.'), '$1 charges $2: it will unleash it next turn.');
  pat(R(N + ' huye del combate\\.'), '$1 flees the combat.');
  pat(R(N + ' revela una carta enemiga\\.'), '$1 reveals an enemy card.');
  pat(R(N + ' se sacrifica con ' + N + '\\.'), '$1 sacrifices itself with $2.');
  pat(R('Furia de ' + N + ': \\+40 PT a su ataque\\.'), "$1's Fury: +40 PT to its attack.");
  pat(R('Sombra no puede imitar ' + N + '\\.'), 'Sombra cannot copy $1.');
  pat(R('Ya no quedan usos de ' + N + ' para imitar\\.'), 'There are no uses of $1 left to copy.');
  pat(R('Sombra imita ' + N + '\\.'), 'Sombra copies $1.');
  pat(R('La curación falla \\((\\d)/6\\)\\.'), 'The healing fails ($1/6).');
  pat(R(N + ' recupera (\\d+) HP\\.'), '$1 recovers $2 HP.');
  pat(R(N + ' también regenera (\\d+) HP\\.'), '$1 also regenerates $2 HP.');
  pat(R(N + ' es inmune a los movimientos de estado\\.'), '$1 is immune to status moves.');
  pat(R('Inversión de ' + N + ': el efecto recae sobre ' + N + '\\.'), "$1's Inversion: the effect falls on $2.");
  pat(R('Espejo de ' + N + ': el efecto rebota\\.'), "$1's Mirror: the effect bounces back.");
  pat(R(N + ' es inmune a bajadas de precisión\\.'), '$1 is immune to accuracy drops.');
  pat(R('La precisión de ' + N + ' baja a (\\d)/6\\.'), "$1's accuracy drops to $2/6.");
  pat(R(N + ' ya ha gastado su habilidad en este duelo\\.'), '$1 has already spent its ability in this duel.');
  ex({ 'Habilidad gastada': 'Ability spent' });
  pat(R(N + ' es inmune a la inmovilización\\.'), '$1 cannot be immobilised.');
  pat(R(N + ' queda inmovilizado\\.'), '$1 is immobilised.');
  pat(R(N + ' pierde 50 SPD \\((\\d+)\\)\\.'), '$1 loses 50 SPD ($2).');
  pat(R(N + ' no puede usar su movimiento 1 este turno\\.'), '$1 cannot use its move 1 this turn.');
  pat(R(N + ' no podrá atacar el turno que viene\\.'), '$1 will not be able to attack next turn.');
  pat(R(N + ' no podrá usar su movimiento 1 el turno que viene\\.'), '$1 will not be able to use its move 1 next turn.');
  pat(R('El siguiente ataque de ' + N + ' hará la mitad de daño\\.'), "$1's next attack will deal half damage.");
  pat(R(N + ' no podrá usar ' + N + ' durante 2 turnos\\.'), (m, a, b) => a + ' will not be able to use ' + (b === 'ese movimiento' ? 'that move' : b) + ' for 2 turns.');
  pat(R(N + ' repetirá su último movimiento en su siguiente acción\\.'), '$1 will repeat its last move on its next action.');
  pat(R(N + ' tendrá que repetir su último movimiento\\.'), '$1 will have to repeat its last move.');
  pat(R(N + ' se protege: bloqueará el siguiente ataque\\.'), '$1 shields itself: it will block the next attack.');
  pat(R(N + ' es inmune al tipo ' + N + ': la bajada de precisión no le afecta\\.'), (m, a, b) => a + ' is immune to ' + el(b) + ': the accuracy drop does not affect it.');
  pat(R(N + ' es inmune a los movimientos de tipo ' + N + '\\.'), (m, a, b) => a + ' is immune to ' + el(b) + ' moves.');
  pat(R('Falla \\(precisión (\\d)/6\\)\\.'), 'Miss (accuracy $1/6).');
  pat(R('Díada: los dos quedan con (\\d+) HP\\.'), 'Díada: both end up with $1 HP.');
  pat(R('Simbiosis falla: ' + N + ' no está al 100 %\\.'), 'Simbiosis fails: $1 is not at 100 %.');
  pat(R(N + ' pierde a piedra, papel, tijera y cae\\.'), '$1 loses at rock, paper, scissors and falls.');
  pat(R(N + ' pierde el dilema y cae\\.'), '$1 loses the dilemma and falls.');
  pat(R(N + ' se regenera: recupera (\\d+) HP\\.'), '$1 regenerates: it recovers $2 HP.');
  pat(R('Último Aliento de ' + N + ': (\\d+) PT al rival\\.'), "$1's Last Breath: $2 PT to the rival.");
  pat(R(N + ' aguanta el golpe y se queda con (\\d+) HP\\.'), '$1 endures the hit and is left with $2 HP.');
  pat(R(N + ' rompe la inmunidad \\(precisión 4/6\\)\\.'), '$1 breaks the immunity (accuracy 4/6).');
  pat(R(N + ' es inmune a los ataques de tipo ' + N + '\\.'), (m, a, b) => a + ' is immune to ' + el(b) + ' attacks.');
  pat(R(N + ' es inmune a los ataques con prioridad\\.'), '$1 is immune to priority attacks.');
  pat(R(N + ' lo esquiva\\.'), '$1 dodges it.');
  pat(R('Dado: (\\d) → (\\d+) PT\\.'), 'Die: $1 → $2 PT.');
  pat(R(N + ' reduce el ataque 50 PT\\.'), '$1 reduces the attack by 50 PT.');
  pat(R(N + ' bloquea el ataque con Refracción\\.'), '$1 blocks the attack with Refracción.');
  pat(R('El primer golpe no afecta a ' + N + '\\.'), 'The first hit does not affect $1.');
  pat(R(N + ' es inmune a la inmolación\\.'), '$1 is immune to self-destruct attacks.');
  pat(R('A ' + N + ' le han dado: cae\\.'), '$1 has been hit: it falls.');
  pat(R(N + ' se inmola\\.'), '$1 destroys itself.');
  pat(R(N + ' sufre (\\d+) de retroceso\\.'), '$1 takes $2 recoil damage.');
  pat(R('Espinas de ' + N + ': ' + N + ' recibe (\\d+)\\.'), "$1's Thorns: $2 takes $3.");
  pat(R('Golpe (\\d+): falla\\.'), 'Hit $1: miss.');
  pat(R('Golpe (\\d+): ' + N + ' recibe (\\d+) de daño \\((\\d+) HP\\)\\.'), 'Hit $1: $2 takes $3 damage ($4 HP).');
  pat(R(N + ' recibe (\\d+) de daño \\((\\d+) HP\\)\\.'), '$1 takes $2 damage ($3 HP).');
  pat(R(N + ' se transforma en ' + N + '\\.'), '$1 transforms into $2.');
  pat(R('Hyades anula la habilidad de ' + N + '\\.'), "Hyades cancels $1's ability.");
  pat(R('Seki ignora la habilidad de ' + N + '\\.'), "Seki ignores $1's ability.");
  pat(R(N + ' copia la habilidad de ' + N + '\\.'), "$1 copies $2's ability.");
  pat(R(N + ' anula la habilidad de ' + N + '\\.'), "$1 cancels $2's ability.");
  pat(R(N + ' imita ' + N + '\\.'), '$1 copies $2.');
  pat(R(N + ' no puede imitar ' + N + '\\.'), '$1 cannot copy $2.');
  pat(R(N + ' descubre (\\d+) pieza\\(s\\) enemiga\\(s\\)\\.'), (m, a, n) => J(a) + ' uncovers ' + n + (n === '1' ? ' enemy piece.' : ' enemy pieces.'));
  pat(R(N + ' revela a ' + N + ' dónde está el líder rival\\.'), (m, a, b) => a + ' reveals to ' + J(b) + " where the rival's leader is.");
  pat(R(N + ' te obliga a anunciar tu movimiento antes de que él elija\\.'), '$1 forces you to announce your move before it chooses.');
  pat(R(N + ' no podrá usar su movimiento (\\d) el turno que viene\\.'), '$1 will not be able to use its move $2 next turn.');
  pat(R(N + ' solo funciona contra criaturas de tipo ' + N + ' o ' + N + '\\.'), (m, a, b, c) => a + ' only works against ' + el(b) + ' or ' + el(c) + ' creatures.');
  // rótulos y cosas sueltas
  ex({ 'líder': 'leader', '♛ líder': '♛ leader', 'ataca': 'attacks', 'defiende': 'defends', 'Caen los dos.': 'Both fall.', 'Volver al inicio': 'Back to home' });
  pat(R('Ver tu ejército como mano · ' + N), 'See your army as a hand · $1');
  pat(R('Carta de ' + N), '$1 card');
  pat(R('¡Era ' + N + '! Al actuar se revela su carta real\\.'), 'It was $1! Acting reveals its real card.');
  ex({ 'Mi ejército de prueba': 'My test army' });
  // estudio de UX, fase 1 (25-dic)
  ex({ 'Objetivos': 'Objectives', 'Derrota al líder rival': "Defeat the rival's leader", 'Centro libre': 'Centre empty', 'Ficha': 'Piece', 'Ejércitos': 'Armies',
    'Habilidad y ataques': 'Ability and attacks', 'Sin movimientos': 'No moves left', 'Queda 1 movimiento': '1 move left', 'Acercar': 'Zoom in', 'Alejar': 'Zoom out',
    'Zonas al descubierto: el líder en su zona de aparición se revela': 'Zones exposed: a leader in its spawn zone is revealed',
    'Habilidad:': 'Ability:', 'Habilidad (anulada):': 'Ability (cancelled):', 'Habilidad (copiada):': 'Ability (copied):', 'Habilidad copiada': 'Ability copied' });
  pat(/^Quedan (\d+) movimientos$/, '$1 moves left');
  pat(/^Cada turno puedes mover (\d+) piezas distintas\. Si una entra en combate, el turno acaba\.$/, 'Each turn you can move $1 different pieces. If one enters combat, the turn ends.');
  pat(/^Cada turno puedes mover 1 pieza\. Si una entra en combate, el turno acaba\.$/, 'Each turn you can move 1 piece. If it enters combat, the turn ends.');
  pat(/^Zonas al descubierto desde el turno (\d+) \(faltan (\d+)\)$/, 'Zones exposed from turn $1 ($2 to go)');
  pat(R('Habilidad \\(copiada de ' + N + '\\):'), 'Ability (copied from $1):');
  // detalle de un ataque: «2 × 30 PT · precisión 5/6 · Térmico · prioridad · 2 usos»
  pat(/^(?:(?:\d+ × )?\d+ PT|cura \d+|nunca falla|precisión \d\/6)(?: · [^·]+)*$/, (m) => m.split(' · ').map((t) => {
    let r;
    if ((r = t.match(/^cura (\d+)$/))) return 'heals ' + r[1];
    if ((r = t.match(/^precisión (\d)\/6$/))) return 'accuracy ' + r[1] + '/6';
    if ((r = t.match(/^(\d+) usos$/))) return r[1] + ' uses';
    return { 'nunca falla': 'never misses', 'Común': 'Common', 'sin tipo': 'no type', 'prioridad': 'priority', '1 uso': '1 use' }[t] || (EL[t] || t);
  }).join(' · '));
  // estudio de UX, fase 2 (25-dic)
  ex({ 'Jugar': 'Play', 'Crear partida': 'Create game', 'Volver': 'Back', '¿Cómo quieres jugar?': 'How do you want to play?', 'Dos jugadores': 'Two players',
    'En este dispositivo. Cada uno elige su ejército.': 'On this device. Each player picks their army.', 'Partida rápida': 'Quick game',
    'Dos jugadores en este dispositivo, con ejércitos al azar.': 'Two players on this device, with random armies.', 'Contra la máquina': 'Against the computer',
    'Después eliges la dificultad.': 'You choose the difficulty next.', 'Online': 'Online', 'Crea una sala o únete con un código.': 'Create a room or join with a code.',
    'Ver lista': 'See list', 'Cerrar lista': 'Close list', 'Falta 1 carta': '1 card missing', 'Elige a tu líder': 'Choose your leader', 'Modo de juego': 'Game mode', 'Tiempo por turno': 'Time per turn', 'Listo': 'Ready' });
  pat(/^Faltan (\d+) cartas$/, '$1 cards missing');
  // estudio de UX, fase 3 (25-dic)
  ex({"Cómo se juega": "How to play", "Ajustes": "Settings", "Cerrar": "Close", "Reglas": "Rules", "Las 48 cartas": "The 48 cards", "Cómo se gana": "How to win", "Derrota al líder rival.": "Defeat the rival's leader.", "Cada jugador esconde a su líder entre sus 16 piezas. Si cae el tuyo, pierdes. Si caen los dos a la vez, es empate.": "Each player hides their leader among their 16 pieces. If yours falls, you lose. If both fall at once, it is a draw.", "Aguanta en el centro.": "Hold the centre.", "Si tu líder empieza 10 turnos seguidos tuyos en la casilla central, ganas. El contador es público, pero no dice si la pieza es el líder.": "If your leader starts 10 of your turns in a row on the central space, you win. The counter is public, but it does not say whether the piece is the leader.", "Controla las 4 balizas": "Control the 4 beacons", "(solo en el modo con balizas). Si empiezas tu turno con piezas en las cuatro casillas doradas, ganas.": "(beacon mode only). If you start your turn with pieces on all four golden spaces, you win.", "Quien abandona pierde la partida.": "Whoever resigns loses the game.", "El tablero": "The board", "Zona de aparición.": "Spawn zone.", "Tus 16 piezas empiezan aquí, una en cada casilla. La del rival está en el lado opuesto.": "Your 16 pieces start here, one per space. The rival's is on the opposite side.", "Casilla central.": "Central space.", "Si tu líder llega, puedes resucitar una criatura caída (una vez por partida). Si aguanta 10 turnos seguidos, ganas.": "If your leader gets there, you can revive a fallen creature (once per game). If it holds for 10 turns in a row, you win.", "Balizas": "Beacons", "(modo con balizas). Las cuatro casillas doradas del anillo 4.": "(beacon mode). The four golden spaces on ring 4.", "Portales.": "Portals.", "Las dos casillas de un mismo color del anillo 5 cuentan como contiguas: se pasa de una a otra en un movimiento.": "The two spaces of the same colour on ring 5 count as adjacent: you go from one to the other in one move.", "Hueco.": "Gap.", "En los lados, la mitad interior del anillo exterior es un hueco que no se puede cruzar. Por los pasillos exteriores junto al hueco, una pieza avanza de golpe hasta la primera casilla desde la que se entra al medio. Puede pararse antes, y se para al llegar a otra pieza.": "On the sides, the inner half of the outer ring is a gap that cannot be crossed. Along the outer corridors beside the gap, a piece moves in one go to the first space from which it can enter the middle. It can stop earlier, and it stops when it reaches another piece.", "Antes de empezar": "Before starting", "Cada jugador elige 16 criaturas distintas de las 48. Las dos pueden repetir criaturas entre sí.": "Each player picks 16 different creatures out of the 48. The two armies may share creatures.", "Elige en secreto a tu líder.": "Secretly choose your leader.", "Asocia cada carta a una de tus piezas numeradas. El rival no ve qué carta lleva cada número.": "Assign each card to one of your numbered pieces. The rival does not see which card each number holds.", "Se decide quién empieza a suertes con un dado: uno elige par o impar.": "Who starts is decided with a die: one player picks odd or even.", "Tu turno": "Your turn", "Mueves dos piezas distintas": "You move two different pieces", ", una tras otra. También puedes mover solo una y terminar el turno.": ", one after the other. You can also move just one and end your turn.", "Como la torre:": "Like a rook:", "a una casilla que toque la de la pieza, nunca en diagonal.": "to a space touching the piece's space, never diagonally.", "Si entras en la casilla de una pieza enemiga, empieza un combate": "If you enter an enemy piece's space, a combat starts", ", y el turno acaba con él.": ", and your turn ends with it.", "Si la partida tiene tiempo por turno y se acaba, el turno pasa al rival. El tiempo no corre durante los combates.": "If the game has a turn timer and it runs out, the turn passes to the rival. The timer does not run during combats.", "El combate": "Combat", "Las dos cartas se revelan. Cada una tiene vida (": "Both cards are revealed. Each has health (", "), velocidad (": "), speed (", "), una habilidad y dos ataques.": "), an ability and two attacks.", "En cada ronda los dos eligen un ataque.": "Each round both players choose an attack.", "Actúa primero la más rápida": "The faster one acts first", ", salvo los ataques con prioridad.": ", except for priority attacks.", "es el daño del ataque. La": "is the attack's damage.", "precisión": "Accuracy", "5/6 significa que acierta 5 de cada 6 veces: se tira un dado.": "5/6 means it hits 5 times out of 6: a die is rolled.", "Cae la criatura que se queda sin vida. Al acabar el combate, la vida y los estados se restablecen.": "The creature that runs out of health falls. When the combat ends, health and status effects are reset.", "La habilidad y los ataques solo se usan en combate.": "Abilities and attacks are only used in combat.", "Huir": "Fleeing", "devuelve la pieza a una casilla libre de su zona de aparición. Si no hay ninguna libre, no se puede huir.": "sends the piece back to a free space in its spawn zone. If none is free, it cannot flee.", "Inmunidades por elemento": "Immunities by element", "«A es inmune a B» significa que los ataques de tipo B no le hacen daño. Los ataques comunes afectan a todos.": "\"A is immune to B\" means type B attacks do it no damage. Common attacks affect everyone.", "es inmune a": "is immune to", "Información oculta": "Hidden information", "Del rival solo sabes las cartas que has visto en combate o con habilidades como Revelación.": "You only know the rival's cards you have seen in combat or through abilities such as Revelación.", "Desde el turno 30": "From turn 30", ", si un líder está o entra en su zona de aparición, el rival sabe qué pieza es (su posición, no su carta).": ", if a leader is in or enters its spawn zone, the rival knows which piece it is (its position, not its card).", "Menú": "Menu", "Seguir jugando": "Keep playing", "Salir de la sala": "Leave the room", "Salir al inicio": "Back to home", "Abandonar la partida": "Resign the game", "Si sales, puedes volver a la sala desde la portada.": "If you leave, you can return to the room from the home screen.", "Si sales, la partida queda guardada y puedes continuarla desde la portada.": "If you leave, the game is saved and you can continue it from the home screen.", "Esperar": "Wait", "Salir": "Leave", "Tablero con las zonas marcadas del 1 al 5": "Board with the zones marked 1 to 5"});
  pat(R(N + ' se ha desconectado\\.'), '$1 has disconnected.');
  pat(/^La sala (\S*) sigue abierta: si vuelve, la partida sigue donde estaba\. Si sales, puedes volver desde la portada\.$/, 'Room $1 is still open: if they come back, the game continues where it was. If you leave, you can return from the home screen.');
  // segundo estudio de UX, fase A (25-dic)
  ex({ 'Terminar turno': 'End turn', '⚔ Combate': '⚔ Combat', '◎ Portal': '◎ Portal', '» Pasillo': '» Corridor', ' hasta aquí': ' up to here', '★ Baliza': '★ Beacon', '✦ Centro': '✦ Centre', 'Mover aquí': 'Move here',
    'Suelta aquí para no mover': 'Release here to cancel', 'Esta pieza ya ha movido este turno. Mueve otra distinta o termina el turno.': 'This piece has already moved this turn. Move a different one or end your turn.',
    'Hay un hueco entre estas dos casillas.': 'There is a gap between these two spaces.', 'En este modo no hay portales.': 'There are no portals in this mode.',
    'Hay una pieza en medio del pasillo.': 'There is a piece in the way along the corridor.',
    'Solo se mueve a una casilla que toque, como la torre: nunca en diagonal ni dos de golpe.': 'Pieces move to a touching space, like a rook: never diagonally or two at once.',
    'Tus notas': 'Your notes', 'solo las ves tú': 'only you see them', '♛ ¿Líder?': '♛ Leader?', 'No es el líder': 'Not the leader', '! Peligrosa': '! Dangerous',
    'Apuntar qué carta crees que es': 'Note which card you think it is', 'Es solo una nota para ti: el juego no te dice si aciertas.': "It is just a note for you: the game won't tell you if you are right.",
    'Borrar la nota de carta': 'Clear the card note', 'Cancelar': 'Cancel',
    'Lo que apuntes aquí se ve en la pieza del tablero. En partidas en el mismo dispositivo, tu rival no lo ve en su turno.': "What you note here shows on the piece on the board. In games on one device, your rival doesn't see it on their turn.",
    'Avisos de amenaza: marcar tus piezas que el rival puede atacar en su próximo movimiento': 'Threat warnings: mark your pieces the rival can attack with its next move',
    'Puede ser atacada en el próximo movimiento del rival': "Can be attacked with the rival's next move", 'Agrandar o encoger el panel': 'Enlarge or shrink the panel',
    'Arrastra o pulsa para cambiar el tamaño del panel': 'Drag or tap to resize the panel' });
  ex({ 'El juego recuerda por ti las cartas rivales que has visto (si no, tendrás que recordarlas o apuntarlas en tus notas)': 'The game remembers the rival cards you have seen (otherwise you must remember them or write them in your notes)' });
  pat(/^ con la pieza (\d+)$/, ' with piece $1');
  pat(/^Crees que es (.+) · cambiar$/, 'You think it is $1 · change');
  pat(/^¿Qué carta crees que es la pieza (\d+)\?$/, 'Which card do you think piece $1 is?');
  pat(/^Tus notas sobre la pieza (\d+) del rival$/, "Your notes on the rival's piece $1");
  pat(/^(.+)\. Ya ha movido este turno$/, (m, a) => I.t(a) + '. Already moved this turn');
  pat(/^(.+)\. El rival puede atacarla$/, (m, a) => I.t(a) + '. The rival can attack it');
  // tercer estudio de UX (25-dic)
  ex({ 'Interfaz': 'Interface',
    'Interfaz nueva: mover deslizando hacia el destino, botones de ataque con su efecto y combates más ágiles. Desmárcala para volver a la anterior': 'New interface: move by sliding towards the destination, attack buttons that show their effect and faster combats. Untick it to go back to the previous one',
    'Al mover, decir cuántas piezas rivales podrían atacar la casilla de destino': 'When moving, say how many rival pieces could attack the destination',
    'Vibración al elegir destino (en los móviles que la tienen)': 'Vibrate when choosing a destination (on phones that support it)',
    '↶ Deshacer': '↶ Undo', 'Deshacer': 'Undo', 'Deshacer el primer movimiento (solo antes de mover la segunda pieza)': 'Undo the first move (only before moving the second piece)',
    '· ningún rival llega': '· no rival can reach it', '· 1 rival llega': '· 1 rival can reach it',
    'Pasillo: elige hasta dónde': 'Corridor: choose how far',
    'Eres más rápido. Elige tu ataque: los de prioridad golpean antes pase lo que pase.': 'You are faster. Choose your attack: priority attacks strike first no matter what.',
    'El rival no usa prioridad. ¿Te adelantas con un ataque con prioridad o esperas?': 'The rival is not using priority. Do you strike first with a priority attack or wait?',
    'Te toca responder. Elige tu ataque.': 'Your turn to answer. Choose your attack.', 'Elige tu ataque.': 'Choose your attack.',
    'Tu rival se ha adelantado con un ataque con prioridad: vuelve a elegir.': 'Your rival struck first with a priority attack: choose again.',
    'prioridad': 'priority', 'nunca falla': 'never misses', 'acierta siempre': 'always hits',
    'lo derriba': 'knocks it out', 'puede derribarlo': 'may knock it out',
    'carga el ataque para la próxima ronda': 'charges the attack for next round', 'no le hará daño ahora': 'will not damage it now' });
  pat(/^· (\d+) rivales llegan$/, '· $1 rivals can reach it');
  pat(/^(.+) ha deshecho su movimiento\.$/, (m, a) => I.t(a) + ' has undone their move.');
  pat(/^Atacar a la pieza (\d+)$/, 'Attack piece $1');
  pat(/^acierta (\d) de 6$/, 'hits $1 out of 6');
  pat(/^acierta un (\d+) %$/, 'hits $1% of the time');
  const ef = (t) => t.replace(/^entre (\d+) y (\d+) de daño/, '$1 to $2 damage').replace(/^(\d+) de daño/, '$1 damage').replace(/le dejaría entre (\d+) y (\d+)$/, 'leaves it with $1 to $2').replace(/le dejaría (\d+) de (\d+)$/, 'leaves it with $1 of $2').replace(/lo derriba$/, 'knocks it out').replace(/puede derribarlo$/, 'may knock it out');
  pat(/^(?:entre \d+ y \d+|\d+) de daño · .+$/, (m) => ef(m));
  pat(/^te dejaría en ([\d–]+) de (\d+)$/, 'would leave you at $1 of $2');
  ex({ 'Ver resumen del combate': 'See combat summary', 'Toca una pieza para ver su carta.': 'Tap a piece to see its card.', 'Ver en 2D': 'View in 2D', 'Ver en 3D': 'View in 3D', 'Silenciar': 'Mute', 'Activar el sonido': 'Turn sound on', 'Elige líder': 'Choose leader', 'Inmunes a': 'Immune to', 'Ángulo de la cámara 3D': '3D camera angle', 'bajo': 'low', 'alto': 'high', 'Cámara 3D cercana a tu lado del tablero': '3D camera close to your side of the board', 'En la partida también puedes cambiar el ángulo deslizando dos dedos hacia arriba o hacia abajo (con el ratón, arrastrando en vertical).': 'In the game you can also change the angle by sliding two fingers up or down (with the mouse, by dragging vertically).', 'Restablecer cámara': 'Reset camera', 'SUBVEX: 48 criaturas, un líder secreto': 'SUBVEX: 48 creatures, one secret leader', 'Informe de errores': 'Error report', 'Si algo falla, el juego lo apunta aquí. Puedes copiarlo y enviármelo.': 'If something fails, the game notes it here. You can copy it and send it.', 'Ver errores': 'See errors', 'No hay ningún error apuntado.': 'No errors recorded.', 'Copiar': 'Copy', 'Copiado': 'Copied', 'Borrar': 'Delete', 'Ver ficha ▴': 'See card ▴', 'Momentos clave': 'Key moments', 'Primera caída': 'First fall', 'Última caída': 'Last fall', 'Revancha': 'Rematch', 'Cartas inmunes a los ataques de cada tipo por su elemento': 'Cards immune to each attack type because of their element',
    'Arrastra cartas y piezas para cambiarlas, o toca dos. Mantén pulsada una carta para verla en grande.': 'Drag cards and pieces to swap them, or tap two. Hold a card to see it large.',
    'vacía': 'empty',
    'Toca dos piezas para intercambiar sus cartas. Mantén pulsada una carta para verla en grande.': 'Tap two pieces to swap their cards. Hold a card to see it large.' });
  pat(/^♛ Tu líder va en la pieza (\d+)$/, '♛ Your leader is on piece $1');
  // modo rápido con tablero (1-ene-2027)
  ex({ "Pega primero y elige los combates: Yaksha, Erebion y Sunna golpean antes que casi todos, y Keto y Onibi aguantan si la pelea se alarga.": "Strikes first and picks its fights: Yaksha, Erebion and Sunna hit before almost everyone, and Keto and Onibi hold on if the fight drags out.", "Ocupa el centro y deja que vengan: Chaak, Seki, Exaeld y Zuyin desgastan al rival, e Ifrit y Nummo rematan.": "Takes the centre and lets them come: Chaak, Seki, Exaeld and Zuyin wear the rival down, and Ifrit and Nummo finish the job.", "Estropea el plan del rival: Atar esconde su carta, Cambiaformas lo copia, Mavka lo inmoviliza y Hyades anula su habilidad; Danica y Tydrion rematan.": "Ruins the rival’s plan: Atar hides its card, Cambiaformas copies the rival, Mavka immobilises them and Hyades cancels their ability; Danica and Tydrion finish the job." });
  ex({ 'Rápido': 'Quick', 'rápido': 'quick', 'Modo rápido': 'Quick mode', 'Equipos preparados': 'Ready-made teams', 'Asalto': 'Assault', 'Muro': 'Wall', 'Trampa': 'Trap', 'Sus 8 criaturas': 'Their 8 creatures',
    'Más corta: 8 criaturas por jugador y un tablero más pequeño. Gana quien derrota al líder rival o aguanta 5 turnos en el centro con el suyo.': 'Shorter: 8 creatures each and a smaller board. Win by defeating the rival leader or by holding the centre with yours for 5 turns.',
    'Elige la dificultad. Después formas tu ejército.': 'Choose the difficulty. Then you build your army.', 'Elige la dificultad. Después eliges un equipo preparado o haces el tuyo.': 'Choose the difficulty. Then pick a ready-made team or build your own.',
    'Elige la dificultad. Después eliges un equipo preparado, lo cambias o haces el tuyo. La máquina usa uno de los preparados.': 'Choose the difficulty. Then pick a ready-made team, change it or build your own. The computer uses one of the ready-made teams.',
    'Empezar ya con un equipo preparado': 'Start now with a ready-made team',
    'Usa un equipo preparado, cámbialo o haz el tuyo con 8 criaturas. Pulsa la corona para elegir a tu líder. El rival verá qué criaturas llevas, pero no en qué pieza va cada una ni quién es tu líder.': 'Use a ready-made team, change it or build your own with 8 creatures. Tap the crown to choose your leader. Your rival will see which creatures you have, but not which piece each one is or who your leader is.',
    'Completa los 8 y elige líder para guardarlo': 'Fill all 8 and choose a leader to save it',
    'Para guardar el ejército actual, completa los 8 huecos y elige a tu líder.': 'To save the current army, fill the 8 slots and choose your leader.',
    'Ocho criaturas por jugador, un líder secreto y el tablero sin el anillo exterior. Los combates son como en el juego normal.': 'Eight creatures each, one secret leader and the board without its outer ring. Combats work as in the normal game.',
    'Cada uno usa un equipo preparado, lo cambia o hace el suyo con ocho criaturas distintas.': 'Each player uses a ready-made team, changes it or builds their own with eight different creatures.',
    'El rival ve tus ocho criaturas antes de empezar, pero no qué pieza es cada una ni quién es tu líder.': 'Your rival sees your eight creatures before the start, but not which piece each one is or who your leader is.',
    'Las ocho piezas empiezan en las casillas claras del borde, en el lado de cada jugador.': "The eight pieces start on the light spaces at the edge, on each player's side.",
    'Aguanta en el centro.': 'Hold the centre.', 'Qué cambia': 'What changes',
    'Si tu líder empieza cinco turnos seguidos tuyos en la casilla central, ganas. Si otra pieza llega a cinco, se sabe que no es el líder y la partida sigue.': 'If your leader starts five of your turns in a row on the central space, you win. If another piece reaches five, everyone learns it is not the leader and the game goes on.',
    'No hay pasillos, portales, balizas ni resurrección, y el líder no se descubre en su zona.': 'There are no corridors, portals, beacons or resurrection, and the leader is not exposed in its zone.',
    'Las cartas que combaten quedan a la vista hasta el final.': 'Cards that fight stay visible until the end.',
    'Una criatura que huye vuelve a una de sus casillas de salida que esté libre.': 'A creature that flees returns to one of its free starting spaces.' });
  pat(R('La pieza (\\d+) de ' + N + ' lleva (\\d+) turnos en el centro, pero no es su líder\\.'), (m, x, a, n) => J(a) + "'s piece " + x + ' has held the centre for ' + n + ' turns, but it is not their leader.');
  pat(/^Equipo «(.+)» listo para usar o cambiar$/, (m, a) => 'Team “' + I.t(a) + '” ready to use or change');
  // Duelo: modo solo con cartas (31-dic)
  ex({ 'Duelo': 'Duel', 'Criaturas': 'Creatures', '6 por jugador': '6 each', '3 para empezar': '3 to start with',
    'Solo con cartas: sin tablero ni líder. Las criaturas pelean de una en una y gana quien deja al rival sin ninguna.': 'Cards only: no board and no leader. Creatures fight one at a time and you win by leaving the rival with none.',
    'En este dispositivo, por turnos.': 'On this device, taking turns.', 'Elige la dificultad.': 'Choose the difficulty.',
    'Elige bien sus cartas y calcula sus ataques.': 'Picks its cards well and calculates its attacks.', 'Simula cada combate antes de decidir.': 'Simulates each fight before deciding.',
    'Continuar el duelo guardado': 'Continue the saved duel', 'No se ha podido recuperar ese duelo.': 'That duel could not be recovered.',
    'Elige una. La otra es para tu rival.': 'Pick one. The other goes to your rival.', 'Elige la máquina': 'The machine is picking', 'La máquina elige quién entra': 'The machine is choosing who comes in', 'La máquina elige en secreto': 'The machine is choosing in secret',
    'elige en secreto quién empieza.': 'Choose in secret who starts.', 'elige quién entra.': 'Choose who comes in.', 'Elige en secreto quién empieza.': 'Choose in secret who starts.', 'Elige quién entra.': 'Choose who comes in.',
    'Te espera': 'Waiting for you', 'En la mesa': 'On the table', 'última criatura': 'last creature', 'Tu rival se ha desconectado.': 'Your rival has disconnected.', '¿Quién abandona?': 'Who resigns?', 'La mejor:': 'Best creature:',
    'En este modo no se puede huir.': 'You cannot flee in this mode.', 'Caen a la vez las dos últimas criaturas.': 'The last two creatures fall at once.', 'Tras 100 rondas no cae ninguna: caen las dos.': 'After 100 rounds neither falls: both do.',
    'listo': 'ready', 'entrando…': 'joining…', 'Duelo con 3 criaturas': 'Duel with 3 creatures', 'Duelo con 6 criaturas': 'Duel with 6 creatures', 'Menú': 'Menu', 'Tú': 'You',
    'Duelo: solo con cartas': 'Duel: cards only', 'Preparación': 'Setup', 'Los combates': 'The fights', 'Cartas': 'Cards',
    'Cada jugador tiene seis criaturas, que pelean de una en una. Gana quien deja al rival sin criaturas. No hay tablero, líder ni cambios de criatura.': 'Each player has six creatures, fighting one at a time. You win by leaving the rival with no creatures. There is no board, no leader and no swapping.',
    'Se ponen 12 cartas al azar boca arriba.': '12 random cards are placed face up.',
    'Elige una criatura.': 'Pick a creature.', 'Elige dos criaturas.': 'Pick two creatures.',
    'Quien gana el dado elige una, el rival elige dos, y así de dos en dos hasta que cada uno tiene seis. La última es para quien empezó.': 'Whoever wins the die roll picks one, the rival picks two, and so on two at a time until each has six. The last one goes to whoever started.',
    'Los dos equipos quedan a la vista. Cada uno elige en secreto con quién empieza.': 'Both teams stay visible. Each player secretly chooses who starts.',
    'Se pelea como en el juego normal.': 'Fights work as in the normal game.',
    'La que gana sigue en la mesa con la vida que le queda. Si ya ha gastado una habilidad de una sola vez (Wagyla, Rahu o Ghular), no la recupera. Todo lo demás empieza de cero en cada combate.': 'The winner stays on the table with its remaining HP. If it has already spent a one-time ability (Wagyla, Rahu or Ghular), it does not get it back. Everything else starts from zero in each fight.',
    'Quien pierde elige la siguiente viendo a quién se enfrenta.': 'The loser picks the next creature knowing who it will face.',
    'Si caen las dos a la vez, los dos vuelven a elegir en secreto. Si eran las dos últimas, es empate.': 'If both fall at once, both players choose in secret again. If they were the last two, it is a draw.',
    'Los números se redondean hacia abajo, de 5 en 5: 37,5 pasa a 35.': 'Numbers are rounded down in steps of 5: 37.5 becomes 35.',
    'Cuando Wagyla aguanta el primer golpe, se queda con 5 HP.': 'When Wagyla endures the first hit, it is left with 5 HP.',
    'No se usan Khepri, Nixie, Alfred, Sukra, Naga, Luís y Giru.': 'Khepri, Nixie, Alfred, Sukra, Naga, Luís and Giru are not used.',
    'No se aplican Conmutación (Hesper), Suplantación (Ekim), Ocultismo (Sango y Atar) ni la habilidad de Chaak. Represalia (Pitsen) hace 100 si en el combate anterior cayó una criatura tuya.': "Conmutación (Hesper), Suplantación (Ekim), Ocultismo (Sango and Atar) and Chaak's ability do not apply. Represalia (Pitsen) deals 100 if one of your creatures fell in the previous fight." });
  pat(/^Elección (\d+) de (\d+)$/, 'Pick $1 of $2');
  pat(/^(.+): elige una criatura\.$/, (m, a) => I.t(a) + ': pick a creature.');
  pat(/^(.+): elige dos criaturas\.$/, (m, a) => I.t(a) + ': pick two creatures.');
  pat(/^quedan (\d+)$/, '$1 left');
  pat(/^(\d) de (\d)$/, '$1 of $2');
  pat(/^HP (\d+) de (\d+)$/, 'HP $1 of $2');
  pat(/^(.+), elige una\. La otra es para tu rival\.$/, (m, a) => I.t(a) + ', pick one. The other goes to your rival.');
  pat(/^(.+): elige en secreto quién empieza\.$/, (m, a) => I.t(a) + ': choose in secret who starts.');
  pat(/^(.+): elige quién entra\.$/, (m, a) => I.t(a) + ': choose who comes in.');
  pat(/^(.+) elige en secreto$/, (m, a) => I.t(a) + ' is choosing in secret');
  pat(/^(.+) elige quién entra$/, (m, a) => I.t(a) + ' is choosing who comes in');
  pat(/^Elige (.+)$/, (m, a) => I.t(a) + ' is picking');
  pat(/^(.+) no se usa en este modo\.$/, '$1 is not used in this mode.');
  pat(/^· (\d+) victorias$/, '· $1 wins');
  pat(/^(.+) se queda sin criaturas\.(?: · (\d+) combates?)?$/, (m, a, n) => I.t(a) + ' has no creatures left.' + (n ? ' · ' + n + (n === '1' ? ' fight' : ' fights') : ''));
  pat(/^Caen a la vez las dos últimas criaturas\. · (\d+) combates?$/, (m, n) => 'The last two creatures fall at once. · ' + n + (n === '1' ? ' fight' : ' fights'));
  pat(/^(.+) abandona\. · (\d+) combates?$/, (m, a, n) => I.t(a) + ' resigns. · ' + n + (n === '1' ? ' fight' : ' fights'));
  // nombres de habilidad sueltos («Copia: …») y cabecera del combate del Duelo
  ex({ 'Primer Disparo': 'First Shot', 'Espejo abstracto': 'Abstract mirror', 'Último Aliento': 'Last Breath', Ruleta: 'Roulette', 'Evasión': 'Evasion', Afortunado: 'Lucky', Aguante: 'Endurance', Marcaje: 'Marking' });
  // van delante: otros patrones más generales las cogían a medias
  P.unshift([/^Combate (\d+) · ronda (\d+)$/i, 'Combat $1 · round $2'], [/^Combate (\d+)$/i, 'Combat $1'], [/^(.+) no se usa en este modo\.$/, '$1 is not used in this mode.']);
})(window.I18N);
