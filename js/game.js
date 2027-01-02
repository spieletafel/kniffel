/* Spiellogik für Kniffel. Keine Abhängigkeit zur Oberfläche, deshalb mit `node --test` prüfbar.
 *
 * Ein Spiel ist eine Liste von Ereignissen (`events`). Jeder Eintrag ist ein Zug: Spieler, Feld,
 * Würfel, Punkte und Kniffel-Bonus. Der Stand wird bei jeder Anzeige aus dieser Liste berechnet
 * (`analyze`). Wer am Zug ist, ergibt sich aus der Anzahl der Einträge. Jede Aktion gibt ein neues
 * Spielobjekt zurück. Ungültige Eingaben werfen einen RangeError mit deutscher Meldung. */

export const ROUNDS = 13;
export const DICE_COUNT = 5;
export const MIN_PLAYERS = 1;
export const MAX_PLAYERS = 6;
export const NAME_MAX = 20;
export const UPPER_BONUS_FROM = 63;
export const UPPER_BONUS = 35;

/* Bonus für jeden weiteren Kniffel.
 * „anleitung“: 50 Punkte, nur wenn das passende Zahlenfeld noch frei ist (Spielanleitung von Schmidt Spiele).
 * „hundert“: 100 Punkte für jeden weiteren Kniffel (verbreitete Variante nach den Yahtzee-Regeln). */
export const BONUS_RULES = Object.freeze({ anleitung: 50, hundert: 100 });
export const DEFAULT_BONUS_RULE = 'anleitung';
/* Spiele ohne Angabe stammen aus der Zeit vor der Auswahl. Dort galten immer 100 Punkte. */
const LEGACY_BONUS_RULE = 'hundert';

export function bonusValueOf(game) {
  return BONUS_RULES[game.bonusRule ?? LEGACY_BONUS_RULE];
}

export const FULL_HOUSE = 25;
export const SMALL_STRAIGHT = 30;
export const LARGE_STRAIGHT = 40;
export const YAHTZEE = 50;

/* Werte, die im Joker-Fall unabhängig von der Augenzahl gelten. */
const JOKER_VALUES = Object.freeze({
  fullHouse: FULL_HOUSE,
  smallStraight: SMALL_STRAIGHT,
  largeStraight: LARGE_STRAIGHT,
});

/* Die ersten sechs Felder sind der obere Teil. Ihre Reihenfolge entspricht den Augenzahlen 1 bis 6. */
export const CATEGORIES = Object.freeze([
  { key: 'ones', label: 'Einser', group: 'upper', face: 1 },
  { key: 'twos', label: 'Zweier', group: 'upper', face: 2 },
  { key: 'threes', label: 'Dreier', group: 'upper', face: 3 },
  { key: 'fours', label: 'Vierer', group: 'upper', face: 4 },
  { key: 'fives', label: 'Fünfer', group: 'upper', face: 5 },
  { key: 'sixes', label: 'Sechser', group: 'upper', face: 6 },
  { key: 'threeKind', label: 'Dreierpasch', group: 'lower' },
  { key: 'fourKind', label: 'Viererpasch', group: 'lower' },
  { key: 'fullHouse', label: 'Full House', group: 'lower' },
  { key: 'smallStraight', label: 'Kleine Straße', group: 'lower' },
  { key: 'largeStraight', label: 'Große Straße', group: 'lower' },
  { key: 'yahtzee', label: 'Kniffel', group: 'lower' },
  { key: 'chance', label: 'Chance', group: 'lower' },
]);

const BY_KEY = new Map(CATEGORIES.map((category) => [category.key, category]));

export function isCategory(key) {
  return BY_KEY.has(key);
}

export function categoryLabel(key) {
  return BY_KEY.get(key)?.label ?? String(key);
}

/* ───────── Spieler und Spiel ───────── */

export function cleanName(raw, index) {
  const text = String(raw ?? '').replace(/\s+/gu, ' ').trim();
  if ([...text].length > NAME_MAX) {
    throw new RangeError(`Namen dürfen höchstens ${NAME_MAX} Zeichen lang sein.`);
  }
  return text || `Spieler ${index + 1}`;
}

