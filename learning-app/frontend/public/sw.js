// Minimalny service worker - warunek instalacji aplikacji (PWA) w czesci przegladarek.
// Niczego nie cache'uje: API wymaga logowania, a nagrania i tak maja dlugi cache HTTP.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {})
