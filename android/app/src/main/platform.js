// Installed only in the packaged document. Requests are handled by Songbook.Chrome.
(() => {
  if (window.__kkNative) return;
  window.__kkNative = true;
  let playing, ready = false;
  function reportPlayMode() {
    // The local song database may finish either before or after onPageFinished.
    if (document.body.classList.contains('preview-mode')) return;
    if (!ready) {
      ready = true;
      window.prompt('kk-ready', '');
    }
    const next = document.body.classList.contains('playing');
    if (playing === next) return;
    playing = next;
    window.prompt('kk-play', playing ? '1' : '0');
  }
  new MutationObserver(reportPlayMode).observe(document.body, {
    attributes: true, attributeFilter: ['class']
  });
  reportPlayMode();

  // Use the WebView navigation callback, since this app has no popup windows.
  const share = document.getElementById('share-songbook');
  if (share) share.target = '_self';
  const weather = document.getElementById('weather-source');
  if (weather) weather.target = '_self';

  // A new HTML download cannot replace a signed Android application.
  const link = document.getElementById('update-app');
  if (link) {
    link.href = 'https://github.com/krystofkomanec/zpevnik-kk/releases/latest/download/zpevnik-kk.apk';
    link.dataset.cs = 'Stáhnout nové APK';
    link.dataset.en = 'Download new APK';
    link.textContent = document.documentElement.lang === 'en' ? link.dataset.en : link.dataset.cs;
  }
  // Android DownloadManager cannot dereference a blob owned by a WebView.
  document.addEventListener('click', async event => {
    const a = event.target.closest('a[download]');
    if (!a || !a.href.startsWith('blob:') || !a.download.endsWith('.json')) return;
    event.preventDefault();
    try {
      const file = await fetch(a.href);
      window.prompt('kk-export:' + a.download, await file.text());
    } catch (error) {
      window.alert('Export failed');
    }
  }, true);
})();