export function createGame(names, { bonusRule = DEFAULT_BONUS_RULE } = {}) {
  if (!Array.isArray(names) || names.length < MIN_PLAYERS || names.length > MAX_PLAYERS) {
    throw new RangeError(`Es sind ${MIN_PLAYERS} bis ${MAX_PLAYERS} Spieler möglich.`);
  }
  if (!Object.hasOwn(BONUS_RULES, bonusRule)) throw new RangeError('Diese Bonus-Regel gibt es nicht.');
  return { players: names.map((name, index) => cleanName(name, index)), bonusRule, events: [] };
}

/* Rückspiel: dieselben Spieler, neues leeres Spiel. */
export function rematch(game) {
  return createGame(game.players, { bonusRule: game.bonusRule });
}

export function serialize(game) {
  return JSON.stringify({ players: game.players, bonusRule: game.bonusRule, events: game.events });
}

/* Liest gespeicherten Text. Beschädigte oder unpassende Daten ergeben null. Dazu werden alle
 * Züge erneut ausgeführt und die Punkte verglichen, damit auch manipulierte Daten abgelehnt werden. */
export function restoreGame(text) {
  if (typeof text !== 'string' || text === '') return null;
  try {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.players) || !Array.isArray(data.events)) return null;
    let game = createGame(data.players.map(String), { bonusRule: data.bonusRule ?? LEGACY_BONUS_RULE });
    for (const event of data.events) {
      if (!event || event.player !== analyze(game).current) return null;
      const manual = event.manual === true;
      game = scoreEntry(game, {
        category: event.category,
        dice: event.dice ?? null,
        points: manual ? event.points : undefined,
        bonus: event.bonus > 0,
      });
      const last = game.events[game.events.length - 1];
      if (last.points !== event.points || last.bonus !== event.bonus || last.manual !== manual) return null;
    }
    return game;
  } catch {
    return null;
  }
}

/* ───────── Würfel und Punkte ───────── */

export function isDie(value) {
  return Number.isInteger(value) && value >= 1 && value <= 6;
}

export function checkDice(dice) {
  if (!Array.isArray(dice) || dice.length !== DICE_COUNT || !dice.every(isDie)) {
    throw new RangeError('Bitte alle fünf Würfel mit einer Augenzahl von 1 bis 6 wählen.');
  }
  return [...dice];
}

function faceCounts(dice) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const die of dice) counts[die] += 1;
  return counts;
}

const diceTotal = (dice) => dice.reduce((sum, die) => sum + die, 0);
const isKniffel = (dice) => dice.every((die) => die === dice[0]);
const maxCount = (dice) => Math.max(...faceCounts(dice));

function isFullHouse(dice) {
  const counts = faceCounts(dice).filter((count) => count > 0).sort((a, b) => a - b);
  return counts.length === 2 && counts[0] === 2 && counts[1] === 3;
}

function hasRun(dice, from, length) {
  const seen = new Set(dice);
  for (let value = from; value < from + length; value += 1) {
    if (!seen.has(value)) return false;
  }
  return true;
}

const isSmallStraight = (dice) => hasRun(dice, 1, 4) || hasRun(dice, 2, 4) || hasRun(dice, 3, 4);
const isLargeStraight = (dice) => hasRun(dice, 1, 5) || hasRun(dice, 2, 5);

/* Punkte nach der normalen Wertung. */
export function naturalPoints(key, dice) {
  const category = BY_KEY.get(key);
  if (!category) throw new RangeError('Dieses Feld gibt es nicht.');
  if (category.face) return faceCounts(dice)[category.face] * category.face;
  switch (key) {
    case 'threeKind':
      return maxCount(dice) >= 3 ? diceTotal(dice) : 0;
    case 'fourKind':
      return maxCount(dice) >= 4 ? diceTotal(dice) : 0;
    case 'fullHouse':
      return isFullHouse(dice) ? FULL_HOUSE : 0;
    case 'smallStraight':
      return isSmallStraight(dice) ? SMALL_STRAIGHT : 0;
    case 'largeStraight':
      return isLargeStraight(dice) ? LARGE_STRAIGHT : 0;
    case 'yahtzee':
      return isKniffel(dice) ? YAHTZEE : 0;
    default:
      return diceTotal(dice); // Chance
  }
}

/* Punkte im Joker-Fall: Ein Kniffel gilt in jedem Unterfeld als Joker. */
export function jokerPoints(key, dice) {
  return JOKER_VALUES[key] ?? naturalPoints(key, dice);
}

