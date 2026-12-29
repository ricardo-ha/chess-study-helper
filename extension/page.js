// Runs inside the page: the only place where board.game is visible.
(() => {
  const RESULT = /^(1-0|0-1|1\/2-1\/2|½-½)$/;
  const call = (o, f) => { try { return o[f](); } catch { return undefined; } };

  // A board that has not started (e.g. /play/online while waiting) does not count as a game in progress.
  const started = (g) => !String(call(g, 'getFEN')).startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR ');

  let last = '', sentAt = 0;
  setInterval(() => {
    if (document.hidden && Date.now() - sentAt < 3000) return;
    const board = document.querySelector('wc-chess-board, chess-board');
    const g = board?.game;
    const fen = g && call(g, 'getFEN');
    const state = typeof fen === 'string'
      ? { fen, flipped: board.classList.contains('flipped'), allowed: true}
      : { allowed: true };
    const json = JSON.stringify(state);
    if (json === last && Date.now() - sentAt < 3000) return;
    last = json; sentAt = Date.now();
    document.dispatchEvent(new CustomEvent('chess-eval-bar', { detail: json }));
  }, 250);
})();
