/* 攻防戰 離線快取：網路優先，離線時改用上次存下的內容 */
var VER = 'v2.16';
var CACHE = 'ipas-isec-' + VER;
var CORE = [
  './', 'index.html', 'manifest.webmanifest', 'favicon.svg',
  'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png',
  'data/subjects.json'
];
var SUBJ = ['l11', 'l12', 'l21', 'l22'];
SUBJ.forEach(function (d) {
  ['notes', 'questions', 'cards'].forEach(function (f) { CORE.push('data/' + d + '/' + f + '.json'); });
});

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(CORE.map(function (u) {
        return fetch(u, { cache: 'reload' }).then(function (r) { if (r.ok) return c.put(u, r); }).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    /* 新版檔案全部備妥才刪舊備份 */
    caches.open(CACHE).then(function (c) {
      return Promise.all(CORE.map(function (u) { return c.match(u); }));
    }).then(function (hit) {
      if (!hit.every(Boolean)) return;
      return caches.keys().then(function (ks) {
        return Promise.all(ks.filter(function (k) { return k.indexOf('ipas-isec-') === 0 && k !== CACHE; })
          .map(function (k) { return caches.delete(k); }));
      });
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin || url.searchParams.has('upd')) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).then(function (r) {
      if (r && r.ok) { var cp = r.clone(); caches.open(CACHE).then(function (c) { c.put(req, cp); }); }
      return r;
    }).catch(function () {
      return caches.open(CACHE).then(function (c) { return c.match(req, { ignoreSearch: true }); })
        .then(function (m) { return m || caches.match(req, { ignoreSearch: true }); }).then(function (m) {
        return m || (req.mode === 'navigate' ? caches.match('index.html') : Response.error());
      });
    })
  );
});