let possibleCache = null;

/* Alle Punktwerte, die ein Feld annehmen kann, aufsteigend: die Werte aus allen Würfen plus 0 (Streichen).
 * Beispiel Dreier: 0, 3, 6, 9, 12, 15. Damit lassen sich unmögliche Werte wie 14 ausschließen. */
export function possiblePoints(key) {
  if (!BY_KEY.has(key)) throw new RangeError('Dieses Feld gibt es nicht.');
  if (possibleCache === null) {
    possibleCache = new Map(CATEGORIES.map((category) => [category.key, new Set()]));
    for (let a = 1; a <= 6; a += 1)
      for (let b = 1; b <= 6; b += 1)
        for (let c = 1; c <= 6; c += 1)
          for (let d = 1; d <= 6; d += 1)
            for (let e = 1; e <= 6; e += 1) {
              const roll = [a, b, c, d, e];
              for (const category of CATEGORIES) {
                possibleCache.get(category.key).add(naturalPoints(category.key, roll));
              }
            }
    /* Jedes Feld darf mit 0 gestrichen werden, auch Chance (mindestens 5 Punkte mit Würfeln). */
    for (const category of CATEGORIES) possibleCache.get(category.key).add(0);
  }
  return [...possibleCache.get(key)].sort((x, y) => x - y);
}

/* Höchstmöglicher Wert eines Feldes. Grenze für die Direkteingabe. */
export function maxPoints(key) {
  const category = BY_KEY.get(key);
  if (!category) throw new RangeError('Dieses Feld gibt es nicht.');
  if (category.face) return 5 * category.face;
  const limits = {
    threeKind: 30,
    fourKind: 30,
    fullHouse: FULL_HOUSE,
    smallStraight: SMALL_STRAIGHT,
    largeStraight: LARGE_STRAIGHT,
    yahtzee: YAHTZEE,
    chance: 30,
  };
  return limits[key];
}

/* ───────── Auswertung ───────── */

function cellsFor(game, player) {
  const cells = new Map();
  let yahtzeeBonus = 0;
  for (const event of game.events) {
    if (event.player !== player) continue;
    cells.set(event.category, event.points);
    yahtzeeBonus += event.bonus;
  }
  return { cells, yahtzeeBonus };
}

export function analyze(game) {
  const count = game.players.length;
  const turn = game.events.length;
  const finished = turn >= ROUNDS * count;

  const players = game.players.map((name, index) => {
    const { cells, yahtzeeBonus } = cellsFor(game, index);
    let upper = 0;
    let lower = 0;
    for (const [key, points] of cells) {
      if (BY_KEY.get(key).group === 'upper') upper += points;
      else lower += points;
    }
    const upperBonus = upper >= UPPER_BONUS_FROM ? UPPER_BONUS : 0;
    return {
      index,
      name,
      cells,
      filled: cells.size,
      upper,
      upperBonus,
      lower,
      yahtzeeBonus,
      total: upper + upperBonus + lower + yahtzeeBonus,
    };
  });

  return {
    players,
    turn,
    finished,
    round: finished ? ROUNDS : Math.floor(turn / count) + 1,
    current: finished ? null : turn % count,
  };
}

/* Kniffel mit schon eingetragenem Kniffel-Feld (50): Bonus und Joker-Regel gelten. */
function isJokerRoll(cells, dice) {
  return isKniffel(dice) && cells.get('yahtzee') === YAHTZEE;
}

/* Bonus für einen Joker-Wurf. Nach der Anleitung gibt es ihn nur, solange das Zahlenfeld frei ist. */
function jokerBonus(game, cells, dice) {
  const faceKey = CATEGORIES[dice[0] - 1].key;
  return game.bonusRule === 'anleitung' && cells.has(faceKey) ? 0 : bonusValueOf(game);
}

