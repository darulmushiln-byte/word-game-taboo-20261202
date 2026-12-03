# TABOO TILES — Build a Word Game People Want to Play

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/darulmushiln-byte/word-game-taboo-20261202/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/darulmushiln-byte/word-game-taboo-20261202/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A small, complete, original browser word game. No install, no network:
serve `game/` with any static server and open `index.html` in desktop Chrome.

## The twist: taboo letters

Every round the game forbids 2–3 **TABOO letters**, shown big and struck
through. Spell English words from the 16 dealt letter tiles; words score
by letter rarity × length (rare letters pay more, long words earn a
length bonus). But a word that uses a taboo letter **detonates** — the
word is rejected and you lose a life. Beat the round's target score
before the timer ends, or lose a life too. 3 lives, 8 rounds, escalating
taboo counts, shorter timers, higher targets. Clear all 8 rounds to win.

Why it is not another chain/fuse/falling-letters game: the wordplay
itself is the risk/reward. A banned E or S rewrites every word you can
make, so the interesting decision on every turn is which letters to
dodge, not which chain to extend.

## How to play

- **Click tiles** (or type letters) to spell a word, then **SUBMIT**.
- **Enter** submits, **Backspace** undoes the last tile, **Esc** clears,
  **M** mutes.
- Words must be in the built-in list of ~7,400 common English words
  (`game/src/words.js`, from the public google-10000-english frequency
  list plus a small supplement of ordinary words it omits). Plurals count
  only when they are in the list. Minimum word length: 3.
- Used tiles are replaced with fresh ones, so the board keeps renewing.
- Sound is synthesized in code with the Web Audio API (click, pick,
  accept chime, taboo buzz, round-clear arpeggio, win jingle) — no audio
  files. The mute button is in the HUD and on the title screen.

## Scoring

Letter values: 1 pt for A E I O N R T L S U · 2 for D G · 3 for B C M P ·
4 for F H V W Y · 5 for K · 8 for J X · 10 for Q Z. Length bonus: +5 (5
letters), +10 (6), +15 (7), +25 (8). Clearing a round adds a time bonus
of 2 points per second left.

## Run it

```sh
# any static server, e.g.:
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Screenshots are staged deterministically with `?shot=start|play|taboo|end`
(see `game/src/shots.js`); without the parameter the game opens on its
title screen.

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` with the vendored make.fun
  library (`vendor/makefun-game.ts`, unchanged from the kit).
- `game/index.html`, `game/styles.css` — page and look.
- `game/src/game.js` — rules and state (rounds, taboo picks, scoring).
- `game/src/render.js` — the DOM layer (tiles, HUD, feedback).
- `game/src/audio.js` — the WebAudio sound manager.
- `game/src/words.js` — the word list.
- `game/src/shots.js` — screenshot staging.
- `game/src/main.js` — bootstrap, input, timer.
- `screenshots/` — 4 screenshots of the game itself (title, mid-round,
  taboo rejection, win screen).

## License

MIT — see `LICENSE`.
