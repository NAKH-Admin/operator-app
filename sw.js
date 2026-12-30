// Operator service worker: shows alerts and opens the app when one is tapped.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { d = { title: 'Operator', body: e.data ? e.data.text() : 'Something needs you' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Operator', { body: d.body, tag: d.id, icon: 'icon-192.png', badge: 'icon-192.png', data: { id: d.id } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  // open the card in Arc (it reads #card on load and on hashchange); no id, just open Arc
  // a card id opens the card; a screen ('brief', 'wrap', 'needs') opens that screen
  const d = e.notification.data || {}, id = d.id, screen = d.screen;
  const url = id ? './#card=' + encodeURIComponent(id) : screen ? './#screen=' + encodeURIComponent(screen) : './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const arc = list.find((c) => !/bunker\.html/.test(c.url) && 'focus' in c);
    if (arc) return ((id || screen) && 'navigate' in arc ? arc.navigate(new URL(url, self.registration.scope).href) : Promise.resolve(arc)).then((c) => (c || arc).focus(), () => arc.focus());
    return self.clients.openWindow(url);
  }));
});

// The Bunker's heavy files (3D models, textures, the three.js library) are served from a local cache and refreshed in
// the background, so a second visit opens instantly and a poor connection doesn't hold the office up.
const BUNKER_CACHE = 'bunker-assets-v1';
self.addEventListener('fetch', (e) => {
  const u = e.request.url;
  if (e.request.method !== 'GET' || !(u.includes('/assets/') || u.startsWith('https://cdn.jsdelivr.net/npm/three@'))) return;
  e.respondWith(caches.open(BUNKER_CACHE).then(async (c) => {
    const hit = await c.match(e.request);
    const net = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