/* Erlaubte Felder für den aktuellen Zug. Ohne Würfel sind alle offenen Felder erlaubt. */
export function allowedCategories(game, dice = null) {
  const state = analyze(game);
  if (state.finished) return [];
  const { cells } = state.players[state.current];
  const open = CATEGORIES.filter((category) => !cells.has(category.key)).map((category) => category.key);
  const roll = dice === null ? null : checkDice(dice);
  if (roll === null || !isJokerRoll(cells, roll)) return open;

  /* Joker-Regel: Ist das passende Oberfeld frei, muss es dort stehen. Sonst ein freies Unterfeld.
   * Sind auch die Unterfelder voll, bleibt ein freies Oberfeld (ergibt 0). */
  const faceKey = CATEGORIES[roll[0] - 1].key;
  if (open.includes(faceKey)) return [faceKey];
  const lower = open.filter((key) => BY_KEY.get(key).group === 'lower');
  return lower.length > 0 ? lower : open;
}

/* Alle Felder mit Punkten und Status, für die Oberfläche. Ohne Würfel sind die Punkte null. */
export function scoreOptions(game, dice = null) {
  const state = analyze(game);
  if (state.finished) return { player: null, joker: false, bonus: 0, options: [] };

  const { cells } = state.players[state.current];
  const roll = dice === null ? null : checkDice(dice);
  const joker = roll !== null && isJokerRoll(cells, roll);
  const allowed = new Set(allowedCategories(game, roll));

  return {
    player: state.current,
    joker,
    bonus: joker ? jokerBonus(game, cells, roll) : 0,
    options: CATEGORIES.map((category) => ({
      key: category.key,
      label: category.label,
      group: category.group,
      filled: cells.has(category.key),
      allowed: allowed.has(category.key),
      points: roll === null ? null : joker ? jokerPoints(category.key, roll) : naturalPoints(category.key, roll),
    })),
  };
}

/* ───────── Aktionen ───────── */

/* Trägt einen Zug ein. Zwei Wege:
 * - Würfel: alle fünf Augen gewählt. Die Punkte berechnet die App, die Joker-Regel gilt.
 * - Direkteingabe: Punkte frei eingetragen (`points`). Ohne Würfel gilt keine Joker-Regel.
 *   Der Kniffel-Bonus wird dann mit `bonus` angegeben und ist nur möglich, wenn das Kniffel-Feld 50 hat.
 * Mit Würfeln und abweichenden Punkten wird der Eintrag als `manual` markiert. */
export function scoreEntry(game, { category, dice = null, points, bonus = false } = {}) {
  const state = analyze(game);
  if (state.finished) throw new RangeError('Das Spiel ist bereits beendet.');
  if (!isCategory(category)) throw new RangeError('Bitte ein Feld wählen.');

  const player = state.players[state.current];
  if (player.cells.has(category)) {
    throw new RangeError(`„${categoryLabel(category)}“ ist bei ${player.name} schon eingetragen.`);
  }

  const roll = dice === null ? null : checkDice(dice);
  const joker = roll !== null && isJokerRoll(player.cells, roll);
  const allowed = allowedCategories(game, roll);
  if (!allowed.includes(category)) {
    const names = allowed.map(categoryLabel).join(', ');
    throw new RangeError(
      `Durch die Joker-Regel ist „${categoryLabel(category)}“ gesperrt. Erlaubt sind: ${names}.`,
    );
  }

  const computed = roll === null ? null : joker ? jokerPoints(category, roll) : naturalPoints(category, roll);
  const label = categoryLabel(category);
  let value;
  if (points === undefined || points === null) {
    if (computed === null) throw new RangeError('Bitte Punkte eingeben oder alle fünf Würfel wählen.');
    value = computed;
  } else {
    if (!Number.isInteger(points)) throw new RangeError('Bitte eine ganze Zahl eingeben.');
    if (computed !== null && points !== computed && points !== 0) {
      throw new RangeError(`Mit diesen Würfeln ergibt „${label}“ ${computed} Punkte. Gestrichen wird mit 0.`);
    }
    const possible = possiblePoints(category);
    if (!possible.includes(points)) {
      throw new RangeError(`„${label}“ kann nicht ${points} Punkte haben. Möglich sind: ${possible.join(', ')}.`);
    }
    value = points;
  }
  /* Ohne Würfel ist jeder mögliche Wert eine Direkteingabe. Mit Würfeln steht der berechnete Wert
   * oder 0 (Streichen): dann ist der Eintrag manuell. */
  const manual = roll === null || value !== computed;

  let bonusValue = 0;
  if (joker) {
    bonusValue = jokerBonus(game, player.cells, roll);
  } else if (bonus) {
    if (player.cells.get('yahtzee') !== YAHTZEE) {
      throw new RangeError('Den Kniffel-Bonus gibt es nur, wenn das Kniffel-Feld 50 Punkte hat.');
    }
    const { face } = BY_KEY.get(category);
    if (game.bonusRule === 'anleitung' && value !== 5 * face) {
      throw new RangeError('Den Kniffel-Bonus gibt es nur, wenn der Kniffel im passenden Zahlenfeld steht.');
    }
    bonusValue = bonusValueOf(game);
  }

  return {
    ...game,
    players: [...game.players],
    events: [
      ...game.events,
      { player: state.current, category, dice: roll, points: value, bonus: bonusValue, manual },
    ],
  };
}

