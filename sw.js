// ============================================================
// GLOBALE 2027 — Service Worker v10
// Network-first pour le shell (toujours à jour en ligne)
// Cache-first pour les libs lourdes (xlsx, icônes)
// skipWaiting + clients.claim → activation immédiate
// ============================================================

const CACHE = 'globale-2027-shell-v14';  // Incrémenter à chaque déploiement
const CACHE_LAZY  = 'globale-2027-lazy-v1';

// Shell = fichiers qui changent à chaque déploiement → network-first
const SHELL_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json'
];

// Lazy = libs lourdes qui ne changent jamais → cache-first
const LAZY_ASSETS = [
  './icon.svg',
  'https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js',
  'https://unpkg.com/xlsx-js-style@1.2.0/dist/xlsx.bundle.js'
];

// ---------- INSTALL ----------
self.addEventListener('install', e => {
  e.waitUntil(
    Promise.all([
      caches.open(CACHE).then(c => c.addAll(SHELL_ASSETS)),
      caches.open(CACHE_LAZY).then(c => c.addAll(LAZY_ASSETS).catch(() => {}))
    ]).then(() => self.skipWaiting())
  );
});

// ---------- ACTIVATE ----------
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(k => k !== CACHE && k !== CACHE_LAZY)
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// ---------- MESSAGE (pour forcer skipWaiting depuis l'app) ----------
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

// ---------- FETCH ----------
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  // Libs lourdes + icône → cache-first
  if (
    url.hostname.includes('jsdelivr') ||
    url.hostname.includes('unpkg')   ||
    url.pathname.endsWith('icon.svg')
  ) {
    e.respondWith(
      caches.match(e.request).then(r =>
        r || fetch(e.request).then(resp => {
          const clone = resp.clone();
          caches.open(CACHE_LAZY).then(c => c.put(e.request, clone));
          return resp;
        })
      )
    );
    return;
  }

  // Shell → network-first, fallback cache si hors-ligne
  e.respondWith(
    fetch(e.request).then(resp => {
      const clone = resp.clone();
      caches.open(CACHE).then(c => c.put(e.request, clone));
      return resp;
    }).catch(() =>
      caches.match(e.request).then(r => r || caches.match('./index.html'))
    )
  );
});
