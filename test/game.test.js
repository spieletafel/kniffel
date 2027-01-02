import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  allowedCategories,
  analyze,
  calculationSteps,
  cleanName,
  createGame,
  naturalPoints,
  rankings,
  rematch,
  restoreGame,
  scoreOptions,
  scoreTurn,
  serialize,
  undoLast,
} from '../js/game.js';

const names = (n) => Array.from({ length: n }, (_, i) => `P${i + 1}`);

/* Spielt einen Zug und gibt das neue Spiel zurück. */
const play = (game, dice, category) => scoreTurn(game, { dice, category });

/* Spielt Züge der Reihe nach: [würfel, feld]. */
const playAll = (game, turns) => turns.reduce((g, [dice, category]) => play(g, dice, category), game);

/* Einzelspieler-Serie: 6 Oberfelder mit 63 Punkten insgesamt (Bonus) und 7 Unterfelder. */
const UPPER_SERIES = [
  [[1, 1, 1, 2, 3], 'ones'], // 3
  [[2, 2, 2, 4, 5], 'twos'], // 6
  [[3, 3, 3, 1, 6], 'threes'], // 9
  [[4, 4, 4, 1, 2], 'fours'], // 12
  [[5, 5, 5, 1, 2], 'fives'], // 15
  [[6, 6, 6, 1, 2], 'sixes'], // 18
];

test('Oberes Feld zählt die Augen des Faches', () => {
  assert.equal(naturalPoints('ones', [1, 1, 2, 3, 4]), 2);
  assert.equal(naturalPoints('sixes', [1, 1, 2, 3, 4]), 0);
  assert.equal(naturalPoints('fives', [5, 5, 5, 5, 5]), 25);
});

test('Dreierpasch und Viererpasch zählen die Augensumme nur bei genug gleichen Würfeln', () => {
  assert.equal(naturalPoints('threeKind', [4, 4, 4, 1, 2]), 15);
  assert.equal(naturalPoints('threeKind', [4, 4, 1, 2, 3]), 0);
  assert.equal(naturalPoints('fourKind', [6, 6, 6, 6, 1]), 25);
  assert.equal(naturalPoints('fourKind', [6, 6, 6, 1, 2]), 0);
});

test('Full House: genau 3 gleiche und 2 gleiche, 5 gleiche zählen nicht', () => {
  assert.equal(naturalPoints('fullHouse', [2, 2, 3, 3, 3]), 25);
  assert.equal(naturalPoints('fullHouse', [3, 3, 3, 3, 3]), 0);
  assert.equal(naturalPoints('fullHouse', [6, 6, 6, 6, 1]), 0);
});

test('Kleine Straße: vier Augen in Folge, in jeder Lage', () => {
  assert.equal(naturalPoints('smallStraight', [1, 2, 3, 4, 6]), 30);
  assert.equal(naturalPoints('smallStraight', [2, 3, 4, 5, 5]), 30);
  assert.equal(naturalPoints('smallStraight', [3, 4, 5, 6, 1]), 30);
  assert.equal(naturalPoints('smallStraight', [1, 2, 4, 5, 6]), 0);
});

test('Große Straße: fünf Augen in Folge', () => {
  assert.equal(naturalPoints('largeStraight', [1, 2, 3, 4, 5]), 40);
  assert.equal(naturalPoints('largeStraight', [6, 2, 4, 5, 3]), 40);
  assert.equal(naturalPoints('largeStraight', [1, 2, 3, 4, 6]), 0);
});

test('Kniffel zählt 50 nur bei fünf gleichen Würfeln, Chance ist die Summe', () => {
  assert.equal(naturalPoints('yahtzee', [2, 2, 2, 2, 2]), 50);
  assert.equal(naturalPoints('yahtzee', [2, 2, 2, 2, 3]), 0);
  assert.equal(naturalPoints('chance', [1, 2, 3, 4, 6]), 16);
});

test('Spieler: 1 bis 6, Namen werden bereinigt, Standardnamen', () => {
  assert.throws(() => createGame([]), RangeError);
  assert.throws(() => createGame(names(7)), RangeError);
  assert.deepEqual(createGame(['  Anna   Lisa ', '', 'Ben']).players, ['Anna Lisa', 'Spieler 2', 'Ben']);
  assert.equal(createGame(names(1)).players.length, 1);
  assert.throws(() => cleanName('x'.repeat(21), 0), /höchstens 20 Zeichen/);
  assert.equal(cleanName('x'.repeat(20), 0).length, 20);
});

