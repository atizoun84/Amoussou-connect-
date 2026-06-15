const CACHE_NAME = 'amoussou-connect-v1';

// Liste des ressources critiques avec des chemins relatifs indispensables au fonctionnement hors ligne
const STATIC_ASSETS = [
  'login.html',
  'index.html',
  'membres.html',
  'maj.html',
  'trombinoscope.html',
  'configuration.html',
  'logo.png',
  'papa.png',
  // CDN Externes nécessaires à l'affichage de tes pages
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js',
  'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.10.5/font/bootstrap-icons.css'
];

// Phase d'installation : Mise en cache des ressources obligatoires
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('📦 PWA: Pré-mise en cache des actifs statiques terminée.');
      return cache.addAll(STATIC_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// Phase d'activation : Nettoyage des anciens caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            console.log('🗑️ PWA: Nettoyage de l\'ancien cache', cache);
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Stratégie d'interception (Fetch) : Network-First (Réseau d'abord, sinon Cache)
self.addEventListener('fetch', (event) => {
  // Ignorer les requêtes non-HTTP/HTTPS (comme les extensions de navigateur ou requêtes chrome-extension)
  if (!event.request.url.startsWith('http')) return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        // Si la réponse réseau est valide, on met à jour le cache dynamiquement
        if (networkResponse && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        // En cas de panne de réseau, on bascule sur les fichiers stockés dans le cache
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          // Fallback ultime si la page demandée n'est pas dans le cache
          if (event.request.mode === 'navigate') {
            return caches.match('login.html');
          }
        });
      })
  );
});
