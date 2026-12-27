/* Lets the live scanner page open with no signal. Must sit next to index.html on GitHub Pages.
   The page is always fetched fresh when there is a signal, so updates still show up right away.
   Scans themselves are never handled here; index.html keeps them until Google confirms each one. */
var CACHE = 'ccatt-scanner-1';
var PAGE = './';
var READER = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';

function keep(key, res) {
  if (!res || !res.ok) return Promise.resolve(res);
  var copy = res.clone();
  return caches.open(CACHE).then(function (c) { return c.put(key, copy); }).then(function () { return res; }, function () { return res; });
}
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(Promise.all([
    fetch(PAGE, { cache: 'no-cache' }).then(function (r) { return keep(PAGE, r); }),
    fetch(READER).then(function (r) { return keep(READER, r); }).catch(function () {})
  ]));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('ccatt-scanner-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var q = e.request;
  if (q.method !== 'GET') return;
  if (q.url === READER) {
    e.respondWith(caches.match(READER).then(function (hit) { return hit || fetch(READER).then(function (r) { return keep(READER, r); }); }));
    return;
  }
  if (q.mode !== 'navigate') return;
  if (/\/app\.html$/.test(new URL(q.url).pathname)) return;   /* the inventory icon page: never save it as the scanner */
  /* fresh page if it arrives within 4 seconds, else the saved copy */
  var net = fetch(q).then(function (r) { return keep(PAGE, r); });
  e.waitUntil(net.catch(function () {}));
  e.respondWith(new Promise(function (done, fail) {
    var saved = function () { return caches.match(PAGE); };
    var t = setTimeout(function () { saved().then(function (hit) { if (hit) done(hit); }); }, 4000);
    net.then(function (r) { clearTimeout(t); done(r); }, function (err) { clearTimeout(t); saved().then(function (hit) { if (hit) done(hit); else fail(err); }); });
  }));
});
