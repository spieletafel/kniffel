/* Oberfläche: Startseite, Spielblock und Eintrag-Dialog. Die Logik liegt in game.js.
 *
 * Der Spielblock ist die einzige Ansicht im Spiel. Ein Klick auf ein freies Feld des Spielers am Zug
 * öffnet den Eintrag-Dialog: oben das Punktefeld (Direkteingabe per Zahlenblock), darunter die Würfel-Matrix
 * (5 Würfel × 6 Augen). Der Wurf bleibt für den Zug erhalten, bis eingetragen oder gelöscht wird. Auf breiten
 * Bildschirmen zeigt die erste Spalte unter jedem Feldnamen die möglichen Punkte dieses Wurfs.
 * Der Bildschirm wird bei jeder Änderung aus dem Spielzustand neu gezeichnet. */

import {
  CATEGORIES,
  DICE_COUNT,
  ROUNDS,
  UPPER_BONUS,
  UPPER_BONUS_FROM,
  YAHTZEE,
  bonusValueOf,
  allowedCategories,
  analyze,
  calculationSteps,
  categoryLabel,
  createGame,
  possiblePoints,
  rankings,
  rematch,
  restoreGame,
  scoreEntry,
  scoreOptions,
  serialize,
  undoLast,
} from './game.js';

const STORAGE_KEY = 'kniffel-zaehler:v1';
const TOAST_MS = 2400;
const FACES = [1, 2, 3, 4, 5, 6];

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

/* Baut ein Element. Texte kommen immer über `text` und landen als textContent, nie als HTML. */
function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'text') node.textContent = value;
    else if (key === 'className') node.className = value;
    else if (typeof value === 'boolean') node[key] = value;
    else node.setAttribute(key, String(value));
  }
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

const els = {
  start: $('#screen-start'),
  startTitle: $('#start-title'),
  game: $('#screen-game'),
  gameTitle: $('#game-title'),
  setup: $('#setup-form'),
  names: $$('.name-field'),
  resume: $('#resume-card'),
  resumeText: $('#resume-text'),
  resumeBtn: $('#resume-btn'),
  undo: $('#undo-btn'),
  turnStatus: $('#turn-status'),
  rollText: $('#roll-text'),
  rollClear: $('#roll-clear'),
  scoreboard: $('#scoreboard'),
  finished: $('#finished'),
  finishedTitle: $('#finished-title'),
  winner: $('#winner'),
  ranking: $('#ranking'),
  rematch: $('#rematch-btn'),
  stepsDetails: $('#steps-details'),
  steps: $('#steps'),
  entryDialog: $('#entry-dialog'),
  entryForm: $('#entry-form'),
  entryTitle: $('#entry-title'),
  entryContext: $('#entry-context'),
  entryPoints: $('#entry-points'),
  entryHint: $('#entry-hint'),
  bonusRow: $('#bonus-row'),
  bonusCheckLabel: $('#bonus-check-label'),
  bonusCheckText: $('#bonus-check-text'),
  entryBonus: $('#entry-bonus'),
  bonusAuto: $('#bonus-auto'),
  diceMatrix: $('#dice-matrix'),
  diceClear: $('#dice-clear'),
  entryCancel: $('#entry-cancel'),
  entryStrike: $('#entry-strike'),
  entryOk: $('#entry-ok'),
  dialog: $('#confirm-dialog'),
  dialogTitle: $('#confirm-title'),
  dialogText: $('#confirm-text'),
  dialogOk: $('#confirm-ok'),
  toast: $('#toast'),
};

let game = null;
let turnRoll = emptyRoll(); // Augen je Würfel, null = noch nicht gewählt
let entry = null; // { category, touched, trigger } solange der Eintrag-Dialog offen ist
let pendingOk = null;
let toastTimer = 0;

function emptyRoll() {
  return Array.from({ length: DICE_COUNT }, () => null);
}

/* Die fünf Augen, oder null solange nicht alle gewählt sind. */
function completeRoll() {
  return turnRoll.every((value) => value !== null) ? [...turnRoll] : null;
}

/* ───────── Speichern ───────── */

