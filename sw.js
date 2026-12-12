const CACHE = 'shishutsu-v3';
const PAGE = './';

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(c => c.add(new Request(PAGE, {cache: 'no-store'}))).catch(() => {})
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// PCのサーバーが落ちていても開けるよう、3秒で返事がなければ保存済みのページを返す
function networkFirstPage(request) {
  const network = fetch(request, {cache: 'no-store'}).then(r => {
    if (r.ok) {
      const clone = r.clone();
      caches.open(CACHE).then(c => c.put(PAGE, clone));
    }
    return r;
  });
  const timeout = new Promise(resolve => setTimeout(resolve, 3000));
  return Promise.race([network.catch(() => null), timeout]).then(r =>
    r || caches.match(PAGE).then(cached => cached || network)
  );
}

function cacheFirst(request) {
  return caches.match(request).then(cached => cached || fetch(request).then(r => {
    if (r.ok) {
      const clone = r.clone();
      caches.open(CACHE).then(c => c.put(request, clone));
    }
    return r;
  }));
}

self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') {
    e.respondWith(networkFirstPage(e.request));
  } else if (e.request.url.includes('cdn.jsdelivr.net')) {
    e.respondWith(cacheFirst(e.request));
  }
});
