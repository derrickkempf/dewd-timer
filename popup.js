const TOTAL = 15 * 60;

let remaining = TOTAL;
let running   = false;
let endTime   = null;
let ticker    = null;

const clockEl  = document.getElementById('clockText');
const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');

function fmt(s) {
  const m   = String(Math.floor(s / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return m + ':' + sec;
}

function render() {
  clockEl.textContent = fmt(remaining);

  if (running) {
    startBtn.textContent = 'Pause';
    startBtn.style.background = '#e8e8e8';
    startBtn.style.color = '#000';
  } else if (remaining < TOTAL && remaining > 0) {
    startBtn.textContent = 'Resume';
    startBtn.style.background = '#fff';
    startBtn.style.color = '#000';
  } else {
    startBtn.textContent = 'Start';
    startBtn.style.background = '#fff';
    startBtn.style.color = '#000';
  }

  clockEl.style.color = remaining === 0 ? '#ccc' : '#fff';
}

// ── Inject content script into current tab then send it a message ─────────
async function sendOverlayMessage(action) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files:  ['content.js'],
    });
    chrome.tabs.sendMessage(tab.id, { action });
  } catch (e) {
    // Silently ignore — chrome:// pages, extensions pages, etc.
  }
}

// ── Timer control ─────────────────────────────────────────────────────────
function start() {
  endTime = Date.now() + remaining * 1000;
  running = true;
  clearInterval(ticker);
  ticker = setInterval(() => {
    remaining = Math.max(0, Math.round((endTime - Date.now()) / 1000));
    render();
    if (remaining <= 0) {
      clearInterval(ticker);
      running = false;
      render();
      chrome.storage.local.set({ remaining: 0, running: false, endTime: null });
      chrome.runtime.sendMessage({ action: 'reset' }); // clear badge
      sendOverlayMessage('hideOverlay');
    }
  }, 250);
  render();
  chrome.storage.local.set({ running: true, endTime });
  chrome.runtime.sendMessage({ action: 'start' });
  sendOverlayMessage('showOverlay');
}

function pause() {
  clearInterval(ticker);
  running = false;
  render();
  chrome.storage.local.set({ running: false, endTime: null, remaining });
  chrome.runtime.sendMessage({ action: 'pause' });
  sendOverlayMessage('hideOverlay');
}

function reset() {
  clearInterval(ticker);
  running   = false;
  remaining = TOTAL;
  endTime   = null;
  render();
  chrome.storage.local.set({ running: false, endTime: null, remaining: TOTAL });
  chrome.runtime.sendMessage({ action: 'reset' });
  sendOverlayMessage('hideOverlay');
}

startBtn.addEventListener('click', () => {
  if (running) pause();
  else if (remaining > 0) start();
});

resetBtn.addEventListener('click', reset);

// ── Restore state on popup open ───────────────────────────────────────────
chrome.storage.local.get(['remaining', 'running', 'endTime'], (data) => {
  if (typeof data.remaining === 'number') remaining = data.remaining;

  if (data.running && data.endTime) {
    const recalculated = Math.max(0, Math.round((data.endTime - Date.now()) / 1000));
    remaining = recalculated;
    if (remaining > 0) start();
    else { remaining = 0; running = false; }
  }

  render();
});
