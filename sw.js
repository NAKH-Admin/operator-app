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
