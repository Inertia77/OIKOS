// Network-only worker: never cache financial data or authentication.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => { if (event.request.method === 'GET' && new URL(event.request.url).origin === self.location.origin && new URL(event.request.url).pathname.startsWith(new URL(self.registration.scope).pathname)) event.respondWith(fetch(event.request)); });
