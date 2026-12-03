// TABOO TILES bootstrap: wires the buttons and keyboard to the rules
// in game.js, runs the round timer, and plays the sounds from audio.js.
// The game starts on the title screen; the first click also wakes the
// audio context (browser autoplay policy). A ?shot= URL stages a fixed
// scene for screenshots -- see shots.js.

import {
  freshState, startGame, startRound, pickTile, typeLetter, clearSelection,
  submitWord, tick, nextRound, mulberry32, TOTAL_ROUNDS,
} from './game.js';
import { AudioManager } from './audio.js';
import {
  buildTiles, refreshTiles, renderAll, renderPlay, floatPoints,
  shakeTray, flashTaboo, setMuteLabel,
} from './render.js';
import { stageShot } from './shots.js';

const $ = (id) => document.getElementById(id);

const state = freshState();
let rand = mulberry32(state.seed);
let lastTick = 0;
let best = 0;
try {
  best = Number(localStorage.getItem('taboo-tiles-best') || 0) || 0;
} catch (_) { /* storage unavailable: best score just stays session-local */ }

function showBest() {
  $('best-line').textContent = best > 0 ? `Best score: ${best}` : 'Best score: —';
}

function saveBest() {
  if (state.score > best) {
    best = state.score;
    try { localStorage.setItem('taboo-tiles-best', String(best)); } catch (_) { /* ignore */ }
  }
  showBest();
}

function afterAction(event) {
  // event: accept | reject | taboo | clear | timeout | win | over | none
  if (event === 'accept' || event === 'clear') {
    const latest = state.wordsPlayed[0];
    if (latest && event === 'accept') floatPoints(`+${latest.points}`);
    if (event === 'accept') AudioManager.accept();
  }
  if (event === 'reject') { AudioManager.reject(); shakeTray(); }
  if (event === 'taboo') { AudioManager.taboo(); flashTaboo(); shakeTray(); }
  if (event === 'clear') AudioManager.roundClear();
  if (event === 'timeout') AudioManager.lifeLost();
  if (event === 'win') { AudioManager.win(); saveBest(); }
  if (event === 'over') { AudioManager.lose(); saveBest(); }
  refreshTiles(state);
  renderAll(state);
}

function onPick(id) {
  const result = pickTile(state, id);
  if (result === 'pick') AudioManager.pick();
  if (result === 'unpick') AudioManager.unpick();
  refreshTiles(state);
  renderPlay(state);
}

function onSubmit() {
  if (state.screen !== 'play') return;
  afterAction(submitWord(state, rand));
}

function onStart() {
  AudioManager.init();
  AudioManager.click();
  rand = mulberry32((Date.now() % 2147483647) || 1);
  startGame(state);
  buildTiles(state, onPick);
  renderAll(state);
}

function toggleMute() {
  AudioManager.init();
  AudioManager.setMuted(!AudioManager.muted);
  setMuteLabel(AudioManager.muted);
  if (!AudioManager.muted) AudioManager.click();
}

// ---- buttons ----
$('btn-start').addEventListener('click', onStart);
$('btn-again-win').addEventListener('click', onStart);
$('btn-again-over').addEventListener('click', onStart);
$('btn-submit').addEventListener('click', onSubmit);
$('btn-clear').addEventListener('click', () => {
  clearSelection(state);
  AudioManager.unpick();
  refreshTiles(state);
  renderPlay(state);
});
$('btn-next-round').addEventListener('click', () => {
  AudioManager.click();
  nextRound(state, rand);
  buildTiles(state, onPick);
  renderAll(state);
});
$('btn-mute').addEventListener('click', toggleMute);
$('btn-mute-title').addEventListener('click', toggleMute);

// ---- keyboard: type letters, Enter submits, Backspace undoes, Esc clears ----
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'm' || ev.key === 'M') { toggleMute(); return; }
  if (state.screen === 'title' && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); onStart(); return; }
  if (state.screen === 'roundclear' && ev.key === 'Enter') {
    $('btn-next-round').click();
    return;
  }
  if ((state.screen === 'win' || state.screen === 'over') && ev.key === 'Enter') { onStart(); return; }
  if (state.screen !== 'play') return;
  if (/^[a-zA-Z]$/.test(ev.key)) {
    if (typeLetter(state, ev.key) === 'pick') AudioManager.pick();
    refreshTiles(state);
    renderPlay(state);
  } else if (ev.key === 'Enter') {
    ev.preventDefault();
    onSubmit();
  } else if (ev.key === 'Backspace') {
    ev.preventDefault();
    state.selected.pop();
    AudioManager.unpick();
    refreshTiles(state);
    renderPlay(state);
  } else if (ev.key === 'Escape') {
    clearSelection(state);
    refreshTiles(state);
    renderPlay(state);
  }
});

// ---- round timer: game time, stepped once per animation frame ----
function frame(now) {
  if (state.screen === 'play') {
    const dt = lastTick === 0 ? 0 : Math.min(0.25, (now - lastTick) / 1000);
    lastTick = now;
    if (dt > 0) {
      const event = tick(state, dt, rand);
      if (event === 'clear' || event === 'timeout' || event === 'over') {
        afterAction(event);
      } else {
        renderPlay(state);
      }
    }
  } else {
    lastTick = now;
  }
  requestAnimationFrame(frame);
}

// ---- screenshot staging (?shot=start|play|taboo|end) or the title screen ----
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot, state, { buildTiles, onPick, renderAll });
} else {
  showBest();
  renderAll(state);
}
requestAnimationFrame(frame);

// Keep the timer honest when the tab was hidden: reset the frame clock.
document.addEventListener('visibilitychange', () => { lastTick = 0; });
