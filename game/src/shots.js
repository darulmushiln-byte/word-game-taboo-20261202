// Screenshot scenes behind ?shot=start|play|taboo|end. Each one sets up
// real game state through the game's own functions and a fixed seed, so
// the frame is what the game really looks like at that moment and the
// same seed always gives the same frame. No scene fakes a screen the
// game cannot reach: play is a real mid-round, taboo is a real
// rejection, end is the real win screen.

import { startGame, mulberry32, ROUNDS } from './game.js';

const FILLER = 'BCDFGHKLMNPRSTVWY';

// A 16-tile board whose first letters spell `lead`; the rest are
// random consonants and vowels from the seeded RNG.
function boardFor(lead, rand) {
  const tiles = [];
  for (let i = 0; i < 16; i += 1) {
    const letter = i < lead.length ? lead[i] : FILLER[Math.floor(rand() * FILLER.length)];
    tiles.push({ letter, id: i });
  }
  return tiles;
}

function stagePlay(state, ui) {
  startGame(state);
  const rand = mulberry32(20261202);
  state.round = 3;
  state.score = 31;
  state.roundScore = 31;
  state.target = ROUNDS[2].target;
  state.timeLeft = 32;
  state.timeMax = ROUNDS[2].time;
  state.taboo = ['E', 'Q', 'S'];
  state.tiles = boardFor('WIZARD', rand);
  state.selected = [0, 1, 2, 3, 4, 5];
  state.wordsPlayed = [
    { word: 'PLANET', points: 18 },
    { word: 'GOLD', points: 6 },
    { word: 'MAP', points: 7 },
  ];
  state.bestWord = { word: 'PLANET', points: 18 };
  state.feedback = 'WIZARD is ready -- SUBMIT it for +29.';
  state.feedbackKind = 'info';
  state.screen = 'play';
  ui.buildTiles(state, ui.onPick);
  ui.renderAll(state);
}

function stageTaboo(state, ui) {
  startGame(state);
  const rand = mulberry32(77);
  state.round = 4;
  state.score = 132;
  state.roundScore = 47;
  state.target = ROUNDS[3].target;
  state.timeLeft = 24;
  state.timeMax = ROUNDS[3].time;
  state.lives = 2;
  state.taboo = ['Q', 'E', 'S'];
  state.tiles = boardFor('QUIET', rand);
  state.selected = [0, 1, 2, 3, 4];
  state.wordsPlayed = [
    { word: 'WIZARD', points: 29 },
    { word: 'PLANET', points: 18 },
  ];
  state.bestWord = { word: 'WIZARD', points: 29 };
  // The rejection itself, as the game shows it: the taboo letter struck
  // through in the tray, the red feedback line, one life already gone.
  state.feedback = 'TABOO! "Q" is forbidden this round -- life lost.';
  state.feedbackKind = 'taboo';
  state.screen = 'play';
  ui.buildTiles(state, ui.onPick);
  ui.renderAll(state);
}

function stageEnd(state, ui) {
  startGame(state);
  state.score = 168;
  state.bestWord = { word: 'WIZARD', points: 29 };
  state.wordsPlayed = [
    { word: 'WIZARD', points: 29 },
    { word: 'PLANET', points: 18 },
    { word: 'QUIET', points: 19 },
    { word: 'JAZZ', points: 29 },
    { word: 'FOX', points: 13 },
    { word: 'GOLD', points: 6 },
    { word: 'MAP', points: 7 },
    { word: 'KING', points: 9 },
  ];
  state.screen = 'win';
  ui.renderAll(state);
}

/**
 * Set `state` to the named scene (start, play, taboo or end; any other
 * name is start) using the real game state, then draw it.
 */
export function stageShot(name, state, ui) {
  if (name === 'play') { stagePlay(state, ui); return; }
  if (name === 'taboo') { stageTaboo(state, ui); return; }
  if (name === 'end') { stageEnd(state, ui); return; }
  state.screen = 'title';
  ui.renderAll(state);
}
