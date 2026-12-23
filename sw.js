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
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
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
