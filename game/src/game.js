// TABOO TILES rules and state: one small module that owns the game and
// knows nothing about the DOM. The render layer reads this state and
// calls these functions; the audio layer is told what happened through
// the `lastEvent` the caller reads after each action.
//
// The twist: every round forbids 2-3 TABOO letters. Spell words from
// the 16 dealt tiles. A word scores by letter rarity times length, but
// a word that uses a taboo letter detonates: the word is rejected and
// a life is lost. Failing to reach the round's target before the timer
// runs out costs a life too. Three lives, 8 rounds, escalating taboo
// counts, shorter timers, higher targets. Clear all 8 rounds to win.

import { isEnglishWord, WORDS } from './words.js';

// Letter values by rarity, Scrabble-style.
export const LETTER_POINTS = {
  A: 1, E: 1, I: 1, O: 1, N: 1, R: 1, T: 1, L: 1, S: 1, U: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

// How often each letter appears in the tile bag (Scrabble counts).
const TILE_BAG =
  'AAAAAAAAABBCCDDDDEEEEEEEEEEEEFFGGGHHIIIIIIIIIJKLLLLMMNNNNNNOOOOOOOOPPQRRRRRRSSSSTTTTTTUUUUVVWWXYYZ';

export const TOTAL_ROUNDS = 8;
export const START_LIVES = 3;
export const GRID_SIZE = 16;
export const MIN_WORD = 3;

// One row per round: how many taboo letters, seconds on the clock,
// and the round score needed to clear it.
export const ROUNDS = [
  { taboo: 2, time: 50, target: 60 },
  { taboo: 2, time: 48, target: 90 },
  { taboo: 3, time: 45, target: 120 },
  { taboo: 3, time: 42, target: 150 },
  { taboo: 3, time: 40, target: 180 },
  { taboo: 3, time: 36, target: 210 },
  { taboo: 3, time: 33, target: 240 },
  { taboo: 3, time: 30, target: 280 },
];

export function lengthBonus(len) {
  if (len >= 8) return 25;
  if (len === 7) return 15;
  if (len === 6) return 10;
  if (len === 5) return 5;
  return 0;
}

export function scoreWord(word) {
  let base = 0;
  for (const ch of word) base += LETTER_POINTS[ch] || 1;
  return base + lengthBonus(word.length);
}

// Small seeded RNG so screenshot staging is reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleInPlace(arr, rand) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function freshState(seed = (Date.now() % 2147483647) || 1) {
  return {
    screen: 'title', // title | play | roundclear | win | over
    round: 1,
    score: 0,
    roundScore: 0,
    lives: START_LIVES,
    tiles: [], // { letter, id } dealt this round
    selected: [], // tile ids, in pick order
    taboo: [], // forbidden letters this round
    timeLeft: ROUNDS[0].time,
    timeMax: ROUNDS[0].time,
    target: ROUNDS[0].target,
    wordsPlayed: [], // { word, points } newest first
    bestWord: null, // { word, points }
    feedback: '', // message line under the tray
    feedbackKind: '', // '' | ok | bad | taboo | info
    lastEvent: '', // accept | reject | taboo | clear | timeout | win | over | none
    roundJustCleared: false,
    seed,
  };
}

function dealTiles(rand) {
  const tiles = [];
  for (let i = 0; i < GRID_SIZE; i += 1) {
    tiles.push({ letter: TILE_BAG[Math.floor(rand() * TILE_BAG.length)], id: i });
  }
  // Guarantee at least 3 vowels so the board is always playable.
  const vowels = tiles.filter((t) => 'AEIOU'.includes(t.letter)).length;
  if (vowels < 3) {
    const need = 3 - vowels;
    let placed = 0;
    for (let i = 0; i < tiles.length && placed < need; i += 1) {
      if (!'AEIOU'.includes(tiles[i].letter)) {
        tiles[i].letter = 'AEIOU'[Math.floor(rand() * 5)];
        placed += 1;
      }
    }
  }
  return tiles;
}

// Pick the round's taboo letters from the board itself, favouring the
// common letters so the ban always bites: a banned E or S reshapes
// every word the player can make.
function pickTaboo(tiles, count, rand) {
  const common = ['E', 'A', 'S', 'T', 'R', 'N', 'O', 'I', 'L'];
  const onBoard = [...new Set(tiles.map((t) => t.letter))];
  const preferred = shuffleInPlace(onBoard.filter((l) => common.includes(l)), rand);
  const rest = shuffleInPlace(onBoard.filter((l) => !common.includes(l)), rand);
  const pool = [...preferred, ...rest];
  return pool.slice(0, count).sort();
}

// How many listed words can be spelled from these tiles without
// using a taboo letter. Used to refuse starved boards.
export function spellableCount(tiles, taboo) {
  const pool0 = tiles.map((t) => t.letter);
  let count = 0;
  for (const word of WORDS) {
    const up = word.toUpperCase();
    if (up.length > GRID_SIZE) continue;
    let bad = false;
    for (const ch of up) if (taboo.includes(ch)) { bad = true; break; }
    if (bad) continue;
    const pool = [...pool0];
    let ok = true;
    for (const ch of up) {
      const i = pool.indexOf(ch);
      if (i < 0) { ok = false; break; }
      pool.splice(i, 1);
    }
    if (ok) count += 1;
  }
  return count;
}

