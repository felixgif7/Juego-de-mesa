# Entrenamiento de la máquina «Maestra»

- `combate_ap.js` + `junta.js`: aprende a combatir desde cero y crea `combate.json`.
- `partidas.js`: juega partidas completas con el motor real de la web.
- `entrenar.py` (usa `red.py`): juega contra sí misma, contra campeonas anteriores y contra la máquina difícil; aprende de los resultados. Una versión nueva solo sube a campeona si puntúa un 54 % o más en 240 partidas contra la anterior.
- `exporta.py`: crea `js/ia_maestra.json`, lo que usa la web.
- `continuar.py`: una tanda completa; la usa `.github/workflows/entrenar-ia.yml`.
- Si cambian las reglas o las cartas: `continuar.py` lo detecta en la siguiente tanda, vuelve a aprender el combate y sigue entrenando con el motor nuevo. El orden de las cartas en `datos.js` no debe cambiar.

El progreso (pesos, campeonas y tabla de combate) está en la rama `ia-progreso`.
