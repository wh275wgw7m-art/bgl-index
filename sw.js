const offlineCache = 'buyneptune-offline-v1';
const offlinePage = '/offline.html';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(offlineCache).then(cache => cache.add(offlinePage)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('buyneptune-offline-') && key !== offlineCache)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request).catch(async () => (await caches.match(offlinePage)) || Response.error()));
});

function notificationPath(value) {
  let url;
  try { url = new URL(value || '/notifications/', self.location.origin); }
  catch { return '/notifications/'; }
  if (url.origin !== self.location.origin || !['/alerts/', '/trading/', '/notifications/'].includes(url.pathname)) {
    return '/notifications/';
  }
  return url.pathname + url.search;
}

self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let message = {};
    try {
      message = event.data?.json() || {};
    } catch {
      // An older or malformed payload can still open the inbox.
    }
    await self.registration.showNotification('BUYNEPTUNE', {
      body: 'Open your inbox to view a new notification.',
      icon: '/assets/neptune-app-192.png',
      tag: typeof message.id === 'string' ? message.id : 'buyneptune-inbox',
      data: { path: notificationPath(message.path), notification: message.notification }
    });
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const path = notificationPath(event.notification.data?.path);
    const url = new URL(path, self.location.origin);
    const id = event.notification.data?.notification;
    if (typeof id === 'string') url.searchParams.set('notification', id);
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const match = windows.find(client => new URL(client.url).pathname === url.pathname);
    if (match) {
      await match.navigate(url.href);
      return match.focus();
    }
    return self.clients.openWindow(url.href);
  })());
});