/* Würfelwahl mit berechneten Punkten (ohne Direkteingabe). */
export function scoreTurn(game, { dice, category } = {}) {
  return scoreEntry(game, { category, dice });
}

export function undoLast(game) {
  if (game.events.length === 0) throw new RangeError('Es gibt noch nichts zurückzunehmen.');
  return { ...game, players: [...game.players], events: game.events.slice(0, -1) };
}

/* ───────── Ergebnis und Rechenschritte ───────── */

/* Rangliste mit gemeinsamen Plätzen bei Gleichstand (1, 1, 3, …). */
export function rankings(game) {
  const { players } = analyze(game);
  const sorted = [...players].sort((a, b) => b.total - a.total || a.index - b.index);
  let rank = 0;
  let previous = null;
  return sorted.map((player, position) => {
    if (previous === null || player.total !== previous) {
      rank = position + 1;
      previous = player.total;
    }
    return { rank, index: player.index, name: player.name, total: player.total };
  });
}

function explain(event) {
  const category = BY_KEY.get(event.category);
  const { dice, points } = event;
  if (event.manual && points === 0 && event.dice) return 'Gestrichen: 0 Punkte';
  if (event.manual) return `Direkteingabe: ${points} Punkte`;
  if (event.bonus > 0 && JOKER_VALUES[category.key] !== undefined) return `Joker-Wert ${points}`;
  if (category.face) return `${faceCounts(dice)[category.face]} × ${category.face} = ${points}`;

  const sum = `Augensumme ${dice.join(' + ')} = ${diceTotal(dice)}`;
  switch (category.key) {
    case 'threeKind':
      return points > 0 ? sum : 'kein Dreierpasch = 0';
    case 'fourKind':
      return points > 0 ? sum : 'kein Viererpasch = 0';
    case 'fullHouse':
      return points > 0 ? `3 gleiche + 2 gleiche = ${FULL_HOUSE}` : 'kein Full House = 0';
    case 'smallStraight':
      return points > 0 ? `4 Augen in Folge = ${SMALL_STRAIGHT}` : 'keine kleine Straße = 0';
    case 'largeStraight':
      return points > 0 ? `5 Augen in Folge = ${LARGE_STRAIGHT}` : 'keine große Straße = 0';
    case 'yahtzee':
      return points > 0 ? `5 gleiche Augen = ${YAHTZEE}` : 'kein Kniffel = 0';
    default:
      return sum;
  }
}

/* Ein Schritt je Zug, neueste zuerst. `change` ist die Veränderung des Gesamtstands dieses Spielers. */
export function calculationSteps(game) {
  const count = game.players.length;
  const steps = [];
  let before = analyze({ ...game, events: [] });

  game.events.forEach((event, index) => {
    const after = analyze({ ...game, events: game.events.slice(0, index + 1) });
    const round = Math.floor(index / count) + 1;
    const from = before.players[event.player];
    const to = after.players[event.player];

    const parts = [explain(event)];
    if (event.bonus > 0) parts.push(`Kniffel-Bonus +${event.bonus}`);
    if (from.upperBonus === 0 && to.upperBonus > 0) parts.push(`Oberer Bonus +${UPPER_BONUS}`);

    steps.push({
      round,
      player: to.name,
      title: `Runde ${round} · ${to.name} · ${categoryLabel(event.category)}`,
      calc: parts.join(' · '),
      change: to.total - from.total,
      standing: after.players.map((player) => `${player.name} ${player.total}`).join(' · '),
    });
    before = after;
  });

  return steps.reverse();
}
