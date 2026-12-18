self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;
    const base = new URL(self.registration.scope);
    const url = new URL(event.request.url);
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
    const [section, group, tool, folder] = url.pathname.slice(base.pathname.length).split('/');
    if (!section || !tool || !['featured', 'other'].includes(group) || !['app', 'port'].includes(folder)) return;
    const cacheName = 'artgoritmy-assets:' + base.pathname + [section, group, tool, ''].join('/');
    event.respondWith(caches.match(url, {cacheName}).then(response => response || fetch(event.request)));
});