test('Zugreihenfolge wechselt im Uhrzeigersinn, 13 Runden je Spieler', () => {
  let game = createGame(names(2));
  assert.equal(analyze(game).current, 0);
  game = play(game, [1, 2, 3, 4, 6], 'chance');
  assert.equal(analyze(game).current, 1);
  game = play(game, [1, 2, 3, 4, 6], 'chance');
  assert.equal(analyze(game).current, 0);
  assert.equal(analyze(game).round, 2);

  const full = Array.from({ length: 13 }, (_, i) => i);
  let done = createGame(names(2));
  for (let turn = 0; turn < 26; turn += 1) {
    const category = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes', 'threeKind', 'fourKind',
      'fullHouse', 'smallStraight', 'largeStraight', 'yahtzee', 'chance'][full[turn % 13]];
    done = play(done, [1, 2, 3, 4, 6], category);
  }
  assert.equal(analyze(done).finished, true);
  assert.equal(analyze(done).current, null);
  assert.throws(() => play(done, [1, 2, 3, 4, 6], 'chance'), /beendet/);
});

test('Ungültige Züge werfen deutsche Fehlermeldungen', () => {
  const game = createGame(names(1));
  assert.throws(() => play(game, [1, 2, 3, 4], 'chance'), /fünf Würfel/);
  assert.throws(() => play(game, [1, 2, 3, 4, 7], 'chance'), /fünf Würfel/);
  assert.throws(() => scoreTurn(game, { dice: [1, 2, 3, 4, 5], category: 'unbekannt' }), /Bitte ein Feld/);
  const once = play(game, [1, 2, 3, 4, 5], 'chance');
  assert.throws(() => play(once, [1, 2, 3, 4, 5], 'chance'), /schon eingetragen/);
});

test('Oberer Bonus: ab 63 Punkten gibt es 35 Extrapunkte', () => {
  const game = playAll(createGame(names(1)), UPPER_SERIES);
  const state = analyze(game).players[0];
  assert.equal(state.upper, 63);
  assert.equal(state.upperBonus, 35);
  assert.equal(state.total, 98);

  const short = playAll(createGame(names(1)), UPPER_SERIES.slice(0, 5));
  assert.equal(analyze(short).players[0].upperBonus, 0);
});

test('Kniffel-Bonus und Joker: zweiter Kniffel mit freiem Oberfeld muss dort stehen', () => {
  let game = playAll(createGame(names(1), { bonusRule: 'hundert' }), [[[3, 3, 3, 3, 3], 'yahtzee']]);
  assert.equal(analyze(game).players[0].cells.get('yahtzee'), 50);

  // Oberes Dreier-Feld ist noch frei: nur dort erlaubt.
  assert.deepEqual(allowedCategories(game, [3, 3, 3, 3, 3]), ['threes']);
  assert.throws(() => play(game, [3, 3, 3, 3, 3], 'fullHouse'), /gesperrt/);

  game = play(game, [3, 3, 3, 3, 3], 'threes');
  const state = analyze(game).players[0];
  assert.equal(state.yahtzeeBonus, 100);
  assert.equal(state.total, 50 + 15 + 100);
});

test('Joker: ist das Oberfeld belegt, gelten die Unterfelder mit Joker-Werten', () => {
  let game = playAll(createGame(names(1), { bonusRule: 'hundert' }), [
    [[3, 3, 3, 3, 3], 'yahtzee'],
    [[1, 1, 1, 2, 3], 'ones'],
    [[3, 3, 3, 3, 3], 'threes'],
  ]);
  const options = scoreOptions(game, [3, 3, 3, 3, 3]);
  assert.equal(options.joker, true);
  assert.equal(options.bonus, 100);
  const fullHouse = options.options.find((o) => o.key === 'fullHouse');
  assert.equal(fullHouse.allowed, true);
  assert.equal(fullHouse.points, 25);
  const smallStraight = options.options.find((o) => o.key === 'smallStraight');
  assert.equal(smallStraight.points, 30);
  assert.equal(options.options.find((o) => o.key === 'ones').allowed, false);

  game = play(game, [3, 3, 3, 3, 3], 'fullHouse');
  assert.equal(analyze(game).players[0].cells.get('fullHouse'), 25);
  assert.equal(analyze(game).players[0].yahtzeeBonus, 200);
});