export function startRound(state, rand) {
  const cfg = ROUNDS[state.round - 1];
  // Deal until the board is genuinely playable: keep the best of a
  // few deals so a round never opens on a starved board.
  let bestTiles = null;
  let bestTaboo = null;
  let bestCount = -1;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const tiles = dealTiles(rand);
    const taboo = pickTaboo(tiles, cfg.taboo, rand);
    const count = spellableCount(tiles, taboo);
    if (count > bestCount) {
      bestCount = count;
      bestTiles = tiles;
      bestTaboo = taboo;
    }
    if (count >= 10) break;
  }
  state.tiles = bestTiles;
  state.taboo = bestTaboo;
  state.selected = [];
  state.roundScore = 0;
  state.timeLeft = cfg.time;
  state.timeMax = cfg.time;
  state.target = cfg.target;
  state.screen = 'play';
  state.feedback = `Round ${state.round}: score ${cfg.target} before time runs out. Never spell ${state.taboo.join(', ')}.`;
  state.feedbackKind = 'info';
  state.lastEvent = 'none';
  state.roundJustCleared = false;
}

export function startGame(state) {
  const rand = mulberry32(state.seed);
  state.round = 1;
  state.score = 0;
  state.lives = START_LIVES;
  state.wordsPlayed = [];
  state.bestWord = null;
  startRound(state, rand);
}

export function currentWord(state) {
  return state.selected.map((id) => state.tiles[id].letter).join('');
}

export function pickTile(state, id) {
  if (state.screen !== 'play') return false;
  const at = state.selected.indexOf(id);
  if (at >= 0) {
    state.selected.splice(at, 1);
    return 'unpick';
  }
  if (state.selected.length >= 8) return false;
  state.selected.push(id);
  return 'pick';
}

export function clearSelection(state) {
  state.selected = [];
}

// Type a letter from the keyboard: pick the first unused tile with it.
export function typeLetter(state, letter) {
  if (state.screen !== 'play') return false;
  const upper = letter.toUpperCase();
  for (const tile of state.tiles) {
    if (tile.letter === upper && !state.selected.includes(tile.id)) {
      state.selected.push(tile.id);
      return 'pick';
    }
  }
  return false;
}

function loseLife(state, reason) {
  state.lives -= 1;
  if (state.lives <= 0) {
    state.lives = 0;
    state.screen = 'over';
    state.lastEvent = 'over';
    state.feedback = 'Out of lives.';
    state.feedbackKind = 'bad';
  }
  return reason;
}

function advanceOrWin(state) {
  if (state.round >= TOTAL_ROUNDS) {
    state.screen = 'win';
    state.lastEvent = 'win';
    return;
  }
  state.round += 1;
  state.screen = 'roundclear';
  state.roundJustCleared = true;
  state.lastEvent = 'clear';
}

export function submitWord(state, rand) {
  if (state.screen !== 'play') return 'none';
  const word = currentWord(state);
  if (word.length < MIN_WORD) {
    state.feedback = `Too short -- words need at least ${MIN_WORD} letters.`;
    state.feedbackKind = 'bad';
    state.lastEvent = 'reject';
    return 'reject';
  }
  const tabooHit = [...word].find((ch) => state.taboo.includes(ch));
  if (tabooHit) {
    // The detonation: the word is refused AND a life is lost.
    state.selected = [];
    state.feedback = `TABOO! "${tabooHit}" is forbidden this round -- life lost.`;
    state.feedbackKind = 'taboo';
    loseLife(state, 'taboo');
    if (state.screen === 'play') state.lastEvent = 'taboo';
    return 'taboo';
  }
  if (!isEnglishWord(word.toLowerCase())) {
    state.feedback = `"${word}" is not in the word list. Try another.`;
    state.feedbackKind = 'bad';
    state.lastEvent = 'reject';
    return 'reject';
  }
  const points = scoreWord(word);
  state.score += points;
  state.roundScore += points;
  const entry = { word, points };
  state.wordsPlayed.unshift(entry);
  if (!state.bestWord || points > state.bestWord.points) state.bestWord = entry;
  // The used tiles are replaced with fresh ones, so the board renews.
  for (const id of state.selected) {
    state.tiles[id] = { letter: TILE_BAG[Math.floor(rand() * TILE_BAG.length)], id };
  }
  state.selected = [];
  state.feedback = `+${points}  "${word}" -- ${state.roundScore}/${state.target} to clear the round.`;
  state.feedbackKind = 'ok';
  state.lastEvent = 'accept';
  if (state.roundScore >= state.target) {
    const bonus = Math.round(state.timeLeft) * 2;
    state.score += bonus;
    state.feedback = `Round ${state.round} cleared! Time bonus +${bonus}.`;
    advanceOrWin(state);
    return 'clear';
  }
  return 'accept';
}

// One clock tick (dt seconds). Returns the event it caused, if any.
export function tick(state, dt, rand) {
  if (state.screen !== 'play') return 'none';
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  if (state.timeLeft > 0) return 'none';
  if (state.roundScore >= state.target) {
    const bonus = 0;
    state.score += bonus;
    advanceOrWin(state);
    return 'clear';
  }
  state.feedback = `Time up -- the round target was ${state.target}. Life lost.`;
  state.feedbackKind = 'bad';
  loseLife(state, 'timeout');
  if (state.screen === 'play') {
    state.lastEvent = 'timeout';
    // Same round is re-dealt with a fresh board when a life remains:
    // the player gets another shot at the target, one life poorer.
    startRound(state, rand);
    state.feedback = `Time up -- the round target was ${state.target}. Life lost.`;
    state.feedbackKind = 'bad';
    state.lastEvent = 'timeout';
    return 'timeout';
  }
  return 'over';
}

// Continue after a round-clear banner.
export function nextRound(state, rand) {
  state.roundJustCleared = false;
  startRound(state, rand);
}
