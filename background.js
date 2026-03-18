// background.js — service worker that keeps the timer ticking and updates the badge

const TOTAL = 15 * 60;

function fmt(s) {
  const m   = String(Math.floor(s / 60)).padStart(2, '0');
  const sec = String(s % 60).padStart(2, '0');
  return m + ':' + sec;
}

function setBadge(text, color) {
  chrome.action.setBadgeText({ text });
  if (color) {
    chrome.action.setBadgeBackgroundColor({ color });
  }
}

function clearBadge() {
  chrome.action.setBadgeText({ text: '' });
}

// ── Tick: called every second via alarm ───────────────────────────────────
function tick() {
  chrome.storage.local.get(['running', 'endTime', 'remaining'], (data) => {
    if (!data.running || !data.endTime) {
      // Not running — show remaining time dimly if paused mid-session, else clear
      if (typeof data.remaining === 'number' && data.remaining < TOTAL && data.remaining > 0) {
        setBadge(fmt(data.remaining), '#555555');
      } else {
        clearBadge();
      }
      return;
    }

    const remaining = Math.max(0, Math.round((data.endTime - Date.now()) / 1000));

    if (remaining <= 0) {
      // Timer done
      chrome.storage.local.set({ remaining: 0, running: false, endTime: null });
      setBadge('DONE', '#cc0000');
      chrome.alarms.clear('timerTick');
    } else {
      // Update badge with current time
      chrome.storage.local.set({ remaining });

      // Color shifts: green → yellow → red as time runs out
      let color;
      if (remaining > 60)       color = '#222222';
      else if (remaining > 30)  color = '#cc7700';
      else                      color = '#cc0000';

      setBadge(fmt(remaining), color);
    }
  });
}

// ── Listen for alarm ──────────────────────────────────────────────────────
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'timerTick') {
    tick();
  }
});

// ── Messages from popup ───────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'start') {
    // Start the alarm to tick every second
    chrome.alarms.create('timerTick', { periodInMinutes: 1 / 60 });
    tick(); // immediate first tick
  } else if (msg.action === 'pause') {
    chrome.alarms.clear('timerTick');
    tick(); // update badge to show paused state
  } else if (msg.action === 'reset') {
    chrome.alarms.clear('timerTick');
    clearBadge();
  }
});

// ── On install / startup: restore alarm if timer was running ──────────────
chrome.runtime.onStartup.addListener(() => {
  chrome.storage.local.get(['running', 'endTime'], (data) => {
    if (data.running && data.endTime && data.endTime > Date.now()) {
      chrome.alarms.create('timerTick', { periodInMinutes: 1 / 60 });
      tick();
    }
  });
});

chrome.runtime.onInstalled.addListener(() => {
  clearBadge();
});