test('Joker: sind alle Unterfelder voll, ist ein freies Oberfeld mit 0 erlaubt', () => {
  const lowerKeys = ['threeKind', 'fourKind', 'fullHouse', 'smallStraight', 'largeStraight', 'chance'];
  const setup = [[[3, 3, 3, 3, 3], 'yahtzee'], [[1, 1, 1, 2, 3], 'ones']];
  // Unterfelder füllen (ohne Kniffel), das Oberfeld Dreier bleibt frei.
  const dicePerKey = {
    threeKind: [6, 6, 6, 1, 2],
    fourKind: [6, 6, 6, 6, 1],
    fullHouse: [2, 2, 3, 3, 3],
    smallStraight: [1, 2, 3, 4, 6],
    largeStraight: [1, 2, 3, 4, 5],
    chance: [2, 4, 6, 1, 3],
  };
  const filler = lowerKeys.map((key) => [dicePerKey[key], key]);
  // Ein Spieler: jeder Eintrag ist sein nächster Zug.
  let game = playAll(createGame(names(1)), [...setup, ...filler]);
  // Alle Unterfelder und der Kniffel sind voll, das Oberfeld Dreier ist noch frei: nur dort erlaubt.
  assert.deepEqual(allowedCategories(game, [3, 3, 3, 3, 3]), ['threes']);
  game = playAll(game, [[[3, 3, 3, 3, 3], 'threes']]);
  // Jetzt sind nur noch die Oberfelder Zweier, Vierer, Fünfer, Sechser offen (Einser und Dreier sind belegt).
  const open = allowedCategories(game, [3, 3, 3, 3, 3]);
  assert.ok(open.length > 0 && open.every((key) => ['twos', 'fours', 'fives', 'sixes'].includes(key)));
  assert.equal(scoreOptions(game, [3, 3, 3, 3, 3]).options.find((o) => o.key === 'twos').points, 0);
});

test('Kniffel-Feld mit 0 gestrichen: kein Bonus und keine Joker-Regel', () => {
  let game = playAll(createGame(names(1)), [[[1, 2, 3, 4, 5], 'yahtzee']]);
  assert.equal(analyze(game).players[0].cells.get('yahtzee'), 0);
  game = play(game, [3, 3, 3, 3, 3], 'threes');
  assert.equal(analyze(game).players[0].yahtzeeBonus, 0);
  assert.equal(analyze(game).players[0].cells.get('threes'), 15);
});

test('Ohne Würfel sind alle offenen Felder erlaubt und ohne Punkte', () => {
  const game = playAll(createGame(names(1)), [[[3, 3, 3, 3, 3], 'yahtzee']]);
  assert.equal(allowedCategories(game).length, 12);
  const options = scoreOptions(game);
  assert.equal(options.options.every((o) => o.points === null), true);
});

test('Rangliste: Gleichstand teilt sich den Platz, Namen bleiben erhalten', () => {
  const game = playAll(createGame(['Anna', 'Ben', 'Cem']), [
    [[1, 2, 3, 4, 6], 'chance'], // Anna 16
    [[1, 2, 3, 4, 6], 'chance'], // Ben 16
    [[6, 6, 6, 6, 6], 'yahtzee'], // Cem 50
  ]);
  const ranks = rankings(game);
  assert.deepEqual(ranks.map((r) => [r.name, r.rank, r.total]), [
    ['Cem', 1, 50],
    ['Anna', 2, 16],
    ['Ben', 2, 16],
  ]);
});

test('Rechenschritte: neueste zuerst, Veränderungen ergeben den Stand', () => {
  const game = playAll(createGame(names(2)), [
    [[1, 1, 1, 2, 3], 'ones'],
    [[2, 2, 2, 4, 5], 'twos'],
    [[3, 3, 3, 3, 3], 'yahtzee'],
  ]);
  const steps = calculationSteps(game);
  assert.equal(steps.length, 3);
  assert.match(steps[0].title, /Runde 2 · P1 · Kniffel/);
  assert.equal(steps[0].change, 50);
  assert.match(steps[2].calc, /3 × 1 = 3/);
  assert.match(steps[2].standing, /P1 3 · P2 0/);
  const sumChanges = steps.reduce((sum, s) => sum + s.change, 0);
  assert.equal(sumChanges, analyze(game).players.reduce((sum, p) => sum + p.total, 0));
});

