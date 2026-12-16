// Makes every update show up on a normal reload. Without this, phones keep the app's code
// files for up to 10 minutes after an update (GitHub Pages' cache), so old screens linger.
// Code and pages are always checked with the server (a quick "not changed" reply when they
// haven't changed). Videos, sounds and pictures are left to the browser as usual.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (!/\.(js|css|html)$|\/$/.test(url.pathname)) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).catch(() => fetch(req)));
});
