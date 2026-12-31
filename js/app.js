/* Oberfläche: Startseite, Spielansicht und Endstand. Die Logik liegt in game.js.
 * Der Bildschirm wird bei jeder Änderung aus dem Spielzustand neu gezeichnet. Der DOM hält keinen eigenen Zustand,
 * nur die Werte der Würfel- und Feldauswahl im Aktionsbereich. */

import {
  CATEGORIES,
  DICE_COUNT,
  ROUNDS,
  UPPER_BONUS,
  UPPER_BONUS_FROM,
  analyze,
  calculationSteps,
  createGame,
  rankings,
  rematch,
  restoreGame,
  scoreOptions,
  scoreTurn,
  serialize,
  undoLast,
} from './game.js';

const STORAGE_KEY = 'kniffel-zaehler:v1';
const TOAST_MS = 2400;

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
  standing: $('#standing'),
  scoreboard: $('#scoreboard'),
  action: $('#action'),
  actionTitle: $('#action-title'),
  turnForm: $('#turn-form'),
  dice: $('#dice'),
  categories: $('#category-list'),
  summary: $('#turn-summary'),
  submit: $('#submit-btn'),
  finished: $('#finished'),
  finishedTitle: $('#finished-title'),
  winner: $('#winner'),
  ranking: $('#ranking'),
  rematch: $('#rematch-btn'),
  stepsDetails: $('#steps-details'),
  steps: $('#steps'),
  dialog: $('#confirm-dialog'),
  dialogTitle: $('#confirm-title'),
  dialogText: $('#confirm-text'),
  dialogOk: $('#confirm-ok'),
  toast: $('#toast'),
};

let game = null;
let pendingOk = null;
let toastTimer = 0;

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

/* ───────── Meldungen und Dialog ───────── */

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

function startGame(names) {
  let next;
  try {
    next = createGame(names);
  } catch (error) {
    showError(error);
    return;
  }
  const begin = () => {
    game = next;
    saveGame();
    resetTurnForm();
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
    startGame(names);
  });
  els.resumeBtn.addEventListener('click', showGame);
}

/* ───────── Spielansicht: Rendering ───────── */

function renderGame() {
  const state = analyze(game);
  renderStanding(state);
  renderScoreboard(state);
  renderSteps();
  els.undo.disabled = game.events.length === 0;
  els.action.hidden = state.finished;
  els.finished.hidden = !state.finished;
  if (state.finished) {
    renderFinished(state);
  } else {
    els.actionTitle.textContent = `Runde ${state.round} von ${ROUNDS} · ${state.players[state.current].name} ist am Zug`;
    refreshTurnForm();
  }
}

function renderStanding(state) {
  els.standing.replaceChildren(
    ...state.players.map((player) => {
      const current = player.index === state.current;
      return el(
        'li',
        {
          className: `seat seat-${player.index + 1}${current ? ' is-current' : ''}`,
          'aria-current': current ? 'true' : undefined,
        },
        [
          el('span', { className: 'seat-name', text: player.name }),
          el('span', { className: 'seat-total', text: String(player.total) }),
          current ? el('span', { className: 'seat-turn', text: 'am Zug' }) : null,
        ],
      );
    }),
  );
}

