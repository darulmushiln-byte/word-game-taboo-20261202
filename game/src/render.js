// TABOO TILES renderer: the DOM layer. It builds the tile grid, shows
// one screen at a time, and mirrors the game state into the HUD, the
// taboo banner, the word tray and the words log. It owns no rules --
// every decision comes from game.js; this file only shows it.

import { LETTER_POINTS, currentWord } from './game.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['title', 'play', 'roundclear', 'win', 'over'];

export function showScreen(name) {
  for (const s of SCREENS) {
    const el = $('screen-' + s);
    if (el) el.classList.toggle('active', s === name);
  }
}

export function buildTiles(state, onPick) {
  const grid = $('tile-grid');
  grid.innerHTML = '';
  for (const tile of state.tiles) {
    const btn = document.createElement('button');
    btn.className = 'tile';
    btn.type = 'button';
    btn.dataset.id = String(tile.id);
    btn.setAttribute('aria-label', `Tile ${tile.letter}, ${LETTER_POINTS[tile.letter] || 1} points`);
    btn.innerHTML = `${tile.letter}<span class="pts">${LETTER_POINTS[tile.letter] || 1}</span>`;
    if (state.taboo.includes(tile.letter)) btn.classList.add('taboo-tile');
    if (state.selected.includes(tile.id)) btn.classList.add('selected');
    btn.addEventListener('click', () => onPick(tile.id));
    grid.appendChild(btn);
  }
}

export function refreshTiles(state) {
  const grid = $('tile-grid');
  for (const tile of state.tiles) {
    const btn = grid.querySelector(`[data-id="${tile.id}"]`);
    if (!btn) continue;
    btn.innerHTML = `${tile.letter}<span class="pts">${LETTER_POINTS[tile.letter] || 1}</span>`;
    btn.setAttribute('aria-label', `Tile ${tile.letter}, ${LETTER_POINTS[tile.letter] || 1} points`);
    btn.classList.toggle('taboo-tile', state.taboo.includes(tile.letter));
    btn.classList.toggle('selected', state.selected.includes(tile.id));
  }
}

export function renderAll(state) {
  showScreen(state.screen === 'roundclear' ? 'roundclear' : state.screen);
  if (state.screen === 'title') return;
  if (state.screen === 'win') {
    $('win-score').textContent = String(state.score);
    $('win-best').textContent = state.bestWord ? `${state.bestWord.word} (+${state.bestWord.points})` : '—';
    $('win-words').textContent = String(state.wordsPlayed.length);
    return;
  }
  if (state.screen === 'over') {
    $('over-score').textContent = String(state.score);
    $('over-best').textContent = state.bestWord ? `${state.bestWord.word} (+${state.bestWord.points})` : '—';
    $('over-round').textContent = `${state.round} / 8`;
    return;
  }
  if (state.screen === 'roundclear') {
    $('roundclear-title').textContent = `ROUND ${state.round - 1} CLEARED!`;
    $('roundclear-sub').textContent = `Score ${state.score} — round ${state.round} brings more taboo letters and a higher target.`;
    return;
  }
  renderPlay(state);
}

export function renderPlay(state) {
  $('hud-round').textContent = `${state.round} / 8`;
  $('hud-score').textContent = String(state.score);
  $('hud-lives').textContent = '♥'.repeat(state.lives) + '♡'.repeat(Math.max(0, 3 - state.lives));
  $('hud-time').textContent = `${Math.ceil(state.timeLeft)}s`;
  const fill = $('timer-fill');
  fill.style.transform = `scaleX(${Math.max(0, state.timeLeft / state.timeMax)})`;
  fill.classList.toggle('low', state.timeLeft <= 10);

  const banner = $('taboo-letters');
  banner.innerHTML = '';
  for (const letter of state.taboo) {
    const chip = document.createElement('span');
    chip.className = 'taboo-letter';
    chip.textContent = letter;
    banner.appendChild(chip);
  }

  const word = currentWord(state);
  const current = $('current-word');
  if (word === '') {
    current.innerHTML = '<span class="placeholder">Pick tiles to spell a word…</span>';
  } else {
    current.innerHTML = [...word]
      .map((ch) => (state.taboo.includes(ch) ? `<span class="taboo-char">${ch}</span>` : ch))
      .join('');
  }

  const fb = $('feedback');
  fb.textContent = state.feedback;
  fb.className = `feedback ${state.feedbackKind || 'info'}`;

  const pct = Math.min(100, Math.round((state.roundScore / state.target) * 100));
  $('target-text').textContent = `${state.roundScore} / ${state.target}`;
  $('target-fill').style.width = `${pct}%`;

  const log = $('words-log');
  log.innerHTML = '';
  if (state.wordsPlayed.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No words yet — spell your first!';
    log.appendChild(li);
  } else {
    for (const entry of state.wordsPlayed.slice(0, 6)) {
      const li = document.createElement('li');
      const w = document.createElement('span');
      w.className = 'w';
      w.textContent = entry.word;
      const p = document.createElement('span');
      p.className = 'p';
      p.textContent = `+${entry.points}`;
      li.appendChild(w);
      li.appendChild(p);
      log.appendChild(li);
    }
  }

  $('status').textContent =
    `Round ${state.round} of 8. Score ${state.score}. ${state.lives} lives. ` +
    `Taboo letters: ${state.taboo.join(', ')}. ${state.feedback}`;
}

// A "+24" that floats up from the word tray when a word is accepted.
export function floatPoints(text) {
  const tray = $('word-tray');
  const span = document.createElement('span');
  span.className = 'float-points';
  span.textContent = text;
  span.style.left = '46%';
  span.style.top = '-6px';
  tray.style.position = 'relative';
  tray.appendChild(span);
  setTimeout(() => span.remove(), 750);
}

// Shake the tray (bad word) and flash the taboo banner (detonation).
export function shakeTray() {
  const tray = $('word-tray');
  tray.classList.remove('shake');
  void tray.offsetWidth;
  tray.classList.add('shake');
}

export function flashTaboo() {
  const banner = $('taboo-banner');
  banner.classList.remove('shake');
  void banner.offsetWidth;
  banner.classList.add('shake');
  for (const chip of document.querySelectorAll('.taboo-letter')) {
    chip.classList.remove('taboo-flash');
    void chip.offsetWidth;
    chip.classList.add('taboo-flash');
  }
}

export function setMuteLabel(muted) {
  const label = muted ? '🔇 Sound: off' : '🔊 Sound: on';
  const titleBtn = $('btn-mute-title');
  if (titleBtn) titleBtn.textContent = label;
  const hudBtn = $('btn-mute');
  if (hudBtn) hudBtn.textContent = muted ? '🔇' : '🔊';
}
