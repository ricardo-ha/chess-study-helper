# Evaluation bar for chess.com

Advantage bar calculated with your local Stockfish. It does not show moves: the host discards them before they reach the browser.

## Install
1. `./install.sh` (registers the native host in Brave and Chromium; run it again if you move the folder).
2. `brave://extensions` → Developer mode → Load unpacked → `extension/` folder.

To remove it: `./install.sh --uninstall` and delete the extension.

## When it works
- On any chess.com board: bots, analysis, finished games, other people's games (tv, events, spectating).
- It does **not** detect or pause during your own games in progress against people. Using it there breaks
  chess.com's fair play rules and can get your account closed: turn it off first (click the extension icon).
- If chess.com already shows its own bar, this one hides.

After reloading the extension, also reload (F5) the chess.com tabs.

## Parts
- `extension/page.js`: reads the board (`wc-chess-board.game`) and sends its position to the bar.
- `extension/bar.js`: draws the bar. `extension/background.js`: bridge to the host.
- `host/host.py`: talks to Stockfish. Time and depth in `LIMITS`.
