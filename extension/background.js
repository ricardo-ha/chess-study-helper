// Bridge between the tabs and Stockfish (native host).
const HOST = 'com.claudio.barra_ajedrez';
const IDLE_MS = 5 * 60 * 1000;
let port = null, idle = null, current = null, n = 0;

const tell = (to, msg) => to && chrome.tabs.sendMessage(to.tab, { ...msg, id: to.id }).catch(() => {});

function connect() {
  if (port) return port;
  const p = port = chrome.runtime.connectNative(HOST);
  p.onMessage.addListener((m) => {
    if (!current || m.id !== current.n) return;
    tell(current, m);
  });
  p.onDisconnect.addListener(() => {
    const why = chrome.runtime.lastError?.message || 'Stockfish has exited';
    if (port === p) port = null;
    tell(current, { type: 'error', text: why });
    current = null;
  });
  return p;
}

// While you have a game in progress in any tab, no tab is evaluated.
const liveKey = (tab) => 'live-' + tab;

async function onMessage(m, tab) {
  if (m.type === 'live') {
    if (m.live) { await chrome.storage.session.set({ [liveKey(tab)]: Date.now() }); current = null; }
    else await chrome.storage.session.remove(liveKey(tab));
    return;
  }
  if (m.type !== 'eval') return;
  const to = { tab, id: m.id };

  current = { ...to, n: ++n };
  connect().postMessage({ id: current.n, fen: m.fen });
  clearTimeout(idle);
  idle = setTimeout(() => { port?.disconnect(); port = null; }, IDLE_MS);
}

chrome.runtime.onMessage.addListener((m, sender) => { if (sender.tab) onMessage(m, sender.tab.id); });
chrome.tabs.onRemoved.addListener((tab) => chrome.storage.session.remove(liveKey(tab)));
chrome.tabs.onUpdated.addListener((tab, c) => { if (c.status === 'loading') chrome.storage.session.remove(liveKey(tab)); });
chrome.action.onClicked.addListener(async () => {
  const { enabled } = await chrome.storage.local.get({ enabled: true });
  await chrome.storage.local.set({ enabled: !enabled });
  chrome.action.setBadgeText({ text: enabled ? 'off' : '' });
});
