// content.js — injected into the active tab to show/hide the focus overlay
(function () {
  const OVERLAY_ID = 'dewd-focus-overlay';

  function createOverlay() {
    if (document.getElementById(OVERLAY_ID)) return;
    const el = document.createElement('div');
    el.id = OVERLAY_ID;
    Object.assign(el.style, {
      position:      'fixed',
      inset:         '0',
      zIndex:        '2147483647',
      background:    'rgba(0, 0, 0, 0.5)',
      pointerEvents: 'none',
      transition:    'opacity 0.4s ease',
      opacity:       '0',
    });
    document.documentElement.appendChild(el);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => { el.style.opacity = '1'; });
    });
  }

  function removeOverlay() {
    const el = document.getElementById(OVERLAY_ID);
    if (!el) return;
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 400);
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === 'showOverlay') createOverlay();
    if (msg.action === 'hideOverlay') removeOverlay();
  });

  // On inject, immediately show if timer is already running
  chrome.storage.local.get(['running'], (data) => {
    if (data.running) createOverlay();
  });
})();