function loadGame() {
  let text = null;
  try {
    text = localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
  if (text === null) return null;
  const restored = restoreGame(text);
  if (!restored) clearSaved();
  return restored;
}

function saveGame() {
  try {
    localStorage.setItem(STORAGE_KEY, serialize(game));
  } catch {
    toast('Der Stand konnte nicht gespeichert werden.');
  }
}

function clearSaved() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* Speicher nicht verfügbar: nichts zu löschen. */
  }
}

/* ───────── Meldungen und Bestätigung ───────── */

function toast(message) {
  els.toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.textContent = '';
  }, TOAST_MS);
}

function showError(error) {
  if (error instanceof RangeError) {
    toast(error.message);
    return;
  }
  console.error(error);
  toast('Das hat nicht geklappt. Bitte noch einmal versuchen.');
}

function confirmAction({ title, text, okLabel, danger = false, onOk }) {
  els.dialogTitle.textContent = title;
  els.dialogText.textContent = text;
  els.dialogOk.textContent = okLabel;
  els.dialogOk.classList.toggle('danger', danger);
  els.dialogOk.classList.toggle('primary', !danger);
  pendingOk = onOk;
  els.dialog.showModal();
}

/* ───────── Bildschirme ───────── */

/* Wechselt den Bildschirm. Die Überschrift bekommt den Fokus, außer beim ersten Laden. */
function showScreen(name, { focus = true } = {}) {
  const onStart = name === 'start';
  els.start.hidden = !onStart;
  els.game.hidden = onStart;
  if (focus) (onStart ? els.startTitle : els.gameTitle).focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

function showStart({ focus = true } = {}) {
  renderResume();
  showScreen('start', { focus });
}

function showGame() {
  if (!game) {
    showStart();
    return;
  }
  renderGame();
  showScreen('game');
}

function renderResume() {
  els.resume.hidden = !game;
  if (!game) return;
  const state = analyze(game);
  const who = game.players.join(', ');
  els.resumeText.textContent = state.finished
    ? `Spiel beendet: ${who}.`
    : `Laufendes Spiel: Runde ${state.round} von ${ROUNDS}, ${who}.`;
  els.resumeBtn.textContent = state.finished ? 'Zum Endstand' : 'Zurück zum laufenden Spiel';
}

function syncNameFields() {
  const count = Number(els.setup.elements.namedItem('count').value);
  els.names.forEach((field, index) => {
    field.hidden = index >= count;
  });
}

/* ───────── Startseite ───────── */

function startGame(names, bonusRule) {
  let next;
  try {
    next = createGame(names, { bonusRule });
  } catch (error) {
    showError(error);
    return;
  }
  const begin = () => {
    game = next;
    turnRoll = emptyRoll();
    saveGame();
    showGame();
  };
  if (game && !analyze(game).finished) {
    confirmAction({
      title: 'Laufendes Spiel ersetzen?',
      text: 'Der Stand des laufenden Spiels wird dabei gelöscht.',
      okLabel: 'Ersetzen',
      danger: true,
      onOk: begin,
    });
  } else {
    begin();
  }
}

function bindStart() {
  els.setup.addEventListener('change', syncNameFields);
  els.setup.addEventListener('submit', (event) => {
    event.preventDefault();
    const count = Number(els.setup.elements.namedItem('count').value);
    const names = els.names.slice(0, count).map((field) => field.querySelector('input').value);
    startGame(names, els.setup.elements.namedItem('bonus').value);
  });
  els.resumeBtn.addEventListener('click', showGame);
}

/* ───────── Spielblock: Rendering ───────── */

/* Zugeklappte Rechenschritte werden auf breiten Bildschirmen zu einem schmalen Streifen. */
function syncStepsWidth() {
  els.stepsDetails.closest('.game-layout')?.classList.toggle('steps-collapsed', !els.stepsDetails.open);
}

function renderGame() {
  const state = analyze(game);
  const roll = completeRoll();
  const info = scoreOptions(game, roll);

  els.undo.disabled = game.events.length === 0;
  els.turnStatus.textContent = state.finished
    ? 'Spiel beendet'
    : `Runde ${state.round} von ${ROUNDS} · ${state.players[state.current].name} ist am Zug`;
  renderRoll(roll, info, state);
  els.finished.hidden = !state.finished;
  if (state.finished) renderFinished(state);
  renderScoreboard(state, info, roll);
  renderSteps();
}

function renderRoll(roll, info, state) {
  const any = turnRoll.some((value) => value !== null);
  els.rollClear.hidden = !any || state.finished;
  if (state.finished) {
    els.rollText.textContent = '';
    return;
  }
  if (!any) {
    els.rollText.textContent = 'Noch kein Wurf. Ein freies Feld antippen, dann Würfel wählen oder Punkte eintippen.';
    return;
  }
  const shown = turnRoll.map((value) => value ?? '–').join('  ');
  if (roll === null) {
    els.rollText.textContent = `Wurf: ${shown} (noch nicht vollständig)`;
  } else {
    els.rollText.textContent = `Wurf: ${shown}${info.joker ? ' · Kniffel: Joker-Regel aktiv' : ''}`;
  }
}

function renderScoreboard(state, info, roll) {
  const finished = state.finished;
  const current = finished ? -1 : state.current;
  const options = new Map(info.options.map((option) => [option.key, option]));

  const head = el('thead', {}, [
    el('tr', {}, [
      el('th', { scope: 'col', className: 'row-head', text: 'Feld' }),
      ...state.players.map((player) =>
        el('th', { scope: 'col', className: `seat seat-${player.index + 1}${player.index === current ? ' is-current' : ''}` }, [
          el('span', { className: 'seat-name', text: player.name }),
          el('span', { className: 'seat-pos', text: player.index === current ? 'am Zug' : `Zug ${player.index + 1}` }),
        ]),
      ),
    ]),
  ]);

  const rows = [];

  /* Zeile mit Feldname. Auf breiten Bildschirmen steht darunter die mögliche Punktzahl des Wurfs. */
  const fieldRow = (category) => {
    const option = options.get(category.key);
    const preview = roll !== null && option && !option.filled;
    return el('tr', {}, [
      el('th', { scope: 'row' }, [
        el('span', { className: 'field-name', text: category.label }),
        preview
          ? el('span', {
              className: `preview${option.allowed ? '' : ' is-locked'}`,
              text: option.allowed ? `${option.points} Punkte` : 'gesperrt',
            })
          : null,
      ]),
      ...state.players.map((player) => categoryCell(player, category, current, options)),
    ]);
  };

  /* Zeile mit Summe oder Bonus, in allen Spalten gleich aufgebaut. */
  const sumRow = (label, value) =>
    el('tr', { className: 'row-sum' }, [
      el('th', { scope: 'row', text: label }),
      ...state.players.map((player) =>
        el('td', { className: player.index === current ? 'is-current' : '', text: value(player) }),
      ),
    ]);

  for (const category of CATEGORIES) {
    rows.push(fieldRow(category));
    if (category.key === 'sixes') {
      rows.push(sumRow('Summe oben', (player) => String(player.upper)));
      rows.push(
        sumRow(`Bonus ab ${UPPER_BONUS_FROM}`, (player) =>
          player.upperBonus ? `+${UPPER_BONUS}` : `${player.upper} / ${UPPER_BONUS_FROM}`,
        ),
      );
    }
    if (category.key === 'chance') {
      rows.push(sumRow('Summe unten', (player) => String(player.lower)));
      rows.push(sumRow('Kniffel-Bonus', (player) => (player.yahtzeeBonus ? `+${player.yahtzeeBonus}` : '0')));
    }
  }
  rows.push(
    el('tr', { className: 'row-total' }, [
      el('th', { scope: 'row', text: 'Gesamt' }),
      ...state.players.map((player) =>
        el('td', { className: player.index === current ? 'is-current' : '', text: String(player.total) }),
      ),
    ]),
  );

  els.scoreboard.replaceChildren(
    el('caption', { text: 'Spielblock: Felder und Summen je Spieler' }),
    head,
    el('tbody', {}, rows),
  );
}

/* Zelle eines Feldes für einen Spieler: Punkt, freie Zelle des Spielers am Zug (tippbar) oder leer. */
function categoryCell(player, category, current, options) {
  const classes = player.index === current ? 'is-current' : '';
  if (player.cells.has(category.key)) {
    return el('td', { className: `${classes} is-filled`.trim(), text: String(player.cells.get(category.key)) });
  }
  if (player.index === current) {
    const option = options.get(category.key);
    const locked = option !== undefined && !option.allowed;
    return el('td', { className: classes }, [
      el('button', {
        type: 'button',
        className: `cell-btn${locked ? ' is-locked' : ''}`,
        'data-category': category.key,
        'aria-label': `${category.label} für ${player.name} eintragen`,
        text: '–',
      }),
    ]);
  }
  return el('td', { className: `is-empty ${classes}`.trim(), text: '–' });
}

function formatChange(change) {
  return change > 0 ? `+${change}` : String(change);
}

function renderSteps() {
  const steps = calculationSteps(game);
  els.steps.replaceChildren(
    ...(steps.length === 0
      ? [el('li', { className: 'empty', text: 'Noch keine Einträge.' })]
      : steps.map((step) =>
          el('li', { className: 'step' }, [
            el('p', { className: 'step-title', text: step.title }),
            el('p', { className: 'step-calc', text: step.calc }),
            el('p', { className: 'step-result', text: `${formatChange(step.change)} · Stand: ${step.standing}` }),
          ]),
        )),
  );
}

function renderFinished(state) {
  const ranks = rankings(game);
  const winners = ranks.filter((entryRank) => entryRank.rank === 1).map((entryRank) => entryRank.name);
  els.winner.textContent =
    winners.length > 1 ? `Gleichstand an der Spitze: ${winners.join(', ')}` : `Gewinner: ${winners[0]}`;

  els.ranking.replaceChildren(
    ...ranks.map((entryRank) => {
      const player = state.players[entryRank.index];
      const bonus = player.upperBonus ? ` + ${UPPER_BONUS} Bonus` : '';
      const kniffel = player.yahtzeeBonus ? ` · Kniffel-Bonus ${player.yahtzeeBonus}` : '';
      return el('li', { className: `seat seat-${entryRank.index + 1}` }, [
        el('span', { className: 'rank', text: `${entryRank.rank}.` }),
        el('span', { className: 'seat-name', text: entryRank.name }),
        el('span', { className: 'seat-total', text: String(entryRank.total) }),
        el('span', {
          className: 'rank-detail',
          text: `Oben ${player.upper}${bonus} · Unten ${player.lower}${kniffel}`,
        }),
      ]);
    }),
  );
}

/* ───────── Eintrag-Dialog ───────── */

/* Fünf Zeilen mit je sechs Augen-Knöpfen. Gebaut einmal, danach nur noch nachgezogen. */
function buildDiceMatrix() {
  els.diceMatrix.replaceChildren(
    ...Array.from({ length: DICE_COUNT }, (_, index) => {
      const row = index + 1;
      return el('div', { className: 'die-row', role: 'radiogroup', 'aria-labelledby': `die-label-${row}` }, [
        el('span', { className: 'die-label', id: `die-label-${row}` }, [el('span', { className: 'sr-only', text: 'Würfel ' }), String(row)]),
        ...FACES.map((face) =>
          el('span', { className: 'face' }, [
            el('input', { type: 'radio', name: `die-${row}`, id: `die-${row}-${face}`, value: String(face), className: 'sr-only' }),
            el('label', { for: `die-${row}-${face}`, text: String(face) }),
          ]),
        ),
      ]);
    }),
  );
}

/* Setzt die Auswahl der Matrix auf den Wurf. */
function syncDiceInputs() {
  turnRoll.forEach((value, index) => {
    for (const face of FACES) {
      const input = document.getElementById(`die-${index + 1}-${face}`);
      if (input) input.checked = value === face;
    }
  });
}

function openEntry(category, trigger) {
  if (!game || analyze(game).finished) return;
  const state = analyze(game);
  const player = state.players[state.current];
  if (player.cells.has(category)) return;

  entry = { category, touched: false, trigger };
  els.entryTitle.textContent = categoryLabel(category);
  els.entryContext.textContent = `${player.name} · Runde ${state.round} von ${ROUNDS}`;
  els.entryPoints.value = '';
  syncDiceInputs();
  refreshEntry();
  els.entryDialog.showModal();
  // Nicht auf das Punktefeld: so öffnet sich auf dem Handy nicht sofort der Zahlenblock.
  els.entryTitle.focus({ preventScroll: true });
}

/* Hält Punktefeld, Hinweis, Bonus und Knopf im Dialog passend zum Wurf. */
function refreshEntry() {
  if (!entry || !game) return;
  const state = analyze(game);
  const roll = completeRoll();
  const info = scoreOptions(game, roll);
  const option = info.options.find((candidate) => candidate.key === entry.category);
  const locked = roll !== null && !option.allowed;

  if (!entry.touched) {
    els.entryPoints.value = roll !== null && option.allowed ? String(option.points) : '';
  }

  const text = els.entryPoints.value;
  const label = categoryLabel(entry.category);
  const possible = possiblePoints(entry.category);
  let problem = null;
  if (locked) {
    const names = allowedCategories(game, roll).map(categoryLabel).join(', ');
    problem = `Gesperrt durch die Joker-Regel. Erlaubt sind: ${names}.`;
  } else if (text !== '' && roll !== null && Number(text) !== option.points && Number(text) !== 0) {
    problem = `Mit diesen Würfeln ergibt ${label} ${option.points} Punkte. Gestrichen wird mit 0.`;
  } else if (text !== '' && !possible.includes(Number(text))) {
    problem = `${label} kann nicht ${text} Punkte haben. Möglich sind: ${possible.join(', ')}.`;
  }

  els.entryHint.classList.toggle('is-error', problem !== null);
  if (problem !== null) {
    els.entryHint.textContent = problem;
  } else if (roll !== null && text !== '' && Number(text) === 0 && option.points !== 0) {
    els.entryHint.textContent = 'Gestrichen: 0 Punkte. Die Würfel zählen nicht.';
  } else if (entry.touched) {
    els.entryHint.textContent = roll === null ? 'Direkteingabe ohne Würfel. Die Joker-Regel wird nicht geprüft.' : 'Direkteingabe.';
  } else if (roll !== null) {
    els.entryHint.textContent = `Aus den Würfeln berechnet: ${option.points} Punkte.`;
  } else {
    els.entryHint.textContent = 'Würfel wählen oder Punkte eintippen.';
  }

  const yahtzeeFilled50 = state.players[state.current].cells.get('yahtzee') === YAHTZEE;
  // Nach der Anleitung steht ein Kniffel mit Bonus immer im Zahlenfeld.
  const bonusPossible = yahtzeeFilled50 && (game.bonusRule !== 'anleitung' || option.group === 'upper');
  els.bonusCheckLabel.hidden = info.joker || !bonusPossible;
  els.bonusCheckText.textContent = `Kniffel-Bonus +${bonusValueOf(game)}`;
  els.bonusAuto.hidden = !info.joker;
  els.bonusAuto.textContent = !info.joker
    ? ''
    : info.bonus > 0
      ? `Kniffel-Bonus +${info.bonus} durch die Würfel.`
      : 'Kniffel als Joker, ohne Bonus: Das Zahlenfeld ist schon belegt.';
  els.bonusRow.hidden = els.bonusCheckLabel.hidden && els.bonusAuto.hidden;
  if (els.bonusCheckLabel.hidden) els.entryBonus.checked = false;

  els.entryOk.disabled = !(problem === null && /^\d{1,2}$/.test(text));
  els.entryStrike.disabled = locked;
}

function submitEntry(event) {
  event.preventDefault();
  if (!entry || !game) return;
  const roll = completeRoll();
  const text = els.entryPoints.value;
  const points = entry.touched || roll === null ? (text === '' ? undefined : Number(text)) : undefined;
  const bonus = !els.bonusCheckLabel.hidden && els.entryBonus.checked;
  try {
    game = scoreEntry(game, { category: entry.category, dice: roll, points, bonus });
  } catch (error) {
    if (error instanceof RangeError) {
      els.entryHint.textContent = error.message;
      els.entryHint.classList.add('is-error');
    } else {
      showError(error);
    }
    return;
  }
  saveGame();
  turnRoll = emptyRoll();
  entry = null;
  els.entryDialog.close();
  renderGame();
  (analyze(game).finished ? els.finishedTitle : els.gameTitle).focus({ preventScroll: true });
}

function bindEntry() {
  buildDiceMatrix();

  els.diceMatrix.addEventListener('change', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
    const row = Number(input.name.replace('die-', '')) - 1;
    turnRoll[row] = Number(input.value);
    if (entry) entry.touched = false; // Würfel ersetzen eine Direkteingabe.
    refreshEntry();
    renderGame();
  });

  els.diceClear.addEventListener('click', () => {
    turnRoll = emptyRoll();
    if (entry) entry.touched = false;
    syncDiceInputs();
    refreshEntry();
    renderGame();
  });

  els.entryPoints.addEventListener('input', () => {
    els.entryPoints.value = els.entryPoints.value.replace(/\D/g, '').slice(0, 2);
    if (entry) entry.touched = true;
    refreshEntry();
  });

  els.entryForm.addEventListener('submit', submitEntry);
  els.entryCancel.addEventListener('click', () => els.entryDialog.close());
  els.entryStrike.addEventListener('click', () => {
    if (!entry || els.entryStrike.disabled) return;
    entry.touched = true;
    els.entryPoints.value = '0';
    els.entryForm.requestSubmit();
  });
  els.entryDialog.addEventListener('close', () => {
    const trigger = entry?.trigger;
    entry = null;
    if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
  });
}