test('Rechenschritte nennen Kniffel-Bonus und oberen Bonus beim Zug, der ihn auslöst', () => {
  const game = playAll(createGame(names(1), { bonusRule: 'hundert' }), [...UPPER_SERIES, [[3, 3, 3, 3, 3], 'yahtzee']]);
  const steps = calculationSteps(game);
  // Neueste zuerst: Index 0 ist der Kniffel, Index 1 der Sechser mit dem oberen Bonus.
  assert.equal(steps[1].title.endsWith('Sechser'), true);
  assert.match(steps[1].calc, /Oberer Bonus \+35/);
  assert.doesNotMatch(steps[0].calc, /Oberer Bonus/);
  const kniffel = playAll(createGame(names(1), { bonusRule: 'hundert' }), [[[3, 3, 3, 3, 3], 'yahtzee'], [[3, 3, 3, 3, 3], 'threes']]);
  assert.match(calculationSteps(kniffel)[0].calc, /Kniffel-Bonus \+100/);
});

test('Rückgängig entfernt den letzten Zug, bei leerem Spiel gibt es eine Meldung', () => {
  const game = playAll(createGame(names(2)), [[[1, 2, 3, 4, 6], 'chance'], [[1, 2, 3, 4, 6], 'chance']]);
  const back = undoLast(game);
  assert.equal(back.events.length, 1);
  assert.equal(analyze(back).current, 1);
  assert.throws(() => undoLast(createGame(names(1))), /nichts zurückzunehmen/);
});

test('Speichern: Stand wird vollständig wiederhergestellt', () => {
  const game = playAll(createGame(['Anna', 'Ben']), [
    [[1, 1, 1, 2, 3], 'ones'],
    [[3, 3, 3, 3, 3], 'yahtzee'],
  ]);
  const restored = restoreGame(serialize(game));
  assert.deepEqual(restored, game);
});

test('Speichern: beschädigte oder manipulierte Daten werden verworfen', () => {
  assert.equal(restoreGame(null), null);
  assert.equal(restoreGame('{kaputt'), null);
  assert.equal(restoreGame('{"players":"x","events":[]}'), null);
  const game = playAll(createGame(names(1)), [[[1, 1, 1, 2, 3], 'ones']]);
  const tampered = JSON.parse(serialize(game));
  tampered.events[0].points = 99;
  assert.equal(restoreGame(JSON.stringify(tampered)), null);
  const wrongPlayer = JSON.parse(serialize(game));
  wrongPlayer.events[0].player = 1;
  assert.equal(restoreGame(JSON.stringify(wrongPlayer)), null);
});

test('Rückspiel: dieselben Namen, leeres Spiel', () => {
  const game = playAll(createGame(['Anna', 'Ben']), [[[1, 1, 1, 2, 3], 'ones']]);
  const again = rematch(game);
  assert.deepEqual(again.players, ['Anna', 'Ben']);
  assert.deepEqual(again.events, []);
});

/* ───────── Direkteingabe und Kniffel-Bonus per Schalter ───────── */

import { maxPoints, possiblePoints, scoreEntry, CATEGORIES } from '../js/game.js';

test('Maximalpunkte je Feld', () => {
  assert.equal(maxPoints('sixes'), 30);
  assert.equal(maxPoints('ones'), 5);
  assert.equal(maxPoints('fullHouse'), 25);
  assert.equal(maxPoints('largeStraight'), 40);
  assert.equal(maxPoints('yahtzee'), 50);
  assert.equal(maxPoints('chance'), 30);
});

test('Direkteingabe ohne Würfel trägt die eingegebenen Punkte ein und ist als manuell markiert', () => {
  const game = scoreEntry(createGame(names(1)), { category: 'chance', points: 17 });
  assert.deepEqual(game.events[0], { player: 0, category: 'chance', dice: null, points: 17, bonus: 0, manual: true });
});

test('Mit Würfeln steht der berechnete Wert oder Streichen (0), andere Werte werden abgelehnt', () => {
  const dice = [3, 3, 1, 2, 6];
  const ok = scoreEntry(createGame(names(1)), { category: 'threes', dice, points: 6 });
  assert.equal(ok.events[0].manual, false);
  assert.equal(ok.events[0].points, 6);
  assert.throws(() => scoreEntry(createGame(names(1)), { category: 'threes', dice, points: 3 }), /ergibt „Dreier“ 6 Punkte/);
  const struck = scoreEntry(createGame(names(1)), { category: 'threes', dice, points: 0 });
  assert.deepEqual(
    { points: struck.events[0].points, manual: struck.events[0].manual, dice: struck.events[0].dice },
    { points: 0, manual: true, dice },
  );
});

