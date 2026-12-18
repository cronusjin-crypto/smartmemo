/* 스마트 메모장 Pro — 오프라인 캐시 서비스 워커 */
const CACHE = 'smartmemo-v4.0.0';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icons/icon-96.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-192.png', './icons/icon-maskable-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// 화면(문서)은 네트워크 우선 → 실패하거나 3.5초 넘으면 저장본, 나머지는 저장본 우선
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cached = () => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'));
      try {
        const net = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3500))]);
        if (net && net.ok) { const copy = net.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); }
        return net;
      } catch (err) { return cached(); }
    })());
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const id = e.notification.data && e.notification.data.id;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) { if (id) c.postMessage({ type: 'open-memo', id }); return c.focus(); } }
    return self.clients.openWindow('./index.html');
  }));
});
