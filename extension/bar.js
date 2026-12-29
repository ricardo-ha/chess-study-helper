// Draws the bar and requests evaluations from the service worker.
(() => {
  let host, ui, state = { allowed: true }, enabled = true, asked = '', seq = 0;
  let score = null, notice = '';

  // When the extension is reloaded, this script stays on the page but disconnected: it removes itself.
  let timer, dead = false;
  const stop = () => { dead = true; clearInterval(timer); host?.remove(); };
  const send = (m) => {
    if (dead) return;
    if (!chrome.runtime?.id) return stop();
    try { chrome.runtime.sendMessage(m).catch(() => {}); } catch { stop(); }
  };

  const build = () => {
    host = document.createElement('div');
    host.id = 'chess-eval-bar';
    host.style.cssText = 'position:fixed;z-index:50;pointer-events:none;display:none';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      .bar{position:relative;width:100%;height:100%;background:#403d39;border-radius:3px;overflow:hidden;
        font:600 10px/1 system-ui,sans-serif;text-align:center}
      .white{position:absolute;left:0;right:0;bottom:0;height:50%;background:#fff;transition:height .6s ease}
      .n{position:absolute;left:0;right:0;bottom:6px;color:#403d39}
      .n.black{color:#fff}
      .top .white{bottom:auto;top:0}
      .n.up{bottom:auto;top:6px}
      .off .white{display:none}
      .off .n{inset:0;display:flex;align-items:center;justify-content:center;writing-mode:vertical-rl;color:#fff;font-size:12px}
    </style><div class="bar"><div class="white"></div><div class="n"></div></div>`;
    ui = { bar: root.querySelector('.bar'), white: root.querySelector('.white'), n: root.querySelector('.n') };
    document.documentElement.append(host);
  };

  const visible = (e) => e.id !== 'chess-eval-bar' && e.getBoundingClientRect().height > 100;
  const nativeBar = () => [...document.querySelectorAll('wc-evaluation-bar, evaluation-bar, .evaluation-bar-bar')].some(visible);

  const place = () => {
    if (dead) return;
    const board = document.querySelector('wc-chess-board, chess-board');
    const r = board?.getBoundingClientRect();
    const show = enabled && r?.height > 100 && (state.allowed || state.blocked) && !nativeBar();
    if (!show) { if (host) host.style.display = 'none'; return; }
    if (!host) build();
    const W = 22, GAP = 4;
    let left = r.left - W - GAP;
    if (left < 0) left = r.right + GAP + W <= innerWidth ? r.right + GAP : r.left;
    Object.assign(host.style, { display: 'block', left: left + 'px', top: r.top + 'px', width: W + 'px', height: r.height + 'px' });
  };

  const paint = () => {
    if (!ui) return;
    const off = !state.allowed || !!notice;
    ui.bar.className = 'bar' + (off ? ' off' : '') + (state.flipped ? ' top' : '');
    if (off) { ui.n.className = 'n'; ui.n.textContent = state.allowed ? notice : 'Paused: game in progress'; return; }
    if (!score) { ui.n.textContent = ''; ui.white.style.height = '50%'; return; }
    const { cp, mate, winner } = score; // always from White's point of view
    const whiteAhead = winner ? winner === 'w' : mate != null ? mate > 0 : cp >= 0;
    const pct = winner || mate != null ? (whiteAhead ? 100 : 0)
      : Math.min(97, Math.max(3, 100 / (1 + Math.exp(-0.00368208 * cp))));
    ui.white.style.height = pct + '%';
    ui.n.textContent = winner ? (whiteAhead ? '1-0' : '0-1') : mate != null ? 'M' + Math.abs(mate) : (Math.abs(cp) / 100).toFixed(1);
    ui.n.className = 'n' + (whiteAhead ? '' : ' black') + (whiteAhead === !!state.flipped ? ' up' : '');
  };

  const ask = () => {
    if (!enabled || !state.allowed || document.hidden || nativeBar() || asked === state.fen) return;
    asked = state.fen;
    send({ type: 'eval', id: ++seq, fen: state.fen });
  };

  document.addEventListener('chess-eval-bar', (e) => {
    if (dead) return;
    try { state = JSON.parse(e.detail); } catch { return; }
    if (!state.allowed) { asked = ''; score = null; notice = ''; }
    send({ type: 'live', live: !!state.live });
    if (dead) return;
    ask(); place(); paint();
  });

  chrome.runtime.onMessage.addListener((m) => {
    if (m.type === 'score' && m.id === seq && state.allowed) { score = m; notice = ''; }
    else if (m.type === 'error' && m.id === seq) { notice = m.text; score = null; asked = ''; console.warn('[chess-eval-bar]', m.text); }
    else return;
    paint();
  });

  chrome.storage.local.get({ enabled: true }).then((v) => { enabled = v.enabled; });
  chrome.storage.onChanged.addListener((c, area) => {
    if (area === 'local' && c.enabled) { enabled = c.enabled.newValue; asked = ''; ask(); place(); paint(); }
  });
  document.addEventListener('visibilitychange', () => { asked = ''; ask(); });
  timer = setInterval(place, 250);
  addEventListener('scroll', place, { passive: true, capture: true });
  addEventListener('resize', place);
})();
