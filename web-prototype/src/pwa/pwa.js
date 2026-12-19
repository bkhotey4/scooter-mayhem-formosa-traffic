// Add-to-home-screen support: registers the offline service worker and
// offers a small "加到主畫面" button on phones that aren't running the installed copy yet.

// The Android app (android/ folder) wraps this same build in a WebView and marks its user agent.
export function isAndroidApp(ua = window.navigator.userAgent) {
  return /\bSMFAndroidApp\//.test(ua || '');
}

export function isStandalone() {
  return isAndroidApp()
    || window.matchMedia?.('(display-mode: fullscreen)').matches
    || window.matchMedia?.('(display-mode: standalone)').matches
    || window.navigator.standalone === true;
}

export function installHintFor(ua) {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && /Mobile/.test(ua));
  if (ios) return '用 Safari 開啟，點下方「分享」⬆️，再選「加入主畫面」。';
  return '點瀏覽器右上角選單 ⋮，再選「加到主畫面」或「安裝應用程式」。';
}

export function initPwa() {
  if (isAndroidApp()) {
    // Files are already inside the app: no service worker, no "add to home screen" button.
    document.body.classList.add('pwa-standalone', 'android-app');
    return;
  }
  if (import.meta.env?.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('[pwa] service worker failed', err));
    });
  }

  if (isStandalone()) {
    document.body.classList.add('pwa-standalone');
    return;
  }

  const btn = document.getElementById('btn-install-app');
  const hint = document.getElementById('install-app-hint');
  if (!btn) return;
  const touch = window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
  let deferred = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    btn.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    btn.hidden = true;
    if (hint) hint.hidden = true;
  });

  if (touch) btn.hidden = false;

  btn.addEventListener('click', async () => {
    if (deferred) {
      deferred.prompt();
      const choice = await deferred.userChoice.catch(() => null);
      deferred = null;
      if (choice?.outcome === 'accepted') btn.hidden = true;
      return;
    }
    if (hint) {
      hint.textContent = installHintFor(navigator.userAgent);
      hint.hidden = !hint.hidden;
    }
  });
}