function renderScoreboard(state) {
  const seatClass = (player) =>
    `seat seat-${player.index + 1}${player.index === state.current ? ' is-current' : ''}`;

  const head = el('thead', {}, [
    el('tr', {}, [
      el('th', { scope: 'col', className: 'row-head', text: 'Feld' }),
      ...state.players.map((player) =>
        el('th', { scope: 'col', className: seatClass(player) }, [
          el('span', { className: 'seat-name', text: player.name }),
          el('span', { className: 'seat-pos', text: `Zug ${player.index + 1}` }),
        ]),
      ),
    ]),
  ]);

  const rows = [];
  /* Eine Zeile je Feld. `value` liefert den Text, null heißt: noch frei. */
  const addRow = (label, value, className = '') => {
    rows.push(
      el('tr', { className }, [
        el('th', { scope: 'row', text: label }),
        ...state.players.map((player) => {
          const text = value(player);
          const cls = [
            player.index === state.current ? 'is-current' : '',
            text === null ? 'is-empty' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return el('td', { className: cls, text: text ?? '–' });
        }),
      ]),
    );
  };

  for (const category of CATEGORIES) {
    addRow(category.label, (player) =>
      player.cells.has(category.key) ? String(player.cells.get(category.key)) : null,
    );
    if (category.key === 'sixes') {
      addRow('Summe oben', (player) => String(player.upper), 'row-sum');
      addRow(
        `Bonus ab ${UPPER_BONUS_FROM}`,
        (player) => (player.upperBonus ? `+${UPPER_BONUS}` : `${player.upper} / ${UPPER_BONUS_FROM}`),
        'row-sum',
      );
    }
    if (category.key === 'chance') {
      addRow('Summe unten', (player) => String(player.lower), 'row-sum');
      addRow('Kniffel-Bonus', (player) => (player.yahtzeeBonus ? `+${player.yahtzeeBonus}` : '0'), 'row-sum');
    }
  }
  rows.push(
    el('tr', { className: 'row-total' }, [
      el('th', { scope: 'row', text: 'Gesamt' }),
      ...state.players.map((player) =>
        el('td', { className: player.index === state.current ? 'is-current' : '', text: String(player.total) }),
      ),
    ]),
  );

  els.scoreboard.replaceChildren(
    el('caption', { text: 'Punktetabelle: Felder und Summen je Spieler' }),
    head,
    el('tbody', {}, rows),
  );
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
  const winners = ranks.filter((entry) => entry.rank === 1).map((entry) => entry.name);
  els.winner.textContent =
    winners.length > 1 ? `Gleichstand an der Spitze: ${winners.join(', ')}` : `Gewinner: ${winners[0]}`;

  els.ranking.replaceChildren(
    ...ranks.map((entry) => {
      const player = state.players[entry.index];
      const bonus = player.upperBonus ? ` + ${UPPER_BONUS} Bonus` : '';
      const kniffel = player.yahtzeeBonus ? ` · Kniffel-Bonus ${player.yahtzeeBonus}` : '';
      return el('li', { className: `seat seat-${entry.index + 1}` }, [
        el('span', { className: 'rank', text: `${entry.rank}.` }),
        el('span', { className: 'seat-name', text: entry.name }),
        el('span', { className: 'seat-total', text: String(entry.total) }),
        el('span', {
          className: 'rank-detail',
          text: `Oben ${player.upper}${bonus} · Unten ${player.lower}${kniffel}`,
        }),
      ]);
    }),
  );
}

/* ───────── Aktionsbereich: Würfel, Feld, Eintragen ───────── */

function buildDice() {
  els.dice.replaceChildren(
    ...Array.from({ length: DICE_COUNT }, (_, index) =>
      el('select', { className: 'die', id: `die-${index + 1}`, 'aria-label': `Würfel ${index + 1}` }, [
        el('option', { value: '', text: '–' }),
        ...[1, 2, 3, 4, 5, 6].map((face) => el('option', { value: String(face), text: String(face) })),
      ]),
    ),
  );
}

/* Die fünf Augenzahlen, oder null solange nicht alle gewählt sind. */
function currentDice() {
  const values = [...els.dice.querySelectorAll('select')].map((select) => Number(select.value));
  return values.every((value) => Number.isInteger(value) && value >= 1 && value <= 6) ? values : null;
}

function pickedCategory() {
  return els.turnForm.querySelector('input[name="category"]:checked')?.value ?? null;
}

/* Baut die Feldliste neu, nach den Würfeln. Gesperrte Felder bleiben sichtbar, aber nicht wählbar. */
function refreshTurnForm() {
  const dice = currentDice();
  const info = scoreOptions(game, dice);
  const previous = pickedCategory();

  els.categories.replaceChildren(
    ...info.options
      .filter((option) => !option.filled)
      .map((option) => {
        const id = `cat-${option.key}`;
        return el('label', { className: `cat${option.allowed ? '' : ' is-locked'}`, for: id }, [
          el('input', {
            type: 'radio',
            name: 'category',
            id,
            value: option.key,
            checked: option.allowed && option.key === previous,
            disabled: !option.allowed,
          }),
          el('span', { className: 'cat-name', text: option.label }),
          el('span', { className: 'cat-pts', text: dice === null ? '' : `${option.points} Punkte` }),
          option.allowed ? null : el('span', { className: 'cat-note', text: 'gesperrt durch die Joker-Regel' }),
        ]);
      }),
  );
  updateSummary();
}

/* Nur Zusammenfassung und Knopf. Die Feldliste bleibt unberührt, damit der Fokus nicht springt. */
function updateSummary() {
  const dice = currentDice();
  const picked = pickedCategory();
  let text;
  let ready = false;
  if (dice === null) {
    text = 'Zuerst alle fünf Würfel wählen, danach das Feld.';
  } else if (picked === null) {
    text = 'Jetzt das Feld wählen, in das eingetragen wird.';
  } else {
    const info = scoreOptions(game, dice);
    const option = info.options.find((entry) => entry.key === picked);
    text = `${option.label}: ${option.points} Punkte${info.bonus ? ` + ${info.bonus} Kniffel-Bonus` : ''}`;
    ready = true;
  }
  els.summary.textContent = text;
  els.submit.disabled = !ready;
}

function resetTurnForm() {
  els.turnForm.reset();
}

function submitTurn(event) {
  event.preventDefault();
  try {
    game = scoreTurn(game, { dice: currentDice(), category: pickedCategory() });
  } catch (error) {
    showError(error);
    return;
  }
  saveGame();
  resetTurnForm();
  renderGame();
  (analyze(game).finished ? els.finishedTitle : els.actionTitle).focus({ preventScroll: true });
}

/* ───────── Spielansicht: Knöpfe ───────── */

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
      saveGame();
      resetTurnForm();
      renderGame();
      toast('Letzte Aktion zurückgenommen.');
    },
  });
}

function askNewGame() {
  const reset = () => {
    game = null;
    clearSaved();
    resetTurnForm();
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
    saveGame();
    resetTurnForm();
    renderGame();
    els.gameTitle.focus({ preventScroll: true });
  });
  els.dice.addEventListener('change', refreshTurnForm);
  els.categories.addEventListener('change', updateSummary);
  els.turnForm.addEventListener('submit', submitTurn);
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
  buildDice();
  game = loadGame();
  bindStart();
  bindGame();
  bindDialog();

  const wide = window.matchMedia('(min-width: 960px)');
  els.stepsDetails.open = wide.matches;
  wide.addEventListener('change', (event) => {
    els.stepsDetails.open = event.matches;
  });

  syncNameFields();
  showStart({ focus: false });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

init();