/* ───────── Spielblock: Knöpfe ───────── */

function askUndo() {
  if (!game || game.events.length === 0) return;
  const last = calculationSteps(game)[0];
  confirmAction({
    title: 'Letzte Aktion zurücknehmen?',
    text: `${last.title}: ${formatChange(last.change)} (${last.calc}). Dieser Eintrag wird entfernt.`,
    okLabel: 'Zurücknehmen',
    danger: true,
    onOk: () => {
      try {
        game = undoLast(game);
      } catch (error) {
        showError(error);
        return;
      }
      turnRoll = emptyRoll();
      saveGame();
      renderGame();
      toast('Letzte Aktion zurückgenommen.');
    },
  });
}

function askNewGame() {
  const reset = () => {
    game = null;
    turnRoll = emptyRoll();
    clearSaved();
    showStart();
  };
  if (game && !analyze(game).finished) {
    confirmAction({
      title: 'Neues Spiel beginnen?',
      text: 'Das laufende Spiel wird gelöscht. Der Stand geht verloren.',
      okLabel: 'Verwerfen',
      danger: true,
      onOk: reset,
    });
  } else {
    reset();
  }
}

function bindGame() {
  els.undo.addEventListener('click', askUndo);
  $$('.js-new-game').forEach((button) => button.addEventListener('click', askNewGame));

  els.rematch.addEventListener('click', () => {
    try {
      game = rematch(game);
    } catch (error) {
      showError(error);
      return;
    }
    turnRoll = emptyRoll();
    saveGame();
    renderGame();
    els.gameTitle.focus({ preventScroll: true });
  });

  els.scoreboard.addEventListener('click', (event) => {
    const button = event.target.closest('.cell-btn');
    if (button) openEntry(button.dataset.category, button);
  });

  els.rollClear.addEventListener('click', () => {
    turnRoll = emptyRoll();
    renderGame();
  });
}

function bindDialog() {
  els.dialog.addEventListener('close', () => {
    const confirmed = els.dialog.returnValue === 'ok';
    const action = pendingOk;
    pendingOk = null;
    if (confirmed && action) action();
  });
}

/* ───────── Start ───────── */

function init() {
  game = loadGame();
  bindStart();
  bindGame();
  bindEntry();
  bindDialog();

  const wide = window.matchMedia('(min-width: 960px)');
  els.stepsDetails.open = wide.matches;
  syncStepsWidth();
  els.stepsDetails.addEventListener('toggle', syncStepsWidth);
  wide.addEventListener('change', (event) => {
    els.stepsDetails.open = event.matches;
    syncStepsWidth();
  });

  syncNameFields();
  showStart({ focus: false });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
