// AmoussouConnect - Service Worker v1.0.0
const CACHE_NAME = 'amoussou-connect-v1';
const DYNAMIC_CACHE = 'amoussou-dynamic-v1';

// Fichiers à mettre en cache lors de l'installation
const STATIC_ASSETS = [
  '/',
  '/login.html',
  '/index.html',
  '/membres.html',
  '/maj.html',
  '/trombinoscope.html',
  '/configuration.html',
  '/logo.png',
  '/papa.png',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css',
  'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;800&family=Montserrat:wght@400;600&display=swap',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js',
  'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'
];

// Installation du Service Worker
self.addEventListener('install', (event) => {
  console.log('[SW] Installation en cours...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Mise en cache des assets statiques');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('[SW] Installation terminée');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[SW] Erreur lors de l\'installation:', error);
      })
  );
});

// Activation du Service Worker
self.addEventListener('activate', (event) => {
  console.log('[SW] Activation en cours...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME && cacheName !== DYNAMIC_CACHE) {
            console.log('[SW] Suppression de l\'ancien cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      console.log('[SW] Activation terminée, contrôle acquis');
      return self.clients.claim();
    })
  );
});

// Interception des requêtes réseau
self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);
  
  // Stratégie: Cache d'abord pour les assets statiques (CSS, JS, images)
  if (isStaticAsset(requestUrl)) {
    event.respondWith(
      caches.match(event.request)
        .then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          return fetch(event.request).then((networkResponse) => {
            return caches.open(DYNAMIC_CACHE).then((cache) => {
              cache.put(event.request, networkResponse.clone());
              return networkResponse;
            });
          });
        })
        .catch(() => {
          return fallbackResponse(event.request);
        })
    );
  } 
  // Stratégie: Network first pour les données API (localStorage est synchrone, pas d'API externe)
  // Pour les pages HTML, on utilise Network first avec fallback cache
  else if (isHtmlPage(requestUrl)) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          // Mise en cache de la page pour une utilisation future
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(DYNAMIC_CACHE).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match(event.request)
            .then((cachedResponse) => {
              if (cachedResponse) {
                return cachedResponse;
              }
              return caches.match('/index.html');
            });
        })
    );
  } 
  // Pour les autres requêtes (CDN, polices, etc.)
  else {
    event.respondWith(
      caches.match(event.request)
        .then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          return fetch(event.request)
            .then((networkResponse) => {
              return caches.open(DYNAMIC_CACHE).then((cache) => {
                cache.put(event.request, networkResponse.clone());
                return networkResponse;
              });
            })
            .catch(() => {
              if (event.request.destination === 'image') {
                return caches.match('/logo.png');
              }
              return new Response('Ressource non disponible hors ligne', {
                status: 404,
                statusText: 'Not Found',
                headers: new Headers({
                  'Content-Type': 'text/plain'
                })
              });
            });
        })
    );
  }
});

// Vérifie si l'URL correspond à un asset statique
function isStaticAsset(url) {
  const staticExtensions = ['.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.webp'];
  const staticPaths = ['/logo.png', '/papa.png'];
  
  return staticExtensions.some(ext => url.pathname.endsWith(ext)) ||
         staticPaths.some(path => url.pathname === path);
}

// Vérifie si l'URL correspond à une page HTML de l'application
function isHtmlPage(url) {
  const htmlPages = ['/', '/login.html', '/index.html', '/membres.html', '/maj.html', '/trombinoscope.html', '/configuration.html'];
  return htmlPages.some(page => url.pathname === page || url.pathname === page.replace('.html', ''));
}

// Réponse de fallback pour les ressources hors ligne
function fallbackResponse(request) {
  if (request.destination === 'image') {
    return caches.match('/logo.png');
  }
  
  return new Response(`
    <!DOCTYPE html>
    <html lang="fr">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>AmoussouConnect - Hors ligne</title>
      <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
      <style>
        body { 
          font-family: 'Montserrat', sans-serif; 
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
        }
        .offline-card {
          background: white;
          border-radius: 1.5rem;
          padding: 2rem;
          text-align: center;
          box-shadow: 0 25px 45px rgba(0,0,0,0.3);
        }
      </style>
    </head>
    <body class="d-flex align-items-center justify-content-center">
      <div class="container">
        <div class="row justify-content-center">
          <div class="col-md-6">
            <div class="offline-card">
              <i class="bi bi-wifi-off display-1 text-danger"></i>
              <h2 class="mt-3">Vous êtes hors ligne</h2>
              <p class="text-muted">Veuillez vérifier votre connexion internet pour accéder à cette page.</p>
              <button class="btn btn-primary" onclick="location.reload()">
                <i class="bi bi-arrow-repeat"></i> Réessayer
              </button>
            </div>
          </div>
        </div>
      </div>
    </body>
    </html>
  `, {
    status: 200,
    statusText: 'OK',
    headers: new Headers({
      'Content-Type': 'text/html'
    })
  });
}

// Gestion des messages du client
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Gestion des notifications push (optionnel)
self.addEventListener('push', (event) => {
  const options = {
    body: event.data ? event.data.text() : 'Nouvelle notification AmoussouConnect',
    icon: '/logo.png',
    badge: '/logo.png',
    vibrate: [100, 50, 100],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: 1
    },
    actions: [
      {
        action: 'open',
        title: 'Ouvrir l\'application'
      }
    ]
  };

  event.waitUntil(
    self.registration.showNotification('AmoussouConnect', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  if (event.action === 'open') {
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then((clientList) => {
          if (clientList.length > 0) {
            return clientList[0].focus();
          }
          return clients.openWindow('/');
        })
    );
  }
});