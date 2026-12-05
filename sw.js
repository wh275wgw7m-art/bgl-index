const offlineCache = 'buyneptune-offline-v1';
const appCache = 'buyneptune-mobile-shell-v2';
const routes = new Set(['/','/items/','/trading/','/vault/','/alerts/','/notifications/','/install/']);
const assetCache='buyneptune-static-v2';
const offlinePage = '/offline.html';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(offlineCache).then(cache => cache.add(offlinePage)));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('buyneptune-offline-') && key !== offlineCache)
      .map(key => caches.delete(key)));
    await Promise.all(keys.filter(key=>key.startsWith('buyneptune-mobile-shell-')&&key!==appCache).map(key=>caches.delete(key)));
    await Promise.all(keys.filter(k=>k.startsWith('buyneptune-static-')&&k!==assetCache).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if(event.request.method!=='GET')return;
  const assetURL=new URL(event.request.url);
  if(assetURL.origin===self.location.origin && /^\/assets\/[^?]+\.(webp|png|svg|jpg|jpeg|woff2)$/i.test(assetURL.pathname)){
    const fresh=fetch(event.request).then(async r=>{if(r.ok){try{await (await caches.open(assetCache)).put(event.request,r.clone())}catch{}}return r});
    event.waitUntil(fresh.catch(()=>{}));event.respondWith(caches.open(assetCache).then(async c=>(await c.match(event.request))||fresh));return;
  }
  if (event.request.mode !== 'navigate') return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin||url.search||!routes.has(url.pathname)){
    event.respondWith(fetch(event.request).catch(async () => (await caches.match(offlinePage)) || Response.error()));return;
  }
  const fresh=fetch(event.request).then(async response=>{
    if(response.ok&&response.headers.get('content-type')?.includes('text/html')&&!response.redirected){
      try{await (await caches.open(appCache)).put(url.pathname,response.clone())}catch{}
    }return response;
  });
  event.waitUntil(fresh.then(()=>{},()=>{}));
  event.respondWith((async()=>{
    const cached=await (await caches.open(appCache)).match(url.pathname);
    return cached||fresh.catch(async()=> (await caches.match(offlinePage))||Response.error());
  })());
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

self.addEventListener('message',event=>{
 if(event.data?.type!=='BN_WARM_SHELLS')return;
 event.waitUntil((async()=>{
  const cache=await caches.open(appCache);
  for(const path of routes){
   if(await cache.match(path))continue;
   try{const r=await fetch(path,{credentials:'omit'});if(r.ok&&!r.redirected&&r.headers.get('content-type')?.includes('text/html'))await cache.put(path,r)}catch{}
  }
 })());
});