test('Streichen mit Würfeln: 0 Punkte, Joker-Sperre und Kniffel-Bonus gelten weiter', () => {
  const game = playAll(createGame(names(1), { bonusRule: 'hundert' }), [[[5, 5, 5, 5, 5], 'yahtzee']]);
  const kniffel = [5, 5, 5, 5, 5];
  assert.throws(() => scoreEntry(game, { category: 'chance', dice: kniffel, points: 0 }), /gesperrt/);
  const struck = scoreEntry(game, { category: 'fives', dice: kniffel, points: 0 });
  const event = struck.events[1];
  assert.deepEqual({ points: event.points, bonus: event.bonus, manual: event.manual }, { points: 0, bonus: 100, manual: true });
  assert.deepEqual(restoreGame(serialize(struck)), struck);
});

test('Streichen-Eintrag mit Würfeln bleibt beim Neuladen erhalten und wird als Streichung erklärt', () => {
  const game = scoreEntry(createGame(names(1)), { category: 'sixes', dice: [6, 6, 1, 2, 3], points: 0 });
  assert.equal(game.events[0].manual, true);
  assert.deepEqual(restoreGame(serialize(game)), game);
  assert.equal(calculationSteps(game)[0].calc, 'Gestrichen: 0 Punkte');
});

test('Punkte außerhalb des möglichen Bereichs werden abgelehnt', () => {
  const game = createGame(names(1));
  assert.throws(() => scoreEntry(game, { category: 'yahtzee', points: 51 }), /kann nicht 51 Punkte haben/);
  assert.throws(() => scoreEntry(game, { category: 'ones', points: -1 }), /kann nicht -1 Punkte haben/);
  assert.throws(() => scoreEntry(game, { category: 'ones', points: 2.5 }), /ganze Zahl/);
  assert.throws(() => scoreEntry(game, { category: 'ones' }), /Punkte eingeben/);
});

test('Dreier mit 14 Punkten ist unmöglich, 15 und 0 sind möglich', () => {
  const game = createGame(names(1));
  assert.throws(() => scoreEntry(game, { category: 'threes', points: 14 }), /Möglich sind: 0, 3, 6, 9, 12, 15/);
  assert.equal(scoreEntry(game, { category: 'threes', points: 15 }).events[0].points, 15);
  assert.equal(scoreEntry(game, { category: 'threes', points: 0 }).events[0].points, 0);
});

test('Für jedes Feld sind genau die möglichen Werte erlaubt', () => {
  const game = createGame(names(1));
  for (const { key } of CATEGORIES) {
    const possible = new Set(possiblePoints(key));
    for (let value = 0; value <= maxPoints(key); value += 1) {
      if (possible.has(value)) {
        assert.equal(scoreEntry(game, { category: key, points: value }).events[0].points, value, `${key} ${value}`);
      } else {
        assert.throws(() => scoreEntry(game, { category: key, points: value }), RangeError, `${key} ${value}`);
      }
    }
  }
});

test('Jedes Feld kann mit 0 gestrichen werden, auch Chance', () => {
  const game = createGame(names(1));
  assert.equal(possiblePoints('chance')[0], 0);
  assert.equal(scoreEntry(game, { category: 'chance', points: 0 }).events[0].points, 0);
  assert.equal(scoreEntry(game, { category: 'chance', dice: [1, 1, 1, 1, 1], points: 0 }).events[0].manual, true);
});

test('Mögliche Werte je Feld', () => {
  assert.deepEqual(possiblePoints('threes'), [0, 3, 6, 9, 12, 15]);
  assert.deepEqual(possiblePoints('fullHouse'), [0, 25]);
  assert.deepEqual(possiblePoints('smallStraight'), [0, 30]);
  assert.deepEqual(possiblePoints('largeStraight'), [0, 40]);
  assert.deepEqual(possiblePoints('yahtzee'), [0, 50]);
});

test('Kniffel-Bonus per Schalter nur, wenn das Kniffel-Feld 50 Punkte hat', () => {
  const game = createGame(names(1), { bonusRule: 'hundert' });
  assert.throws(() => scoreEntry(game, { category: 'chance', points: 10, bonus: true }), /Kniffel-Feld 50/);
  const withYahtzee = playAll(game, [[[3, 3, 3, 3, 3], 'yahtzee']]);
  const bonus = scoreEntry(withYahtzee, { category: 'chance', points: 10, bonus: true });
  assert.equal(bonus.events[1].bonus, 100);
  assert.equal(analyze(bonus).players[0].total, 50 + 10 + 100);
});

test('Joker-Regel gilt auch bei Eingabe mit Würfeln', () => {
  const game = playAll(createGame(names(1), { bonusRule: 'hundert' }), [
    [[3, 3, 3, 3, 3], 'yahtzee'],
    [[1, 1, 1, 2, 3], 'ones'],
  ]);
  // Dreier ist frei: ein Kniffel darf nur dort stehen.
  assert.throws(() => scoreEntry(game, { category: 'chance', dice: [3, 3, 3, 3, 3] }), /gesperrt/);
  const entered = scoreEntry(game, { category: 'threes', dice: [3, 3, 3, 3, 3] });
  assert.deepEqual(
    { points: entered.events[2].points, bonus: entered.events[2].bonus, manual: entered.events[2].manual },
    { points: 15, bonus: 100, manual: false },
  );
});

test('Gespeicherte Direkteingaben werden wiederhergestellt', () => {
  const game = scoreEntry(playAll(createGame(['A', 'B']), [[[1, 1, 1, 2, 3], 'ones']]), {
    category: 'chance',
    points: 21,
  });
  const restored = restoreGame(serialize(game));
  assert.deepEqual(restored, game);
});

test('Manipulierte Direkteingaben (Punkte über dem Höchstwert) werden verworfen', () => {
  const game = scoreEntry(createGame(names(1)), { category: 'yahtzee', points: 0 });
  const tampered = JSON.parse(serialize(game));
  tampered.events[0].points = 99;
  assert.equal(restoreGame(JSON.stringify(tampered)), null);
});

test('Ältere Einträge ohne Feld manual werden weiter gelesen', () => {
  const legacy = JSON.stringify({
    players: ['A'],
    events: [{ player: 0, category: 'ones', dice: [1, 1, 1, 2, 3], points: 3, bonus: 0 }],
  });
  assert.equal(restoreGame(legacy).events[0].points, 3);
});

/* ───────── Bonus-Regel: Anleitung (50) oder Variante (100) ───────── */

test('Anleitung: 50 Zusatzpunkte, solange das Zahlenfeld frei ist, danach Joker ohne Bonus', () => {
  const fuenf = [5, 5, 5, 5, 5];
  let game = playAll(createGame(names(1)), [[fuenf, 'yahtzee']]);
  assert.equal(scoreOptions(game, fuenf).bonus, 50);
  game = play(game, fuenf, 'fives');
  assert.equal(analyze(game).players[0].total, 50 + 25 + 50);
  assert.equal(scoreOptions(game, fuenf).bonus, 0);
  game = play(game, fuenf, 'largeStraight');
  assert.equal(analyze(game).players[0].total, 50 + 25 + 50 + 40);
  assert.deepEqual(restoreGame(serialize(game)), game);
});

test('Anleitung: Bonus per Schalter nur mit vollem Kniffel im Zahlenfeld', () => {
  const game = playAll(createGame(names(1)), [[[5, 5, 5, 5, 5], 'yahtzee']]);
  assert.throws(() => scoreEntry(game, { category: 'chance', points: 10, bonus: true }), /passenden Zahlenfeld/);
  assert.throws(() => scoreEntry(game, { category: 'fives', points: 20, bonus: true }), /passenden Zahlenfeld/);
  assert.equal(scoreEntry(game, { category: 'fives', points: 25, bonus: true }).events[1].bonus, 50);
});

test('Alte Spielstände ohne Bonus-Regel behalten die 100 Punkte', () => {
  const alt = JSON.stringify({
    players: ['A'],
    events: [
      { player: 0, category: 'yahtzee', dice: [3, 3, 3, 3, 3], points: 50, bonus: 0, manual: false },
      { player: 0, category: 'threes', dice: [3, 3, 3, 3, 3], points: 15, bonus: 100, manual: false },
    ],
  });
  const game = restoreGame(alt);
  assert.equal(analyze(game).players[0].total, 165);
  assert.equal(rematch(game).bonusRule, 'hundert');
});
